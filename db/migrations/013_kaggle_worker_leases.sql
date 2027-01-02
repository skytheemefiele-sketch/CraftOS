alter table gpu_render_jobs
  add column if not exists worker_id text,
  add column if not exists lease_expires_at timestamptz,
  add column if not exists heartbeat_at timestamptz,
  add column if not exists attempt_count integer not null default 0,
  add column if not exists max_attempts integer not null default 3;

alter table gpu_render_jobs
  drop constraint if exists gpu_render_jobs_attempt_bounds;

alter table gpu_render_jobs
  add constraint gpu_render_jobs_attempt_bounds
  check (attempt_count >= 0 and max_attempts between 1 and 10);

create index if not exists gpu_render_jobs_worker_lease_idx
  on gpu_render_jobs(lease_expires_at)
  where status = 'running';
