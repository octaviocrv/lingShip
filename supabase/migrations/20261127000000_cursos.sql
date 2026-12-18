-- LingShip · migração: Cursos (professora monta, aluno estuda)
--
-- Modelo: curso -> módulos -> aulas. Cada aula tem um vídeo (arquivo no Storage) e anexos.
-- Acesso: a professora LIBERA cada curso para alunos específicos (course_access). O aluno só
-- enxerga curso PUBLICADO e LIBERADO para ele; o mesmo vale para vídeo e anexos no Storage.
-- Progresso: uma linha em lesson_progress por aula concluída pelo aluno.
--
-- `attachments` é a tabela de anexos reaproveitável: hoje liga a aulas; materiais e atividades
-- da área de Conteúdos usam a mesma tabela (colunas novas numa migração futura).

-- ---------------------------------------------------------------------------------------------
-- cursos
-- ---------------------------------------------------------------------------------------------
create table public.courses (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(btrim(title)) between 2 and 140),
  description text,
  cover_path  text,                                   -- arquivo no bucket course-files
  status      public.publish_status not null default 'draft',
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.course_modules (
  id         uuid primary key default gen_random_uuid(),
  course_id  uuid not null references public.courses (id) on delete cascade,
  title      text not null check (char_length(btrim(title)) between 1 and 140),
  position   integer not null default 0,
  created_at timestamptz not null default now()
);
create index course_modules_course_idx on public.course_modules (course_id, position);

create table public.lessons (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.courses (id) on delete cascade,  -- repetido de propósito: simplifica o RLS
  module_id   uuid not null references public.course_modules (id) on delete cascade,
  title       text not null check (char_length(btrim(title)) between 1 and 160),
  description text,
  position    integer not null default 0,
  video_path  text,                                   -- arquivo no bucket course-files
  video_name  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index lessons_module_idx on public.lessons (module_id, position);
create index lessons_course_idx on public.lessons (course_id);

-- anexos (materiais complementares). Hoje só de aulas; ver nota no topo.
create table public.attachments (
  id           uuid primary key default gen_random_uuid(),
  course_id    uuid references public.courses (id) on delete cascade,
  lesson_id    uuid references public.lessons (id) on delete cascade,
  name         text not null,
  storage_path text not null unique,
  size_bytes   bigint,
  mime_type    text,
  position     integer not null default 0,
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  constraint attachments_has_owner check (lesson_id is not null and course_id is not null)
);
create index attachments_lesson_idx on public.attachments (lesson_id, position);

-- quem pode estudar cada curso
create table public.course_access (
  course_id  uuid not null references public.courses (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  granted_at timestamptz not null default now(),
  granted_by uuid references public.profiles (id) on delete set null,
  primary key (course_id, student_id)
);
create index course_access_student_idx on public.course_access (student_id);

-- aulas concluídas
create table public.lesson_progress (
  student_id   uuid not null references public.students (id) on delete cascade,
  lesson_id    uuid not null references public.lessons (id) on delete cascade,
  course_id    uuid not null references public.courses (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);
create index lesson_progress_course_idx on public.lesson_progress (course_id);

create trigger courses_touch before update on public.courses for each row execute function public.touch_updated_at();
create trigger lessons_touch before update on public.lessons for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------------
-- função de apoio: o aluno logado tem este curso liberado E o curso está publicado?
-- ---------------------------------------------------------------------------------------------
create function public.has_course_access(p_course uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.course_access a
    join public.courses c on c.id = a.course_id
    where a.course_id = p_course
      and a.student_id = public.my_student_id()
      and c.status = 'published'
  );
$$;

-- Para o Storage: o primeiro "diretório" do arquivo é o id do curso. Devolve false (sem erro)
-- se o caminho não começar com um uuid, porque esta checagem roda sobre arquivos de outros buckets.
create function public.has_course_access_path(p_path text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select case
    when split_part(p_path, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then public.has_course_access(split_part(p_path, '/', 1)::uuid)
    else false
  end;
$$;

revoke all on function public.has_course_access(uuid) from public;
revoke all on function public.has_course_access_path(text) from public;
grant execute on function public.has_course_access(uuid) to authenticated;
grant execute on function public.has_course_access_path(text) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- RLS: a professora faz tudo; o aluno só lê o que é publicado e liberado para ele
-- ---------------------------------------------------------------------------------------------
alter table public.courses         enable row level security;
alter table public.course_modules  enable row level security;
alter table public.lessons         enable row level security;
alter table public.attachments     enable row level security;
alter table public.course_access   enable row level security;
alter table public.lesson_progress enable row level security;

create policy courses_teacher on public.courses for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy courses_student_read on public.courses for select to authenticated
  using (public.has_course_access(id));

create policy course_modules_teacher on public.course_modules for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy course_modules_student_read on public.course_modules for select to authenticated
  using (public.has_course_access(course_id));

create policy lessons_teacher on public.lessons for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy lessons_student_read on public.lessons for select to authenticated
  using (public.has_course_access(course_id));

create policy attachments_teacher on public.attachments for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy attachments_student_read on public.attachments for select to authenticated
  using (course_id is not null and public.has_course_access(course_id));

create policy course_access_teacher on public.course_access for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy course_access_student_read on public.course_access for select to authenticated
  using (student_id = public.my_student_id());

-- progresso: o aluno lê, marca e desmarca o PRÓPRIO, e só em curso que ele tem liberado
create policy lesson_progress_teacher_read on public.lesson_progress for select to authenticated
  using (public.is_teacher());
create policy lesson_progress_student_read on public.lesson_progress for select to authenticated
  using (student_id = public.my_student_id());
create policy lesson_progress_student_insert on public.lesson_progress for insert to authenticated
  with check (
    student_id = public.my_student_id()
    and public.has_course_access(course_id)
    and exists (select 1 from public.lessons l where l.id = lesson_id and l.course_id = lesson_progress.course_id)
  );
create policy lesson_progress_student_delete on public.lesson_progress for delete to authenticated
  using (student_id = public.my_student_id());

-- ---------------------------------------------------------------------------------------------
-- Storage (só existe no Supabase; o teste local em PGlite pula este bloco)
-- Bucket privado `course-files`: capas, vídeos e anexos, sempre em `<id do curso>/...`.
-- A professora lê e grava tudo; o aluno só assina URL de arquivo de curso publicado e liberado.
-- Limite por arquivo: 50 MB, o teto do plano gratuito do Supabase. Ao assinar o plano Pro,
-- suba este valor (Storage > Settings, e `file_size_limit` do bucket) para vídeos maiores.
-- ---------------------------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values (
      'course-files', 'course-files', false, 52428800,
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

    execute $p$
      create policy course_files_teacher on storage.objects for all to authenticated
        using (bucket_id = 'course-files' and public.is_teacher())
        with check (bucket_id = 'course-files' and public.is_teacher())
    $p$;
    execute $p$
      create policy course_files_student_read on storage.objects for select to authenticated
        using (bucket_id = 'course-files' and public.has_course_access_path(name))
    $p$;
  end if;
end;
$$;
