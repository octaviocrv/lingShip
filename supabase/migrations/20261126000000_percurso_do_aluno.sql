-- LingShip · migração: percurso do aluno
--
-- Nasce do primeiro caso real completo (um arquivo de acompanhamento lido de ponta a ponta).
-- O que o arquivo mostrou e o modelo não tinha:
--   1. Correção da professora ligada ao texto original (antes eram dois registros soltos).
--      O original NUNCA é alterado: a correção é outra linha, com `revision_of` apontando para ele.
--   2. Temas que atravessam o percurso (trabalho, viagens, um livro...), em `tags`.
--   3. Livros, vídeos, filmes e palestras trabalhados nos encontros (`study_references`).
--   4. Páginas do caderno fotografadas (`student_media`, arquivo no Storage privado).
--   5. Momentos marcantes do percurso (`learning_milestones`), escritos e publicados pela professora.
--   6. Argumentação como forma própria de produção (Opinion, Defense, Discussion, Argument).
--
-- Tudo segue as mesmas regras: nasce como rascunho, o aluno só lê o que é dele e está publicado.

alter type public.production_kind add value if not exists 'argument';

create type public.reference_kind as enum ('book', 'film', 'video', 'talk', 'program', 'song', 'article', 'other');

-- ---------------------------------------------------------------------------------------------
-- study_references: livros, vídeos, filmes... que apareceram nos encontros
-- ---------------------------------------------------------------------------------------------
create table public.study_references (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  kind       public.reference_kind not null default 'other',
  title      text not null,
  creator    text,                 -- autor, diretor, canal...
  note       text,                 -- uma linha de contexto
  status     public.publish_status not null default 'draft',
  source     public.production_source not null default 'teacher',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index study_references_student_idx on public.study_references (student_id);

-- ---------------------------------------------------------------------------------------------
-- productions: correção ligada ao original, temas, referência e ordem dentro do encontro
-- ---------------------------------------------------------------------------------------------
alter table public.productions
  add column revision_of   uuid references public.productions (id) on delete cascade,
  add column revision_note text,                       -- ex.: "Correção da Vanessa", "Versão revisada"
  add column tags          text[] not null default '{}',
  add column reference_id  uuid references public.study_references (id) on delete set null,
  add column position      smallint not null default 0,
  add constraint productions_not_own_revision check (revision_of is null or revision_of <> id);
create index productions_revision_idx on public.productions (revision_of);
create index productions_reference_idx on public.productions (reference_id);

-- o aluno registra textos dele; correção e vínculo com referência são da professora
drop policy productions_student_insert on public.productions;
create policy productions_student_insert on public.productions for insert to authenticated
  with check (
    student_id = public.my_student_id()
    and source = 'student'
    and status = 'published'
    and session_id is null
    and revision_of is null
    and reference_id is null
  );

-- ---------------------------------------------------------------------------------------------
-- student_media: fotos (páginas do caderno, registros da aula). Arquivo no bucket privado
-- `student-media`, sempre em "<student_id>/...". Acesso só por URL assinada.
-- ---------------------------------------------------------------------------------------------
create table public.student_media (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students (id) on delete cascade,
  session_id    uuid references public.sessions (id) on delete set null,
  production_id uuid references public.productions (id) on delete set null,
  reference_id  uuid references public.study_references (id) on delete set null,
  storage_path  text not null unique,
  caption       text,
  width         integer,
  height        integer,
  position      smallint not null default 0,
  status        public.publish_status not null default 'draft',
  source        public.production_source not null default 'teacher',
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint student_media_path_owner check (split_part(storage_path, '/', 1) = student_id::text)
);
create index student_media_student_idx on public.student_media (student_id);
create index student_media_session_idx on public.student_media (session_id);

-- ---------------------------------------------------------------------------------------------
-- learning_milestones: momentos marcantes do percurso (texto da professora)
-- ---------------------------------------------------------------------------------------------
create table public.learning_milestones (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students (id) on delete cascade,
  occurred_on   date not null,
  title         text not null,
  body          text,
  quote         text,               -- trecho literal de uma produção do aluno (opcional)
  production_id uuid references public.productions (id) on delete set null,
  media_id      uuid references public.student_media (id) on delete set null,
  status        public.publish_status not null default 'draft',
  source        public.production_source not null default 'teacher',
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index learning_milestones_student_idx on public.learning_milestones (student_id, occurred_on);

-- auditoria e updated_at
create trigger study_references_audit after insert or update or delete on public.study_references
  for each row execute function public.audit_row();
create trigger student_media_audit after insert or update or delete on public.student_media
  for each row execute function public.audit_row();
create trigger learning_milestones_audit after insert or update or delete on public.learning_milestones
  for each row execute function public.audit_row();
create trigger study_references_touch before update on public.study_references for each row execute function public.touch_updated_at();
create trigger student_media_touch before update on public.student_media for each row execute function public.touch_updated_at();
create trigger learning_milestones_touch before update on public.learning_milestones for each row execute function public.touch_updated_at();

-- RLS: professora gerencia; aluno lê só o que é dele e está publicado
alter table public.study_references    enable row level security;
alter table public.student_media       enable row level security;
alter table public.learning_milestones enable row level security;

create policy study_references_teacher on public.study_references for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy study_references_student_read on public.study_references for select to authenticated
  using (student_id = public.my_student_id() and status = 'published');

create policy student_media_teacher on public.student_media for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy student_media_student_read on public.student_media for select to authenticated
  using (student_id = public.my_student_id() and status = 'published');

create policy learning_milestones_teacher on public.learning_milestones for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy learning_milestones_student_read on public.learning_milestones for select to authenticated
  using (student_id = public.my_student_id() and status = 'published');

-- ---------------------------------------------------------------------------------------------
-- Storage (só existe no Supabase; o teste local em PGlite pula este bloco)
-- Bucket privado. O aluno só consegue assinar a URL de um arquivo que tem linha PUBLICADA e
-- dele em student_media; a professora lê e grava tudo no bucket.
-- ---------------------------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('student-media', 'student-media', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;

    execute $p$
      create policy student_media_objects_teacher on storage.objects for all to authenticated
        using (bucket_id = 'student-media' and public.is_teacher())
        with check (bucket_id = 'student-media' and public.is_teacher())
    $p$;
    execute $p$
      create policy student_media_objects_student_read on storage.objects for select to authenticated
        using (
          bucket_id = 'student-media'
          and exists (
            select 1 from public.student_media m
            where m.storage_path = objects.name and m.student_id = public.my_student_id() and m.status = 'published'
          )
        )
    $p$;
  end if;
end;
$$;
