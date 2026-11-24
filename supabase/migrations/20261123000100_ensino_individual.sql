-- LingShip · migração 2: ensino individual
--
-- Modelo a partir dos arquivos reais de acompanhamento (um por aluno): uma linha do tempo de
-- encontros (data), e em cada um as produções do aluno por tipo (Speaking, Writing, Retelling...).
-- Observações da professora sobre o aluno (ex.: "comete erros de conjugação") são PRIVADAS dela
-- e ficam em `teacher_notes`, nunca em colunas que o aluno consiga ler.
--
-- Publicação: tudo que a professora registra nasce como rascunho. O aluno só enxerga o que está
-- 'published'. Isso vale também para o conteúdo importado dos arquivos.

create type public.publish_status as enum ('draft', 'published', 'archived');
create type public.production_kind as enum
  ('speaking', 'writing', 'retelling', 'listening', 'storytelling', 'other');
create type public.production_source as enum ('import', 'student', 'teacher');
create type public.material_kind as enum ('file', 'reading', 'link');
create type public.submission_status as enum ('sent', 'reviewed');

-- ---------------------------------------------------------------------------------------------
-- teacher_notes: observações privadas da professora
-- ---------------------------------------------------------------------------------------------
create table public.teacher_notes (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  topic      text not null default 'observação',  -- ex.: perfil, método de aprendizagem, observação
  body       text not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index teacher_notes_student_idx on public.teacher_notes (student_id);

-- ---------------------------------------------------------------------------------------------
-- sessions: encontros/aulas (a linha do tempo do aluno)
-- ---------------------------------------------------------------------------------------------
create table public.sessions (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  held_on    date not null,
  title      text,
  objective  text,
  summary    text,                                   -- resumo escrito/aprovado pela professora
  status     public.publish_status not null default 'draft',
  source     public.production_source not null default 'teacher',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index sessions_student_date_idx on public.sessions (student_id, held_on desc);

-- ---------------------------------------------------------------------------------------------
-- productions: o que o aluno produziu (fala transcrita, texto, reconto...)
-- ---------------------------------------------------------------------------------------------
create table public.productions (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  session_id  uuid references public.sessions (id) on delete set null,
  kind        public.production_kind not null default 'other',
  title       text,
  content     text not null,
  occurred_on date,                      -- nulo = data não registrada (ex.: conteúdo antigo sem data)
  status      public.publish_status not null default 'draft',
  source      public.production_source not null default 'student',
  created_by  uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index productions_student_date_idx on public.productions (student_id, occurred_on desc nulls last);
create index productions_session_idx on public.productions (session_id);

-- ---------------------------------------------------------------------------------------------
-- materials: biblioteca geral (student_id nulo) ou material de um aluno específico
-- ---------------------------------------------------------------------------------------------
create table public.materials (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid references public.students (id) on delete cascade,
  session_id   uuid references public.sessions (id) on delete set null,
  title        text not null,
  description  text,
  kind         public.material_kind not null default 'link',
  url          text,                 -- link externo
  storage_path text,                 -- arquivo no Storage privado (a configurar com o Supabase real)
  status       public.publish_status not null default 'draft',
  created_by   uuid references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint materials_has_target check (kind <> 'link' or url is not null)
);
create index materials_student_idx on public.materials (student_id);

-- ---------------------------------------------------------------------------------------------
-- assignments / submissions: tarefas e entregas
-- ---------------------------------------------------------------------------------------------
create table public.assignments (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students (id) on delete cascade,
  session_id    uuid references public.sessions (id) on delete set null,
  title         text not null,
  instruction   text,
  delivery_hint text,                -- ex.: "áudio de até 2 minutos"
  due_on        date,
  status        public.publish_status not null default 'draft',
  created_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index assignments_student_idx on public.assignments (student_id, due_on);

create table public.submissions (
  id           uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  student_id   uuid not null references public.students (id) on delete cascade,
  body         text,
  storage_path text,
  status       public.submission_status not null default 'sent',
  feedback     text,                 -- retorno da professora
  submitted_at timestamptz not null default now(),
  reviewed_at  timestamptz
);
create index submissions_assignment_idx on public.submissions (assignment_id);

-- ---------------------------------------------------------------------------------------------
-- consents: consentimento (LGPD). Menores de idade: registrado em nome do responsável.
-- ---------------------------------------------------------------------------------------------
create table public.consents (
  id          uuid primary key default gen_random_uuid(),
  student_id  uuid not null references public.students (id) on delete cascade,
  purpose     text not null,         -- ex.: 'tratamento_de_dados', 'gravacao_de_aulas'
  granted_by  text not null,         -- quem aceitou (o próprio aluno ou o nome do responsável)
  granted_at  timestamptz not null default now(),
  revoked_at  timestamptz
);
create index consents_student_idx on public.consents (student_id);

-- ---------------------------------------------------------------------------------------------
-- audit_events: quem fez o quê com dado de aluno (somente a professora lê; escrita por gatilho)
-- ---------------------------------------------------------------------------------------------
create table public.audit_events (
  id         bigint generated always as identity primary key,
  actor_id   uuid,
  action     text not null,          -- INSERT | UPDATE | DELETE
  entity     text not null,          -- nome da tabela
  entity_id  text,
  at         timestamptz not null default now()
);
create index audit_events_entity_idx on public.audit_events (entity, at desc);

create function public.audit_row()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  row_id text;
begin
  row_id := case when tg_op = 'DELETE' then old.id::text else new.id::text end;
  insert into public.audit_events (actor_id, action, entity, entity_id)
  values ((select auth.uid()), tg_op, tg_table_name, row_id);
  return null;
end;
$$;

create trigger students_audit after insert or update or delete on public.students
  for each row execute function public.audit_row();
create trigger teacher_notes_audit after insert or update or delete on public.teacher_notes
  for each row execute function public.audit_row();
create trigger sessions_audit after insert or update or delete on public.sessions
  for each row execute function public.audit_row();
create trigger consents_audit after insert or update or delete on public.consents
  for each row execute function public.audit_row();

-- updated_at
create trigger sessions_touch before update on public.sessions for each row execute function public.touch_updated_at();
create trigger productions_touch before update on public.productions for each row execute function public.touch_updated_at();
create trigger materials_touch before update on public.materials for each row execute function public.touch_updated_at();
create trigger assignments_touch before update on public.assignments for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------------------------
alter table public.teacher_notes enable row level security;
alter table public.sessions      enable row level security;
alter table public.productions   enable row level security;
alter table public.materials     enable row level security;
alter table public.assignments   enable row level security;
alter table public.submissions   enable row level security;
alter table public.consents      enable row level security;
alter table public.audit_events  enable row level security;

-- teacher_notes: SOMENTE a professora (o aluno nunca lê observações pedagógicas privadas)
create policy teacher_notes_teacher on public.teacher_notes for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

-- sessions
create policy sessions_teacher on public.sessions for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy sessions_student_read on public.sessions for select to authenticated
  using (student_id = public.my_student_id() and status = 'published');

-- productions: o aluno lê as suas publicadas e REGISTRA novas (nascem como publicadas: é dele)
create policy productions_teacher on public.productions for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy productions_student_read on public.productions for select to authenticated
  using (student_id = public.my_student_id() and status = 'published');
create policy productions_student_insert on public.productions for insert to authenticated
  with check (
    student_id = public.my_student_id()
    and source = 'student'
    and status = 'published'
    and session_id is null
  );

-- materials: biblioteca geral (student_id nulo) para qualquer aluno; os pessoais só do dono
create policy materials_teacher on public.materials for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy materials_student_read on public.materials for select to authenticated
  using (status = 'published' and (student_id is null or student_id = public.my_student_id()));

-- assignments
create policy assignments_teacher on public.assignments for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy assignments_student_read on public.assignments for select to authenticated
  using (student_id = public.my_student_id() and status = 'published');

-- submissions: o aluno entrega na SUA tarefa publicada e edita enquanto não houver correção
create policy submissions_teacher on public.submissions for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy submissions_student_read on public.submissions for select to authenticated
  using (student_id = public.my_student_id());
create policy submissions_student_insert on public.submissions for insert to authenticated
  with check (
    student_id = public.my_student_id()
    and status = 'sent'
    and feedback is null
    and reviewed_at is null
    and exists (
      select 1 from public.assignments a
      where a.id = assignment_id and a.student_id = public.my_student_id() and a.status = 'published'
    )
  );
create policy submissions_student_update on public.submissions for update to authenticated
  using (student_id = public.my_student_id() and reviewed_at is null)
  with check (student_id = public.my_student_id() and status = 'sent' and feedback is null and reviewed_at is null);

-- a entrega nunca muda de tarefa nem de dono (o aluno só edita o conteúdo)
create function public.submissions_keep_links()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.assignment_id <> old.assignment_id or new.student_id <> old.student_id then
    raise exception 'assignment_id e student_id de uma entrega não podem mudar';
  end if;
  return new;
end;
$$;
create trigger submissions_keep_links before update on public.submissions
  for each row execute function public.submissions_keep_links();

-- consents: a professora registra; o aluno vê os seus
create policy consents_teacher on public.consents for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy consents_student_read on public.consents for select to authenticated
  using (student_id = public.my_student_id());

-- audit_events: só leitura pela professora
create policy audit_events_teacher_read on public.audit_events for select to authenticated
  using (public.is_teacher());
