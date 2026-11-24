-- LingShip · migração 1: identidade e controle de acesso
--
-- Papéis: 'student' (aluno) e 'teacher' (professora/administradora).
-- Regra de ouro: toda tabela com dado de aluno tem RLS ligada. Esconder botão na tela não é segurança.
--
-- Decisões:
--   * `profiles` espelha `auth.users` (1 para 1) e guarda o PAPEL. Só o servidor (service role) altera papel.
--   * `students` é o CADASTRO do aluno e existe antes de ele ter conta (a base atual vem de arquivos,
--     não de cadastros no site). `students.profile_id` é preenchido quando a conta é criada.
--   * Cadastro público fica DESLIGADO no Supabase (supabase/config.toml): conta só nasce por convite.

create type public.app_role as enum ('student', 'teacher');
create type public.student_status as enum ('active', 'paused', 'ended');

-- ---------------------------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  role        public.app_role not null default 'student',
  full_name   text not null default '',
  email       text not null,
  avatar_path text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------------------------
-- students (cadastro pedagógico)
-- ---------------------------------------------------------------------------------------------
create table public.students (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid unique references public.profiles (id) on delete set null,
  full_name    text not null,
  display_name text not null,
  email        text,
  phone        text,
  status       public.student_status not null default 'active',
  goal         text,                       -- objetivo declarado (visível ao aluno)
  occupation   text,                       -- área de atuação
  is_minor     boolean not null default false,  -- menor de idade: exige responsável (LGPD)
  started_on   date,
  legacy_key   text unique,                -- chave estável da importação (ex.: "ana-silva"); evita duplicar
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- e-mail único sem diferenciar maiúsculas (vários cadastros sem e-mail são permitidos)
create unique index students_email_key on public.students (lower(email)) where email is not null;

-- ---------------------------------------------------------------------------------------------
-- funções de apoio às políticas (security definer: leem profiles/students sem recursão de RLS)
-- ---------------------------------------------------------------------------------------------
create function public.is_teacher()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'teacher');
$$;

create function public.my_student_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select s.id from public.students s where s.profile_id = (select auth.uid());
$$;

revoke all on function public.is_teacher() from public;
revoke all on function public.my_student_id() from public;
grant execute on function public.is_teacher() to authenticated;
grant execute on function public.my_student_id() to authenticated;

-- ---------------------------------------------------------------------------------------------
-- novo usuário no Auth -> cria o perfil (sempre como aluno) e vincula ao cadastro pelo e-mail
-- O papel NUNCA vem de metadados enviados pelo usuário. A professora é promovida pelo servidor
-- (scripts/bootstrap-teacher.ts), com a service role.
-- ---------------------------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  linked public.students%rowtype;
begin
  select * into linked
  from public.students s
  where s.profile_id is null and s.email is not null and lower(s.email) = lower(new.email)
  limit 1;

  insert into public.profiles (id, role, full_name, email)
  values (new.id, 'student', coalesce(linked.full_name, split_part(new.email, '@', 1)), new.email);

  if linked.id is not null then
    update public.students set profile_id = new.id where id = linked.id;
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------------------------
-- updated_at automático
-- ---------------------------------------------------------------------------------------------
create function public.touch_updated_at()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_touch before update on public.profiles for each row execute function public.touch_updated_at();
create trigger students_touch before update on public.students for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.students enable row level security;

-- profiles: cada um vê o seu; a professora vê todos. Aluno só edita nome e foto (nunca o papel).
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_teacher());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

revoke update on public.profiles from authenticated;
grant update (full_name, avatar_path) on public.profiles to authenticated;
-- a professora não precisa alterar papel pelo navegador: isso é feito no servidor

-- students: a professora gerencia tudo; o aluno só lê o próprio cadastro.
create policy students_teacher_all on public.students for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());
create policy students_select_own on public.students for select to authenticated
  using (profile_id = (select auth.uid()));
