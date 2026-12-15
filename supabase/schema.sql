-- ORDRI-BLOOM database setup for Supabase (PostgreSQL)
-- Run this entire script in Supabase SQL Editor before starting the React app.
-- Safe to re-run at any time: tables, triggers, policies and seed data are all
-- idempotent, so running it again will not error and will not duplicate rows.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  mobile_number text,
  facebook_url text,
  role text not null default 'customer' check (role in ('customer','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  category text not null,
  price numeric(10,2) not null default 0 check (price >= 0),
  image_url text,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customization_options (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('Dried Flowers','Ribbon','Wrapper','Add-ons','Flower Color','Flower Category','Bouquet Style')),
  name text not null,
  description text,
  price numeric(10,2) not null default 0 check (price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.shop_settings (
  id integer primary key default 1 check (id = 1),
  shop_name text not null default 'Tagum Dried Flower',
  accepting_orders boolean not null default true,
  contact_number text,
  facebook_url text,
  address text not null default 'Quezon Street, Barangay Magugpo Poblacion, Tagum City, Davao del Norte',
  updated_at timestamptz not null default now()
);
insert into public.shop_settings(id) values (1) on conflict (id) do nothing;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete restrict,
  order_type text not null default 'special_occasion' check (order_type in ('special_occasion','wedding','custom')),
  status text not null default 'pending' check (status in ('pending','approved','disapproved','preparing','completed')),
  total_amount numeric(10,2) not null default 0 check (total_amount >= 0),
  customer_note text,
  event_details jsonb not null default '{}'::jsonb,
  fulfillment text not null default 'pickup' check (fulfillment in ('pickup','delivery')),
  delivery_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  item_name text not null,
  quantity integer not null default 1 check (quantity > 0),
  unit_price numeric(10,2) not null default 0 check (unit_price >= 0),
  line_total numeric(10,2) not null default 0 check (line_total >= 0),
  customization_details jsonb not null default '{}'::jsonb
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete cascade,
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.chatbot_faqs (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  question text not null,
  answer text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- New accounts are always customers. Promote the shop owner's account manually (README).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, mobile_number, facebook_url, role)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), new.raw_user_meta_data->>'mobile_number', new.raw_user_meta_data->>'facebook_url', 'customer')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Create an in-site notification whenever the owner changes an order decision/status.
create or replace function public.notify_order_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare msg text; title_text text;
begin
  if new.status is distinct from old.status then
    if new.status = 'approved' then title_text := 'Your order was approved'; msg := 'Your order has been approved. Please contact Tagum Dried Flower to coordinate the next steps. Contact number: ' || coalesce((select contact_number from public.shop_settings where id=1),'Not provided') || '. Facebook: ' || coalesce((select facebook_url from public.shop_settings where id=1),'Not provided') || '. Shop address: ' || coalesce((select address from public.shop_settings where id=1),'');
    elsif new.status = 'disapproved' then title_text := 'Order request update'; msg := 'Your order request was not approved. Please contact the shop if you need more information.';
    else title_text := 'Order status updated'; msg := 'Your order status is now ' || new.status || '.';
    end if;
    insert into public.notifications(user_id, order_id, title, message) values(new.customer_id,new.id,title_text,msg);
  end if;
  return new;
end;
$$;
drop trigger if exists order_status_notification on public.orders;
create trigger order_status_notification after update of status on public.orders for each row execute procedure public.notify_order_status_change();

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.customization_options enable row level security;
alter table public.shop_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.notifications enable row level security;
alter table public.chatbot_faqs enable row level security;

-- Profiles: users see/update only their own profile; admins can see all profiles.
drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin" on public.profiles for select to authenticated using (id=auth.uid() or public.is_admin());
drop policy if exists "profiles update own or admin" on public.profiles;
create policy "profiles update own or admin" on public.profiles for update to authenticated using (id=auth.uid() or public.is_admin()) with check ((id=auth.uid() and role='customer') or public.is_admin());

-- Catalog and FAQ content is public-readable; only admin can manage it.
drop policy if exists "products public read" on public.products;
create policy "products public read" on public.products for select to anon, authenticated using (true);
drop policy if exists "products admin insert" on public.products;
create policy "products admin insert" on public.products for insert to authenticated with check (public.is_admin());
drop policy if exists "products admin update" on public.products;
create policy "products admin update" on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "products admin delete" on public.products;
create policy "products admin delete" on public.products for delete to authenticated using (public.is_admin());
drop policy if exists "options public read active" on public.customization_options;
create policy "options public read active" on public.customization_options for select to anon, authenticated using (is_active=true or public.is_admin());
drop policy if exists "options admin insert" on public.customization_options;
create policy "options admin insert" on public.customization_options for insert to authenticated with check (public.is_admin());
drop policy if exists "options admin update" on public.customization_options;
create policy "options admin update" on public.customization_options for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "options admin delete" on public.customization_options;
create policy "options admin delete" on public.customization_options for delete to authenticated using (public.is_admin());
drop policy if exists "settings public read" on public.shop_settings;
create policy "settings public read" on public.shop_settings for select to anon, authenticated using (true);
drop policy if exists "settings admin update" on public.shop_settings;
create policy "settings admin update" on public.shop_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "faq public read active" on public.chatbot_faqs;
create policy "faq public read active" on public.chatbot_faqs for select to anon, authenticated using (is_active=true or public.is_admin());
drop policy if exists "faq admin insert" on public.chatbot_faqs;
create policy "faq admin insert" on public.chatbot_faqs for insert to authenticated with check (public.is_admin());
drop policy if exists "faq admin update" on public.chatbot_faqs;
create policy "faq admin update" on public.chatbot_faqs for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "faq admin delete" on public.chatbot_faqs;
create policy "faq admin delete" on public.chatbot_faqs for delete to authenticated using (public.is_admin());

-- Orders: customers can create/view their own; only admins can update/review any order.
drop policy if exists "orders customer read own or admin" on public.orders;
create policy "orders customer read own or admin" on public.orders for select to authenticated using (customer_id=auth.uid() or public.is_admin());
drop policy if exists "orders customer create when open" on public.orders;
create policy "orders customer create when open" on public.orders for insert to authenticated with check (customer_id=auth.uid() and status='pending' and exists(select 1 from public.shop_settings where id=1 and accepting_orders=true));
drop policy if exists "orders admin update" on public.orders;
create policy "orders admin update" on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "order items read own or admin" on public.order_items;
create policy "order items read own or admin" on public.order_items for select to authenticated using (exists(select 1 from public.orders o where o.id=order_id and (o.customer_id=auth.uid() or public.is_admin())));
drop policy if exists "order items insert own pending order" on public.order_items;
create policy "order items insert own pending order" on public.order_items for insert to authenticated with check (exists(select 1 from public.orders o where o.id=order_id and o.customer_id=auth.uid() and o.status='pending'));
drop policy if exists "order items admin manage" on public.order_items;
create policy "order items admin manage" on public.order_items for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "notifications read own or admin" on public.notifications;
create policy "notifications read own or admin" on public.notifications for select to authenticated using (user_id=auth.uid() or public.is_admin());
drop policy if exists "notifications update own" on public.notifications;
create policy "notifications update own" on public.notifications for update to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
drop policy if exists "notifications admin insert" on public.notifications;
create policy "notifications admin insert" on public.notifications for insert to authenticated with check (public.is_admin());

-- Bouquet photo storage bucket. Public read; admin-only upload/update/delete.
insert into storage.buckets(id,name,public) values('bouquet-images','bouquet-images',true) on conflict(id) do nothing;
drop policy if exists "bouquet images public read" on storage.objects;
create policy "bouquet images public read" on storage.objects for select to anon, authenticated using (bucket_id='bouquet-images');
drop policy if exists "bouquet images admin upload" on storage.objects;
create policy "bouquet images admin upload" on storage.objects for insert to authenticated with check (bucket_id='bouquet-images' and public.is_admin());
drop policy if exists "bouquet images admin update" on storage.objects;
create policy "bouquet images admin update" on storage.objects for update to authenticated using (bucket_id='bouquet-images' and public.is_admin()) with check (bucket_id='bouquet-images' and public.is_admin());
drop policy if exists "bouquet images admin delete" on storage.objects;
create policy "bouquet images admin delete" on storage.objects for delete to authenticated using (bucket_id='bouquet-images' and public.is_admin());

-- Starter customization prices from the proposal's example. Owner can change these later.
-- Seeded only when the table is empty, so re-running this script never duplicates rows.
do $$
begin
  if not exists (select 1 from public.customization_options) then
    insert into public.customization_options(category,name,description,price) values
     ('Dried Flowers','6 pieces – Roses','Rose shape · choose flower color and placement',300),
     ('Dried Flowers','8 pieces – Roses','Rose shape · choose flower color and placement',350),
     ('Dried Flowers','12 pieces – Roses','Rose shape · choose flower color and placement',400),
     ('Ribbon','Satin ribbon','Choose preferred color, texture and thickness',30),
     ('Wrapper','Classic wrapper','Choose plastic or newspaper style and pattern',25),
     ('Add-ons','Message card','Add a short personal note',20);
  end if;
end $$;

-- Customize-order groups: flower colors, wrapper paper colors, ribbons, add-ons,
-- flower categories (with imported fillers) and wedding bouquet styles.
-- Only the rows that are missing are inserted, so re-running never duplicates.
do $$
declare r record;
begin
  for r in
    select * from (values
      ('Flower Color','Beige','Flower color',0),
      ('Flower Color','Orange','Flower color',0),
      ('Flower Color','Green','Flower color',0),
      ('Flower Color','Blue','Flower color',0),
      ('Flower Color','Lavender','Flower color',0),
      ('Flower Color','Purple','Flower color',0),
      ('Flower Color','Red','Flower color',0),
      ('Flower Color','Yellow','Flower color',0),
      ('Flower Color','Pink','Flower color',0),
      ('Flower Color','Black','Flower color',0),
      ('Flower Color','White','Flower color',0),
      ('Wrapper','Beige','Wrapper paper color',0),
      ('Wrapper','Orange','Wrapper paper color',0),
      ('Wrapper','Green','Wrapper paper color',0),
      ('Wrapper','Blue','Wrapper paper color',0),
      ('Wrapper','Lavender','Wrapper paper color',0),
      ('Wrapper','Purple','Wrapper paper color',0),
      ('Wrapper','Red','Wrapper paper color',0),
      ('Wrapper','Yellow','Wrapper paper color',0),
      ('Wrapper','Pink','Wrapper paper color',0),
      ('Wrapper','Black','Wrapper paper color',0),
      ('Wrapper','White','Wrapper paper color',0),
      ('Ribbon','Red satin ribbon','Satin ribbon',0),
      ('Ribbon','Blue satin ribbon','Satin ribbon',0),
      ('Ribbon','Yellow satin ribbon','Satin ribbon',0),
      ('Add-ons','Bobo balloons','Choose the colors of the small balloons inside',150),
      ('Add-ons','Foil balloons w/ text message','Type your message for the foil balloon',100),
      ('Flower Category','Sola flowers','Small ₱50 · Large ₱200',50),
      ('Flower Category','Asian puny','₱150 / pcs',150),
      ('Flower Category','Cofea','₱150 / pcs',150),
      ('Flower Category','Preserved buds - blue','₱50 / pcs · any color',50),
      ('Flower Category','Preserved bloom - blue','₱100 / pcs',100),
      ('Flower Category','Posilies','₱100 / pcs',100),
      ('Flower Category','Corn husk','₱100 / pcs',100),
      ('Flower Category','Cotton balls','₱50 / 1 stem',50),
      ('Flower Category','Cotton flower','₱50 / 1 stem',50),
      ('Bouquet Style','Cascade','Cascade bouquet · starts at ₱1,300',1300),
      ('Bouquet Style','Round','Round bouquet · starts at ₱1,000',1000)
    ) as src(category,name,description,price)
  loop
    if not exists (
      select 1 from public.customization_options o
      where o.category = r.category and lower(o.name) = lower(r.name)
    ) then
      insert into public.customization_options(category,name,description,price)
      values (r.category, r.name, r.description, r.price);
    end if;
  end loop;
end $$;

-- Seeded only when the table is empty, so re-running this script never duplicates rows.
do $$
begin
  if not exists (select 1 from public.chatbot_faqs) then
    insert into public.chatbot_faqs(category,question,answer) values
     ('Product Menu','What bouquets do you offer?','We offer dried flower arrangements for special occasions and wedding bouquets. Browse the catalog to see available designs.'),
     ('Shop Availability','Are you accepting orders?','Please check the shop availability notice on the website. The status is updated by the shop owner.'),
     ('Price Range','How can I check the price?','Each bouquet displays its listed price. Customized bouquets show an estimated total based on the selected components.'),
     ('Bouquet Customization','Can I customize a bouquet?','Yes. Open your order summary and tap Customize order under the quantity of the bouquet. You can pick flower colors, wrapper paper color, ribbons and add-ons. Wedding and big bouquet orders choose their flower category (and bouquet style) instead.'),
     ('Ordering Process','How do I place an order?','Browse a bouquet, review your order summary, choose pickup or delivery, and submit it for the owner’s approval.'),
     ('Contact Information','How can I contact the shop?','After an order is approved, the website will show the shop owner’s contact details and shop address.');
  end if;
end $$;

-- ============================================================================
-- ORDRI-BLOOM migration 2 (safe to re-run)
--  * Server-side price calculation + atomic order creation (place_order RPC)
--  * Customers can no longer insert orders/items directly (prices can't be tampered with)
--  * Unavailable products are no longer readable by the public
-- ============================================================================

drop policy if exists "orders customer create when open" on public.orders;
drop policy if exists "order items insert own pending order" on public.order_items;

drop policy if exists "products public read" on public.products;
create policy "products public read" on public.products for select to anon, authenticated
  using (is_available = true or public.is_admin());

create or replace function public.place_order(
  p_items jsonb,
  p_note text default '',
  p_event_details jsonb default '{}'::jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_order_id uuid;
  v_type text := 'special_occasion';
  v_total numeric(10,2) := 0;
  v_item jsonb;
  v_kind text;
  v_qty integer;
  v_price numeric(10,2);
  v_name text;
  v_product_id uuid;
  v_details jsonb;
  v_clean jsonb;
  v_key text;
  v_opt public.customization_options%rowtype;
  v_prod public.products%rowtype;
  v_opt_count integer;
begin
  if v_uid is null then raise exception 'Please log in to place an order.'; end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'Your profile is not ready. Please contact the administrator.';
  end if;
  if not exists (select 1 from public.shop_settings where id = 1 and accepting_orders = true) then
    raise exception 'The shop is currently not accepting new orders.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your order is empty.';
  end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Too many items in one order.'; end if;
  if p_event_details is null or jsonb_typeof(p_event_details) <> 'object' or length(p_event_details::text) > 5000 then
    p_event_details := '{}'::jsonb;
  end if;

  if exists (select 1 from jsonb_array_elements(p_items) e where e->>'type' = 'wedding') then
    v_type := 'wedding';
  elsif exists (select 1 from jsonb_array_elements(p_items) e where e->>'type' = 'custom') then
    v_type := 'custom';
  end if;
  if v_type <> 'wedding' then p_event_details := '{}'::jsonb; end if;

  insert into public.orders(customer_id, order_type, status, total_amount, customer_note, event_details)
  values (v_uid, v_type, 'pending', 0, left(coalesce(p_note, ''), 1000), p_event_details)
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_kind := v_item->>'type';
    v_qty := greatest(1, least(coalesce((v_item->>'quantity')::integer, 1), 100));
    v_details := coalesce(v_item->'details', '{}'::jsonb);

    if v_kind = 'product' then
      select * into v_prod from public.products
        where id::text = v_item->>'product_id' and is_available = true;
      if not found then raise exception 'A bouquet in your order is no longer available.'; end if;
      v_name := v_prod.name;
      v_price := v_prod.price;
      v_product_id := v_prod.id;
      v_clean := jsonb_build_object('category', v_prod.category);

    elsif v_kind = 'custom' then
      if jsonb_typeof(v_details) is distinct from 'object'
         or jsonb_typeof(v_details->'flower') is distinct from 'object' then
        raise exception 'Invalid custom bouquet.';
      end if;
      v_price := 0; v_opt_count := 0; v_product_id := null;
      v_clean := jsonb_build_object('flower', jsonb_build_object(
        'shape', left(coalesce(v_details->'flower'->>'shape', ''), 40),
        'color', left(coalesce(v_details->'flower'->>'color', ''), 40),
        'placement', left(coalesce(v_details->'flower'->>'placement', ''), 40)));
      for v_key in select jsonb_object_keys(v_details) loop
        if v_key <> 'flower' then
          select * into v_opt from public.customization_options
            where id::text = v_details->v_key->>'id' and category = v_key and is_active = true;
          if not found then raise exception 'A customization option is no longer available.'; end if;
          v_price := v_price + v_opt.price;
          v_opt_count := v_opt_count + 1;
          v_clean := v_clean || jsonb_build_object(v_key,
            jsonb_build_object('id', v_opt.id, 'name', v_opt.name, 'price', v_opt.price));
        end if;
      end loop;
      if v_opt_count = 0 then raise exception 'Please choose at least one customization option.'; end if;
      v_name := 'Custom ' || coalesce(nullif(v_clean->'flower'->>'shape', ''), 'flower') || ' bouquet';

    elsif v_kind = 'wedding' then
      v_qty := 1; v_price := 0; v_product_id := null;
      v_name := 'Wedding bouquet request';
      v_clean := '{}'::jsonb;

    else
      raise exception 'Invalid item in your order.';
    end if;

    insert into public.order_items(order_id, product_id, item_name, quantity, unit_price, line_total, customization_details)
    values (v_order_id, v_product_id, v_name, v_qty, v_price, v_price * v_qty, v_clean);
    v_total := v_total + v_price * v_qty;
  end loop;

  update public.orders set total_amount = v_total where id = v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.place_order(jsonb, text, jsonb) from public;
revoke all on function public.place_order(jsonb, text, jsonb) from anon;
grant execute on function public.place_order(jsonb, text, jsonb) to authenticated;

-- ============================================================================
-- ORDRI-BLOOM migration 10 (safe to re-run)
--  * New customization groups: Flower Color / Wrapper / Ribbon / Add-ons /
--    Flower Category / Bouquet Style (admin editable from "Customization options")
--  * Seeds every group with the defaults of the proposal
--  * Hides the options that belonged to the removed "Build a bouquet" page
--  * orders.fulfillment ('pickup' | 'delivery') + orders.delivery_address
--  * place_order RPC v2: prices every customization on the server and saves
--    whether the order is for pickup or for delivery (with the address)
-- ============================================================================

-- stock flag used by the out-of-stock guard below (added by migration 4)
alter table public.customization_options add column if not exists is_in_stock boolean not null default true;

-- ---------------------------------------------------------------------------
-- 1. Allow the new option categories
-- ---------------------------------------------------------------------------
alter table public.customization_options drop constraint if exists customization_options_category_check;
alter table public.customization_options add constraint customization_options_category_check
  check (category in ('Dried Flowers','Ribbon','Wrapper','Add-ons','Flower Color','Flower Category','Bouquet Style'));

-- ---------------------------------------------------------------------------
-- 2. Pickup or delivery on every order
-- ---------------------------------------------------------------------------
alter table public.orders add column if not exists fulfillment text not null default 'pickup';
alter table public.orders drop constraint if exists orders_fulfillment_check;
alter table public.orders add constraint orders_fulfillment_check
  check (fulfillment in ('pickup','delivery'));
alter table public.orders add column if not exists delivery_address text;

-- ---------------------------------------------------------------------------
-- 3. Hide the options of the removed "Build a bouquet" page (nothing is deleted)
-- ---------------------------------------------------------------------------
update public.customization_options set is_active = false
 where category = 'Dried Flowers'
    or (category = 'Wrapper' and name = 'Classic wrapper')
    or (category = 'Ribbon'  and name = 'Satin ribbon')
    or (category = 'Add-ons' and name = 'Message card');

-- refresh the two FAQ answers that still describe the removed builder
update public.chatbot_faqs
   set answer = 'Yes. Open your order summary and tap Customize order under the quantity of the bouquet. You can pick flower colors, wrapper paper color, ribbons and add-ons. Wedding and big bouquet orders choose their flower category (and bouquet style) instead.'
 where question = 'Can I customize a bouquet?';
update public.chatbot_faqs
   set answer = 'Browse a bouquet, review your order summary, choose pickup or delivery, and submit it for the owner’s approval.'
 where question = 'How do I place an order?';

-- ---------------------------------------------------------------------------
-- 4. Seed every customization group (only the rows that are still missing)
-- ---------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select * from (values
      -- flower colors
      ('Flower Color','Beige','Flower color',0),
      ('Flower Color','Orange','Flower color',0),
      ('Flower Color','Green','Flower color',0),
      ('Flower Color','Blue','Flower color',0),
      ('Flower Color','Lavender','Flower color',0),
      ('Flower Color','Purple','Flower color',0),
      ('Flower Color','Red','Flower color',0),
      ('Flower Color','Yellow','Flower color',0),
      ('Flower Color','Pink','Flower color',0),
      ('Flower Color','Black','Flower color',0),
      ('Flower Color','White','Flower color',0),
      -- wrapper paper colors
      ('Wrapper','Beige','Wrapper paper color',0),
      ('Wrapper','Orange','Wrapper paper color',0),
      ('Wrapper','Green','Wrapper paper color',0),
      ('Wrapper','Blue','Wrapper paper color',0),
      ('Wrapper','Lavender','Wrapper paper color',0),
      ('Wrapper','Purple','Wrapper paper color',0),
      ('Wrapper','Red','Wrapper paper color',0),
      ('Wrapper','Yellow','Wrapper paper color',0),
      ('Wrapper','Pink','Wrapper paper color',0),
      ('Wrapper','Black','Wrapper paper color',0),
      ('Wrapper','White','Wrapper paper color',0),
      -- ribbons
      ('Ribbon','Red satin ribbon','Satin ribbon',0),
      ('Ribbon','Blue satin ribbon','Satin ribbon',0),
      ('Ribbon','Yellow satin ribbon','Satin ribbon',0),
      -- add-ons (prices are admin editable)
      ('Add-ons','Bobo balloons','Choose the colors of the small balloons inside',150),
      ('Add-ons','Foil balloons w/ text message','Type your message for the foil balloon',100),
      -- flower categories with imported fillers (prices are admin editable)
      ('Flower Category','Sola flowers','Small ₱50 · Large ₱200',50),
      ('Flower Category','Asian puny','₱150 / pcs',150),
      ('Flower Category','Cofea','₱150 / pcs',150),
      ('Flower Category','Preserved buds - blue','₱50 / pcs · any color',50),
      ('Flower Category','Preserved bloom - blue','₱100 / pcs',100),
      ('Flower Category','Posilies','₱100 / pcs',100),
      ('Flower Category','Corn husk','₱100 / pcs',100),
      ('Flower Category','Cotton balls','₱50 / 1 stem',50),
      ('Flower Category','Cotton flower','₱50 / 1 stem',50),
      -- wedding bouquet styles (starting prices)
      ('Bouquet Style','Cascade','Cascade bouquet · starts at ₱1,300',1300),
      ('Bouquet Style','Round','Round bouquet · starts at ₱1,000',1000)
    ) as src(category,name,description,price)
  loop
    if not exists (
      select 1 from public.customization_options o
      where o.category = r.category and lower(o.name) = lower(r.name)
    ) then
      insert into public.customization_options(category,name,description,price)
      values (r.category, r.name, r.description, r.price);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 5. Out-of-stock guard also covers the new customization lists (arrays)
-- ---------------------------------------------------------------------------
create or replace function public.check_option_stock()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text; v jsonb; e jsonb;
begin
  if new.customization_details is null or jsonb_typeof(new.customization_details) <> 'object' then
    return new;
  end if;
  for k, v in select key, value from jsonb_each(new.customization_details) loop
    if jsonb_typeof(v) = 'array' then
      for e in select value from jsonb_array_elements(v) loop
        if jsonb_typeof(e) = 'object' and e->>'id' is not null then
          if exists (select 1 from public.customization_options o where o.id::text = e->>'id' and o.is_in_stock = false) then
            raise exception 'Sorry, "%" is currently out of stock.', coalesce(e->>'name','an option');
          end if;
        end if;
      end loop;
    elsif jsonb_typeof(v) = 'object' and v->>'id' is not null then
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

-- ---------------------------------------------------------------------------
-- 6. place_order RPC v2 (replaces the 3-argument version)
-- ---------------------------------------------------------------------------
drop function if exists public.place_order(jsonb, text, jsonb);

create or replace function public.place_order(
  p_items jsonb,
  p_note text default '',
  p_event_details jsonb default '{}'::jsonb,
  p_fulfillment text default 'pickup',
  p_delivery_address text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_order_id uuid;
  v_type text := 'special_occasion';
  v_total numeric(10,2) := 0;
  v_item jsonb;
  v_kind text;
  v_qty integer;
  v_price numeric(10,2);
  v_name text;
  v_product_id uuid;
  v_details jsonb;
  v_clean jsonb;
  v_custom jsonb;
  v_colors jsonb;
  v_key text;
  v_elem jsonb;
  v_opt_qty integer;
  v_opt public.customization_options%rowtype;
  v_prod public.products%rowtype;
  v_opt_count integer;
  v_fulfillment text;
  v_address text;
begin
  if v_uid is null then raise exception 'Please log in to place an order.'; end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'Your profile is not ready. Please contact the administrator.';
  end if;
  if not exists (select 1 from public.shop_settings where id = 1 and accepting_orders = true) then
    raise exception 'The shop is currently not accepting new orders.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Your order is empty.';
  end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'Too many items in one order.'; end if;
  if p_event_details is null or jsonb_typeof(p_event_details) <> 'object' or length(p_event_details::text) > 5000 then
    p_event_details := '{}'::jsonb;
  end if;

  -- pickup or delivery (delivery always needs a real address)
  v_fulfillment := case when p_fulfillment = 'delivery' then 'delivery' else 'pickup' end;
  if v_fulfillment = 'delivery' then
    v_address := left(trim(coalesce(p_delivery_address, '')), 500);
    if length(v_address) < 10 then
      raise exception 'Please provide the complete delivery address.';
    end if;
  else
    v_address := null;
  end if;

  if exists (select 1 from jsonb_array_elements(p_items) e where e->>'type' = 'wedding') then
    v_type := 'wedding';
  elsif exists (select 1 from jsonb_array_elements(p_items) e where e->>'type' = 'custom') then
    v_type := 'custom';
  end if;
  if v_type <> 'wedding' then p_event_details := '{}'::jsonb; end if;

  insert into public.orders(customer_id, order_type, status, total_amount, customer_note, event_details, fulfillment, delivery_address)
  values (v_uid, v_type, 'pending', 0, left(coalesce(p_note, ''), 1000), p_event_details, v_fulfillment, v_address)
  returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items) loop
    v_kind := v_item->>'type';
    v_qty := greatest(1, least(coalesce((v_item->>'quantity')::integer, 1), 100));
    v_details := coalesce(v_item->'details', '{}'::jsonb);

    if v_kind = 'product' then
      select * into v_prod from public.products
        where id::text = v_item->>'product_id' and is_available = true;
      if not found then raise exception 'A bouquet in your order is no longer available.'; end if;
      v_name := v_prod.name;
      v_price := v_prod.price;
      v_product_id := v_prod.id;
      v_clean := jsonb_build_object('category', v_prod.category, 'base_price', v_prod.price);
      v_custom := null;

      -- customization choices: the price is read from the database, never from the client
      if v_details ? 'customization' and jsonb_typeof(v_details->'customization') = 'array' then
        v_opt_count := 0;
        for v_elem in select value from jsonb_array_elements(v_details->'customization') loop
          if jsonb_typeof(v_elem) <> 'object' or v_elem->>'id' is null then
            raise exception 'Invalid customization choice.';
          end if;
          select * into v_opt from public.customization_options
            where id::text = v_elem->>'id' and is_active = true;
          if not found then raise exception 'A customization option is no longer available.'; end if;
          -- flower category options are sold per stem / per piece: the quantity
          -- (default 1) is multiplied into the price, everything else is flat
          v_opt_qty := case when v_opt.category = 'Flower Category' and (v_elem->>'qty') ~ '^[0-9]{1,3}$'
                            then least((v_elem->>'qty')::integer, 99) else 1 end;
          v_opt_qty := greatest(v_opt_qty, 1);
          v_price := v_price + v_opt.price * v_opt_qty;
          v_opt_count := v_opt_count + 1;
          v_custom := coalesce(v_custom, '[]'::jsonb) || jsonb_build_array(
            jsonb_build_object('category', v_opt.category, 'id', v_opt.id, 'name', v_opt.name, 'price', v_opt.price, 'qty', v_opt_qty));
        end loop;
        if v_opt_count > 40 then raise exception 'Too many customization choices.'; end if;
        if v_custom is not null then v_clean := v_clean || jsonb_build_object('customization', v_custom); end if;
      end if;

      -- colors of the small balloons inside the bobo balloon
      if v_details ? 'boboColors' and jsonb_typeof(v_details->'boboColors') = 'array' then
        select coalesce(jsonb_agg(left(e.value #>> '{}', 30)), '[]'::jsonb) into v_colors
          from (select value from jsonb_array_elements(v_details->'boboColors') limit 20) e
         where jsonb_typeof(e.value) = 'string';
        v_clean := v_clean || jsonb_build_object('boboColors', v_colors);
      end if;

      -- text message for the foil balloon
      if v_details ? 'foilMessage' and jsonb_typeof(v_details->'foilMessage') = 'string' then
        v_clean := v_clean || jsonb_build_object('foilMessage', left(v_details->>'foilMessage', 120));
      end if;

    elsif v_kind = 'custom' then
      if jsonb_typeof(v_details) is distinct from 'object'
         or jsonb_typeof(v_details->'flower') is distinct from 'object' then
        raise exception 'Invalid custom bouquet.';
      end if;
      v_price := 0; v_opt_count := 0; v_product_id := null;
      v_clean := jsonb_build_object('flower', jsonb_build_object(
        'shape', left(coalesce(v_details->'flower'->>'shape', ''), 40),
        'color', left(coalesce(v_details->'flower'->>'color', ''), 40),
        'placement', left(coalesce(v_details->'flower'->>'placement', ''), 40)));
      for v_key in select jsonb_object_keys(v_details) loop
        if v_key <> 'flower' then
          select * into v_opt from public.customization_options
            where id::text = v_details->v_key->>'id' and category = v_key and is_active = true;
          if not found then raise exception 'A customization option is no longer available.'; end if;
          v_price := v_price + v_opt.price;
          v_opt_count := v_opt_count + 1;
          v_clean := v_clean || jsonb_build_object(v_key,
            jsonb_build_object('id', v_opt.id, 'name', v_opt.name, 'price', v_opt.price));
        end if;
      end loop;
      if v_opt_count = 0 then raise exception 'Please choose at least one customization option.'; end if;
      v_name := 'Custom ' || coalesce(nullif(v_clean->'flower'->>'shape', ''), 'flower') || ' bouquet';

    elsif v_kind = 'wedding' then
      v_qty := 1; v_price := 0; v_product_id := null;
      v_name := 'Wedding bouquet request';
      v_clean := '{}'::jsonb;

    else
      raise exception 'Invalid item in your order.';
    end if;

    insert into public.order_items(order_id, product_id, item_name, quantity, unit_price, line_total, customization_details)
    values (v_order_id, v_product_id, v_name, v_qty, v_price, v_price * v_qty, v_clean);
    v_total := v_total + v_price * v_qty;
  end loop;

  update public.orders set total_amount = v_total where id = v_order_id;
  return v_order_id;
end;
$$;

revoke all on function public.place_order(jsonb, text, jsonb, text, text) from public;
revoke all on function public.place_order(jsonb, text, jsonb, text, text) from anon;
grant execute on function public.place_order(jsonb, text, jsonb, text, text) to authenticated;
