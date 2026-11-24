-- LingShip · migração 4: área administrativa (métricas e operação)
--
-- Permissão ADICIONAL, não um papel novo: `profiles.is_admin`. Quem é admin continua sendo
-- 'student' ou 'teacher' no resto do sistema (o RLS de alunos não muda). Assim o Octávio pode
-- ser aluno de teste e administrador técnico na mesma conta.
--
-- Princípio dos documentos do projeto: "medir o percurso sem vigiar o aluno". O admin NÃO ganha
-- leitura das tabelas: ele consulta FUNÇÕES que devolvem agregados e metadados (contagens, datas,
-- status). Conteúdo de produções, anotações privadas e resumos nunca saem por aqui.
--
-- Só o servidor altera is_admin (a coluna não está no grant de UPDATE de `authenticated`).

alter table public.profiles add column is_admin boolean not null default false;

create function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin);
$$;

create function public.assert_admin()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'acesso restrito à administração' using errcode = '42501';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Visão geral
-- ---------------------------------------------------------------------------------------------
create function public.admin_overview()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  today date := current_date;
begin
  perform public.assert_admin();

  return jsonb_build_object(
    'generated_at', now(),
    'students', (
      select jsonb_build_object(
        'total', count(*),
        'active', count(*) filter (where status = 'active'),
        'paused', count(*) filter (where status = 'paused'),
        'ended', count(*) filter (where status = 'ended'),
        'minors', count(*) filter (where is_minor),
        'with_account', count(*) filter (where profile_id is not null),
        'without_email', count(*) filter (where email is null),
        'without_surname', count(*) filter (where position(' ' in btrim(full_name)) = 0),
        'without_goal', count(*) filter (where goal is null)
      ) from public.students
    ),
    'students_stale', (
      select count(*) from public.students s
      where s.status = 'active'
        and not exists (select 1 from public.sessions x where x.student_id = s.id and x.held_on >= today - 30)
    ),
    'sessions', (
      select jsonb_build_object(
        'total', count(*),
        'published', count(*) filter (where status = 'published'),
        'draft', count(*) filter (where status = 'draft'),
        'last_30d', count(*) filter (where held_on >= today - 30),
        'last_90d', count(*) filter (where held_on >= today - 90),
        'first_on', min(held_on),
        'last_on', max(held_on)
      ) from public.sessions
    ),
    'productions', (
      select jsonb_build_object(
        'total', count(*),
        'published', count(*) filter (where status = 'published'),
        'draft', count(*) filter (where status = 'draft'),
        'with_session', count(*) filter (where session_id is not null),
        'undated', count(*) filter (where occurred_on is null),
        'last_30d', count(*) filter (where occurred_on >= today - 30),
        'by_student', count(*) filter (where source = 'student'),
        'words', coalesce(sum(array_length(regexp_split_to_array(btrim(content), '\s+'), 1)), 0)
      ) from public.productions
    ),
    'productions_by_kind', (
      select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb)
      from (select kind, count(*) as n from public.productions group by kind) x
    ),
    'productions_by_source', (
      select coalesce(jsonb_object_agg(source, n), '{}'::jsonb)
      from (select source, count(*) as n from public.productions group by source) x
    ),
    'consents', jsonb_build_object(
      'granted', (select count(*) from public.consents where revoked_at is null),
      'minors_without', (
        select count(*) from public.students s
        where s.is_minor and not exists (
          select 1 from public.consents c
          where c.student_id = s.id and c.revoked_at is null and c.purpose = 'tratamento_de_dados'
        )
      )
    ),
    'assignments', jsonb_build_object(
      'total', (select count(*) from public.assignments),
      'published', (select count(*) from public.assignments where status = 'published')
    ),
    'submissions', jsonb_build_object(
      'total', (select count(*) from public.submissions),
      'reviewed', (select count(*) from public.submissions where reviewed_at is not null),
      'pending', (select count(*) from public.submissions where reviewed_at is null)
    ),
    'materials', jsonb_build_object(
      'total', (select count(*) from public.materials),
      'published', (select count(*) from public.materials where status = 'published')
    ),
    'users', (
      select jsonb_build_object(
        'total', count(*),
        'teachers', count(*) filter (where p.role = 'teacher'),
        'students', count(*) filter (where p.role = 'student'),
        'admins', count(*) filter (where p.is_admin),
        'signed_in_7d', count(*) filter (where u.last_sign_in_at >= now() - interval '7 days'),
        'signed_in_30d', count(*) filter (where u.last_sign_in_at >= now() - interval '30 days'),
        'never_signed_in', count(*) filter (where u.last_sign_in_at is null)
      )
      from public.profiles p join auth.users u on u.id = p.id
    ),
    'audit', jsonb_build_object(
      'total', (select count(*) from public.audit_events),
      'last_7d', (select count(*) from public.audit_events where at >= now() - interval '7 days')
    ),
    'monthly', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'month', to_char(g, 'YYYY-MM'),
        'sessions', (select count(*) from public.sessions x where date_trunc('month', x.held_on::timestamp) = g),
        'productions', (select count(*) from public.productions x where date_trunc('month', x.occurred_on::timestamp) = g)
      ) order by g), '[]'::jsonb)
      from generate_series(date_trunc('month', today::timestamp) - interval '11 months', date_trunc('month', today::timestamp), interval '1 month') g
    )
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Alunos: metadados e contagens (NUNCA o conteúdo das produções nem as anotações)
-- ---------------------------------------------------------------------------------------------
create function public.admin_students(p_id uuid default null)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  today date := current_date;
begin
  perform public.assert_admin();

  return (
    select coalesce(jsonb_agg(row order by row->>'full_name'), '[]'::jsonb)
    from (
      select jsonb_build_object(
        'id', s.id,
        'full_name', s.full_name,
        'email', s.email,
        'status', s.status,
        'is_minor', s.is_minor,
        'started_on', s.started_on,
        'has_account', s.profile_id is not null,
        'account_created_at', u.created_at,
        'last_sign_in_at', u.last_sign_in_at,
        'has_goal', s.goal is not null,
        'has_occupation', s.occupation is not null,
        'has_surname', position(' ' in btrim(s.full_name)) > 0,
        'has_consent', exists (
          select 1 from public.consents c where c.student_id = s.id and c.revoked_at is null and c.purpose = 'tratamento_de_dados'
        ),
        'notes', (select count(*) from public.teacher_notes n where n.student_id = s.id),
        'sessions', (select count(*) from public.sessions x where x.student_id = s.id),
        'sessions_30d', (select count(*) from public.sessions x where x.student_id = s.id and x.held_on >= today - 30),
        'sessions_published', (select count(*) from public.sessions x where x.student_id = s.id and x.status = 'published'),
        'last_session_on', (select max(x.held_on) from public.sessions x where x.student_id = s.id),
        'productions', (select count(*) from public.productions x where x.student_id = s.id),
        'productions_published', (select count(*) from public.productions x where x.student_id = s.id and x.status = 'published'),
        'productions_by_student', (select count(*) from public.productions x where x.student_id = s.id and x.source = 'student'),
        'last_production_on', (select max(x.occurred_on) from public.productions x where x.student_id = s.id),
        'words', (
          select coalesce(sum(array_length(regexp_split_to_array(btrim(x.content), '\s+'), 1)), 0)
          from public.productions x where x.student_id = s.id
        ),
        'by_kind', (
          select coalesce(jsonb_object_agg(kind, n), '{}'::jsonb)
          from (select kind, count(*) as n from public.productions x where x.student_id = s.id group by kind) k
        ),
        'monthly', (
          select jsonb_agg(jsonb_build_object(
            'month', to_char(g, 'YYYY-MM'),
            'sessions', (select count(*) from public.sessions x where x.student_id = s.id and date_trunc('month', x.held_on::timestamp) = g),
            'productions', (select count(*) from public.productions x where x.student_id = s.id and date_trunc('month', x.occurred_on::timestamp) = g)
          ) order by g)
          from generate_series(date_trunc('month', today::timestamp) - interval '11 months', date_trunc('month', today::timestamp), interval '1 month') g
        )
      ) as row
      from public.students s
      left join auth.users u on u.id = s.profile_id
      where p_id is null or s.id = p_id
    ) t
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Contas e acessos
-- ---------------------------------------------------------------------------------------------
create function public.admin_users()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_admin();

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id,
      'email', p.email,
      'full_name', p.full_name,
      'role', p.role,
      'is_admin', p.is_admin,
      'created_at', u.created_at,
      'last_sign_in_at', u.last_sign_in_at,
      'email_confirmed', u.email_confirmed_at is not null,
      'student_id', s.id,
      'student_name', s.full_name
    ) order by p.created_at), '[]'::jsonb)
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.students s on s.profile_id = p.id
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Atividade recente (auditoria de alterações em dados de alunos)
-- ---------------------------------------------------------------------------------------------
create function public.admin_audit(p_limit integer default 100)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.assert_admin();

  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', e.id,
      'at', e.at,
      'action', e.action,
      'entity', e.entity,
      'actor_name', coalesce(a.full_name, 'Sistema / importação'),
      'actor_email', a.email,
      'student_name', coalesce(st.full_name, st2.full_name)
    ) order by e.at desc, e.id desc), '[]'::jsonb)
    from (select * from public.audit_events order by at desc, id desc limit greatest(1, least(coalesce(p_limit, 100), 500))) e
    left join public.profiles a on a.id = e.actor_id
    left join public.students st on e.entity = 'students' and st.id::text = e.entity_id
    left join public.sessions se on e.entity = 'sessions' and se.id::text = e.entity_id
    left join public.students st2 on st2.id = se.student_id
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Segurança e operação
-- ---------------------------------------------------------------------------------------------
create function public.admin_security()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  migrations jsonb := '[]'::jsonb;
begin
  perform public.assert_admin();

  if to_regclass('supabase_migrations.schema_migrations') is not null then
    execute 'select coalesce(jsonb_agg(version order by version), ''[]''::jsonb) from supabase_migrations.schema_migrations'
      into migrations;
  end if;

  return jsonb_build_object(
    'tables', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'name', c.relname,
        'rls', c.relrowsecurity,
        'policies', (select count(*) from pg_policy p where p.polrelid = c.oid),
        'open_policies', (
          select count(*) from pg_policy p
          where p.polrelid = c.oid
            and (p.polroles @> array[0::oid] or p.polroles @> array[(select oid from pg_roles where rolname = 'anon')])
        )
      ) order by c.relname), '[]'::jsonb)
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
    ),
    'migrations', migrations
  );
end;
$$;

-- só quem está logado chama; o próprio corpo confere is_admin()
do $$
declare
  fn text;
begin
  foreach fn in array array[
    'is_admin()', 'assert_admin()', 'admin_overview()', 'admin_students(uuid)',
    'admin_users()', 'admin_audit(integer)', 'admin_security()'
  ] loop
    execute format('revoke all on function public.%s from public', fn);
    execute format('revoke all on function public.%s from anon', fn);
    execute format('grant execute on function public.%s to authenticated', fn);
  end loop;
end $$;
