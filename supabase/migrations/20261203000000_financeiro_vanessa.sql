-- Identidade individual provisionada pela administração, fora dos dados públicos do repositório.
create table public.finance_owner (
  singleton boolean primary key default true check (singleton),
  profile_id uuid not null unique references public.profiles(id)
);
alter table public.finance_owner enable row level security;
revoke all on public.finance_owner from public, anon, authenticated;
create function public.can_manage_finance() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.finance_owner o join public.profiles p on p.id=o.profile_id
                where p.id=auth.uid() and p.role='teacher')
$$;
alter policy student_plans_admin on public.student_plans using (public.can_manage_finance()) with check (public.can_manage_finance());
alter policy payments_admin on public.payments using (public.can_manage_finance()) with check (public.can_manage_finance());
-- O RPC antigo agrega todas as versões de plano. O fechamento usa as condições por competência.
revoke execute on function public.admin_finance() from public,anon,authenticated;

alter table public.student_plans drop constraint student_plans_pkey,
  add column version_id bigint generated always as identity primary key,
  add column effective_month date,
  add column inactive boolean not null default false,
  add column plan_label text check(length(plan_label)<=100),
  add column discount numeric(10,2) not null default 0 check(discount>=0),
  alter column period drop not null, alter column period drop default,
  alter column due_day drop not null, alter column due_day drop default,
  alter column monthly_fee drop not null;
update public.student_plans set effective_month=date_trunc('month',coalesce(fee_since,contract_start,created_at::date))::date;
alter table public.student_plans alter column effective_month set not null,
  add check(extract(day from effective_month)=1),
  add check(inactive or monthly_fee is not null);
create index student_plan_versions on public.student_plans(student_id,effective_month desc,version_id desc);
-- Todas as correções geram versão; nem a titular apaga o histórico por API.
revoke update,delete,truncate on public.student_plans from authenticated,anon,public;

create table public.financial_rates (
  id bigint generated always as identity primary key,
  label text not null check(length(trim(label)) between 1 and 100),
  since_month date not null check(extract(day from since_month)=1),
  hourly numeric(10,2) not null check(hourly>=0),
  archived boolean not null default false
);
alter table public.financial_rates enable row level security;
create policy rates_read on public.financial_rates for select to authenticated using(public.can_manage_finance());
create policy rates_add on public.financial_rates for insert to authenticated with check(public.can_manage_finance());
insert into public.financial_rates(label,since_month,hourly) values
 ('Mensal','2026-11-01',80),('Semestral','2026-11-01',75),('Anual','2026-11-01',70);

create table public.finance_november_review (
  source_name text primary key, weekly smallint not null, lessons smallint,
  fee numeric(10,2), times jsonb not null, discrepancy text,
  confirmed_student uuid unique references public.students(id), confirmed_at timestamptz
);
alter table public.finance_november_review enable row level security;
create policy review_read on public.finance_november_review for select to authenticated using(public.can_manage_finance());
create function public.confirm_november(p_name text,p_student uuid,p_condition boolean,p_schedule boolean,p_anchor date)
returns void language plpgsql security definer set search_path='' as $$
declare r public.finance_november_review%rowtype; item jsonb; dow integer;
begin
 if not public.can_manage_finance() then raise exception 'Acesso restrito'; end if;
 select * into strict r from public.finance_november_review where source_name=p_name for update;
 if r.confirmed_at is not null then
   if r.confirmed_student=p_student then return; end if;
   raise exception 'Linha já vinculada';
 end if;
 if p_student is null then raise exception 'Selecione o cadastro'; end if;
 perform 1 from public.students where id=p_student for update;
 if not found then raise exception 'Aluno não encontrado'; end if;
 if p_condition then
   if r.fee is null or exists(select 1 from public.student_plans where student_id=p_student) then raise exception 'Condição ausente ou já cadastrada'; end if;
   insert into public.student_plans(student_id,effective_month,monthly_fee,weekly_lessons,lessons_per_month)
     values(p_student,'2026-11-01',r.fee,r.weekly,r.lessons);
 end if;
 if p_schedule then
   if p_anchor is null or exists(select 1 from public.lesson_slots where student_id=p_student and active) then raise exception 'Confira os horários existentes na agenda'; end if;
   for item in select value from jsonb_array_elements(r.times) loop
     dow:=(item->>0)::integer;
     insert into public.lesson_slots(student_id,weekday,start_time,duration_min,every_weeks,anchor_date)
       values(p_student,dow,(item->>1)::time,60,1,p_anchor+((dow-extract(dow from p_anchor)::integer+7)%7));
   end loop;
 end if;
 update public.finance_november_review set confirmed_student=p_student,confirmed_at=now() where source_name=p_name;
end $$;
revoke all on function public.confirm_november(text,uuid,boolean,boolean,date) from public,anon;
grant execute on function public.confirm_november(text,uuid,boolean,boolean,date) to authenticated;
revoke truncate on public.payments,public.finance_november_review,public.financial_rates from public,anon,authenticated;

