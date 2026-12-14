-- In-app waiver signing, part 1: storage for signed waivers.
--
-- Replaces the DocHub template links. A visitor scans a QR code, fills in and
-- signs a waiver at app.paddyspastures.com/waiver with NO login. The browser
-- never touches these tables: the submit-waiver Edge Function (service role)
-- validates the submission, stamps the server-side time / IP / device, builds
-- the PDF, fingerprints it (SHA-256), and inserts the row.
--
-- Five templates, versioned in the repo (src/waivers/*). Each row records the
-- template id AND version signed, so if the wording changes later, old
-- signatures still point at exactly the text that person agreed to.
--
-- Luxe Equine forms need four staff countersignatures. They arrive as
-- 'awaiting_countersignature'; an admin countersigns in the app (any admin,
-- choosing which role they sign as). Countersigning is also done through an
-- Edge Function so the final PDF is built server-side.

-- ---------------------------------------------------------------------------
-- 1. waiver_submissions -- one row per signed waiver
-- ---------------------------------------------------------------------------
create table public.waiver_submissions (
  id                 uuid primary key default gen_random_uuid(),
  template_id        text not null
                       check (template_id in (
                         'pp_adult', 'pp_minor', 'pp_boarding',
                         'luxe_adult', 'luxe_youth')),
  template_version   text not null,                 -- e.g. '2026-12'
  status             text not null default 'complete'
                       check (status in ('complete', 'awaiting_countersignature')),

  -- Who signed. For minor forms this is the natural guardian; the minor's
  -- details live in form_data.
  signer_name        text not null check (length(trim(signer_name)) > 1),
  signer_email       text,
  signer_phone       text,

  -- Every field the signer filled in (address, emergency contact, checkbox
  -- acknowledgments, photo permission, board type, ...). Shape is defined by
  -- the template version, so it's jsonb rather than a column per field.
  form_data          jsonb not null default '{}'::jsonb,

  -- Evidence captured by the Edge Function, never by the browser.
  signed_at          timestamptz not null default now(),
  signer_ip          inet,
  signer_user_agent  text,

  -- Files in the private 'waivers' bucket. Path convention:
  --   {template_id}/{submission_id}/signer-signature.png
  --   {template_id}/{submission_id}/signed.pdf          (as the signer signed it)
  --   {template_id}/{submission_id}/final.pdf           (after countersigning)
  signature_path     text not null,
  pdf_path           text not null,
  pdf_sha256         text not null check (pdf_sha256 ~ '^[0-9a-f]{64}$'),
  final_pdf_path     text,
  final_pdf_sha256   text check (final_pdf_sha256 ~ '^[0-9a-f]{64}$'),
  completed_at       timestamptz,

  created_at         timestamptz not null default now(),

  -- A Paddy's Pastures form is complete the moment it's signed; only Luxe
  -- forms can wait on countersignatures.
  constraint waiver_status_matches_template check (
    status = 'complete' or template_id in ('luxe_adult', 'luxe_youth')
  )
);

-- Admin list sorts newest first; the rate limit counts recent rows per IP.
create index waiver_submissions_signed_at_idx on public.waiver_submissions (signed_at desc);
create index waiver_submissions_ip_recent_idx on public.waiver_submissions (signer_ip, signed_at);
create index waiver_submissions_status_idx    on public.waiver_submissions (status)
  where status = 'awaiting_countersignature';

alter table public.waiver_submissions enable row level security;

create policy "admin read waivers"
on public.waiver_submissions for select
to authenticated
using ( public.current_user_role() = 'admin' );

-- Only the Edge Functions write. Nobody deletes a signed legal record via the API.
revoke all on public.waiver_submissions from anon;
revoke insert, update, delete on public.waiver_submissions from authenticated;

-- ---------------------------------------------------------------------------
-- 2. Tamper protection. RLS doesn't apply to the service role, but triggers
--    do -- so even the Edge Functions can't rewrite what was signed. The only
--    changes allowed after insert are the countersigning outcome columns.
-- ---------------------------------------------------------------------------
create function public.protect_signed_waiver()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Signed waivers cannot be deleted';
  end if;

  if (new.id, new.template_id, new.template_version, new.signer_name,
      new.signer_email, new.signer_phone, new.form_data, new.signed_at,
      new.signer_ip, new.signer_user_agent, new.signature_path,
      new.pdf_path, new.pdf_sha256, new.created_at)
     is distinct from
     (old.id, old.template_id, old.template_version, old.signer_name,
      old.signer_email, old.signer_phone, old.form_data, old.signed_at,
      old.signer_ip, old.signer_user_agent, old.signature_path,
      old.pdf_path, old.pdf_sha256, old.created_at) then
    raise exception 'The signed content of a waiver cannot be changed';
  end if;

  -- Once complete, a waiver stays complete and its final PDF is fixed.
  if old.status = 'complete' and old.completed_at is not null
     and (new.status, new.final_pdf_path, new.final_pdf_sha256, new.completed_at)
         is distinct from
         (old.status, old.final_pdf_path, old.final_pdf_sha256, old.completed_at) then
    raise exception 'A completed waiver cannot be changed';
  end if;

  return new;
end;
$$;

create trigger enforce_signed_waiver_immutable
  before update or delete on public.waiver_submissions
  for each row execute function public.protect_signed_waiver();

-- ---------------------------------------------------------------------------
-- 3. waiver_countersignatures -- staff signatures on Luxe Equine forms
-- ---------------------------------------------------------------------------
create table public.waiver_countersignatures (
  id              uuid primary key default gen_random_uuid(),
  submission_id   uuid not null references public.waiver_submissions(id) on delete restrict,
  signer_role     text not null
                    check (signer_role in ('luxe_rep', 'pp_rep', 'kevin', 'theresa')),
  signed_by       uuid not null references public.profiles(id),  -- the admin who signed
  signed_name     text not null check (length(trim(signed_name)) > 1),
  signature_path  text not null,
  signed_at       timestamptz not null default now(),
  signer_ip       inet,
  signer_user_agent text,
  unique (submission_id, signer_role)          -- each role signs once per waiver
);

alter table public.waiver_countersignatures enable row level security;

create policy "admin read countersignatures"
on public.waiver_countersignatures for select
to authenticated
using ( public.current_user_role() = 'admin' );

revoke all on public.waiver_countersignatures from anon;
revoke insert, update, delete on public.waiver_countersignatures from authenticated;

-- Countersignatures are append-only, same reasoning as above.
create function public.protect_countersignature()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Countersignatures cannot be changed or deleted';
end;
$$;

create trigger enforce_countersignature_immutable
  before update or delete on public.waiver_countersignatures
  for each row execute function public.protect_countersignature();

-- ---------------------------------------------------------------------------
-- 4. Private storage bucket. PDFs and signature images only; admins read
--    them through signed URLs (same pattern as medical records). No upload
--    policy: only the Edge Functions (service role) write here.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('waivers', 'waivers', false, 5242880, array['application/pdf', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "admin read waiver files" on storage.objects;
create policy "admin read waiver files"
on storage.objects for select
to authenticated
using (
  bucket_id = 'waivers'
  and public.current_user_role() = 'admin'
);

notify pgrst, 'reload schema';
