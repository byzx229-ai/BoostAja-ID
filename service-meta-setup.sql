-- Info tambahan layanan dari penyedia (deskripsi, dukungan refill/batal). RLS aktif tanpa policy: hanya lewat RPC / Edge Function.
create table if not exists public.service_meta (
  provider_service_id bigint primary key,
  note text, refill boolean, cancel boolean,
  extra jsonb not null default '{}'::jsonb,
  synced_at timestamptz not null default now()
);
alter table public.service_meta enable row level security;
alter table public.service_meta add column if not exists est_text text, add column if not exists orders_total bigint;
