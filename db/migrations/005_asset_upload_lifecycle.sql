alter table assets add column if not exists upload_status text not null default 'ready' check(upload_status in('pending','ready','failed'));
create index if not exists assets_user_project_idx on assets(user_id,project_id,created_at desc);
