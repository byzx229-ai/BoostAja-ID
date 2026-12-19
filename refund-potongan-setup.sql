-- =====================================================================
-- BoostAja.ID - Refund otomatis dengan potongan 10%
--   Pesanan dibatalkan / gagal (error) / partial: pelanggan menerima 90% dari bagian yang tidak terkirim,
--   10% menjadi biaya BoostAja. Berlaku untuk semua jalur (admin, sinkron penyedia, pembatalan pelanggan).
-- Aman dijalankan ulang. Tidak menyentuh RLS.
-- =====================================================================
create or replace function public.app_apply_order_status(p_id uuid, p_status text, p_remains integer, p_actor uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  o public.orders; v_status text := case when p_status = 'canceled' then 'cancelled' else p_status end;
  v_refund numeric := 0; v_gross numeric := 0; v_refunding boolean := false;
  v_back numeric := 0.90;   -- bagian yang dikembalikan ke pelanggan (90%)
begin
  if v_status not in ('pending','processing','in_progress','completed','partial','failed','cancelled') then raise exception 'STATUS_INVALID'; end if;
  select * into o from public.orders where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if o.refunded_at is not null then raise exception 'ORDER_FINAL'; end if;
  if v_status = o.status and v_status <> 'partial' then
    return jsonb_build_object('status', o.status, 'refunded', 0);
  end if;

  if v_status in ('cancelled', 'failed') then
    v_refunding := true; v_gross := o.total_price;
  elsif v_status = 'partial' then
    if p_remains is null or p_remains < 1 or p_remains > o.quantity then raise exception 'REMAINS_INVALID'; end if;
    v_refunding := true; v_gross := floor(o.total_price * p_remains / o.quantity);
  end if;
  v_refund := floor(v_gross * v_back);

  update public.orders
     set status = v_status,
         remains = case when v_status = 'partial' then p_remains else remains end,
         refunded_at = case when v_refunding then now() else null end,
         refunded_amount = case when v_refunding then v_refund else refunded_amount end
   where id = p_id;

  if v_refunding and v_refund > 0 then
    insert into public.wallet_transactions (user_id, transaction_type, amount, status, reference_id, description)
    values (o.user_id, 'refund', v_refund, 'completed', 'refund:' || o.id::text,
            'Pengembalian dana pesanan #' || left(o.id::text, 8) || ' (90% dari ' || v_gross::bigint || ')');
    if p_actor is not null then
      perform public.app_audit(p_actor, 'order_refund', o.id::text,
        jsonb_build_object('status', v_status, 'amount', v_refund, 'gross', v_gross, 'remains', p_remains));
    end if;
  end if;
  return jsonb_build_object('status', v_status, 'refunded', v_refund, 'gross', v_gross);
end $$;

revoke execute on function public.app_apply_order_status(uuid, text, integer, uuid) from public, anon, authenticated;
grant execute on function public.app_apply_order_status(uuid, text, integer, uuid) to service_role;
