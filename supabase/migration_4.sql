-- ORDRI-BLOOM migration 4 (safe to re-run). Run in the Supabase SQL Editor.
--  * flower_attributes : Flower shape / Flower color / Arrangement choices
--  * flower_previews   : preview image per flower combination
--  * customization_options.is_in_stock : stock availability for tiers, ribbon, etc.
--  * database-level guard so out-of-stock options cannot be ordered

create table if not exists public.flower_attributes (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('shape','color','arrangement')),
  name text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  unique (kind, name)
);

create table if not exists public.flower_previews (
  id uuid primary key default gen_random_uuid(),
  shape text not null,
  color text not null default '',          -- '' = any color
  arrangement text not null default '',    -- '' = any arrangement
  image_url text not null,
  created_at timestamptz not null default now(),
  unique (shape, color, arrangement)
);

alter table public.customization_options add column if not exists is_in_stock boolean not null default true;

alter table public.flower_attributes enable row level security;
alter table public.flower_previews enable row level security;

drop policy if exists "flower attrs public read" on public.flower_attributes;
create policy "flower attrs public read" on public.flower_attributes for select to anon, authenticated using (is_active = true or public.is_admin());
drop policy if exists "flower attrs admin insert" on public.flower_attributes;
create policy "flower attrs admin insert" on public.flower_attributes for insert to authenticated with check (public.is_admin());
drop policy if exists "flower attrs admin update" on public.flower_attributes;
create policy "flower attrs admin update" on public.flower_attributes for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "flower attrs admin delete" on public.flower_attributes;
create policy "flower attrs admin delete" on public.flower_attributes for delete to authenticated using (public.is_admin());

drop policy if exists "flower previews public read" on public.flower_previews;
create policy "flower previews public read" on public.flower_previews for select to anon, authenticated using (true);
drop policy if exists "flower previews admin insert" on public.flower_previews;
create policy "flower previews admin insert" on public.flower_previews for insert to authenticated with check (public.is_admin());
drop policy if exists "flower previews admin update" on public.flower_previews;
create policy "flower previews admin update" on public.flower_previews for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "flower previews admin delete" on public.flower_previews;
create policy "flower previews admin delete" on public.flower_previews for delete to authenticated using (public.is_admin());

-- Seed the starter choices only when the table is empty.
do $$
begin
  if not exists (select 1 from public.flower_attributes) then
    insert into public.flower_attributes(kind,name,sort_order) values
     ('shape','Rose',1),('shape','Sunflower',2),('shape','Tulip',3),
     ('color','Cream',1),('color','Blush',2),('color','Terracotta',3),('color','Yellow',4),('color','White',5),('color','Mixed',6),
     ('arrangement','Center',1),('arrangement','Far left',2),('arrangement','Far right',3);
  end if;
end $$;

-- Block out-of-stock options at the database level (covers the place_order RPC).
create or replace function public.check_option_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text; v jsonb;
begin
  if new.customization_details is null or jsonb_typeof(new.customization_details) <> 'object' then
    return new;
  end if;
  for k, v in select key, value from jsonb_each(new.customization_details) loop
    if jsonb_typeof(v) = 'object' and v->>'id' is not null then
      if exists (select 1 from public.customization_options o where o.id::text = v->>'id' and o.is_in_stock = false) then
        raise exception 'Sorry, "%" is currently out of stock.', coalesce(v->>'name','an option');
      end if;
    end if;
  end loop;
  return new;
end;
$$;
drop trigger if exists order_items_stock_check on public.order_items;
create trigger order_items_stock_check before insert on public.order_items
  for each row execute procedure public.check_option_stock();
