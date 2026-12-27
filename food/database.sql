-- System for All - Food prices: shared family shopping lists (27 Dec 2026).
-- Applied to the Supabase project FoodPrices (aqdqrxizybdxldihxfce) as migration "shared_shopping_lists".
-- A list is reached only by its secret id (in the shared link). Nobody can browse lists:
-- the tables have row level security and no policies; the page talks only through the functions below.
create table public.lists (
  id uuid primary key default gen_random_uuid(),
  created timestamptz not null default now(),
  touched timestamptz not null default now()
);
create table public.list_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 80),
  done boolean not null default false,
  created timestamptz not null default now()
);
create index list_items_list on public.list_items(list_id, created);
alter table public.lists enable row level security;
alter table public.list_items enable row level security;
revoke all on public.lists, public.list_items from anon, authenticated;

create function public.list_new() returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  insert into public.lists default values returning id into new_id;
  return new_id;
end $$;

create function public.list_get(p_list uuid)
returns table (id uuid, text text, done boolean, created timestamptz)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.lists l where l.id = p_list) then
    raise exception 'no such list';
  end if;
  update public.lists set touched = now() where public.lists.id = p_list and touched < now() - interval '1 hour';
  return query select i.id, i.text, i.done, i.created from public.list_items i where i.list_id = p_list order by i.created;
end $$;

