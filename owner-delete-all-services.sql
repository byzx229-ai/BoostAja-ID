-- Sudah diterapkan sebagai migration "owner_delete_all_services".
-- Hanya Owner. Hapus semua layanan yang belum pernah dipesan; yang sudah pernah dipesan hanya dinonaktifkan.
create or replace function public.owner_delete_all_services()
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); n_del int; n_keep int;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and role = 'owner' and status = 'active') then
    raise exception 'FORBIDDEN' using errcode = 'P0001';
  end if;
  update public.services s set is_active = false where exists (select 1 from public.orders o where o.service_id = s.id) and s.is_active;
  select count(*) into n_keep from public.services s where exists (select 1 from public.orders o where o.service_id = s.id);
  with d as (delete from public.services s where not exists (select 1 from public.orders o where o.service_id = s.id) returning 1)
  select count(*) into n_del from d;
  perform public.app_audit(me, 'services_delete_all', null, jsonb_build_object('deleted', n_del, 'kept_inactive', n_keep));
  return jsonb_build_object('deleted', n_del, 'kept', n_keep);
end $$;
revoke all on function public.owner_delete_all_services() from public, anon;
grant execute on function public.owner_delete_all_services() to authenticated;
