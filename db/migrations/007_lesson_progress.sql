create table if not exists lesson_progress(user_id uuid not null references users(id) on delete cascade,lesson_id uuid not null references lessons(id) on delete cascade,completed_at timestamptz,updated_at timestamptz not null default now(),primary key(user_id,lesson_id));
create index if not exists lesson_progress_user_idx on lesson_progress(user_id,completed_at desc);
