-- AI generation jobs reserve credits before provider submission and settle/refund atomically.
create table if not exists ai_job_credit_holds (
  job_id uuid primary key references gpu_render_jobs(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  credits bigint not null check(credits>0),
  allocations jsonb not null,
  status text not null default 'held' check(status in('held','settled','refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ai_job_credit_holds_user_idx on ai_job_credit_holds(user_id,created_at desc);
insert into admin_config(key,value) values('ai_task_credit_costs','{}'::jsonb) on conflict(key) do nothing;
