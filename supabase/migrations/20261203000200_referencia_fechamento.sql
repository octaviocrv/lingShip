-- Total anotado no documento de origem. Não participa das somas de pagamentos.
create table public.finance_source_totals (
  ref_month date primary key check(extract(day from ref_month)=1),
  written_total numeric(10,2) not null check(written_total>=0)
);
alter table public.finance_source_totals enable row level security;
revoke all on public.finance_source_totals from public,anon,authenticated;
grant select on public.finance_source_totals to authenticated;
create policy source_totals_owner on public.finance_source_totals for select to authenticated using(public.can_manage_finance());

