-- Foto de perfil. A coluna profiles.avatar_path já existe e o próprio usuário já pode alterá-la.
-- Aqui entra o bucket privado `avatars` (pasta = id do usuário). A professora lê todas.
do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('avatars', 'avatars', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do nothing;

    execute $p$
      create policy avatars_owner on storage.objects for all to authenticated
        using (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text)
        with check (bucket_id = 'avatars' and split_part(name, '/', 1) = auth.uid()::text)
    $p$;
    execute $p$
      create policy avatars_teacher_read on storage.objects for select to authenticated
        using (bucket_id = 'avatars' and public.is_teacher())
    $p$;
  end if;
end;
$$;
