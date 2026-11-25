-- Leitor de livros: última página lida e marcadores de página, por usuário e por arquivo.
-- Cada pessoa só enxerga e altera o próprio registro. O arquivo precisa ser visível para ela
-- (o RLS de `attachments` já exige conteúdo publicado e do aluno), então não dá para guardar
-- progresso de um anexo que a pessoa não pode abrir.
create table public.reading_progress (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  attachment_id uuid not null references public.attachments (id) on delete cascade,
  last_page     integer not null default 1 check (last_page >= 1),
  total_pages   integer not null default 1 check (total_pages >= 1),
  bookmarks     integer[] not null default '{}' check (cardinality(bookmarks) <= 200),
  updated_at    timestamptz not null default now(),
  primary key (user_id, attachment_id)
);

alter table public.reading_progress enable row level security;

create policy reading_progress_owner_read on public.reading_progress for select to authenticated
  using (user_id = auth.uid());

create policy reading_progress_owner_insert on public.reading_progress for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.attachments a where a.id = attachment_id)
  );

create policy reading_progress_owner_update on public.reading_progress for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
