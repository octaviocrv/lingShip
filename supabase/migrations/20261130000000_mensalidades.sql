-- LingShip · migração: planos, mensalidades e recessos das aulas particulares
--
-- Tira do caderno da professora o que hoje é controlado à mão: o plano de cada aluno (período,
-- aulas por semana/mês, valor), o pagamento de cada mês e os períodos de recesso.
--
-- Regras do contrato de aulas particulares que viram dado (ver src/config/contract-policy.ts):
--   * pagamento antecipado, vencimento no dia 05 (cláusula 4.1); 1º mês proporcional (4.2);
--   * cancelamento com menos de 24h ou falta: aula cobrada, sem reposição (6.4) -> lesson_changes.charged;
--   * recesso remunerado de 30 dias/ano, julho e dezembro (5.1) -> recess_periods.
--
-- Acesso (decisão do Octávio em 25/11/2026): mensalidades são da ÁREA ADMINISTRATIVA.
--   * ADMIN lê e grava planos, pagamentos e recessos, e passa a LER nome/status dos alunos e a
--     agenda (lesson_slots/lesson_changes) para montar a tabela por aluno. Conteúdo pedagógico
--     (produções, anotações, encontros) continua fechado para o admin.
--   * PROFESSORA não lê valores. Ela só enxerga os efeitos na agenda: recesso e aula cobrada.
--   * ALUNO não lê valores; lê as datas de recesso (a agenda dele esconde as aulas desses dias).

create type public.plan_period as enum ('monthly', 'quarterly', 'semiannual', 'annual');

-- ---------------------------------------------------------------------------------------------
-- student_plans: o plano vigente de cada aluno (1 por aluno)
--   valor por aula = monthly_fee / lessons_per_month (calculado, nunca gravado)
-- ---------------------------------------------------------------------------------------------
create table public.student_plans (
  student_id        uuid primary key references public.students (id) on delete cascade,
  period            public.plan_period not null default 'monthly',
  weekly_lessons    smallint not null default 1 check (weekly_lessons between 1 and 7),
  lessons_per_month smallint not null default 4 check (lessons_per_month between 1 and 40),
  monthly_fee       numeric(10, 2) not null check (monthly_fee >= 0 and monthly_fee <= 100000),
  due_day           smallint not null default 5 check (due_day between 1 and 28),
  contract_start    date,
  contract_end      date,                      -- null = sem prazo definido
  fee_since         date,                      -- desde quando vale o valor atual (reajustes)
  note              text check (note is null or char_length(note) <= 500),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint student_plans_dates check (contract_end is null or contract_start is null or contract_end > contract_start)
);

create trigger student_plans_touch before update on public.student_plans
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------------
-- payments: a mensalidade de cada mês (1 por aluno por mês de referência)
--   Sem linha = ainda não registrado (a tela mostra o valor do plano como "a receber").
-- ---------------------------------------------------------------------------------------------
create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  ref_month   date not null check (extract(day from ref_month) = 1),   -- sempre o dia 1 do mês
  amount_due  numeric(10, 2) not null check (amount_due >= 0 and amount_due <= 100000),
  amount_paid numeric(10, 2) check (amount_paid is null or (amount_paid >= 0 and amount_paid <= 100000)),
  paid_on     date,
  note        text check (note is null or char_length(note) <= 300),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (student_id, ref_month),
  constraint payments_paid_shape check ((paid_on is null) = (amount_paid is null))
);
create index payments_month_idx on public.payments (ref_month);

create trigger payments_touch before update on public.payments
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------------
-- recess_periods: férias/recesso da professora. As aulas fixas que caem aqui somem da agenda
-- e aparecem como "a reorganizar" (o número de aulas do mês é garantido, cláusula 5.2).
-- ---------------------------------------------------------------------------------------------
create table public.recess_periods (
  id         uuid primary key default gen_random_uuid(),
  starts_on  date not null,
  ends_on    date not null,
  label      text not null default 'Recesso' check (char_length(label) between 1 and 80),
  created_at timestamptz not null default now(),
  constraint recess_periods_range check (ends_on >= starts_on and ends_on - starts_on <= 62)
);

-- ---------------------------------------------------------------------------------------------
-- lesson_changes.charged: cancelada com menos de 24h (ou falta) = aula cobrada, sem reposição
-- ---------------------------------------------------------------------------------------------
alter table public.lesson_changes add column charged boolean not null default false;
alter table public.lesson_changes add constraint lesson_changes_charged_only_cancelled check (not charged or kind = 'cancelled');

-- ---------------------------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------------------------
alter table public.student_plans  enable row level security;
alter table public.payments       enable row level security;
alter table public.recess_periods enable row level security;

create policy student_plans_admin on public.student_plans for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy payments_admin on public.payments for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy recess_periods_admin on public.recess_periods for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
-- professora e aluno veem as datas de recesso (as agendas escondem as aulas fixas desses dias)
create policy recess_periods_read on public.recess_periods for select to authenticated
  using (true);

-- o admin precisa do nome/status dos alunos e da agenda para a tabela de mensalidades (só leitura)
create policy students_admin_read on public.students for select to authenticated
  using (public.is_admin());
create policy lesson_slots_admin_read on public.lesson_slots for select to authenticated
  using (public.is_admin());
create policy lesson_changes_admin_read on public.lesson_changes for select to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------------------------
-- admin_finance(): indicadores agregados para a página Financeiro (somas, contagens e faixas;
-- o simulador de preços trabalha sobre as faixas). O detalhe por aluno fica em Mensalidades.
-- ---------------------------------------------------------------------------------------------
create function public.admin_finance()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  today date := (now() at time zone 'America/Sao_Paulo')::date;
  this_month date := date_trunc('month', today)::date;
