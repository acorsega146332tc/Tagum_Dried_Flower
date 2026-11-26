-- ORDRI-BLOOM migration 3 (safe to re-run). Run in the Supabase SQL Editor.
--  * Adds the 'cancelled' order status (admin can cancel orders)
--  * Customers get a notification when an order is cancelled
--  * Admin accounts can no longer create orders (enforced in the database)

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending','approved','disapproved','preparing','completed','cancelled'));

create or replace function public.notify_order_status_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare msg text; title_text text;
begin
  if new.status is distinct from old.status then
    if new.status = 'approved' then
      title_text := 'Your order was approved';
      msg := 'Your order has been approved. Please contact Tagum Dried Flower to coordinate the next steps. Contact number: ' || coalesce((select contact_number from public.shop_settings where id=1),'Not provided') || '. Facebook: ' || coalesce((select facebook_url from public.shop_settings where id=1),'Not provided') || '. Shop address: ' || coalesce((select address from public.shop_settings where id=1),'');
    elsif new.status = 'disapproved' then
      title_text := 'Order request update';
      msg := 'Your order request was not approved. Please contact the shop if you need more information.';
    elsif new.status = 'cancelled' then
      title_text := 'Your order was cancelled';
      msg := 'Your order has been cancelled by the shop. Please contact Tagum Dried Flower if you have questions.';
    else
      title_text := 'Order status updated';
      msg := 'Your order status is now ' || new.status || '.';
    end if;
    insert into public.notifications(user_id, order_id, title, message) values(new.customer_id,new.id,title_text,msg);
  end if;
  return new;
end;
$$;

create or replace function public.block_admin_orders()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_admin() then
    raise exception 'Admin accounts cannot place orders from their own shop.';
  end if;
  return new;
end;
$$;
drop trigger if exists block_admin_orders on public.orders;
create trigger block_admin_orders before insert on public.orders
  for each row execute procedure public.block_admin_orders();
