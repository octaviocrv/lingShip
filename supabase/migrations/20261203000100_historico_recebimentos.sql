-- Correções e estornos preservam o lançamento anterior e o instante da alteração.
create table public.payment_revisions (
  revision_id bigint generated always as identity primary key,
  student_id uuid not null,
  ref_month date not null,
  previous_amount_due numeric(10,2) not null,
  previous_amount_paid numeric(10,2),
  previous_paid_on date,
  previous_note text,
  changed_at timestamptz not null default now()
);
alter table public.payment_revisions enable row level security;
revoke all on public.payment_revisions from public,anon,authenticated;
grant select on public.payment_revisions to authenticated;
create policy payment_revisions_owner on public.payment_revisions for select to authenticated using(public.can_manage_finance());
create function public.keep_payment_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and (new.amount_due,new.amount_paid,new.paid_on,new.note) is not distinct from
                         (old.amount_due,old.amount_paid,old.paid_on,old.note) then return new; end if;
  insert into public.payment_revisions(student_id,ref_month,previous_amount_due,previous_amount_paid,previous_paid_on,previous_note)
    values(old.student_id,old.ref_month,old.amount_due,old.amount_paid,old.paid_on,old.note);
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger payments_keep_revision before update or delete on public.payments
  for each row execute function public.keep_payment_revision();

