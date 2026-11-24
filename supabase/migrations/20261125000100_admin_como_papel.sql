-- LingShip · migração 6: administração vira PAPEL (role = 'admin'), não uma flag
--
-- Motivo: o administrador técnico é uma conta separada, sem vínculo com `students`. Misturar a
-- permissão dentro de uma conta de aluno confundia os dois mundos. Agora há três papéis claros:
-- student, teacher e admin. O admin continua sem ler tabelas de alunos (RLS): só chama as funções
-- admin_* (agregados e metadados). Quem é admin não é aluno nem professora.
--
-- Só o servidor altera `role` (a coluna não está no grant de UPDATE de `authenticated`).

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin');
$$;

create or replace function public.admin_overview()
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
        'admins', count(*) filter (where p.role = 'admin'),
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

create or replace function public.admin_users()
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

-- nenhuma conta mantém a flag antiga (inclui a do aluno-piloto, que volta a ser somente aluno)
alter table public.profiles drop column is_admin;
