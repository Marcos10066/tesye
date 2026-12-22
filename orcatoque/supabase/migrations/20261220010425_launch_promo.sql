create table if not exists private.app_settings (
  id         boolean primary key default true check (id),
  launch_at  timestamptz,
  promo_days int not null default 15 check (promo_days >= 0)
);
insert into private.app_settings (id) values (true) on conflict (id) do nothing;

create or replace function private.promo_until() returns timestamptz
language sql stable security definer set search_path = '' as $$
  select launch_at + make_interval(days => promo_days) from private.app_settings where id
$$;

create or replace function private.promo_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select launch_at is null or now() < launch_at + make_interval(days => promo_days)
                     from private.app_settings where id), false)
$$;

revoke all on function private.promo_until(), private.promo_active() from public, anon, authenticated;

create or replace function public.owner_send_quote(p_quote_id uuid) returns public.quotes
language plpgsql security definer set search_path = '' as $$
declare
  v_c      public.companies;
  v_q      public.quotes;
  v_used   int;
  v_number int;
begin
  select * into v_c from public.companies where owner_id = auth.uid() for update;
  if not found then raise exception 'NOT_AUTHENTICATED'; end if;

  select * into v_q from public.quotes where id = p_quote_id and company_id = v_c.id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_q.status not in ('draft', 'changes_requested') then raise exception 'INVALID_TRANSITION'; end if;
  if v_q.title = '' then raise exception 'TITLE_REQUIRED'; end if;
  if v_q.client_name = '' then raise exception 'CLIENT_NAME_REQUIRED'; end if;
  if not exists (select 1 from public.quote_items where quote_id = p_quote_id) then raise exception 'NO_ITEMS'; end if;
  if v_q.valid_until < private.app_today() then raise exception 'VALID_UNTIL_IN_PAST'; end if;

  v_number := v_q.number;
  if v_q.first_sent_at is null then
    insert into public.usage_monthly (company_id, month, quotes_sent)
    values (v_c.id, private.app_month(), 1)
    on conflict (company_id, month) do update set quotes_sent = public.usage_monthly.quotes_sent + 1
    returning quotes_sent into v_used;
    if v_c.plan = 'free' and v_used > 5 and not private.promo_active() then
      raise exception 'PLAN_LIMIT_REACHED';
    end if;
    update public.companies set next_quote_number = next_quote_number + 1
     where id = v_c.id returning next_quote_number - 1 into v_number;
  end if;

  update public.quotes set
    status = 'sent', number = v_number, version = version + 1, sent_at = now(),
    first_sent_at = coalesce(first_sent_at, now()),
    updated_at = now()
  where id = p_quote_id returning * into v_q;

  insert into public.quote_events (quote_id, company_id, type, actor, version)
  values (p_quote_id, v_c.id, 'sent', 'owner', v_q.version);
  return v_q;
end $$;

create or replace function public.owner_get_usage() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_c public.companies; v_used int; v_promo boolean := private.promo_active();
begin
  select * into v_c from public.companies where owner_id = auth.uid();
  if not found then raise exception 'NOT_AUTHENTICATED'; end if;
  select coalesce((select quotes_sent from public.usage_monthly
                    where company_id = v_c.id and month = private.app_month()), 0) into v_used;
  return jsonb_build_object('plan', v_c.plan, 'sent_this_month', v_used,
                            'limit', case when v_c.plan = 'free' and not v_promo then 5 else null end,
                            'promo', v_promo and v_c.plan = 'free',
                            'promo_until', case when v_promo then private.promo_until() end,
                            'month', private.app_month());
end $$;
