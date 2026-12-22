-- Pengumuman/promo admin tampil di panel Notifikasi untuk SEMUA pelanggan (lama & baru) selama aktif.
-- Aman dijalankan ulang. RLS tidak diubah.
create or replace function public.my_active_announcements()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := (select auth.uid()); v_role text; r jsonb; dis text[] := public._notify_disabled();
begin
  if uid is null then raise exception 'UNAUTHORIZED' using errcode = '28000'; end if;
  select role into v_role from public.profiles where id = uid;
  select coalesce(jsonb_agg(x order by (x->>'ts') desc), '[]'::jsonb) into r from (
    select jsonb_build_object('id','a:'||a.id::text,'ts',a.created_at,'kind',a.kind,'title',a.title,'body',a.body,
      'ends_at',a.ends_at,'cta_label',a.cta_label,'href',a.cta_href) as x
      from public.announcements a
     where a.is_active and (a.ends_at is null or a.ends_at > now())
       and not (a.kind = any(dis))
       and (a.target = 'all' or (a.target = 'customer' and v_role = 'customer') or (a.target = 'staff' and v_role in ('staff','owner')))
     order by a.created_at desc limit 20
  ) s;
  return r;
end $$;
revoke all on function public.my_active_announcements() from public, anon;
grant execute on function public.my_active_announcements() to authenticated;

-- Batas isi pengumuman di tabel disamakan dengan fungsi kirim (600 karakter; sebelumnya 300 sehingga kirim ditolak)
alter table public.announcements drop constraint if exists announcements_body_check;
alter table public.announcements add constraint announcements_body_check check (char_length(body) <= 600);
