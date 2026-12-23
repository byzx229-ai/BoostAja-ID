-- BoostAja.ID - dukungan login sosial lewat Clerk (Google / Facebook).
-- Fungsi pencari akun berdasarkan email; hanya bisa dipanggil oleh service_role (Edge Function clerk-bridge).
create or replace function public.clerk_find_user(p_email text)
returns uuid
language sql
security definer
stable
set search_path = auth, public
as $$
  select id from auth.users
  where lower(email) = lower(p_email) and deleted_at is null
  limit 1
$$;

revoke all on function public.clerk_find_user(text) from public, anon, authenticated;
grant execute on function public.clerk_find_user(text) to service_role;
