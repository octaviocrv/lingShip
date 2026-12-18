-- Histórico de transcrições: gravado pelo banco, nunca pelo navegador.
alter table public.students add column current_focus text;
create table public.production_history (
  id uuid primary key default gen_random_uuid(),
  production_id uuid not null references public.productions(id) on delete restrict,
  student_id uuid not null references public.students(id) on delete restrict,
  content text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  changed_at timestamptz not null default now()
);
alter table public.production_history enable row level security;
create policy production_history_teacher_read on public.production_history for select to authenticated using (public.is_teacher());
create function public.keep_production_history() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.content is distinct from new.content then
    insert into public.production_history(production_id, student_id, content, changed_by)
    values (old.id, old.student_id, old.content, auth.uid());
  end if;
  return new;
end $$;
create trigger productions_keep_history before update on public.productions for each row execute function public.keep_production_history();

-- Exclusão do original não deve apagar correções em cascata.
alter table public.productions drop constraint productions_revision_of_fkey;
alter table public.productions add constraint productions_revision_of_fkey foreign key (revision_of) references public.productions(id) on delete restrict;

-- Todas as referências entre registros individuais precisam pertencer ao mesmo aluno.
create function public.check_pedagogical_owner() returns trigger language plpgsql set search_path = '' as $$
declare row_data jsonb := to_jsonb(new); target uuid; owner_id uuid; col text; target_table text;
begin
  foreach col in array array['session_id','revision_of','reference_id','production_id','media_id'] loop
    target := nullif(row_data->>col,'')::uuid;
    if target is not null then
      target_table := case col when 'session_id' then 'sessions' when 'revision_of' then 'productions' when 'reference_id' then 'study_references' when 'production_id' then 'productions' when 'media_id' then 'student_media' end;
      execute format('select student_id from public.%I where id = $1',target_table) into owner_id using target;
      if owner_id is distinct from (row_data->>'student_id')::uuid then
        raise exception 'Registro relacionado pertence a outro aluno';
      end if;
    end if;
  end loop;
  if tg_table_name = 'productions' and row_data->>'revision_of' is not null then
    if exists(select 1 from public.productions p where p.id = (row_data->>'revision_of')::uuid and p.revision_of is not null) then
      raise exception 'Vincule a correção à produção original';
    end if;
  end if;
  return new;
end $$;
create trigger productions_owner before insert or update on public.productions for each row execute function public.check_pedagogical_owner();
create trigger media_owner before insert or update on public.student_media for each row execute function public.check_pedagogical_owner();
create trigger milestones_owner before insert or update on public.learning_milestones for each row execute function public.check_pedagogical_owner();
create trigger materials_owner before insert or update on public.materials for each row execute function public.check_pedagogical_owner();
create trigger assignments_owner before insert or update on public.assignments for each row execute function public.check_pedagogical_owner();

-- Os FKs de session_id existentes usam SET NULL; a transação mantém tudo ou falha inteira.
create function public.delete_student_session(p_student uuid, p_session uuid) returns void language plpgsql set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Acesso restrito à professora'; end if;
  delete from public.sessions where id = p_session and student_id = p_student;
  if not found then raise exception 'Encontro não encontrado'; end if;
end $$;
revoke all on function public.delete_student_session(uuid,uuid) from public;
grant execute on function public.delete_student_session(uuid,uuid) to authenticated;

-- Exclusão definitiva é uma ação explícita e transacional, incluindo histórico do item.
create function public.delete_student_production(p_student uuid, p_production uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_teacher() then raise exception 'Acesso restrito à professora'; end if;
  if exists(select 1 from public.productions where revision_of = p_production) then
    raise exception 'Exclua as versões corrigidas separadamente antes do original';
  end if;
  delete from public.production_history where production_id = p_production and student_id = p_student;
  delete from public.productions where id = p_production and student_id = p_student;
  if not found then raise exception 'Produção não encontrada'; end if;
end $$;
-- Somente a função pode apagar histórico, após conferir a professora e o aluno proprietário.
revoke all on function public.delete_student_production(uuid,uuid) from public;
grant execute on function public.delete_student_production(uuid,uuid) to authenticated;
