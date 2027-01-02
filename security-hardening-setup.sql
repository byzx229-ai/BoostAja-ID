-- BoostAja.ID: pengetatan hak akses (sudah diterapkan di Supabase, file ini untuk arsip).
revoke all on table public.deposit_proofs, public.explorer_events, public.nokos_config, public.nokos_orders,
  public.notify_templates, public.onboarding_settings, public.onboarding_steps, public.qris_manual_config,
  public.service_meta, public.user_messages from anon, authenticated;
revoke all on table public.onboarding_progress from anon;
revoke insert, update, delete, truncate, references, trigger on table public.onboarding_progress from authenticated;
do $$ declare t record; begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' loop
    execute format('revoke truncate, references, trigger on table public.%I from anon, authenticated', t.relname);
  end loop; end $$;
revoke execute on function public.level_on_order() from public, anon, authenticated;
-- Perbaikan blog: anon tidak boleh memicu is_admin().
drop policy if exists blog_posts_public on public.blog_posts;
create policy blog_posts_public_read on public.blog_posts for select to anon, authenticated using (is_published);
create policy blog_posts_admin_read on public.blog_posts for select to authenticated using ((select public.is_admin()));

-- B1: rate limit di database (tabel rate_limits + app_rate_limit), dipakai create_order (30/menit/user)
-- dan create_qris_deposit (10/jam/user). Detail lengkap ada di migrasi rate_limit_helper_orders_deposits.
