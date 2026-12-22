-- Platform fee payment gateway dibebankan ke pelanggan: total tagihan mengikuti total dari provider. Aman dijalankan ulang.
alter table public.deposits add column if not exists gateway_fee numeric not null default 0 check (gateway_fee >= 0);
drop function if exists public.app_attach_deposit_qr(uuid, text, text, text, text, timestamptz);
create or replace function public.app_attach_deposit_qr(
  p_deposit uuid, p_provider text, p_provider_ref text,
  p_qr_string text, p_qr_url text, p_expires_at timestamptz, p_payable numeric default null)
returns public.deposits
language plpgsql security definer set search_path = public as $$
declare d public.deposits; r public.deposits; v_gw numeric := 0;
begin
  select * into d from public.deposits where id = p_deposit and status = 'pending' and provider_ref is null for update;
  if not found then raise exception 'DEPOSIT_NOT_ATTACHABLE'; end if;
  if p_payable is not null then
    v_gw := p_payable - d.payable_amount;
    if v_gw < 0 or v_gw > greatest(1000, round(d.amount * 0.01)) then raise exception 'GATEWAY_FEE_INVALID'; end if;
  end if;
  update public.deposits
     set provider = p_provider, provider_ref = p_provider_ref, qr_string = p_qr_string, qr_url = p_qr_url,
         payable_amount = d.payable_amount + v_gw, gateway_fee = v_gw,
         expires_at = case when p_expires_at is not null and p_expires_at > now() then p_expires_at else expires_at end,
         updated_at = now()
   where id = p_deposit
   returning * into r;
  return r;
end $$;
revoke all on function public.app_attach_deposit_qr(uuid, text, text, text, text, timestamptz, numeric) from public, anon, authenticated;
grant execute on function public.app_attach_deposit_qr(uuid, text, text, text, text, timestamptz, numeric) to service_role;
