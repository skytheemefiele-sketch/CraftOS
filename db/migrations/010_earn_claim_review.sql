alter table earn_claims add column if not exists reviewed_by uuid references users(id);
alter table earn_claims add column if not exists reviewed_at timestamptz;
alter table earn_claims add column if not exists review_notes text not null default '';
alter table earn_claims add column if not exists fraud_flags jsonb not null default '[]'::jsonb;
alter table earn_claims add column if not exists risk_score integer not null default 0 check(risk_score between 0 and 100);
create index if not exists earn_claims_review_queue_idx on earn_claims(status,created_at) where status='pending';
