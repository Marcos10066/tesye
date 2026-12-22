create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
grant usage on schema private to authenticated;

create type public.plan_tier as enum ('free', 'pro', 'team');
create type public.quote_status as enum ('draft', 'sent', 'viewed', 'approved', 'changes_requested', 'declined');
create type public.discount_type as enum ('none', 'percent', 'amount');
create type public.quote_event_type as enum
  ('created', 'sent', 'reopened', 'viewed', 'approved', 'changes_requested', 'declined', 'token_regenerated');

create or replace function private.app_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date
$$;

create or replace function private.app_month() returns date
language sql stable set search_path = '' as $$
  select date_trunc('month', now() at time zone 'America/Sao_Paulo')::date
$$;

create or replace function private.clean_line(p text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(coalesce(p, ''), '[[:cntrl:]]', '', 'g'))
$$;

create or replace function private.clean_text(p text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(coalesce(p, ''), '[\x01-\x09\x0B-\x1F\x7F]', '', 'g'))
$$;

create or replace function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

create table public.companies (
  id                     uuid primary key default gen_random_uuid(),
  owner_id               uuid not null unique references auth.users(id) on delete cascade,
  name                   text not null check (char_length(name) between 2 and 80),
  profession             text check (char_length(profession) <= 40),
  tagline                text check (char_length(tagline) <= 80),
  whatsapp               text check (whatsapp ~ '^55[0-9]{10,11}$'),
  city                   text check (char_length(city) <= 60),
  logo_path              text check (logo_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(png|jpg|webp)$'),
  brand_color            text not null default '#2563EB' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  default_validity_days  int  not null default 15 check (default_validity_days between 1 and 90),
  default_payment_terms  text check (char_length(default_payment_terms) <= 500),
  default_notes          text check (char_length(default_notes) <= 2000),
  onboarding_done        boolean not null default false,
  plan                   public.plan_tier not null default 'free',
  next_quote_number      int  not null default 1 check (next_quote_number >= 1),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);
create trigger companies_updated_at before update on public.companies
  for each row execute function private.set_updated_at();

create or replace function private.current_company_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.companies where owner_id = auth.uid()
$$;

create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_name text := left(private.clean_line(new.raw_user_meta_data->>'business_name'), 80);
begin
  if char_length(v_name) < 2 then v_name := 'Minha empresa'; end if;
  insert into public.companies (owner_id, name) values (new.id, v_name);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create table public.items (
  id                   uuid primary key default gen_random_uuid(),
  company_id           uuid not null default private.current_company_id()
                         references public.companies(id) on delete cascade,
  name                 text not null check (char_length(name) between 1 and 120),
  description          text check (char_length(description) <= 500),
  unit                 text not null default 'un' check (char_length(unit) between 1 and 12),
  default_price_cents  bigint not null default 0 check (default_price_cents between 0 and 100000000),
  is_active            boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index items_company_idx on public.items (company_id, is_active, name);
create trigger items_updated_at before update on public.items
  for each row execute function private.set_updated_at();

create table public.quotes (
  id                    uuid primary key default gen_random_uuid(),
  company_id            uuid not null references public.companies(id) on delete cascade,
  number                int,
  public_token          text not null unique
                          default encode(extensions.gen_random_bytes(16), 'hex'),
  version               int  not null default 0,
  status                public.quote_status not null default 'draft',
  title                 text not null default '' check (char_length(title) <= 120),
  client_name           text not null default '' check (char_length(client_name) <= 120),
  client_whatsapp       text check (client_whatsapp ~ '^55[0-9]{10,11}$'),
  issue_date            date not null default private.app_today(),
  valid_until           date not null,
  discount_type         public.discount_type not null default 'none',
  discount_value        bigint not null default 0 check (discount_value >= 0),
  subtotal_cents        bigint not null default 0,
  discount_cents        bigint not null default 0,
  total_cents           bigint not null default 0,
  execution_time        text check (char_length(execution_time) <= 200),
  payment_terms         text check (char_length(payment_terms) <= 500),
  notes                 text check (char_length(notes) <= 2000),
  first_sent_at         timestamptz,
  sent_at               timestamptz,
  first_viewed_at       timestamptz,
  last_viewed_at        timestamptz,
  view_count            int not null default 0,
  approved_at           timestamptz,
  approved_by_name      text check (char_length(approved_by_name) <= 120),
  changes_requested_at  timestamptz,
  client_comment        text check (char_length(client_comment) <= 1000),
  declined_at           timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint quotes_token_fmt     check (public_token ~ '^[0-9a-f]{32}$'),
  constraint quotes_number_uniq   unique (company_id, number),
  constraint quotes_validity_chk  check (valid_until >= issue_date),
  constraint quotes_percent_chk   check (discount_type <> 'percent' or discount_value <= 10000)
);
create index quotes_company_updated_idx on public.quotes (company_id, updated_at desc);
create index quotes_company_status_idx  on public.quotes (company_id, status);

create table public.quote_items (
  id                uuid primary key default gen_random_uuid(),
  quote_id          uuid not null references public.quotes(id) on delete cascade,
  company_id        uuid not null references public.companies(id) on delete cascade,
  position          smallint not null check (position between 0 and 99),
  item_id           uuid references public.items(id) on delete set null,
  name              text not null check (char_length(name) between 1 and 120),
  details           text check (char_length(details) <= 500),
  unit              text not null default 'un' check (char_length(unit) between 1 and 12),
  quantity          numeric(12,3) not null check (quantity > 0 and quantity <= 100000),
  unit_price_cents  bigint not null check (unit_price_cents between 0 and 100000000),
  line_total_cents  bigint generated always as (round(quantity * unit_price_cents)::bigint) stored,
  constraint quote_items_position_uniq unique (quote_id, position)
);
create index quote_items_company_idx on public.quote_items (company_id);

create table public.quote_events (
  id           bigint generated always as identity primary key,
  quote_id     uuid not null references public.quotes(id) on delete cascade,
  company_id   uuid not null references public.companies(id) on delete cascade,
  type         public.quote_event_type not null,
  actor        text not null check (actor in ('owner', 'client')),
  version      int,
  message      text check (char_length(message) <= 1000),
  client_name  text check (char_length(client_name) <= 120),
  created_at   timestamptz not null default now()
);
create index quote_events_quote_idx on public.quote_events (quote_id, created_at desc);

create table public.usage_monthly (
  company_id   uuid not null references public.companies(id) on delete cascade,
  month        date not null,
  quotes_sent  int  not null default 0,
  primary key (company_id, month)
);

create or replace function private.guard_usage_monotonic() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.quotes_sent < old.quotes_sent or new.month <> old.month or new.company_id <> old.company_id then
    raise exception 'USAGE_IMMUTABLE';
  end if;
  return new;
end $$;
create trigger usage_monthly_monotonic before update on public.usage_monthly
  for each row execute function private.guard_usage_monotonic();

create table public.plan_interest (
  id          bigint generated always as identity primary key,
  company_id  uuid not null default private.current_company_id()
                references public.companies(id) on delete cascade,
  plan        public.plan_tier not null check (plan <> 'free'),
  created_at  timestamptz not null default now(),
  constraint plan_interest_uniq unique (company_id, plan)
);

create or replace function private.effective_status(q public.quotes) returns text
language sql stable set search_path = '' as $$
  select case
    when q.status in ('sent', 'viewed', 'changes_requested') and q.valid_until < private.app_today()
      then 'expired'
    else q.status::text
  end
$$;

create view public.quotes_overview with (security_invoker = true) as
  select q.*,
         private.effective_status(q) as effective_status,
         (select count(*) from public.quote_items i where i.quote_id = q.id)::int as item_count
  from public.quotes q;

create or replace function private.guard_approved_quote() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'approved'
     and (to_jsonb(new) - 'public_token' - 'updated_at') is distinct from
         (to_jsonb(old) - 'public_token' - 'updated_at') then
    raise exception 'QUOTE_LOCKED';
  end if;
  return new;
end $$;
create trigger quotes_guard_approved before update on public.quotes
  for each row execute function private.guard_approved_quote();

create or replace function private.guard_approved_items() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.item_id is null
     and (to_jsonb(new) - 'item_id' - 'line_total_cents') = (to_jsonb(old) - 'item_id' - 'line_total_cents') then
    return new;
  end if;
  if exists (select 1 from public.quotes where id = new.quote_id and status = 'approved') then
    raise exception 'QUOTE_LOCKED';
  end if;
  return new;
end $$;
create trigger quote_items_guard_approved before insert or update on public.quote_items
  for each row execute function private.guard_approved_items();

alter table public.companies     enable row level security;
alter table public.items         enable row level security;
alter table public.quotes        enable row level security;
alter table public.quote_items   enable row level security;
alter table public.quote_events  enable row level security;
alter table public.usage_monthly enable row level security;
alter table public.plan_interest enable row level security;

revoke all on public.companies, public.items, public.quotes, public.quote_items, public.quote_events,
              public.usage_monthly, public.plan_interest, public.quotes_overview
  from anon, authenticated;

create policy companies_select_own on public.companies for select to authenticated
  using (owner_id = (select auth.uid()));
create policy companies_update_own on public.companies for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
grant select on public.companies to authenticated;
grant update (name, profession, tagline, whatsapp, city, logo_path, brand_color,
              default_validity_days, default_payment_terms, default_notes, onboarding_done)
  on public.companies to authenticated;

create policy items_own on public.items for all to authenticated
  using (company_id = (select private.current_company_id()))
  with check (company_id = (select private.current_company_id()));
grant select, delete on public.items to authenticated;
grant insert (name, description, unit, default_price_cents, is_active) on public.items to authenticated;
grant update (name, description, unit, default_price_cents, is_active) on public.items to authenticated;

create policy quotes_select_own on public.quotes for select to authenticated
  using (company_id = (select private.current_company_id()));
create policy quote_items_select_own on public.quote_items for select to authenticated
  using (company_id = (select private.current_company_id()));
create policy quote_events_select_own on public.quote_events for select to authenticated
  using (company_id = (select private.current_company_id()));
create policy usage_select_own on public.usage_monthly for select to authenticated
  using (company_id = (select private.current_company_id()));
grant select on public.quotes, public.quote_items, public.quote_events, public.usage_monthly,
                public.quotes_overview to authenticated;

create policy plan_interest_own on public.plan_interest for all to authenticated
  using (company_id = (select private.current_company_id()))
  with check (company_id = (select private.current_company_id()));
grant select on public.plan_interest to authenticated;
grant insert (plan) on public.plan_interest to authenticated;

create or replace function public.owner_create_quote() returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_c public.companies; v_id uuid;
begin
  select * into v_c from public.companies where owner_id = auth.uid();
  if not found then raise exception 'NOT_AUTHENTICATED'; end if;
  insert into public.quotes (company_id, valid_until, payment_terms, notes)
  values (v_c.id, private.app_today() + v_c.default_validity_days, v_c.default_payment_terms, v_c.default_notes)
  returning id into v_id;
  insert into public.quote_events (quote_id, company_id, type, actor) values (v_id, v_c.id, 'created', 'owner');
  return v_id;
end $$;

create or replace function public.owner_save_quote(p_quote_id uuid, p_data jsonb) returns public.quotes
language plpgsql security definer set search_path = '' as $$
declare
  v_cid      uuid := private.current_company_id();
  v_q        public.quotes;
  v_items    jsonb := coalesce(p_data->'items', '[]'::jsonb);
  v_type     public.discount_type := coalesce(nullif(p_data->>'discount_type', ''), 'none')::public.discount_type;
  v_value    bigint;
  v_subtotal bigint;
  v_discount bigint;
begin
  if v_cid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_q from public.quotes where id = p_quote_id and company_id = v_cid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_q.status not in ('draft', 'changes_requested') then raise exception 'NOT_EDITABLE'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'VALIDATION_ERROR'; end if;
  if jsonb_typeof(v_items) <> 'array' then raise exception 'VALIDATION_ERROR' using detail = 'items'; end if;
  if jsonb_array_length(v_items) > 100 then raise exception 'VALIDATION_ERROR' using detail = 'items'; end if;

  v_value := case when v_type = 'none' then 0 else coalesce((p_data->>'discount_value')::bigint, 0) end;
  if v_value < 0 or (v_type = 'percent' and v_value > 10000) then
    raise exception 'VALIDATION_ERROR' using detail = 'discount';
  end if;

  delete from public.quote_items where quote_id = p_quote_id;
  insert into public.quote_items (quote_id, company_id, position, item_id, name, details, unit, quantity, unit_price_cents)
  select p_quote_id, v_cid, (e.ord - 1)::smallint,
         (select it.id from public.items it
           where it.id = nullif(e.item->>'item_id', '')::uuid and it.company_id = v_cid),
         private.clean_line(e.item->>'name'),
         nullif(private.clean_text(e.item->>'details'), ''),
         coalesce(nullif(private.clean_line(e.item->>'unit'), ''), 'un'),
         (e.item->>'quantity')::numeric(12,3),
         (e.item->>'unit_price_cents')::bigint
  from jsonb_array_elements(v_items) with ordinality as e(item, ord);

  select coalesce(sum(line_total_cents), 0) into v_subtotal from public.quote_items where quote_id = p_quote_id;
  v_discount := case v_type
    when 'percent' then round(v_subtotal::numeric * v_value / 10000)::bigint
    when 'amount'  then least(v_value, v_subtotal)
    else 0 end;

  update public.quotes set
    title           = private.clean_line(p_data->>'title'),
    client_name     = private.clean_line(p_data->>'client_name'),
    client_whatsapp = nullif(regexp_replace(coalesce(p_data->>'client_whatsapp', ''), '[^0-9]', '', 'g'), ''),
    issue_date      = coalesce(nullif(p_data->>'issue_date', '')::date, v_q.issue_date),
    valid_until     = coalesce(nullif(p_data->>'valid_until', '')::date, v_q.valid_until),
    discount_type   = v_type,
    discount_value  = v_value,
    subtotal_cents  = v_subtotal,
    discount_cents  = v_discount,
    total_cents     = v_subtotal - v_discount,
    execution_time  = nullif(private.clean_line(p_data->>'execution_time'), ''),
    payment_terms   = nullif(private.clean_text(p_data->>'payment_terms'), ''),
    notes           = nullif(private.clean_text(p_data->>'notes'), ''),
    updated_at      = now()
  where id = p_quote_id
  returning * into v_q;
  return v_q;
end $$;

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
    if v_c.plan = 'free' and v_used > 5 then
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

create or replace function public.owner_reopen_quote(p_quote_id uuid) returns public.quotes
language plpgsql security definer set search_path = '' as $$
declare v_cid uuid := private.current_company_id(); v_q public.quotes;
begin
  if v_cid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_q from public.quotes where id = p_quote_id and company_id = v_cid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_q.status not in ('sent', 'viewed') then raise exception 'INVALID_TRANSITION'; end if;
  update public.quotes set status = 'draft', updated_at = now() where id = p_quote_id returning * into v_q;
  insert into public.quote_events (quote_id, company_id, type, actor) values (p_quote_id, v_cid, 'reopened', 'owner');
  return v_q;
end $$;

create or replace function public.owner_decline_quote(p_quote_id uuid) returns public.quotes
language plpgsql security definer set search_path = '' as $$
declare v_cid uuid := private.current_company_id(); v_q public.quotes;
begin
  if v_cid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_q from public.quotes where id = p_quote_id and company_id = v_cid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_q.first_sent_at is null or v_q.status in ('approved', 'declined') then
    raise exception 'INVALID_TRANSITION';
  end if;
  update public.quotes set status = 'declined', declined_at = now(), updated_at = now()
   where id = p_quote_id returning * into v_q;
  insert into public.quote_events (quote_id, company_id, type, actor) values (p_quote_id, v_cid, 'declined', 'owner');
  return v_q;
end $$;

create or replace function public.owner_duplicate_quote(p_quote_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_c public.companies; v_src public.quotes; v_id uuid;
begin
  select * into v_c from public.companies where owner_id = auth.uid();
  if not found then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_src from public.quotes where id = p_quote_id and company_id = v_c.id;
  if not found then raise exception 'NOT_FOUND'; end if;

  insert into public.quotes (company_id, title, client_name, client_whatsapp, valid_until,
                             discount_type, discount_value, subtotal_cents, discount_cents, total_cents,
                             execution_time, payment_terms, notes)
  values (v_c.id, v_src.title, v_src.client_name, v_src.client_whatsapp,
          private.app_today() + v_c.default_validity_days,
          v_src.discount_type, v_src.discount_value, v_src.subtotal_cents, v_src.discount_cents, v_src.total_cents,
          v_src.execution_time, v_src.payment_terms, v_src.notes)
  returning id into v_id;

  insert into public.quote_items (quote_id, company_id, position, item_id, name, details, unit, quantity, unit_price_cents)
  select v_id, v_c.id, position, item_id, name, details, unit, quantity, unit_price_cents
    from public.quote_items where quote_id = p_quote_id;

  insert into public.quote_events (quote_id, company_id, type, actor, message)
  values (v_id, v_c.id, 'created', 'owner',
          case when v_src.number is not null then 'Duplicado do orçamento Nº ' || lpad(v_src.number::text, 4, '0') end);
  return v_id;
end $$;

create or replace function public.owner_delete_quote(p_quote_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_cid uuid := private.current_company_id(); v_q public.quotes;
begin
  if v_cid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_q from public.quotes where id = p_quote_id and company_id = v_cid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_q.status <> 'draft' or v_q.first_sent_at is not null then raise exception 'NOT_DELETABLE'; end if;
  delete from public.quotes where id = p_quote_id;
end $$;

create or replace function public.owner_regenerate_quote_token(p_quote_id uuid) returns public.quotes
language plpgsql security definer set search_path = '' as $$
declare v_cid uuid := private.current_company_id(); v_q public.quotes;
begin
  if v_cid is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into v_q from public.quotes where id = p_quote_id and company_id = v_cid for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.quotes set public_token = encode(extensions.gen_random_bytes(16), 'hex')
   where id = p_quote_id returning * into v_q;
  insert into public.quote_events (quote_id, company_id, type, actor)
  values (p_quote_id, v_cid, 'token_regenerated', 'owner');
  return v_q;
end $$;

create or replace function public.owner_get_usage() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_c public.companies; v_used int;
begin
  select * into v_c from public.companies where owner_id = auth.uid();
  if not found then raise exception 'NOT_AUTHENTICATED'; end if;
  select coalesce((select quotes_sent from public.usage_monthly
                    where company_id = v_c.id and month = private.app_month()), 0) into v_used;
  return jsonb_build_object('plan', v_c.plan, 'sent_this_month', v_used,
                            'limit', case when v_c.plan = 'free' then 5 else null end,
                            'month', private.app_month());
end $$;

create or replace function public.get_public_quote(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_q public.quotes; v_c public.companies;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then return null; end if;
  select * into v_q from public.quotes where public_token = p_token;
  if not found or v_q.status in ('draft', 'declined') then return null; end if;
  select * into v_c from public.companies where id = v_q.company_id;

  return jsonb_build_object(
    'status', private.effective_status(v_q),
    'version', v_q.version,
    'show_branding', v_c.plan = 'free',
    'company', jsonb_build_object(
      'name', v_c.name, 'tagline', v_c.tagline, 'city', v_c.city, 'whatsapp', v_c.whatsapp,
      'logo_path', v_c.logo_path, 'brand_color', v_c.brand_color),
    'quote', jsonb_build_object(
      'number', v_q.number, 'title', v_q.title, 'client_name', v_q.client_name,
      'issue_date', v_q.issue_date, 'valid_until', v_q.valid_until,
      'discount_type', v_q.discount_type, 'discount_value', v_q.discount_value,
      'subtotal_cents', v_q.subtotal_cents, 'discount_cents', v_q.discount_cents, 'total_cents', v_q.total_cents,
      'execution_time', v_q.execution_time, 'payment_terms', v_q.payment_terms, 'notes', v_q.notes,
      'approved_at', v_q.approved_at, 'approved_by_name', v_q.approved_by_name,
      'changes_requested_at', v_q.changes_requested_at,
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
                 'name', i.name, 'details', i.details, 'unit', i.unit, 'quantity', i.quantity,
                 'unit_price_cents', i.unit_price_cents, 'line_total_cents', i.line_total_cents)
               order by i.position)
          from public.quote_items i where i.quote_id = v_q.id), '[]'::jsonb))
  );
end $$;

create or replace function public.mark_quote_viewed(p_token text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_q public.quotes; v_was_sent boolean;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then return; end if;
  select * into v_q from public.quotes where public_token = p_token for update;
  if not found or v_q.status not in ('sent', 'viewed', 'changes_requested') then return; end if;
  v_was_sent := private.effective_status(v_q) = 'sent';

  update public.quotes set
    view_count      = view_count + 1,
    first_viewed_at = coalesce(first_viewed_at, now()),
    last_viewed_at  = now(),
    status          = case when v_was_sent then 'viewed'::public.quote_status else status end
  where id = v_q.id;

  if v_was_sent then
    insert into public.quote_events (quote_id, company_id, type, actor, version)
    values (v_q.id, v_q.company_id, 'viewed', 'client', v_q.version);
  end if;
end $$;

create or replace function public.approve_quote(p_token text, p_client_name text, p_version int)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_q public.quotes; v_name text := private.clean_line(p_client_name); v_eff text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then raise exception 'NOT_FOUND'; end if;
  if char_length(v_name) not between 2 and 120 then raise exception 'VALIDATION_ERROR'; end if;
  if p_version is null then raise exception 'VALIDATION_ERROR'; end if;
  select * into v_q from public.quotes where public_token = p_token for update;
  if not found or v_q.status in ('draft', 'declined') then raise exception 'NOT_FOUND'; end if;
  if v_q.status = 'approved' then raise exception 'ALREADY_APPROVED'; end if;
  v_eff := private.effective_status(v_q);
  if v_eff = 'expired' then raise exception 'QUOTE_EXPIRED'; end if;
  if v_eff not in ('sent', 'viewed') then raise exception 'INVALID_TRANSITION'; end if;
  if v_q.version <> p_version then raise exception 'STALE_VERSION'; end if;

  update public.quotes set
    status = 'approved', approved_at = now(), approved_by_name = v_name,
    first_viewed_at = coalesce(first_viewed_at, now()), updated_at = now()
  where id = v_q.id;
  insert into public.quote_events (quote_id, company_id, type, actor, version, client_name)
  values (v_q.id, v_q.company_id, 'approved', 'client', v_q.version, v_name);
end $$;

create or replace function public.request_quote_changes(p_token text, p_comment text, p_version int,
                                                        p_client_name text default null)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_q       public.quotes;
  v_comment text := private.clean_text(p_comment);
  v_name    text := nullif(left(private.clean_line(p_client_name), 120), '');
  v_eff     text;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{32}$' then raise exception 'NOT_FOUND'; end if;
  if char_length(v_comment) not between 1 and 1000 then raise exception 'VALIDATION_ERROR'; end if;
  if p_version is null then raise exception 'VALIDATION_ERROR'; end if;
  select * into v_q from public.quotes where public_token = p_token for update;
  if not found or v_q.status in ('draft', 'declined') then raise exception 'NOT_FOUND'; end if;
  if v_q.status = 'approved' then raise exception 'ALREADY_APPROVED'; end if;
  v_eff := private.effective_status(v_q);
  if v_eff = 'expired' then raise exception 'QUOTE_EXPIRED'; end if;
  if v_eff not in ('sent', 'viewed') then raise exception 'INVALID_TRANSITION'; end if;
  if v_q.version <> p_version then raise exception 'STALE_VERSION'; end if;
  if (select count(*) from public.quote_events
       where quote_id = v_q.id and type = 'changes_requested'
         and created_at > now() - interval '24 hours') >= 5 then
    raise exception 'RATE_LIMITED';
  end if;

  update public.quotes set
    status = 'changes_requested', changes_requested_at = now(), client_comment = v_comment,
    first_viewed_at = coalesce(first_viewed_at, now()), updated_at = now()
  where id = v_q.id;
  insert into public.quote_events (quote_id, company_id, type, actor, version, message, client_name)
  values (v_q.id, v_q.company_id, 'changes_requested', 'client', v_q.version, v_comment, v_name);
end $$;

revoke execute on all functions in schema public  from public, anon, authenticated;
alter default privileges in schema public  revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant execute on function
  public.owner_create_quote(), public.owner_save_quote(uuid, jsonb), public.owner_send_quote(uuid),
  public.owner_reopen_quote(uuid), public.owner_decline_quote(uuid), public.owner_duplicate_quote(uuid),
  public.owner_delete_quote(uuid), public.owner_regenerate_quote_token(uuid), public.owner_get_usage()
  to authenticated;

grant execute on function
  public.get_public_quote(text), public.mark_quote_viewed(text),
  public.approve_quote(text, text, int), public.request_quote_changes(text, text, int, text)
  to anon, authenticated;

grant execute on function private.current_company_id(), private.effective_status(public.quotes),
                          private.app_today()
  to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists logos_select_own on storage.objects;
drop policy if exists logos_insert_own on storage.objects;
drop policy if exists logos_update_own on storage.objects;
drop policy if exists logos_delete_own on storage.objects;
create policy logos_select_own on storage.objects for select to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.current_company_id())::text);
create policy logos_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.current_company_id())::text);
create policy logos_update_own on storage.objects for update to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.current_company_id())::text)
  with check (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.current_company_id())::text);
create policy logos_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'logos' and (storage.foldername(name))[1] = (select private.current_company_id())::text);
