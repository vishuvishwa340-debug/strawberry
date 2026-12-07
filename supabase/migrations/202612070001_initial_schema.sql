create extension if not exists "pgcrypto";

create type source_type as enum ('MANUAL','OCR_VERIFIED','CSV_IMPORT','EXCEL_IMPORT');
create type verification_status as enum ('PENDING','VERIFIED','CONFLICT','REJECTED');

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  base_currency text not null default 'INR',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table investments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company_name text not null,
  symbol text not null,
  exchange text not null default 'NSE',
  quantity numeric(18,6) not null check (quantity > 0),
  purchase_price numeric(18,6) not null check (purchase_price >= 0),
  purchase_date date not null,
  brokerage numeric(18,6) not null default 0,
  other_charges numeric(18,6) not null default 0,
  sector text,
  notes text,
  source_type source_type not null default 'MANUAL',
  source_record_id text,
  import_batch_id uuid,
  verification_status verification_status not null default 'VERIFIED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  exchange text not null default 'NSE',
  quantity numeric(18,6) not null default 0,
  average_buy_price numeric(18,6) not null default 0,
  invested_amount numeric(18,6) not null default 0,
  updated_at timestamptz not null default now(),
  unique(user_id, symbol, exchange)
);

create table trades (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null,
  exchange text not null default 'NSE',
  side text not null check (side in ('BUY','SELL')),
  trade_type text not null default 'Delivery',
  quantity numeric(18,6) not null check (quantity > 0),
  entry_price numeric(18,6) not null check (entry_price >= 0),
  exit_price numeric(18,6),
  entry_date timestamptz not null,
  exit_date timestamptz,
  stop_loss numeric(18,6),
  target numeric(18,6),
  brokerage numeric(18,6) not null default 0,
  stt numeric(18,6) not null default 0,
  other_charges numeric(18,6) not null default 0,
  strategy text,
  notes text,
  source_type source_type not null default 'MANUAL',
  source_record_id text,
  import_batch_id uuid,
  verification_status verification_status not null default 'VERIFIED',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  internal_id text unique,
  source_type source_type not null,
  source_record_id text,
  symbol text not null,
  exchange text not null,
  quantity numeric(18,6) not null,
  price numeric(18,6) not null,
  transaction_date timestamptz not null,
  import_batch_id uuid,
  verification_status verification_status not null default 'PENDING',
  created_at timestamptz not null default now()
);

create table screenshots (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null, category text not null default 'Other', trade_id uuid references trades(id),
  ocr_text text, extracted_data jsonb, metadata jsonb, verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table trading_targets (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, target_type text not null, period_start date not null, period_end date not null, investment_target numeric(18,6), profit_target numeric(18,6), created_at timestamptz not null default now());
create table notifications (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, title text not null, message text, read boolean not null default false, created_at timestamptz not null default now());
create table app_settings (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, key text not null, value jsonb not null default '{}', unique(user_id,key), updated_at timestamptz not null default now());
create table import_batches (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, source_type source_type not null, file_name text not null, storage_path text, status text not null default 'PENDING', total_rows integer not null default 0, imported_rows integer not null default 0, created_at timestamptz not null default now(), completed_at timestamptz);
create table import_errors (id uuid primary key default gen_random_uuid(), batch_id uuid not null references import_batches(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade, row_number integer, field_name text, error_message text not null, raw_row jsonb, created_at timestamptz not null default now());
create table audit_logs (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, entity_type text not null, entity_id uuid not null, action text not null, changes jsonb, created_at timestamptz not null default now());

alter table profiles enable row level security;
alter table investments enable row level security;
alter table holdings enable row level security;
alter table trades enable row level security;
alter table transactions enable row level security;
alter table screenshots enable row level security;
alter table trading_targets enable row level security;
alter table notifications enable row level security;
alter table app_settings enable row level security;
alter table import_batches enable row level security;
alter table import_errors enable row level security;
alter table audit_logs enable row level security;

create or replace function auth_uid() returns uuid language sql stable as $$ select auth.uid() $$;
do $$ declare t text; begin
  foreach t in array array['investments','holdings','trades','transactions','screenshots','trading_targets','notifications','app_settings','import_batches','import_errors','audit_logs'] loop
    execute format('create policy %I_owner_all on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t||'_owner', t);
  end loop;
end $$;
create policy profiles_owner_all on profiles for all using (id = auth.uid()) with check (id = auth.uid());

create index investments_user_symbol_idx on investments(user_id,symbol);
create index trades_user_date_idx on trades(user_id,entry_date);
create index transactions_user_date_idx on transactions(user_id,transaction_date);
