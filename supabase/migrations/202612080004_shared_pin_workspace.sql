drop policy if exists trades_shared_all on public.trades;
drop policy if exists trades_shared_pin_all on public.trades;

create policy trades_shared_pin_all
  on public.trades
  for all
  to authenticated
  using (auth.jwt()->>'email' = 'shared-workspace@strawberry.invalid')
  with check (auth.jwt()->>'email' = 'shared-workspace@strawberry.invalid');
