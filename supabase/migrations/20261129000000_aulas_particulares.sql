-- LingShip · migração: aulas particulares ao vivo (Google Meet, sem API)
--
-- A professora cadastra, por aluno: o link do Meet (e o endereço curto /aula/<slug>), os horários
-- fixos (quantos quiser, com dia, hora, duração e frequência) e mudanças pontuais (remarcar,
-- cancelar, aula extra). NÃO se grava cada aula futura: a agenda é calculada a partir da regra
-- + exceções, sempre no fuso America/Sao_Paulo (ver src/lib/lessons.ts).
--
-- Nada aqui mexe em `sessions`: aquela tabela é o histórico do que já aconteceu.

create type public.lesson_change_kind as enum ('cancelled', 'moved', 'extra');

-- ---------------------------------------------------------------------------------------------
-- lesson_links: o link do Meet e o endereço curto do aluno (1 por aluno)
-- ---------------------------------------------------------------------------------------------
create table public.lesson_links (
  student_id uuid primary key references public.students (id) on delete cascade,
  slug       text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 40),
  meet_url   text check (meet_url is null or meet_url ~ '^https://meet\.google\.com/[A-Za-z0-9?=&_./-]+$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- lesson_slots: horários fixos (um aluno pode ter vários por semana)
-- ---------------------------------------------------------------------------------------------
create table public.lesson_slots (
  id           uuid primary key default gen_random_uuid(),
  student_id   uuid not null references public.students (id) on delete cascade,
  weekday      smallint not null check (weekday between 0 and 6),          -- 0 = domingo ... 6 = sábado
  start_time   time not null,                                              -- hora de Brasília
  duration_min smallint not null default 60 check (duration_min between 15 and 240),
  every_weeks  smallint not null default 1 check (every_weeks between 1 and 8),
  anchor_date  date not null default ((now() at time zone 'America/Sao_Paulo')::date),  -- semana de referência (quinzenal etc.)
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);
create index lesson_slots_student_idx on public.lesson_slots (student_id);

-- ---------------------------------------------------------------------------------------------
-- lesson_changes: exceções pontuais
--   cancelled: some a aula do horário `slot_id` na data `original_date`
--   moved:     troca essa aula de dia/hora (`starts_at` é o novo início)
--   extra:     aula avulsa em `starts_at`, fora da rotina
-- ---------------------------------------------------------------------------------------------
create table public.lesson_changes (
  id            uuid primary key default gen_random_uuid(),
  student_id    uuid not null references public.students (id) on delete cascade,
  kind          public.lesson_change_kind not null,
  slot_id       uuid references public.lesson_slots (id) on delete cascade,
  original_date date,
  starts_at     timestamptz,
  duration_min  smallint check (duration_min is null or duration_min between 15 and 240),
  note          text check (note is null or char_length(note) <= 300),
  created_at    timestamptz not null default now(),
  constraint lesson_changes_shape check (
    (kind = 'cancelled' and slot_id is not null and original_date is not null and starts_at is null)
    or (kind = 'moved' and slot_id is not null and original_date is not null and starts_at is not null)
    or (kind = 'extra' and slot_id is null and original_date is null and starts_at is not null)
  )
);
create index lesson_changes_student_idx on public.lesson_changes (student_id, starts_at);
-- uma mudança por aula do horário (remarcar de novo = trocar a anterior)
create unique index lesson_changes_one_per_occurrence on public.lesson_changes (slot_id, original_date) where slot_id is not null;

-- o horário citado numa mudança precisa ser do mesmo aluno
create function public.check_lesson_change_owner() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.slot_id is not null and not exists (
    select 1 from public.lesson_slots s where s.id = new.slot_id and s.student_id = new.student_id
  ) then
    raise exception 'O horário pertence a outro aluno';
  end if;
  return new;
end $$;
create trigger lesson_changes_owner before insert or update on public.lesson_changes
  for each row execute function public.check_lesson_change_owner();

create trigger lesson_links_touch before update on public.lesson_links for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------------
-- RLS: a professora faz tudo; o aluno só LÊ as próprias aulas
-- ---------------------------------------------------------------------------------------------
alter table public.lesson_links   enable row level security;
alter table public.lesson_slots   enable row level security;
alter table public.lesson_changes enable row level security;

create policy lesson_links_teacher on public.lesson_links for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy lesson_links_student_read on public.lesson_links for select to authenticated
  using (student_id = public.my_student_id());

create policy lesson_slots_teacher on public.lesson_slots for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy lesson_slots_student_read on public.lesson_slots for select to authenticated
  using (student_id = public.my_student_id());

create policy lesson_changes_teacher on public.lesson_changes for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy lesson_changes_student_read on public.lesson_changes for select to authenticated
  using (student_id = public.my_student_id());
