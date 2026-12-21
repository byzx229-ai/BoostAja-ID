-- Statistik pesanan per layanan (agregat, tanpa data pelanggan). Jalankan di Supabase SQL Editor.
create or replace function public.service_stats(p_id bigint)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'total', count(*),
    'completed', count(*) filter (where status = 'completed'),
    'active', count(*) filter (where status in ('pending','processing','in_progress')),
    'failed', count(*) filter (where status in ('failed','cancelled')),
    'partial', count(*) filter (where status = 'partial'),
    'avg_qty', case when count(*) > 0 then round(avg(quantity))::int end,
    'avg_minutes', (select case when count(*) >= 3 then round(avg(extract(epoch from (coalesce(completed_at, status_changed_at) - created_at)) / 60))::int end
                    from public.orders o2 where o2.service_id = p_id and o2.status = 'completed' and coalesce(o2.completed_at, o2.status_changed_at) is not null),
    'last_order_at', max(created_at))
  from public.orders where service_id = p_id;
$$;
revoke all on function public.service_stats(bigint) from public, anon;
grant execute on function public.service_stats(bigint) to authenticated;
