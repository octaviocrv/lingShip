-- LingShip · migração: revisão espaçada (flashcards) — etapa 5 do plano
--
-- A professora cria os cartões de cada aluno (frente, verso, categoria e, se quiser, o encontro
-- de onde veio), pode editar, pausar e retomar. O aluno revisa os cartões do dia, vira o cartão e
-- se avalia: "de novo" ou "lembrei". A resposta muda a próxima data de revisão.
--
-- Agenda simples (MVP, sem algoritmo tipo Anki): etapa 0 = novo (para hoje). "Lembrei" sobe uma
-- etapa e agenda em 1, 3, 7, 14 e depois 30 dias; "de novo" volta para a etapa 0 e agenda amanhã.
-- Tudo no fuso America/Sao_Paulo. Cada resposta vira uma linha em review_attempts (histórico).
--
-- Acesso:
--   * PROFESSORA: tudo nos cartões; lê o histórico de respostas.
--   * ALUNO: lê só os próprios cartões ATIVOS e o próprio histórico. Não escreve em nenhuma das
--     duas tabelas: a resposta passa pela função review_flashcard(), que confere o dono do cartão.
--   * ADMIN: nada (conteúdo pedagógico).
--
-- Só cria tabelas, tipos, funções e políticas novas: não altera nem apaga nada que já existe.

create type public.flashcard_category as enum ('vocabulary', 'expression', 'structure');
create type public.flashcard_status as enum ('active', 'paused');
create type public.review_result as enum ('again', 'good');

-- ---------------------------------------------------------------------------------------------
-- flashcards
-- ---------------------------------------------------------------------------------------------
create table public.flashcards (
  id               uuid primary key default gen_random_uuid(),
  student_id       uuid not null references public.students (id) on delete cascade,
  session_id       uuid references public.sessions (id) on delete set null,   -- encontro de origem (opcional)
  front            text not null check (char_length(btrim(front)) between 1 and 500),
  back             text not null check (char_length(btrim(back)) between 1 and 2000),
  example          text check (example is null or char_length(example) <= 1000),
  category         public.flashcard_category not null default 'vocabulary',
  status           public.flashcard_status not null default 'active',
  step             smallint not null default 0 check (step between 0 and 5),
  due_on           date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  last_reviewed_at timestamptz,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index flashcards_student_due_idx on public.flashcards (student_id, status, due_on);

-- o encontro de origem precisa ser do mesmo aluno
create function public.check_flashcard_owner() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.session_id is not null and not exists (
    select 1 from public.sessions s where s.id = new.session_id and s.student_id = new.student_id
  ) then
    raise exception 'O encontro pertence a outro aluno';
  end if;
  return new;
end $$;
create trigger flashcards_owner before insert or update on public.flashcards
  for each row execute function public.check_flashcard_owner();
create trigger flashcards_touch before update on public.flashcards
  for each row execute function public.touch_updated_at();
create trigger flashcards_audit after insert or update or delete on public.flashcards
  for each row execute function public.audit_row();

-- ---------------------------------------------------------------------------------------------
-- review_attempts: cada resposta do aluno (histórico de acertos)
-- ---------------------------------------------------------------------------------------------
create table public.review_attempts (
  id           bigint generated always as identity primary key,
  flashcard_id uuid not null references public.flashcards (id) on delete cascade,
  student_id   uuid not null references public.students (id) on delete cascade,
  result       public.review_result not null,
  step_before  smallint not null,
  step_after   smallint not null,
  reviewed_at  timestamptz not null default now()
);
create index review_attempts_student_idx on public.review_attempts (student_id, reviewed_at desc);
create index review_attempts_card_idx on public.review_attempts (flashcard_id);

-- ---------------------------------------------------------------------------------------------
-- resposta do aluno: única forma de o aluno mexer na agenda do cartão
-- ---------------------------------------------------------------------------------------------
create function public.review_flashcard(p_flashcard uuid, p_result public.review_result)
returns table (new_step smallint, next_due date)
language plpgsql security definer set search_path = ''
as $$
declare
  v_student uuid := public.my_student_id();
  v_card    public.flashcards%rowtype;
  v_step    smallint;
  v_today   date := (now() at time zone 'America/Sao_Paulo')::date;
  v_due     date;
begin
  if v_student is null then
    raise exception 'Somente alunos revisam cartões';
  end if;
  select * into v_card from public.flashcards f
    where f.id = p_flashcard and f.student_id = v_student and f.status = 'active'
    for update;
  if not found then
    raise exception 'Cartão não encontrado';
  end if;

  if p_result = 'good' then
    v_step := least(v_card.step + 1, 5);
    -- etapas 1..5 -> 1, 3, 7, 14, 30 dias
    v_due := v_today + (array[1, 3, 7, 14, 30])[v_step];
  else
    v_step := 0;
    v_due := v_today + 1;
  end if;

  update public.flashcards f
    set step = v_step, due_on = v_due, last_reviewed_at = now()
    where f.id = v_card.id;
  insert into public.review_attempts (flashcard_id, student_id, result, step_before, step_after)
    values (v_card.id, v_student, p_result, v_card.step, v_step);

  return query select v_step, v_due;
end $$;
revoke all on function public.review_flashcard(uuid, public.review_result) from public;
grant execute on function public.review_flashcard(uuid, public.review_result) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------------------------
alter table public.flashcards      enable row level security;
alter table public.review_attempts enable row level security;

create policy flashcards_teacher on public.flashcards for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy flashcards_student_read on public.flashcards for select to authenticated
  using (student_id = public.my_student_id() and status = 'active');

create policy review_attempts_teacher_read on public.review_attempts for select to authenticated
  using (public.is_teacher());
create policy review_attempts_student_read on public.review_attempts for select to authenticated
  using (student_id = public.my_student_id());

-- ---------------------------------------------------------------------------------------------
-- área administrativa: só agregados (nenhum texto de cartão, nenhum nome de aluno)
-- ---------------------------------------------------------------------------------------------
create function public.admin_review_usage()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  perform public.assert_admin();
  return jsonb_build_object(
    'cards', (select count(*) from public.flashcards),
    'active_cards', (select count(*) from public.flashcards where status = 'active'),
    'due_today', (select count(*) from public.flashcards where status = 'active' and due_on <= v_today),
    'students_with_cards', (select count(distinct student_id) from public.flashcards where status = 'active'),
    'attempts_30d', (select count(*) from public.review_attempts where reviewed_at >= now() - interval '30 days'),
    'good_30d', (select count(*) from public.review_attempts where reviewed_at >= now() - interval '30 days' and result = 'good'),
    'students_reviewing_30d', (select count(distinct student_id) from public.review_attempts where reviewed_at >= now() - interval '30 days')
  );
end $$;
revoke all on function public.admin_review_usage() from public;
grant execute on function public.admin_review_usage() to authenticated;
