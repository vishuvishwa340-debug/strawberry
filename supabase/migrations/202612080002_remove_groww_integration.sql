drop table if exists public.groww_sync_logs;
drop table if exists public.market_prices;

alter table if exists public.trades
  drop column if exists groww_trade_id,
  drop column if exists groww_order_id;

alter table if exists public.transactions
  drop column if exists groww_trade_id,
  drop column if exists groww_order_id;
