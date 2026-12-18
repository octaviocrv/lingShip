-- LingShip · migração: Conteúdos (materiais e atividades para todos os alunos)
--
-- Reaproveita as tabelas que já existiam:
--   * materials   -> Material (arquivos e/ou link). student_id nulo = biblioteca de TODOS os alunos.
--   * assignments -> Atividade. Passa a aceitar student_id nulo = atividade para TODOS os alunos.
--   * submissions -> entrega do aluno (texto e/ou um arquivo). Uma entrega por aluno e atividade.
--   * attachments -> os mesmos anexos das aulas dos cursos, agora também de materiais e atividades.

-- ---------------------------------------------------------------------------------------------
-- atividade para todos
-- ---------------------------------------------------------------------------------------------
alter table public.assignments alter column student_id drop not null;

drop policy assignments_student_read on public.assignments;
create policy assignments_student_read on public.assignments for select to authenticated
  using (status = 'published' and (student_id is null or student_id = public.my_student_id()));

drop policy submissions_student_insert on public.submissions;
create policy submissions_student_insert on public.submissions for insert to authenticated
  with check (
    student_id = public.my_student_id()
    and status = 'sent'
    and feedback is null
    and reviewed_at is null
    and exists (
      select 1 from public.assignments a
      where a.id = assignment_id
        and a.status = 'published'
        and (a.student_id is null or a.student_id = public.my_student_id())
    )
  );

-- uma entrega por aluno em cada atividade (o aluno edita a mesma entrega)
create unique index submissions_one_per_student on public.submissions (assignment_id, student_id);

alter table public.submissions add column file_name text;
alter table public.submissions
  add constraint submissions_path_owner check (storage_path is null or split_part(storage_path, '/', 1) = student_id::text);

-- ---------------------------------------------------------------------------------------------
-- anexos de materiais e atividades
-- ---------------------------------------------------------------------------------------------
alter table public.attachments add column material_id   uuid references public.materials (id)   on delete cascade;
alter table public.attachments add column assignment_id uuid references public.assignments (id) on delete cascade;

alter table public.attachments drop constraint attachments_has_owner;
alter table public.attachments add constraint attachments_has_owner check (
  (lesson_id is not null and course_id is not null and material_id is null and assignment_id is null)
  or (lesson_id is null and course_id is null and ((material_id is not null)::int + (assignment_id is not null)::int) = 1)
);
create index attachments_material_idx   on public.attachments (material_id, position);
create index attachments_assignment_idx on public.attachments (assignment_id, position);

-- o aluno vê o anexo se enxerga o material/atividade (o RLS dessas tabelas já exige publicado e dele)
create policy attachments_student_read_content on public.attachments for select to authenticated
  using (
    (material_id is not null and exists (select 1 from public.materials m where m.id = attachments.material_id))
    or (assignment_id is not null and exists (select 1 from public.assignments a where a.id = attachments.assignment_id))
  );

-- ---------------------------------------------------------------------------------------------
-- Storage (só existe no Supabase; o teste local em PGlite pula este bloco)
--   content-files    anexos de materiais e atividades: `<id do material ou da atividade>/...`
--   submission-files entregas dos alunos:               `<id do aluno>/<id da atividade>/...`
-- Limite por arquivo: 50 MB (teto do plano gratuito do Supabase).
-- ---------------------------------------------------------------------------------------------
create function public.can_read_content_path(p_path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when split_part(p_path, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      exists (
        select 1 from public.materials m
        where m.id = split_part(p_path, '/', 1)::uuid
          and m.status = 'published'
          and (m.student_id is null or m.student_id = public.my_student_id())
      )
      or exists (
        select 1 from public.assignments a
        where a.id = split_part(p_path, '/', 1)::uuid
          and a.status = 'published'
          and (a.student_id is null or a.student_id = public.my_student_id())
      )
    else false
  end;
$$;
revoke all on function public.can_read_content_path(text) from public;
grant execute on function public.can_read_content_path(text) to authenticated;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'content-files', 'content-files', false, 52428800,
      array[
        'image/jpeg', 'image/png', 'image/webp',
        'video/mp4', 'video/webm', 'video/quicktime',
        'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-m4a',
        'application/pdf',
        'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/zip', 'text/plain'
      ]
    )
    on conflict (id) do nothing;

    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'submission-files', 'submission-files', false, 52428800,
      array[
        'image/jpeg', 'image/png', 'image/webp',
        'audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/x-m4a', 'audio/webm', 'audio/ogg',
        'application/pdf',
        'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain'
      ]
    )
    on conflict (id) do nothing;

    execute $p$
      create policy content_files_teacher on storage.objects for all to authenticated
        using (bucket_id = 'content-files' and public.is_teacher())
        with check (bucket_id = 'content-files' and public.is_teacher())
    $p$;
    execute $p$
      create policy content_files_student_read on storage.objects for select to authenticated
        using (bucket_id = 'content-files' and public.can_read_content_path(name))
    $p$;

    -- entregas: a professora lê/grava tudo; o aluno só mexe na pasta com o próprio id
    execute $p$
      create policy submission_files_teacher on storage.objects for all to authenticated
        using (bucket_id = 'submission-files' and public.is_teacher())
        with check (bucket_id = 'submission-files' and public.is_teacher())
    $p$;
    execute $p$
      create policy submission_files_student on storage.objects for all to authenticated
        using (bucket_id = 'submission-files' and split_part(name, '/', 1) = public.my_student_id()::text)
        with check (bucket_id = 'submission-files' and split_part(name, '/', 1) = public.my_student_id()::text)
    $p$;
  end if;
end;
$$;
