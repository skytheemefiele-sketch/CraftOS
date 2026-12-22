create table if not exists credit_journal_accounts(
 id text primary key,
 user_id uuid references users(id) on delete cascade,
 bucket text not null check(bucket in('free_daily','promo','base','system')),
 created_at timestamptz not null default now()
);
create table if not exists credit_journal_transactions(
 id uuid primary key default gen_random_uuid(),
 reference text not null unique,
 event_type text not null,
 description text not null default '',
 created_at timestamptz not null default now()
);
create table if not exists credit_journal_entries(
 id uuid primary key default gen_random_uuid(),
 transaction_id uuid not null references credit_journal_transactions(id) on delete cascade,
 account_id text not null references credit_journal_accounts(id),
 amount bigint not null check(amount<>0),
 created_at timestamptz not null default now()
);
create index if not exists credit_journal_entries_account_idx on credit_journal_entries(account_id,created_at);
create or replace function assert_credit_transaction_balanced() returns trigger language plpgsql as $$
declare total bigint;
begin
 select coalesce(sum(amount),0) into total from credit_journal_entries where transaction_id=new.transaction_id;
 if total<>0 then raise exception 'credit journal transaction is not balanced'; end if;
 return null;
end $$;
drop trigger if exists credit_journal_balanced on credit_journal_entries;
create constraint trigger credit_journal_balanced after insert or update or delete on credit_journal_entries
 deferrable initially deferred for each row execute function assert_credit_transaction_balanced();

create or replace function enforce_user_storage_quota() returns trigger language plpgsql as $$
declare used_bytes bigint; quota_bytes bigint;
begin
 select coalesce(sum(size_bytes),0) into used_bytes from assets where user_id=new.user_id and id is distinct from new.id;
 select coalesce((value#>>'{}')::bigint,52428800) into quota_bytes from admin_config where key='free_storage_limit_bytes';
 quota_bytes:=coalesce(quota_bytes,52428800);
 if used_bytes+new.size_bytes>quota_bytes then raise exception 'user_storage_quota_exceeded'; end if;
 return new;
end $$;
drop trigger if exists assets_storage_quota on assets;
create trigger assets_storage_quota before insert or update of size_bytes,user_id on assets
 for each row execute function enforce_user_storage_quota();

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at=now(); return new; end $$;
drop trigger if exists users_touch_updated_at on users;
create trigger users_touch_updated_at before update on users for each row execute function touch_updated_at();
drop trigger if exists projects_touch_updated_at on projects;
create trigger projects_touch_updated_at before update on projects for each row execute function touch_updated_at();
drop trigger if exists payment_transactions_touch_updated_at on payment_transactions;
create trigger payment_transactions_touch_updated_at before update on payment_transactions for each row execute function touch_updated_at();
