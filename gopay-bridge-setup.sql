-- BoostAja.ID - nominal unik untuk deposit QRIS (provider gopay-bridge). Aman dijalankan ulang. RLS tidak disentuh.
-- Selisih 0-99 rupiah ditambahkan ke biaya layanan; saldo yang dikreditkan tetap sebesar nominal deposit.
create or replace function public.app_make_payable_unique(p_deposit uuid)
returns public.deposits
language plpgsql security definer set search_path = public as $$
declare d public.deposits; k integer := 0; r public.deposits;
begin
  perform pg_advisory_xact_lock(740011);
  select * into d from public.deposits where id = p_deposit and status = 'pending' for update;
  if not found then raise exception 'DEPOSIT_NOT_FOUND'; end if;
  while k <= 99 loop
    if not exists (select 1 from public.deposits x
                    where x.id <> d.id and x.status = 'pending'
                      and x.payable_amount = d.payable_amount + k) then
      update public.deposits set payable_amount = d.payable_amount + k, fee_amount = d.fee_amount + k, updated_at = now()
       where id = d.id returning * into r;
      return r;
    end if;
    k := k + 1;
  end loop;
  raise exception 'NO_UNIQUE_AMOUNT';
end $$;
revoke all on function public.app_make_payable_unique(uuid) from public, anon, authenticated;
grant execute on function public.app_make_payable_unique(uuid) to service_role;
