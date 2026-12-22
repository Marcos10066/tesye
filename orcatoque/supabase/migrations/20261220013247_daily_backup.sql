create extension if not exists pg_cron;

create table if not exists private.backups (
  id         bigint generated always as identity primary key,
  taken_at   timestamptz not null default now(),
  table_name text not null,
  row_count  int not null,
  rows       jsonb not null
);
create index if not exists backups_taken_at_idx on private.backups (taken_at);
revoke all on private.backups from public, anon, authenticated;

create or replace function private.run_backup() returns void
language plpgsql security definer set search_path = '' as $$
declare
  t    text;
  v_at timestamptz := now();
  v_rows jsonb;
begin
  foreach t in array array['companies', 'items', 'quotes', 'quote_items', 'quote_events', 'usage_monthly', 'plan_interest']
  loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from public.%I x', t) into v_rows;
    insert into private.backups (taken_at, table_name, row_count, rows)
    values (v_at, t, jsonb_array_length(v_rows), v_rows);
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email, 'created_at', u.created_at)), '[]'::jsonb)
    into v_rows from auth.users u;
  insert into private.backups (taken_at, table_name, row_count, rows)
  values (v_at, 'auth.users', jsonb_array_length(v_rows), v_rows);

  delete from private.backups where taken_at < now() - interval '7 days';
end $$;

revoke all on function private.run_backup() from public, anon, authenticated;

select cron.unschedule('orcalink-daily-backup')
 where exists (select 1 from cron.job where jobname = 'orcalink-daily-backup');
select cron.schedule('orcalink-daily-backup', '0 6 * * *', 'select private.run_backup()');
