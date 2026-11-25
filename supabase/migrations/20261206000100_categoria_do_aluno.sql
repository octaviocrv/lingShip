-- LingShip · migração: frequência semanal de cada aluno (base da categoria Flow, Momentum, ...)
--
-- A categoria do aluno vem só da frequência semanal (ver src/config/plan-tiers.ts). Esta função
-- devolve APENAS (aluno, aulas por semana): nenhum valor, desconto ou dado de pagamento. Por isso
-- a equipe (professora e administração) e o próprio aluno podem usá-la, enquanto payments e
-- student_plans seguem fechadas (RLS inalterado).
--   * equipe (is_teacher(): professora e admin): todos os alunos;
--   * aluno: somente ele mesmo.
-- Fonte: a condição vigente neste mês em student_plans (plano encerrado = sem categoria); sem
-- plano cadastrado, conta os horários fixos semanais ativos da agenda.

create function public.student_weekly_frequency()
returns table (student_id uuid, weekly smallint)
language sql stable security definer set search_path = ''
as $$
  with visible as (
    select s.id from public.students s
     where public.is_teacher() or s.id = public.my_student_id()
  ),
  current_plan as (
    select distinct on (p.student_id) p.student_id, p.weekly_lessons, p.inactive
      from public.student_plans p
     where p.effective_month <= date_trunc('month', now() at time zone 'America/Sao_Paulo')::date
     order by p.student_id, p.effective_month desc, p.version_id desc
  ),
  fixed_slots as (
    select sl.student_id, count(*)::smallint as n
      from public.lesson_slots sl
     where sl.active and sl.every_weeks = 1
     group by sl.student_id
  )
  select v.id,
         case when cp.student_id is not null
              then case when cp.inactive then null else cp.weekly_lessons end
              else fs.n
         end
    from visible v
    left join current_plan cp on cp.student_id = v.id
    left join fixed_slots fs on fs.student_id = v.id;
$$;

revoke all on function public.student_weekly_frequency() from public, anon;
grant execute on function public.student_weekly_frequency() to authenticated;