begin
  perform public.assert_admin();

  return jsonb_build_object(
    'generated_at', now(),
    'month', this_month,
    'plans', (
      select jsonb_build_object(
        'active_students', (select count(*) from public.students where status = 'active'),
        'with_plan', count(*),
        'monthly_expected', coalesce(sum(p.monthly_fee), 0),
        'lessons_per_month', coalesce(sum(p.lessons_per_month), 0),
        'avg_lesson_price', case when sum(p.lessons_per_month) > 0 then round(sum(p.monthly_fee) / sum(p.lessons_per_month), 2) else 0 end,
        'min_lesson_price', coalesce(min(round(p.monthly_fee / p.lessons_per_month, 2)), 0),
        'max_lesson_price', coalesce(max(round(p.monthly_fee / p.lessons_per_month, 2)), 0),
        'by_period', coalesce((
          select jsonb_object_agg(period, n) from (
            select p2.period, count(*) n from public.student_plans p2
            join public.students s2 on s2.id = p2.student_id and s2.status = 'active' group by p2.period
          ) x
        ), '{}'::jsonb)
      )
      from public.student_plans p join public.students s on s.id = p.student_id and s.status = 'active'
    ),
    -- faixas para o simulador: aulas por semana x valor por aula (sem identificar ninguém)
    'price_bands', coalesce((
      select jsonb_agg(jsonb_build_object(
        'weekly_lessons', weekly_lessons, 'lesson_price', lesson_price,
        'students', students, 'lessons_per_month', lessons, 'monthly_fee', fee
      ) order by weekly_lessons, lesson_price)
      from (
        select p.weekly_lessons, round(p.monthly_fee / p.lessons_per_month, 2) lesson_price,
               count(*) students, sum(p.lessons_per_month) lessons, sum(p.monthly_fee) fee
        from public.student_plans p join public.students s on s.id = p.student_id and s.status = 'active'
        group by 1, 2
      ) b
    ), '[]'::jsonb),
    -- valor por aula conforme o ano em que o preço atual começou a valer
    'price_by_year', coalesce((
      select jsonb_agg(jsonb_build_object('year', y, 'students', n, 'avg_lesson_price', avg_price) order by y nulls first)
      from (
        select extract(year from p.fee_since)::int y, count(*) n,
               round(sum(p.monthly_fee) / nullif(sum(p.lessons_per_month), 0), 2) avg_price
        from public.student_plans p join public.students s on s.id = p.student_id and s.status = 'active'
        group by 1
      ) z
    ), '[]'::jsonb),
    'current', (
      select jsonb_build_object(
        'paid_count', count(*) filter (where paid_on is not null),
        'received', coalesce(sum(amount_paid), 0),
        'registered_due', coalesce(sum(amount_due), 0)
      ) from public.payments where ref_month = this_month
    ),
    -- ativos com plano e sem pagamento no mês, separados em "vence ainda" e "atrasado"
    'open', (
      select jsonb_build_object(
        'pending', count(*) filter (where today <= make_date(extract(year from this_month)::int, extract(month from this_month)::int, p.due_day)),
        'overdue', count(*) filter (where today >  make_date(extract(year from this_month)::int, extract(month from this_month)::int, p.due_day)),
        'amount', coalesce(sum(coalesce(pay.amount_due, p.monthly_fee)), 0)
      )
      from public.student_plans p
      join public.students s on s.id = p.student_id and s.status = 'active'
      left join public.payments pay on pay.student_id = p.student_id and pay.ref_month = this_month
      where pay.paid_on is null
    ),
    'monthly', coalesce((
      select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'), 'received', received, 'due', due) order by m)
      from (
        select gs::date m,
               coalesce((select sum(amount_paid) from public.payments where ref_month = gs::date), 0) received,
               coalesce((select sum(amount_due) from public.payments where ref_month = gs::date), 0) due
        from generate_series(this_month - interval '11 months', this_month, interval '1 month') gs
      ) t
    ), '[]'::jsonb),
    'schedule', (
      select jsonb_build_object(
        'slots', count(*),
        'weekly_hours', coalesce(round(sum(sl.duration_min::numeric / sl.every_weeks) / 60, 1), 0),
        'by_weekday', coalesce((
          select jsonb_object_agg(weekday, hours) from (
            select sl2.weekday, round(sum(sl2.duration_min::numeric / sl2.every_weeks) / 60, 1) hours
            from public.lesson_slots sl2 join public.students s2 on s2.id = sl2.student_id and s2.status = 'active'
            where sl2.active group by sl2.weekday
          ) w
        ), '{}'::jsonb)
      )
      from public.lesson_slots sl join public.students s on s.id = sl.student_id and s.status = 'active'
      where sl.active
    ),
    'contracts', (
      select jsonb_build_object(
        'ending_60d', count(*) filter (where p.contract_end between today and today + 60),
        'notice_due_30d', count(*) filter (where p.contract_end - 30 between today and today + 30),
        'expired', count(*) filter (where p.contract_end < today)
      )
      from public.student_plans p join public.students s on s.id = p.student_id and s.status = 'active'
    ),
    'recess', coalesce((
      select jsonb_agg(jsonb_build_object('starts_on', starts_on, 'ends_on', ends_on, 'label', label) order by starts_on)
      from public.recess_periods where ends_on >= today
    ), '[]'::jsonb)
  );
end $$;

revoke all on function public.admin_finance() from public;
grant execute on function public.admin_finance() to authenticated;
