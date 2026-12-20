-- BoostAja.ID - Pesan Admin ke Pelanggan (template teks lewat notifikasi)
-- RLS aktif tanpa policy: akses hanya lewat fungsi di bawah (SECURITY DEFINER).
create table if not exists public.notify_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 60),
  title text not null check (char_length(title) between 3 and 80),
  body text not null check (char_length(body) <= 300),
  sort int not null default 100,
  created_at timestamptz not null default now()
);
alter table public.notify_templates enable row level security;

create table if not exists public.user_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  title text not null,
  body text not null default '',
  created_by uuid,
  created_at timestamptz not null default now()
);
alter table public.user_messages enable row level security;
create index if not exists user_messages_user_idx on public.user_messages (user_id, created_at desc);

insert into public.notify_templates (name, title, body, sort)
select * from (values
 ('Pesanan dibatalkan', 'Pesanan dibatalkan', 'Halo {nama}, pesanan {id_pesanan} ({layanan}) dibatalkan. Silakan pesan ulang. Saldo dikembalikan sesuai ketentuan.', 10),
 ('Pesanan error / gagal', 'Pesanan gagal diproses', 'Halo {nama}, pesanan {id_pesanan} ({layanan}) mengalami error. Silakan pesan ulang. Saldo dikembalikan sesuai ketentuan.', 20),
 ('Pesanan partial', 'Pesanan selesai sebagian', 'Halo {nama}, pesanan {id_pesanan} ({layanan}) selesai sebagian. Sisa saldo dikembalikan. Kamu bisa pesan ulang untuk sisanya.', 30),
 ('Link / akun tidak bisa diproses', 'Link target bermasalah', 'Halo {nama}, pesanan {id_pesanan} tidak bisa diproses karena link atau akun target tidak valid atau diprivat. Pastikan terbuka untuk umum, lalu pesan ulang.', 40),
 ('Layanan sedang gangguan', 'Layanan sedang gangguan', 'Halo {nama}, layanan {layanan} sedang gangguan. Mohon coba lagi nanti atau pilih layanan lain. Terima kasih atas pengertiannya.', 50)
) v(name,title,body,sort)
where not exists (select 1 from public.notify_templates);

create or replace function public._msg_gate() returns void language plpgsql stable security definer set search_path to 'public' as $$
begin
  if not (public.has_perm('orders.manage') or public.has_perm('orders.status')) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
end $$;

create or replace function public.admin_msg_orders(p_status text default null, p_q text default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare r jsonb; q text := lower(btrim(coalesce(p_q,'')));
begin
  perform public._msg_gate();
  select coalesce(jsonb_agg(x order by (x->>'at') desc), '[]'::jsonb) into r from (
    select jsonb_build_object('id', o.id, 'short', upper(left(o.id::text, 8)), 'status', o.status, 'user_id', o.user_id,
      'nama', coalesce(nullif(p.full_name,''), p.username, 'Pelanggan'), 'username', p.username,
      'layanan', coalesce(s.name, 'Layanan'), 'qty', o.quantity, 'at', coalesce(o.status_changed_at, o.created_at)) as x
    from public.orders o
    join public.profiles p on p.id = o.user_id
    left join public.services s on s.id = o.service_id
    where o.status = any (case when p_status in ('failed','cancelled','partial') then array[p_status] else array['failed','cancelled','partial'] end)
      and (q = '' or o.id::text like q || '%' or lower(coalesce(p.username,'')) like '%' || q || '%' or lower(coalesce(p.full_name,'')) like '%' || q || '%')
    order by coalesce(o.status_changed_at, o.created_at) desc limit 40) t;
  return r;
end $$;

create or replace function public.admin_msg_templates()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform public._msg_gate();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'title', title, 'body', body) order by sort, created_at), '[]'::jsonb) from public.notify_templates);
end $$;

create or replace function public.admin_msg_template_save(p_id uuid, p_name text, p_title text, p_body text)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v uuid;
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_name is null or char_length(btrim(p_name)) not between 3 and 60 then raise exception 'MSG_NAME_INVALID'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 3 and 80 then raise exception 'NOTIFY_TITLE_INVALID'; end if;
  if char_length(coalesce(p_body,'')) > 300 or char_length(btrim(coalesce(p_body,''))) < 3 then raise exception 'NOTIFY_BODY_INVALID'; end if;
  if p_id is null then insert into public.notify_templates (name,title,body) values (btrim(p_name), btrim(p_title), btrim(p_body)) returning id into v;
  else update public.notify_templates set name = btrim(p_name), title = btrim(p_title), body = btrim(p_body) where id = p_id returning id into v; end if;
  perform public.app_audit((select auth.uid()), 'msg_template_save', coalesce(v::text,''), '{}'::jsonb);
  return v;
end $$;

create or replace function public.admin_msg_template_delete(p_id uuid)
returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not public.is_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  delete from public.notify_templates where id = p_id;
  perform public.app_audit((select auth.uid()), 'msg_template_delete', p_id::text, '{}'::jsonb);
end $$;

create or replace function public.admin_message_send(p_user_id uuid, p_order_id uuid, p_title text, p_body text)
returns uuid language plpgsql security definer set search_path to 'public' as $$
declare v uuid;
begin
  perform public._msg_gate();
  if p_title is null or char_length(btrim(p_title)) not between 3 and 80 then raise exception 'NOTIFY_TITLE_INVALID'; end if;
  if p_body is null or char_length(btrim(p_body)) < 3 or char_length(p_body) > 300 then raise exception 'NOTIFY_BODY_INVALID'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'MSG_USER_INVALID'; end if;
  if p_order_id is not null and not exists (select 1 from public.orders where id = p_order_id and user_id = p_user_id) then raise exception 'MSG_ORDER_INVALID'; end if;
  insert into public.user_messages (user_id, order_id, title, body, created_by)
  values (p_user_id, p_order_id, btrim(p_title), btrim(p_body), (select auth.uid())) returning id into v;
  perform public.app_audit((select auth.uid()), 'admin_message_send', v::text, jsonb_build_object('user', p_user_id, 'order', p_order_id));
  return v;
end $$;

create or replace function public.admin_message_history()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
begin
  perform public._msg_gate();
  return (select coalesce(jsonb_agg(x order by (x->>'at') desc), '[]'::jsonb) from (
    select jsonb_build_object('id', m.id, 'title', m.title, 'body', m.body, 'at', m.created_at,
      'untuk', coalesce(nullif(p.full_name,''), p.username, 'Pelanggan'), 'order', case when m.order_id is null then null else upper(left(m.order_id::text, 8)) end) as x
    from public.user_messages m join public.profiles p on p.id = m.user_id order by m.created_at desc limit 30) t);
end $$;

revoke all on function public._msg_gate() from public, anon, authenticated;
revoke all on function public.admin_msg_orders(text,text), public.admin_msg_templates(), public.admin_msg_template_save(uuid,text,text,text), public.admin_msg_template_delete(uuid), public.admin_message_send(uuid,uuid,text,text), public.admin_message_history() from public, anon;
grant execute on function public.admin_msg_orders(text,text), public.admin_msg_templates(), public.admin_msg_template_save(uuid,text,text,text), public.admin_msg_template_delete(uuid), public.admin_message_send(uuid,uuid,text,text), public.admin_message_history() to authenticated;

-- Feed notifikasi pelanggan: tambah pesan langsung dari admin (kind 'admin_message')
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
      select jsonb_build_object('id', 'a:' || a.id::text, 'ts', a.created_at, 'kind', a.kind, 'title', a.title, 'body', a.body, 'ends_at', a.ends_at) as e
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
