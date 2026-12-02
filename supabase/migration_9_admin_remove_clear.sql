-- ORDRI-BLOOM migration 9 (safe to re-run). Run in the Supabase SQL Editor.
--  * admin_delete_customer(p_customer): removes a customer account and everything tied to it
--  * admin_clear_pending_orders(): deletes every order whose status is 'pending'
-- Both functions only work for admin accounts.

create or replace function public.admin_delete_customer(p_customer uuid)
returns void
language plpgsql security definer set search_path = public as $$
declare v_role text;
begin
  if not public.is_admin() then
    raise exception 'Only the shop owner can remove customers.';
  end if;
  if p_customer = auth.uid() then
    raise exception 'You cannot remove your own account.';
  end if;
  select role into v_role from public.profiles where id = p_customer;
  if v_role is null then raise exception 'Customer not found.'; end if;
  if v_role = 'admin' then raise exception 'Admin accounts cannot be removed here.'; end if;

  -- chat history (only if the chat tables exist)
  if to_regclass('public.chat_threads') is not null and to_regclass('public.chat_messages') is not null then
    delete from public.chat_messages where thread_id in (select id from public.chat_threads where customer_id = p_customer);
    delete from public.chat_threads where customer_id = p_customer;
  end if;

  -- orders (order_items and notifications tied to the order are removed by cascade)
  delete from public.orders where customer_id = p_customer;

  -- the login itself (profile and remaining notifications cascade from auth.users)
  delete from auth.users where id = p_customer;
end;
$$;

create or replace function public.admin_clear_pending_orders()
returns integer
language plpgsql security definer set search_path = public as $$
declare v_count integer;
begin
  if not public.is_admin() then
    raise exception 'Only the shop owner can clear orders.';
  end if;

  if to_regclass('public.chat_messages') is not null then
    update public.chat_messages set order_id = null
      where order_id in (select id from public.orders where status = 'pending');
  end if;

  with d as (delete from public.orders where status = 'pending' returning 1)
  select count(*) into v_count from d;

  return v_count;
end;
$$;

revoke all on function public.admin_delete_customer(uuid) from public;
revoke all on function public.admin_delete_customer(uuid) from anon;
grant execute on function public.admin_delete_customer(uuid) to authenticated;

revoke all on function public.admin_clear_pending_orders() from public;
revoke all on function public.admin_clear_pending_orders() from anon;
grant execute on function public.admin_clear_pending_orders() to authenticated;
