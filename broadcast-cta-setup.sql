-- Broadcast pengumuman dengan tombol ajakan (mis. "Pesan Sekarang") + isi lebih panjang.
-- Aman dijalankan ulang. RLS tidak diubah. Hanya Owner (is_admin) yang bisa mengirim.
alter table public.announcements add column if not exists cta_label text;
alter table public.announcements add column if not exists cta_href text;

drop function if exists public.admin_announcement_send(text, text, text, text, timestamptz);
create or replace function public.admin_announcement_send(
  p_kind text, p_title text, p_body text, p_target text,
  p_ends_at timestamptz default null, p_cta_label text default null, p_cta_href text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_lab text := nullif(btrim(coalesce(p_cta_label,'')), ''); v_href text := nullif(btrim(coalesce(p_cta_href,'')), '');
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_kind not in ('announcement','promo') then raise exception 'NOTIFY_KIND_INVALID'; end if;
  if p_target not in ('all','customer','staff') then raise exception 'NOTIFY_TARGET_INVALID'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 3 and 80 then raise exception 'NOTIFY_TITLE_INVALID'; end if;
  if char_length(coalesce(p_body,'')) > 600 then raise exception 'NOTIFY_BODY_INVALID'; end if;
  if p_ends_at is not null and p_ends_at <= now() then raise exception 'NOTIFY_END_INVALID'; end if;
  if v_href is not null and (v_href !~ '^#[a-z0-9\-]{2,30}$' or v_lab is null or char_length(v_lab) > 24) then raise exception 'NOTIFY_CTA_INVALID'; end if;
  if v_href is null then v_lab := null; end if;
  insert into public.announcements (kind, title, body, target, ends_at, created_by, cta_label, cta_href)
  values (p_kind, btrim(p_title), btrim(coalesce(p_body,'')), p_target, p_ends_at, (select auth.uid()), v_lab, v_href) returning id into v_id;
  perform public.app_audit((select auth.uid()), 'announcement_send', v_id::text, jsonb_build_object('kind', p_kind, 'target', p_target));
  return v_id;
end $$;
revoke all on function public.admin_announcement_send(text,text,text,text,timestamptz,text,text) from public, anon;
grant execute on function public.admin_announcement_send(text,text,text,text,timestamptz,text,text) to authenticated;

-- Feed pelanggan: sertakan tombol ajakan dari pengumuman
create or replace function public.my_notification_feed(p_since timestamp with time zone default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $function$
declare
  uid uuid := (select auth.uid()); now_ts timestamptz := clock_timestamp(); dis text[] := public._notify_disabled();
  v_role text; ev jsonb;
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode = '28000'; end if;
  if p_since is null then return jsonb_build_object('now', now_ts, 'disabled', to_jsonb(dis), 'events', '[]'::jsonb); end if;
  if p_since < now_ts - interval '3 days' then p_since := now_ts - interval '3 days'; end if;
  select role into v_role from public.profiles where id = uid;

  select coalesce(jsonb_agg(e order by (e->>'ts')), '[]'::jsonb) into ev from (
    select * from (
      select jsonb_build_object('id', 'o:' || o.id::text || ':' || o.status, 'ts', coalesce(o.status_changed_at, o.created_at),
        'kind', case o.status when 'completed' then 'order_completed' when 'partial' then 'order_partial'
                              when 'failed' then 'order_failed' when 'cancelled' then 'order_failed' else 'order_processing' end,
        'title', case o.status when 'completed' then 'Pesanan selesai' when 'partial' then 'Pesanan selesai sebagian'
                               when 'failed' then 'Pesanan gagal' when 'cancelled' then 'Pesanan dibatalkan' else 'Pesanan sedang diproses' end,
        'body', coalesce(s.name, 'Layanan') || ' (#' || upper(left(o.id::text, 8)) || ')' ||
                case when o.status in ('failed','cancelled') and coalesce(o.refunded_amount,0) > 0 then '. Saldo Rp ' || to_char(o.refunded_amount, 'FM999G999G999G990') || ' dikembalikan.'
                     when o.status = 'partial' and coalesce(o.refunded_amount,0) > 0 then '. Sisa Rp ' || to_char(o.refunded_amount, 'FM999G999G999G990') || ' dikembalikan.' else '' end,
        'href', '#orders') as e
        from public.orders o left join public.services s on s.id = o.service_id
       where o.user_id = uid and o.status in ('processing','in_progress','completed','partial','failed','cancelled')
         and coalesce(o.status_changed_at, o.created_at) > p_since and coalesce(o.status_changed_at, o.created_at) <= now_ts
      union all
      select jsonb_build_object('id', 'w:' || w.id::text, 'ts', w.created_at,
        'kind', case when w.deposit_id is not null or exists (select 1 from public.wa_deposits wd where w.reference_id like 'voucher:%' and wd.voucher_id::text = split_part(w.reference_id, ':', 2) and wd.user_id = w.user_id)
                     then 'deposit_success' else 'balance_up' end,
        'title', case when w.deposit_id is not null or exists (select 1 from public.wa_deposits wd where w.reference_id like 'voucher:%' and wd.voucher_id::text = split_part(w.reference_id, ':', 2) and wd.user_id = w.user_id)
                      then 'Deposit berhasil' else 'Saldo bertambah' end,
        'body', 'Rp ' || to_char(w.amount, 'FM999G999G999G990') || ' masuk ke saldo kamu.',
        'href', '#transactions') as e
        from public.wallet_transactions w
       where w.user_id = uid and w.transaction_type = 'credit' and w.status = 'completed'
         and w.created_at > p_since and w.created_at <= now_ts
      union all
      select jsonb_build_object('id', 'a:' || a.id::text, 'ts', a.created_at, 'kind', a.kind, 'title', a.title, 'body', a.body, 'ends_at', a.ends_at, 'cta_label', a.cta_label, 'href', a.cta_href) as e
        from public.announcements a
       where a.is_active and (a.ends_at is null or a.ends_at > now_ts) and a.created_at > p_since and a.created_at <= now_ts
         and (a.target = 'all' or (a.target = 'customer' and v_role = 'customer') or (a.target = 'staff' and v_role in ('staff','owner')))
      union all
      select jsonb_build_object('id', 'm:' || m.id::text, 'ts', m.created_at, 'kind', 'admin_message', 'title', m.title, 'body', m.body,
        'href', case when m.order_id is null then null else '#orders' end) as e
        from public.user_messages m
       where m.user_id = uid and m.created_at > p_since and m.created_at <= now_ts
    ) u where not ((u.e->>'kind') = any(dis)) order by (u.e->>'ts') limit 20
  ) x;
  return jsonb_build_object('now', now_ts, 'disabled', to_jsonb(dis), 'events', ev);
end $function$;
