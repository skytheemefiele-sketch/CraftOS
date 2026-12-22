alter table payment_transactions add column if not exists credit_amount bigint not null default 0 check(credit_amount>=0);
create table if not exists credit_packs(
 id text primary key,
 name text not null,
 amount_minor bigint not null check(amount_minor>0),
 credits bigint not null check(credits>0),
 currency text not null default 'NGN',
 enabled boolean not null default false,
 sort_order integer not null default 0,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists credit_packs_enabled_idx on credit_packs(enabled,sort_order);
drop trigger if exists credit_packs_touch_updated_at on credit_packs;
create trigger credit_packs_touch_updated_at before update on credit_packs for each row execute function touch_updated_at();
