-- ============================================================
-- Raviya AgeClock — Private Storage Bucket & RLS Policies
-- Bucket: ageclock-assets (Private)
-- Folder layout:
--   ageclock-assets/{USER_UUID}/logo.<ext>
--   ageclock-assets/{USER_UUID}/background.<ext>
-- Run in Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. Create private bucket if it does not exist
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ageclock-assets',
  'ageclock-assets',
  false,
  5242880, -- 5 MB max per file
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

-- 2. Strict per-user folder policies on storage.objects
drop policy if exists "AgeClock read own assets" on storage.objects;
create policy "AgeClock read own assets"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'ageclock-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "AgeClock upload own assets" on storage.objects;
create policy "AgeClock upload own assets"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'ageclock-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "AgeClock update own assets" on storage.objects;
create policy "AgeClock update own assets"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'ageclock-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'ageclock-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "AgeClock delete own assets" on storage.objects;
create policy "AgeClock delete own assets"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'ageclock-assets'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
