-- LingShip · migração 3: visão geral dos alunos (lista da professora)
--
-- `security_invoker = true` faz a visão respeitar o RLS de quem consulta: a professora enxerga
-- todos os alunos; o aluno enxerga só a si mesmo e só os itens já publicados.
-- Evita baixar centenas de linhas para contar no navegador conforme a base cresce.

create view public.student_overview
with (security_invoker = true) as
select
  s.id,
  s.full_name,
  s.display_name,
  s.email,
  s.status,
  s.is_minor,
  (s.profile_id is not null) as has_account,
  (select count(*) from public.sessions x where x.student_id = s.id)::int as sessions,
  (select count(*) from public.productions p where p.student_id = s.id)::int as productions,
  (
    (select count(*) from public.sessions x where x.student_id = s.id and x.status = 'draft')
    + (select count(*) from public.productions p where p.student_id = s.id and p.status = 'draft')
  )::int as drafts,
  (select max(x.held_on) from public.sessions x where x.student_id = s.id) as last_session_on
from public.students s;

revoke all on public.student_overview from anon;
grant select on public.student_overview to authenticated;
