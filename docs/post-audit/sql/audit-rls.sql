-- Audit RLS 3 bulanan (Bagian 8.1). Hasil SEHAT = semua query di bawah mengembalikan 0 baris / 0.
-- A. Tabel publik tanpa RLS
select c.relname as tabel_tanpa_rls from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;
-- B. Tabel yang boleh ditulis anon (harusnya kosong)
select c.relname as tabel_anon_bisa_tulis from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and has_table_privilege('anon', c.oid, 'insert,update,delete,truncate');
-- C. Tabel yang boleh dibaca anon (harus hanya: services, site_settings, blog_posts)
select c.relname as tabel_anon_bisa_baca from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and has_table_privilege('anon', c.oid, 'select') order by 1;
-- D. Fungsi SECURITY DEFINER yang bisa dipanggil anon (harus hanya: public_order_status, explorer_services, public_system_status)
select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef and has_function_privilege('anon', p.oid, 'execute') order by 1;
-- E. Fungsi admin_* tanpa penjaga (is_admin / has_perm / _msg_gate) di dalamnya
select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef and p.proname like 'admin\_%' and p.prosrc !~* '(is_admin|has_perm|_msg_gate|is_owner)';
-- F. Tabel ber-RLS tanpa satu pun policy tapi masih punya grant untuk pengguna (harus kosong)
select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and c.relrowsecurity
  and not exists (select 1 from pg_policy p where p.polrelid = c.oid)
  and (has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') or has_table_privilege('anon', c.oid, 'select,insert,update,delete'));
