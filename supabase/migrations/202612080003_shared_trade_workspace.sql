drop policy if exists trades_owner_all on public.trades;
drop policy if exists trades_owner_owner_all on public.trades;
drop policy if exists trades_owner on public.trades;
drop policy if exists trades_shared_all on public.trades;

create policy trades_shared_all
  on public.trades
  for all
  to authenticated
  using (true)
  with check (true);
