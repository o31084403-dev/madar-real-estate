-- Madar Real Estate - Production Supabase Setup
-- Run this once in Supabase SQL Editor.
-- It creates:
--   1. public.properties (private admin table protected by RLS)
--   2. public.public_listings (public read-only view of published properties ONLY)
--   3. storage bucket `property-images` (public read, authenticated owner write/delete)

begin;

create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reference text not null,
  type text not null,
  area_name text not null,
  area numeric(12,2) not null default 0 check (area >= 0),
  rooms integer check (rooms >= 0),
  bathrooms integer check (bathrooms >= 0),
  images text[] not null default '{}',
  details text not null default '',
  source text not null default '',
  original_text text not null default '',
  edited_text text not null default '',
  real_price numeric(16,2) check (real_price >= 0),
  public_price numeric(16,2) not null default 0 check (public_price >= 0),
  commission_rate numeric(8,4) default 0.3 check (commission_rate >= 0),
  commission numeric(16,2) check (commission >= 0),
  ad_cost numeric(16,2) check (ad_cost >= 0),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  publication_history timestamptz[] not null default '{}',
  unique (owner_id, reference)
);

create index if not exists properties_owner_created_idx on public.properties(owner_id, created_at desc);
create index if not exists properties_status_location_idx on public.properties(status, area_name, type);

alter table public.properties enable row level security;

-- Only the authenticated owner can read/insert/update/delete rows in public.properties
drop policy if exists "owner_full_access" on public.properties;
create policy "owner_full_access"
  on public.properties
  for all
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Public read-only view: exposes ONLY published listings and ONLY public fields
create or replace view public.public_listings
with (security_invoker = false) as
select
  id,
  reference,
  type,
  area_name,
  area,
  rooms,
  bathrooms,
  images,
  details,
  edited_text,
  public_price,
  published_at
from public.properties
where status = 'published';

grant select on public.public_listings to anon, authenticated;

-- Public image storage bucket (anyone can view images, only authenticated owner can upload/delete in their own folder)
insert into storage.buckets (id, name, public)
values ('property-images', 'property-images', true)
on conflict (id) do nothing;

drop policy if exists "public_read_property_images" on storage.objects;
create policy "public_read_property_images"
  on storage.objects for select
  using (bucket_id = 'property-images');

drop policy if exists "owner_upload_property_images" on storage.objects;
create policy "owner_upload_property_images"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "owner_delete_property_images" on storage.objects;
create policy "owner_delete_property_images"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'property-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

commit;
