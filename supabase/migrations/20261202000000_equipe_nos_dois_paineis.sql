-- LingShip · migração: professora e administração técnica entram nos dois painéis
--
-- Motivo: a equipe saía e entrava com outra conta só para ver o outro lado. Os papéis continuam
-- separados ('teacher' e 'admin'), e cada um abre no próprio painel, mas a separação passa a ser
-- de PAINEL, não de permissão: quem é professora acessa a área técnica (métricas, mensalidades,
-- acessos) e quem é admin acessa o painel pedagógico (alunos, fichas, publicação).
--
-- Todas as políticas e funções já dependem de is_teacher() / is_admin(); basta as duas
-- reconhecerem a equipe. Aluno continua fora das duas.

create or replace function public.is_teacher()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('teacher', 'admin'));
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role in ('admin', 'teacher'));
$$;
