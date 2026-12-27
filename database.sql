-- Relational data model for the property workspace.
-- This is a draft. Account access, public feed and storage integration are not configured.
-- Do not use this draft as a production deployment.
begin;
create schema if not exists real_estate;

create table if not exists real_estate.profiles (
  id uuid primary key,
  display_name text not null default '',
  whatsapp text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists real_estate.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references real_estate.profiles(id),
  reference text not null,
  type text not null,
  area_name text not null,
  area numeric(12,2) not null default 0 check (area >= 0),
  rooms integer not null default 0 check (rooms >= 0),
  bathrooms integer not null default 0 check (bathrooms >= 0),
  details text not null default '',
  source text not null default '',
  original_text text not null default '',
  edited_text text not null default '',
  real_price numeric(16,2) not null default 0 check (real_price >= 0),
  public_price numeric(16,2) not null default 0 check (public_price >= 0),
  commission_rate numeric(8,4) not null default 0 check (commission_rate >= 0),
  commission numeric(16,2) not null default 0 check (commission >= 0),
  ad_cost numeric(16,2) not null default 0 check (ad_cost >= 0),
  status text not null default 'draft' check (status in ('draft','published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  unique (owner_id, reference)
);

create table if not exists real_estate.property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references real_estate.properties(id) on delete cascade,
  object_path text not null,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists real_estate.publication_events (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references real_estate.properties(id) on delete cascade,
  published_at timestamptz not null default now()
);

create index if not exists properties_owner_created_idx on real_estate.properties(owner_id, created_at desc);
create index if not exists properties_status_location_idx on real_estate.properties(status, area_name, type);
create index if not exists property_images_property_idx on real_estate.property_images(property_id, position);
create index if not exists publication_events_property_idx on real_estate.publication_events(property_id, published_at desc);
commit;
