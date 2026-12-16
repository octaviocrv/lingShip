-- LingShip · migração: destinatários de materiais e tarefas
--
-- Até aqui um material/tarefa era "de um aluno" (student_id) ou "de todos" (student_id nulo).
-- Agora a professora escolhe UM OU MAIS alunos:
--
--   audience = 'all'       -> todos os alunos (inclusive os que entrarem depois)
--   audience = 'selected'  -> só os alunos listados em material_recipients / assignment_recipients
--
-- Decisões (ver docs/BACKEND.md):
--   * O destinatário vive numa tabela de ligação (como course_access), com chave primária
--     (conteúdo, aluno) e índice (aluno, conteúdo): a pergunta do RLS "este aluno é destinatário?"
--     é uma busca por índice, sem varrer nada e sem repetir dados.
--   * `audience` é explícito de propósito: "sem destinatários" NUNCA vira "todos". Um conteúdo
--     'selected' sem ninguém (por exemplo, depois de excluir o único aluno) fica visível para
--     ninguém, e não para todos.
--   * student_id sai das duas tabelas: uma única fonte da verdade, sem dado repetido para ficar
--     fora de sincronia. O aluno só lê as próprias linhas de destinatário, então nunca descobre
--     quem mais recebeu o conteúdo.
--   * Entregas (submissions) nunca são apagadas quando um aluno deixa de ser destinatário: a
--     atividade some para ele, mas a entrega e a devolutiva ficam guardadas para a professora.

-- ---------------------------------------------------------------------------------------------
-- 1. audiência e tabelas de destinatários
-- ---------------------------------------------------------------------------------------------
alter table public.materials
  add column audience text not null default 'all',
  add constraint materials_audience_check check (audience in ('all', 'selected'));
alter table public.assignments
  add column audience text not null default 'all',
  add constraint assignments_audience_check check (audience in ('all', 'selected'));

