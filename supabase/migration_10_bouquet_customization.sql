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
          v_price := v_price + v_opt.price;
          v_opt_count := v_opt_count + 1;
          v_custom := coalesce(v_custom, '[]'::jsonb) || jsonb_build_array(
            jsonb_build_object('category', v_opt.category, 'id', v_opt.id, 'name', v_opt.name, 'price', v_opt.price));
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
