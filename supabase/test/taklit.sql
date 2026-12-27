-- Supabase'in hazır gelen parçalarının (auth, storage, roller) küçük taklidi.
-- Sadece bulut bilgisayarındaki PostgreSQL testleri için; Supabase'e YÜKLENMEZ.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin bypassrls; end if;
  alter role service_role bypassrls;
end $$;
create schema auth;
create schema extensions;
create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
-- Supabase'de auth.uid() giriş yapan kişinin kimliğini verir; burada ayardan okunur.
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create schema storage;
create table storage.buckets (
  id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid
);
alter table storage.objects enable row level security;
-- Gerçeği gibi: dosya adı hariç klasör parçaları.
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1]
$$;
create publication supabase_realtime;
grant usage on schema public, auth, storage to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant select, insert, update, delete on storage.objects to authenticated;
-- Varsayılan tablo yetkisi VERİLMEZ: Supabase'in yeni projeleri de tabloları
-- uygulamaya kendiliğinden açmıyor. Gereken izinleri schema.sql kendisi vermeli.

-- http ve pg_cron eklentilerinin taklidi: istek gitmez, tabloya yazılır. Cevap kodu adresin içinden okunur (…kod410…).
create type extensions.http_header as (field varchar, value varchar);
create type extensions.http_request as (method varchar, uri varchar, headers extensions.http_header[], content_type varchar, content varchar);
create type extensions.http_response as (status integer, content_type varchar, headers extensions.http_header[], content varchar);
create function extensions.http_header(field varchar, value varchar) returns extensions.http_header language sql as $$ select $1, $2 $$;
create function extensions.http_set_curlopt(curlopt varchar, value varchar) returns boolean language sql as $$ select true $$;
create table extensions.istekler (no serial, r extensions.http_request);
create function extensions.http(request extensions.http_request) returns extensions.http_response language plpgsql as $$
declare kod int := coalesce(substring(request.uri from 'kod(\d+)')::int, 201);
begin
  if kod = 0 then raise exception 'Connection timed out'; end if;
  if request.content is null or request.content_type is null then raise exception 'content is NULL'; end if;
  insert into extensions.istekler (r) values (request);
  return row(kod, 'text/plain', null, case when kod = 400 then '{"reason":"BadWebPushTopic"}' else '' end)::extensions.http_response;
end $$;
create schema cron;
create table cron.job (jobname text primary key, schedule text, command text);
create function cron.schedule(job_name text, schedule text, command text) returns bigint language sql as $$
  insert into cron.job values ($1, $2, $3) on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command; select 1::bigint
$$;