create table public.material_recipients (
  material_id uuid not null references public.materials (id) on delete cascade,
  student_id  uuid not null references public.students (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (material_id, student_id)
);
create index material_recipients_student_idx on public.material_recipients (student_id, material_id);

create table public.assignment_recipients (
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  student_id    uuid not null references public.students (id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (assignment_id, student_id)
);
create index assignment_recipients_student_idx on public.assignment_recipients (student_id, assignment_id);

-- ---------------------------------------------------------------------------------------------
-- 2. o que já existia vira destinatário
-- ---------------------------------------------------------------------------------------------
update public.materials   set audience = 'selected' where student_id is not null;
update public.assignments set audience = 'selected' where student_id is not null;

insert into public.material_recipients (material_id, student_id)
  select id, student_id from public.materials where student_id is not null;
insert into public.assignment_recipients (assignment_id, student_id)
  select id, student_id from public.assignments where student_id is not null;

-- ---------------------------------------------------------------------------------------------
-- 3. quem usava student_id precisa sair antes de a coluna sair
-- ---------------------------------------------------------------------------------------------
drop policy materials_student_read   on public.materials;
drop policy assignments_student_read on public.assignments;
drop policy submissions_student_insert on public.submissions;
drop policy submissions_student_update on public.submissions;
drop trigger materials_owner   on public.materials;
drop trigger assignments_owner on public.assignments;

alter table public.materials   drop column student_id;   -- leva materials_student_idx junto
alter table public.assignments drop column student_id;   -- leva assignments_student_idx junto

-- ---------------------------------------------------------------------------------------------
-- 4. RLS
-- ---------------------------------------------------------------------------------------------
-- aluno encerrado ('ended') mantém o cadastro, as entregas e as devolutivas, mas não enxerga mais
-- nenhum conteúdo. Uma busca pela chave primária de `students`; vale para leitura, arquivos e entrega.
create function public.my_active_student_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select s.id from public.students s
  where s.profile_id = (select auth.uid()) and s.status <> 'ended';
$$;
revoke all on function public.my_active_student_id() from public;
grant execute on function public.my_active_student_id() to authenticated;

alter table public.material_recipients   enable row level security;
alter table public.assignment_recipients enable row level security;

create policy material_recipients_teacher on public.material_recipients for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy material_recipients_student_read on public.material_recipients for select to authenticated
  using (student_id = (select public.my_active_student_id()));

create policy assignment_recipients_teacher on public.assignment_recipients for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy assignment_recipients_student_read on public.assignment_recipients for select to authenticated
  using (student_id = (select public.my_active_student_id()));

-- leitura do aluno: publicado e (de todos ou dele). O `exists` é uma busca pela chave primária.
create policy materials_student_read on public.materials for select to authenticated
  using (
    status = 'published'
    and (
      audience = 'all'
      or exists (
        select 1 from public.material_recipients r
        where r.material_id = materials.id and r.student_id = (select public.my_active_student_id())
      )
    )
    and (select public.my_active_student_id()) is not null
  );
create policy assignments_student_read on public.assignments for select to authenticated
  using (
    status = 'published'
    and (
      audience = 'all'
      or exists (
        select 1 from public.assignment_recipients r
        where r.assignment_id = assignments.id and r.student_id = (select public.my_active_student_id())
      )
    )
    and (select public.my_active_student_id()) is not null
  );

-- Verificações de uma linha só (entrega, caminho no Storage). SECURITY DEFINER para não depender
-- do RLS das outras tabelas; devolvem só verdadeiro ou falso.
create function public.material_visible_to_me(p_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.materials m
    where m.id = p_id
      and m.status = 'published'
      and public.my_active_student_id() is not null
      and (
        m.audience = 'all'
        or exists (
          select 1 from public.material_recipients r
          where r.material_id = m.id and r.student_id = public.my_active_student_id()
        )
      )
  );
$$;

create function public.assignment_visible_to_me(p_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.assignments a
    where a.id = p_id
      and a.status = 'published'
      and public.my_active_student_id() is not null
      and (
        a.audience = 'all'
        or exists (
          select 1 from public.assignment_recipients r
          where r.assignment_id = a.id and r.student_id = public.my_active_student_id()
        )
      )
  );
$$;

revoke all on function public.material_visible_to_me(uuid)   from public;
revoke all on function public.assignment_visible_to_me(uuid) from public;
grant execute on function public.material_visible_to_me(uuid)   to authenticated;
grant execute on function public.assignment_visible_to_me(uuid) to authenticated;

-- entrega: só na atividade que o aluno enxerga. A edição também exige isso: quem deixou de ser
-- destinatário mantém a entrega guardada, mas não consegue mais mexer nela.
create policy submissions_student_insert on public.submissions for insert to authenticated
  with check (
    student_id = (select public.my_student_id())
    and status = 'sent'
    and feedback is null
    and reviewed_at is null
    and public.assignment_visible_to_me(assignment_id)
  );
create policy submissions_student_update on public.submissions for update to authenticated
  using (
    student_id = (select public.my_student_id())
    and reviewed_at is null
    and public.assignment_visible_to_me(assignment_id)
  )
  with check (
    student_id = (select public.my_student_id())
    and status = 'sent'
    and feedback is null
    and reviewed_at is null
  );

-- arquivos anexados: o caminho começa pelo id do material ou da atividade
create or replace function public.can_read_content_path(p_path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when split_part(p_path, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      public.material_visible_to_me(split_part(p_path, '/', 1)::uuid)
      or public.assignment_visible_to_me(split_part(p_path, '/', 1)::uuid)
    else false
  end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. encontro relacionado: tem de ser de um dos destinatários
--    (antes: "do mesmo aluno", pelo gatilho genérico check_pedagogical_owner)
-- ---------------------------------------------------------------------------------------------
create function public.check_content_session()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.session_id is null then
    return new;
  end if;
  if tg_table_name = 'materials' then
    if not exists (
      select 1 from public.material_recipients r
      join public.sessions s on s.student_id = r.student_id
      where r.material_id = new.id and s.id = new.session_id
    ) then
      raise exception 'O encontro relacionado pertence a outro aluno';
    end if;
  else
    if not exists (
      select 1 from public.assignment_recipients r
      join public.sessions s on s.student_id = r.student_id
      where r.assignment_id = new.id and s.id = new.session_id
    ) then
      raise exception 'O encontro relacionado pertence a outro aluno';
    end if;
  end if;
  return new;
end;
$$;
create trigger materials_session before insert or update of session_id on public.materials
  for each row execute function public.check_content_session();
create trigger assignments_session before insert or update of session_id on public.assignments
  for each row execute function public.check_content_session();

-- ---------------------------------------------------------------------------------------------
-- 6. trocar os destinatários de uma vez só (professora)
--    Uma chamada, uma transação: grava só a diferença (quem entrou e quem saiu) e, se o encontro
--    relacionado deixou de ser de algum destinatário, desfaz esse vínculo.
-- ---------------------------------------------------------------------------------------------
create function public.set_content_audience(
  p_kind     text,
  p_id       uuid,
  p_audience text,
  p_students uuid[] default '{}'
)
returns void
language plpgsql set search_path = ''
as $$
declare
  v_students uuid[] := coalesce(p_students, '{}');
begin
  if not public.is_teacher() then
    raise exception 'Acesso restrito à professora';
  end if;
  if p_kind not in ('material', 'activity') then
    raise exception 'Tipo de conteúdo inválido';
  end if;
  if p_audience not in ('all', 'selected') then
    raise exception 'Público inválido';
  end if;
  if p_audience = 'selected' then
    if cardinality(v_students) = 0 then
      raise exception 'Escolha ao menos um aluno';
    end if;
    if cardinality(v_students) > 500 then
      raise exception 'Alunos demais de uma vez';
    end if;
    if (select count(*) from public.students where id = any (v_students))
       <> (select count(distinct x) from unnest(v_students) as x) then
      raise exception 'Aluno inválido';
    end if;
  end if;

  if p_kind = 'material' then
    update public.materials set audience = p_audience, updated_at = now() where id = p_id;
    if not found then raise exception 'Conteúdo não encontrado'; end if;

    -- aluno encerrado só pode continuar onde já estava; não entra em atribuição nova
    if exists (
      select 1 from public.students s
      where s.id = any (v_students) and s.status = 'ended'
        and not exists (select 1 from public.material_recipients r where r.material_id = p_id and r.student_id = s.id)
    ) then
      raise exception 'Aluno encerrado não pode receber conteúdo novo';
    end if;

    delete from public.material_recipients
      where material_id = p_id and (p_audience = 'all' or student_id <> all (v_students));
    if p_audience = 'selected' then
      insert into public.material_recipients (material_id, student_id)
        select p_id, x from unnest(v_students) as x
        on conflict do nothing;
    end if;

    update public.materials m set session_id = null
      where m.id = p_id and m.session_id is not null
        and not exists (
          select 1 from public.material_recipients r
          join public.sessions s on s.student_id = r.student_id
          where r.material_id = m.id and s.id = m.session_id
        );
  else
    update public.assignments set audience = p_audience, updated_at = now() where id = p_id;
    if not found then raise exception 'Conteúdo não encontrado'; end if;

    if exists (
      select 1 from public.students s
      where s.id = any (v_students) and s.status = 'ended'
        and not exists (select 1 from public.assignment_recipients r where r.assignment_id = p_id and r.student_id = s.id)
    ) then
      raise exception 'Aluno encerrado não pode receber conteúdo novo';
    end if;

    delete from public.assignment_recipients
      where assignment_id = p_id and (p_audience = 'all' or student_id <> all (v_students));
    if p_audience = 'selected' then
      insert into public.assignment_recipients (assignment_id, student_id)
        select p_id, x from unnest(v_students) as x
        on conflict do nothing;
    end if;

    update public.assignments a set session_id = null
      where a.id = p_id and a.session_id is not null
        and not exists (
          select 1 from public.assignment_recipients r
          join public.sessions s on s.student_id = r.student_id
          where r.assignment_id = a.id and s.id = a.session_id
        );
  end if;
end;
$$;

revoke all on function public.set_content_audience(text, uuid, text, uuid[]) from public;
grant execute on function public.set_content_audience(text, uuid, text, uuid[]) to authenticated;
