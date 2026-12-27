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
