insert into admin_config(key,value) values('free_daily_credit_amount','0'::jsonb) on conflict(key) do nothing;