create function public.list_add(p_list uuid, p_text text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t text := btrim(coalesce(p_text, '')); new_id uuid;
begin
  if t = '' or char_length(t) > 80 then raise exception 'bad text'; end if;
  if not exists (select 1 from public.lists l where l.id = p_list) then raise exception 'no such list'; end if;
  if (select count(*) from public.list_items i where i.list_id = p_list) >= 200 then raise exception 'list full'; end if;
  insert into public.list_items(list_id, text) values (p_list, t) returning id into new_id;
  update public.lists set touched = now() where public.lists.id = p_list;
  return new_id;
end $$;

create function public.list_done(p_list uuid, p_item uuid, p_done boolean) returns void
language sql security definer set search_path = '' as $$
  update public.list_items set done = p_done where id = p_item and list_id = p_list;
$$;

create function public.list_remove(p_list uuid, p_item uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.list_items where id = p_item and list_id = p_list;
$$;

create function public.list_clear(p_list uuid, p_only_done boolean) returns void
language sql security definer set search_path = '' as $$
  delete from public.list_items where list_id = p_list and (not p_only_done or done);
$$;

revoke execute on function public.list_new(), public.list_get(uuid), public.list_add(uuid, text),
  public.list_done(uuid, uuid, boolean), public.list_remove(uuid, uuid), public.list_clear(uuid, boolean) from public;
grant execute on function public.list_new(), public.list_get(uuid), public.list_add(uuid, text),
  public.list_done(uuid, uuid, boolean), public.list_remove(uuid, uuid), public.list_clear(uuid, boolean) to anon, authenticated;


-- ---- 27 Dec: prices scanned by families, shared with everyone (migration "shared_prices") ----
-- Anonymous: only shop, product, price and date are kept - nothing about who scanned it.
create table public.shared_prices (
  id uuid primary key default gen_random_uuid(),
  item_tag text check (item_tag is null or char_length(item_tag) <= 60),
  code text check (code is null or code ~ '^[0-9]{6,14}$'),
  name text check (name is null or char_length(name) <= 120),
  size text check (size is null or char_length(size) <= 40),
  price numeric(12,2) not null check (price > 0 and price < 100000),
  qty numeric(12,3) check (qty is null or (qty > 0 and qty < 1000000)),
  qty_unit text check (qty_unit is null or qty_unit in ('g','ml')),
  unit_price numeric(12,2) check (unit_price is null or (unit_price > 0 and unit_price < 1000000)),
  per text check (per is null or per in ('kg','l','piece')),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  shop text not null check (char_length(shop) between 1 and 120),
  shop_osm text check (shop_osm is null or char_length(shop_osm) <= 40),
  lat double precision not null check (lat between -90 and 90),
  lon double precision not null check (lon between -180 and 180),
  country text check (country is null or country ~ '^[A-Z]{2}$'),
  offer boolean not null default false,
  created timestamptz not null default now()
);
create index shared_prices_place on public.shared_prices(lat, lon, created);
create index shared_prices_item on public.shared_prices(item_tag, created);
alter table public.shared_prices enable row level security;
revoke all on public.shared_prices from anon, authenticated;

create function public.price_add(p_item_tag text, p_code text, p_name text, p_size text, p_price numeric, p_qty numeric,
  p_qty_unit text, p_unit_price numeric, p_per text, p_currency text, p_shop text, p_shop_osm text,
  p_lat double precision, p_lon double precision, p_country text, p_offer boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if (select count(*) from public.shared_prices where created > now() - interval '10 minutes') >= 600 then
    raise exception 'busy, try again soon';
  end if;
  insert into public.shared_prices(item_tag, code, name, size, price, qty, qty_unit, unit_price, per, currency, shop,
    shop_osm, lat, lon, country, offer)
  values (nullif(btrim(p_item_tag), ''), nullif(btrim(p_code), ''), nullif(btrim(p_name), ''), nullif(btrim(p_size), ''),
    p_price, p_qty, p_qty_unit, p_unit_price, p_per, upper(p_currency), btrim(p_shop), p_shop_osm, p_lat, p_lon,
    upper(nullif(p_country, '')), coalesce(p_offer, false))
  returning id into new_id;
  return new_id;
end $$;

create function public.price_near(p_lat double precision, p_lon double precision, p_km double precision,
  p_item_tag text, p_codes text[])
returns table (id uuid, item_tag text, code text, name text, size text, price numeric, qty numeric, qty_unit text,
  unit_price numeric, per text, currency text, shop text, shop_osm text, lat double precision, lon double precision,
  offer boolean, created timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.item_tag, s.code, s.name, s.size, s.price, s.qty, s.qty_unit, s.unit_price, s.per, s.currency, s.shop,
         s.shop_osm, s.lat, s.lon, s.offer, s.created
  from public.shared_prices s
  where s.created > now() - interval '180 days'
    and s.lat between p_lat - least(p_km, 50) / 111.0 and p_lat + least(p_km, 50) / 111.0
    and s.lon between p_lon - least(p_km, 50) / (111.0 * greatest(cos(radians(p_lat)), 0.05))
                  and p_lon + least(p_km, 50) / (111.0 * greatest(cos(radians(p_lat)), 0.05))
    and ((p_item_tag is not null and s.item_tag = p_item_tag) or (p_codes is not null and s.code = any(p_codes)))
  order by s.created desc
  limit 300;
$$;

revoke execute on function public.price_add(text, text, text, text, numeric, numeric, text, numeric, text, text, text, text,
  double precision, double precision, text, boolean), public.price_near(double precision, double precision, double precision, text, text[]) from public;
grant execute on function public.price_add(text, text, text, text, numeric, numeric, text, numeric, text, text, text, text,
  double precision, double precision, text, boolean), public.price_near(double precision, double precision, double precision, text, text[]) to anon, authenticated;

-- ---- 27 Dec: offers (migration "shared_prices_offers") ----
-- price = what you pay now (the offer price each when there is an offer); regular_price = the normal price next to it.
alter table public.shared_prices add column regular_price numeric(12,2) check (regular_price is null or (regular_price > 0 and regular_price < 100000));
alter table public.shared_prices add column offer_text text check (offer_text is null or char_length(offer_text) <= 60);
-- price_add gets two more arguments (p_regular_price numeric, p_offer_text text) and price_near returns
-- regular_price and offer_text too: drop both functions above and create them again with these columns
-- (exact text: Supabase -> FoodPrices -> Database -> Migrations -> shared_prices_offers).
