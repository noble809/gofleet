-- Driving licence photos: a PRIVATE bucket. Files live under "<uploader uid>/…".
-- Only the uploader and staff/admin can read them (the app uses signed URLs).
-- Guests upload as Supabase anonymous-auth users, so they have a uid too.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'licences',
  'licences',
  false,
  10485760, -- 10 MiB
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf']
)
on conflict (id) do update set public = false;

create policy "licences: upload to own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'licences'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "licences: read own or staff" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'licences'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or public.is_staff()
    )
  );
-- No update/delete policies: uploads are immutable for clients.
