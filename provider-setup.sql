-- =====================================================================
-- BoostAja.ID - Penghubung panel penyedia (SMM Indonesia API v2)
-- Hanya menambah kolom & fungsi. Tidak mengubah deposit/saldo yang berjalan.
-- Kunci API TIDAK disimpan di database: hanya di Supabase Edge Function Secrets.
-- =====================================================================
alter table public.services
  add column if not exists provider_service_id bigint,
  add column if not exists provider_rate numeric;
create unique index if not exists services_provider_service_uidx on public.services (provider_service_id) where provider_service_id is not null;

alter table public.orders
  add column if not exists provider_order_id   text,
  add column if not exists provider_claimed_at timestamptz,
  add column if not exists provider_status     text,
  add column if not exists provider_synced_at  timestamptz,
  add column if not exists provider_error      text,
  add column if not exists provider_refill_id  text;
create unique index if not exists orders_provider_order_uidx on public.orders (provider_order_id) where provider_order_id is not null;

-- Logika status + refund dipindah ke fungsi internal agar dipakai bersama oleh admin (RPC) dan sinkronisasi penyedia.
create or replace function public.app_apply_order_status(p_id uuid, p_status text, p_remains integer, p_actor uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o public.orders; v_status text := case when p_status = 'canceled' then 'cancelled' else p_status end;
  v_refund numeric := 0; v_refunding boolean := false;
begin
  if v_status not in ('pending','processing','in_progress','completed','partial','failed','cancelled') then raise exception 'STATUS_INVALID'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.refunded_at is not null then raise exception 'ORDER_FINAL'; end if;
  if v_status = o.status and v_status <> 'partial' then
    return jsonb_build_object('status', o.status, 'refunded', 0);
  end if;

  if v_status in ('cancelled', 'failed') then
    v_refunding := true; v_refund := o.total_price;
  elsif v_status = 'partial' then
    if p_remains is null or p_remains < 1 or p_remains > o.quantity then raise exception 'REMAINS_INVALID'; end if;
    v_refunding := true; v_refund := floor(o.total_price * p_remains / o.quantity);
  end if;

  update public.orders
     set status = v_status,
         remains = case when v_status = 'partial' then p_remains else remains end,
         refunded_at = case when v_refunding then now() else null end,
         refunded_amount = case when v_refunding then v_refund else refunded_amount end
   where id = p_id;

  if v_refunding and v_refund > 0 then
    insert into public.wallet_transactions (user_id, transaction_type, amount, status, reference_id, description)
    values (o.user_id, 'refund', v_refund, 'completed', 'refund:' || o.id::text,
            'Pengembalian dana pesanan #' || left(o.id::text, 8));
    if p_actor is not null then
      perform public.app_audit(p_actor, 'order_refund', o.id::text,
        jsonb_build_object('status', v_status, 'amount', v_refund, 'remains', p_remains));
    end if;
  end if;
  return jsonb_build_object('status', v_status, 'refunded', v_refund);
end $$;

create or replace function public.admin_set_order_status(p_id uuid, p_status text, p_remains integer default null)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public.has_perm('orders.status') then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  return public.app_apply_order_status(p_id, p_status, p_remains, (select auth.uid()));
end $$;

-- Hanya Edge Function (service_role) yang boleh memakai fungsi internal ini.
revoke execute on function public.app_apply_order_status(uuid, text, integer, uuid) from public, anon, authenticated;
grant execute on function public.app_apply_order_status(uuid, text, integer, uuid) to service_role;
revoke execute on function public.admin_set_order_status(uuid, text, integer) from public, anon;
grant execute on function public.admin_set_order_status(uuid, text, integer) to authenticated;
