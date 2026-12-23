create table if not exists gpu_render_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  project_id uuid not null references projects(id) on delete cascade,
  request_key text,
  status text not null default 'queued' check(status in('queued','submitted','running','succeeded','failed','cancelled')),
  provider_job_id text,
  output_url text,
  error_message text not null default '',
  progress integer not null default 0 check(progress between 0 and 100),
  estimated_cost numeric(14,4) not null default 0,
  actual_cost numeric(14,4) not null default 0,
  request_payload jsonb not null default '{}'::jsonb,
  provider_payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz
);
create unique index if not exists gpu_render_jobs_request_unique on gpu_render_jobs(user_id,request_key) where request_key is not null;
create index if not exists gpu_render_jobs_queue_idx on gpu_render_jobs(status,created_at) where status in('queued','submitted','running');
create index if not exists gpu_render_jobs_user_idx on gpu_render_jobs(user_id,created_at desc);
