-- Harden the deferred balance check for INSERT, UPDATE and DELETE.
create or replace function assert_credit_transaction_balanced() returns trigger language plpgsql as $$
declare
  transaction_to_check uuid;
  total bigint;
begin
  if tg_op = 'DELETE' then
    transaction_to_check := old.transaction_id;
  else
    transaction_to_check := new.transaction_id;
  end if;
  select coalesce(sum(amount),0) into total
    from credit_journal_entries where transaction_id=transaction_to_check;
  if total <> 0 then
    raise exception 'credit journal transaction % is not balanced', transaction_to_check;
  end if;
  if tg_op = 'UPDATE' and old.transaction_id is distinct from new.transaction_id then
    select coalesce(sum(amount),0) into total
      from credit_journal_entries where transaction_id=old.transaction_id;
    if total <> 0 then
      raise exception 'credit journal transaction % is not balanced', old.transaction_id;
    end if;
  end if;
  return null;
end $$;

create index if not exists user_sessions_active_idx
  on user_sessions(user_id, expires_at) where revoked_at is null;
create index if not exists projects_user_revision_idx
  on projects(user_id, id, revision) where archived_at is null;
