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
