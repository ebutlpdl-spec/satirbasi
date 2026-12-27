-- SATIRBAŞI — veritabanı kurulumu
-- Supabase panelinde SQL Editor'a yapıştırılıp bir kez çalıştırılır.
-- Yeniden çalıştırmak güvenlidir: var olan kayıtları silmez.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- kayıtlar
-- Kişisel her şey (kitap, okuma, alıntı, nefes, hafta puanı, ayar, durum) burada.
create table if not exists public.kayitlar (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tablo text not null,
  id text not null,
  veri jsonb not null default '{}'::jsonb,
  guncellendi bigint not null default 0,        -- telefondaki değişiklik zamanı (ms)
  silindi boolean not null default false,
  sunucu_zamani timestamptz not null default clock_timestamp(),
  primary key (user_id, tablo, id)
);
alter table public.kayitlar drop constraint if exists kayitlar_sinirlar;
alter table public.kayitlar add constraint kayitlar_sinirlar check (
  tablo in ('kitaplar','okumalar','alintilar','nefesler','haftalar','ayarlar','durum')
  and length(id) between 1 and 64
  and jsonb_typeof(veri) = 'object'
  and pg_column_size(veri) < 40000
);
create index if not exists kayitlar_senkron on public.kayitlar (user_id, sunucu_zamani);

-- Sunucu saatini yazar; eski bir değişiklik yenisinin üzerine yazamaz.
create or replace function public.kayit_zamani() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.guncellendi < old.guncellendi then
    return null;
  end if;
  new.sunucu_zamani := clock_timestamp();
  return new;
end $$;
drop trigger if exists kayit_zamani on public.kayitlar;
create trigger kayit_zamani before insert or update on public.kayitlar
  for each row execute function public.kayit_zamani();

alter table public.kayitlar enable row level security;
drop policy if exists "herkes kendi kayitlari" on public.kayitlar;
create policy "herkes kendi kayitlari" on public.kayitlar for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.kayitlar from anon, authenticated;
grant select, insert, update, delete on public.kayitlar to authenticated;

-- ---------------------------------------------------------------- oda
create table if not exists public.odalar (
  id uuid primary key default gen_random_uuid(),
  ad text not null check (length(ad) between 1 and 40),
  kod text not null unique,
  kuran uuid references auth.users(id) on delete set null,
  olusturuldu timestamptz not null default now()
);
-- Bir kişi en fazla 5 odada olabilir (oda_kur ve odaya_katil bakar).
create table if not exists public.oda_uyeleri (
  user_id uuid not null references auth.users(id) on delete cascade,
  oda_id uuid not null references public.odalar(id) on delete cascade,
  katildi timestamptz not null default now(),
  primary key (user_id, oda_id)
);
-- 1.3'ten önce kurulan veritabanında kişi başına tek oda vardı; üyelikler aynen kalır.
do $$ begin
  if (select array_length(conkey, 1) from pg_constraint where conrelid = 'public.oda_uyeleri'::regclass and contype = 'p') = 1 then
    alter table public.oda_uyeleri drop constraint oda_uyeleri_pkey;
    alter table public.oda_uyeleri add primary key (user_id, oda_id);
  end if;
end $$;
create index if not exists oda_uyeleri_oda on public.oda_uyeleri (oda_id);
create table if not exists public.kod_denemeleri (
  user_id uuid not null references auth.users(id) on delete cascade,
  zaman timestamptz not null default now()
);
create index if not exists kod_denemeleri_kisi on public.kod_denemeleri (user_id, zaman);

-- Bu tablolara uygulamadan doğrudan erişim yok; sadece aşağıdaki fonksiyonlar okur.
alter table public.odalar enable row level security;
alter table public.oda_uyeleri enable row level security;
alter table public.kod_denemeleri enable row level security;
revoke all on public.odalar, public.oda_uyeleri, public.kod_denemeleri from anon, authenticated;

-- JSON'dan güvenli okuma: bozuk veri odayı bozmasın.
create or replace function public.js_sayi(v jsonb, k text, varsayilan numeric) returns numeric
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v -> k) = 'number'
    then least(greatest((v ->> k)::numeric, 0), 1e14) else varsayilan end
$$;
create or replace function public.js_acik(v jsonb, k text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(v -> k, 'true'::jsonb) <> 'false'::jsonb
$$;
create or replace function public.js_metin(v jsonb, k text, sinir int) returns text
language sql immutable set search_path = '' as $$
  select case when jsonb_typeof(v -> k) = 'string' then left(v ->> k, sinir) end
$$;

-- Bir kişinin odada görünen bilgileri. Sadece odalarim() ve odam() çağırır.
create or replace function public.uye_ozeti(kisi uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  bugun date := (now() at time zone 'Europe/Istanbul')::date;
  pzt date := bugun - (extract(isodow from bugun)::int - 1);
  ayar jsonb; durum jsonb; kitap jsonb; sonuc jsonb;
  hedef int; seri int; bugun_sn int; hafta jsonb; hafta_tamam jsonb; biten int; nhedef int; nefes jsonb;
begin
  select veri into ayar from public.kayitlar
    where user_id = kisi and tablo = 'ayarlar' and id = 'ayar' and not silindi;
  ayar := coalesce(ayar, '{}'::jsonb);
  hedef := least(greatest(public.js_sayi(ayar, 'hedef_dk', 30), 1), 600)::int;

  with o as (
    select public.js_metin(veri, 'tarih', 10) tarih,
           least(public.js_sayi(veri, 'sure', 0), 43200) sure,
           public.js_sayi(veri, 'hedef', 30) h, public.js_sayi(veri, 'zaman', 0) z
    from public.kayitlar
    where user_id = kisi and tablo = 'okumalar' and not silindi
      and veri -> 'olculdu' = 'true'::jsonb          -- sadece sayaçla ölçülen süre
  ), g as (
    select tarih, least(sum(sure), 86400) sn, (array_agg(h order by z desc))[1] h
    from o group by tarih
  ), t as (
    select d::date gun, bugun - d::date uzak, coalesce(g.sn, 0) sn,
      coalesce(g.sn, 0) > 0 and coalesce(g.sn, 0) >= 60 * (case when d::date = bugun then hedef else greatest(g.h, 1) end) tamam
    from generate_series(bugun - 1500, bugun, interval '1 day') d
    left join g on g.tarih = to_char(d, 'YYYY-MM-DD')
  )
  select
    (select sn from t where uzak = 0)::int,
    (select coalesce(min(uzak) filter (where not tamam and uzak > 0), 1501) - 1
          + (bool_or(tamam) filter (where uzak = 0))::int from t)::int,
    (select jsonb_agg(sn::int order by gun) from t where gun >= pzt),
    (select jsonb_agg(tamam order by gun) from t where gun >= pzt)
  into bugun_sn, seri, hafta, hafta_tamam;

  sonuc := jsonb_build_object('id', kisi,
    'ad', coalesce(nullif(trim(public.js_metin(ayar, 'ad', 24)), ''),
      (select nullif(trim(left(raw_user_meta_data ->> 'ad', 24)), '') from auth.users where id = kisi), 'Okur'),
    'hedef_dk', hedef, 'bugun_sn', bugun_sn, 'seri', seri, 'hafta_sn', hafta, 'hafta_tamam', hafta_tamam);

  select veri into durum from public.kayitlar
    where user_id = kisi and tablo = 'durum' and id = 'durum' and not silindi;

  -- Okuduğu kitap (kapatılabilir): sayaçtaki kitap, yoksa en son okuduğu.
  if public.js_acik(ayar, 'goster_kitap') then
    select k.veri into kitap from public.kayitlar k
      left join lateral (select max(public.js_sayi(o.veri, 'zaman', 0)) z from public.kayitlar o
        where o.user_id = kisi and o.tablo = 'okumalar' and not o.silindi and o.veri ->> 'kitap_id' = k.id) s on true
      where k.user_id = kisi and k.tablo = 'kitaplar' and not k.silindi and k.veri ->> 'durum' = 'okunuyor'
      order by (k.id = coalesce(durum ->> 'kitap_id', '')) desc, s.z desc nulls last, k.guncellendi desc limit 1;
    if kitap is not null then
      sonuc := sonuc || jsonb_build_object('kitap', jsonb_build_object(
        'ad', public.js_metin(kitap, 'ad', 120), 'yazar', public.js_metin(kitap, 'yazar', 120),
        'sayfa', public.js_sayi(kitap, 'sayfa', 0), 'suanki', public.js_sayi(kitap, 'suanki', 0),
        'renk', public.js_metin(kitap, 'renk', 7)));
    end if;
  end if;

  -- Şu an okuyor (kapatılabilir). Unutulan sayaç 4 saat sonra görünmez olur.
  if public.js_acik(ayar, 'goster_suan') and public.js_sayi(durum, 'baslangic', 0)
       > extract(epoch from now()) * 1000 - 4 * 3600000 then
    sonuc := sonuc || jsonb_build_object('okuyor_sn', greatest(0,
      extract(epoch from now()) - public.js_sayi(durum, 'baslangic', 0) / 1000)::int);
  end if;

  if public.js_acik(ayar, 'goster_biten') then
    select count(*) into biten from public.kayitlar
      where user_id = kisi and tablo = 'kitaplar' and not silindi and veri ->> 'durum' = 'bitti'
        and left(veri ->> 'bitis', 4) = to_char(bugun, 'YYYY');
    sonuc := sonuc || jsonb_build_object('biten_yil', biten);
  end if;

  -- Nefes egzersizi: sadece kişi kendisi açtıysa. Bugünkü süre, hedef ve seri; başka ayrıntı yok.
  if ayar -> 'goster_nefes' = 'true'::jsonb then
    nhedef := least(greatest(public.js_sayi(ayar, 'nefes_hedef', 3), 1), 60)::int;
    with n as (
      select public.js_metin(veri, 'tarih', 10) tarih, least(public.js_sayi(veri, 'sure', 0), 7200) sure,
             public.js_sayi(veri, 'hedef', 0) h, public.js_sayi(veri, 'zaman', 0) z,
             coalesce(veri -> 'dondu' = 'true'::jsonb, false) dondu
      from public.kayitlar where user_id = kisi and tablo = 'nefesler' and not silindi
    ), g as (
      select tarih, sum(sure) sn, (array_agg(h order by z desc))[1] h from n where not dondu group by tarih
    ), d as ( -- ayda en çok 2 gün dondurulabilir
      select tarih, row_number() over (partition by left(tarih, 7) order by tarih) sira
      from (select distinct tarih from n where dondu) x
    ), t as (
      select bugun - s::date uzak, coalesce(g.sn, 0) sn,
        coalesce(g.sn, 0) > 0 and g.sn >= 60 * (case when s::date = bugun then nhedef else g.h end) tamam,
        exists (select 1 from d where d.tarih = to_char(s, 'YYYY-MM-DD') and d.sira <= 2) donuk
      from generate_series(bugun - 1500, bugun, interval '1 day') s
      left join g on g.tarih = to_char(s, 'YYYY-MM-DD')
    )
    select jsonb_build_object('hedef', nhedef,
        'sn', (select sn::int from t where uzak = 0),
        'seri', count(*) filter (where tamam and uzak < (select coalesce(min(uzak), 1501) from t where not tamam and not donuk and uzak > 0)))
      into nefes from t;
    sonuc := sonuc || jsonb_build_object('nefes', nefes);
  end if;
  return sonuc;
end $$;

-- Oda ekranının TEK kaynağı: sadece çağıranın kendi odaları döner.
-- Birden fazla odada karşılaşılan kişi bir kez hesaplanır.
create or replace function public.odalarim() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ben uuid := auth.uid();
begin
  if ben is null then return null; end if;
  return jsonb_build_object('ben', ben,
    'odalar', (select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'ad', o.ad, 'kod', o.kod, 'kuran', o.kuran,
        'uyeler', (select jsonb_agg(x.user_id order by x.katildi, x.user_id) from public.oda_uyeleri x where x.oda_id = o.id))
        order by u.katildi, o.id), '[]'::jsonb)
      from public.oda_uyeleri u join public.odalar o on o.id = u.oda_id where u.user_id = ben),
    'kisiler', (select coalesce(jsonb_agg(public.uye_ozeti(k.user_id)), '[]'::jsonb) from (
      select distinct x.user_id from public.oda_uyeleri x
      where x.oda_id in (select oda_id from public.oda_uyeleri where user_id = ben)) k));
end $$;

-- Eski sürümler (1.2 ve öncesi) tek oda bilir: ilk katıldığı oda.
create or replace function public.odam() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ben uuid := auth.uid(); o public.odalar;
begin
  if ben is null then return null; end if;
  select od.* into o from public.oda_uyeleri u join public.odalar od on od.id = u.oda_id where u.user_id = ben
    order by u.katildi, od.id limit 1;
  if o.id is null then return null; end if;
  return jsonb_build_object('ad', o.ad, 'kod', o.kod, 'kuran', o.kuran, 'ben', ben,
    'uyeler', (select jsonb_agg(public.uye_ozeti(user_id) order by katildi) from public.oda_uyeleri where oda_id = o.id));
end $$;

create or replace function public.yeni_kod() returns text
language plpgsql volatile set search_path = '' as $$
declare harfler text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea := extensions.gen_random_bytes(6); k text := '';
begin
  for i in 0..5 loop k := k || substr(harfler, get_byte(b, i) % 32 + 1, 1); end loop;
  return k;
end $$;

create or replace function public.oda_kur(oda_adi text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ben uuid := auth.uid(); yeni uuid; k text;
begin
  if ben is null then return '{"hata":"giris"}'; end if;
  if coalesce(length(trim(oda_adi)), 0) not between 1 and 40 then return '{"hata":"ad"}'; end if;
  perform pg_advisory_xact_lock(hashtext(ben::text));
  if (select count(*) from public.oda_uyeleri where user_id = ben) >= 5 then return '{"hata":"cok_oda"}'; end if;
  loop
    k := public.yeni_kod();
    exit when not exists (select 1 from public.odalar where kod = k);
  end loop;
  insert into public.odalar (ad, kod, kuran) values (trim(oda_adi), k, ben) returning id into yeni;
  insert into public.oda_uyeleri (user_id, oda_id) values (ben, yeni);
  return jsonb_build_object('kod', k, 'id', yeni);
end $$;

create or replace function public.odaya_katil(davet_kodu text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ben uuid := auth.uid(); hedef_oda uuid;
begin
  if ben is null then return '{"hata":"giris"}'; end if;
  perform pg_advisory_xact_lock(hashtext(ben::text));
  -- Kod tahmin etmeyi zorlaştır: saatte en fazla 10 yanlış deneme.
  if (select count(*) from public.kod_denemeleri where user_id = ben and zaman > now() - interval '1 hour') >= 10 then
    return '{"hata":"cok_deneme"}';
  end if;
  select id into hedef_oda from public.odalar where kod = upper(trim(davet_kodu)) for update;
  if hedef_oda is null then
    delete from public.kod_denemeleri where user_id = ben and zaman < now() - interval '1 hour';
    insert into public.kod_denemeleri (user_id) values (ben);
    return '{"hata":"kod"}';
  end if;
  if exists (select 1 from public.oda_uyeleri where user_id = ben and oda_id = hedef_oda) then
    return jsonb_build_object('hata', 'zaten', 'id', hedef_oda);
  end if;
  if (select count(*) from public.oda_uyeleri where user_id = ben) >= 5 then return '{"hata":"cok_oda"}'; end if;
  if (select count(*) from public.oda_uyeleri where oda_id = hedef_oda) >= 20 then return '{"hata":"dolu"}'; end if;
  insert into public.oda_uyeleri (user_id, oda_id) values (ben, hedef_oda);
  return jsonb_build_object('tamam', true, 'id', hedef_oda);
end $$;

-- Boş kalan oda silinir; kuran ayrılırsa oda en eski üyeye geçer.
create or replace function public.oda_temizle() returns trigger
language plpgsql security definer set search_path = '' as $$
declare siradaki uuid;
begin
  select user_id into siradaki from public.oda_uyeleri where oda_id = old.oda_id order by katildi limit 1;
  if siradaki is null then
    delete from public.odalar where id = old.oda_id;
  else
    update public.odalar set kuran = siradaki where id = old.oda_id and (kuran is null or kuran = old.user_id);
  end if;
  return null;
end $$;
drop trigger if exists oda_temizle on public.oda_uyeleri;
create trigger oda_temizle after delete on public.oda_uyeleri
  for each row execute function public.oda_temizle();

create or replace function public.oda_ayril(oda uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.oda_uyeleri where user_id = auth.uid() and oda_id = oda
$$;

-- Odayı kuran kişi birini çıkarabilir; kod da değişir ki aynı kodla geri girilmesin.
create or replace function public.oda_uyesini_cikar(oda uuid, kisi uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare k text;
begin
  if kisi = auth.uid() or not exists (select 1 from public.odalar where id = oda and kuran = auth.uid())
    or not exists (select 1 from public.oda_uyeleri where oda_id = oda and user_id = auth.uid()) then return '{"hata":"yetki"}'; end if;
  delete from public.oda_uyeleri where user_id = kisi and oda_id = oda;
  if not found then return '{"hata":"yok"}'; end if;
  loop
    k := public.yeni_kod();
    exit when not exists (select 1 from public.odalar where kod = k);
  end loop;
  update public.odalar set kod = k where id = oda;
  return jsonb_build_object('kod', k);
end $$;

-- Eski sürümlerin oda işlemleri: odam()'ın gösterdiği oda için çalışır.
create or replace function public.odadan_ayril() returns void
language sql security definer set search_path = '' as $$
  select public.oda_ayril((select oda_id from public.oda_uyeleri where user_id = auth.uid() order by katildi, oda_id limit 1))
$$;
create or replace function public.odadan_cikar(kisi uuid) returns jsonb
language sql security definer set search_path = '' as $$
  select public.oda_uyesini_cikar((select oda_id from public.oda_uyeleri where user_id = auth.uid() order by katildi, oda_id limit 1), kisi)
$$;

create or replace function public.hesabimi_sil() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

-- ---------------------------------------------------------------- akşam bildirimi
-- Her akşam 21:00'de, hedefi eksik kalan ve bildirimi açan kişiye tek bir "uyan" isteği gider.
-- İsteğin içinde hiçbir bilgi yoktur; yazıyı telefon kendi kayıtlarından oluşturur (public/bildirim.js).
-- Gereken iki hazır parça: http (istek göndermek) ve pg_cron (saatinde çalıştırmak).
do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'http') then create extension if not exists http with schema extensions; end if;
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then create extension if not exists pg_cron; end if;
end $$;

-- adres: tarayıcının verdiği, cihaza özel bildirim adresi. Sadece bilinen bildirim servisleri kabul edilir.
create table if not exists public.bildirim_cihazlari (
  adres text primary key check (length(adres) < 1200 and adres ~ '^https://(web\.push\.apple\.com|fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/[!-~]+$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  eklendi timestamptz not null default now(),
  denendi timestamptz,                         -- son deneme bildirimi
  durum int, durum_zamani timestamptz          -- bildirim servisinin son cevabı
);
alter table public.bildirim_cihazlari add column if not exists neden text; -- servis reddettiyse söylediği neden
create index if not exists bildirim_cihazlari_kisi on public.bildirim_cihazlari (user_id, eklendi);
-- Bildirim servislerine kimlik gösteren anahtar çifti. Burada üretilir, gizli yarısı buradan hiç çıkmaz.
create table if not exists public.bildirim_anahtari_gizli (tek boolean primary key default true check (tek), gizli numeric not null, acik bytea not null);
create table if not exists public.bildirim_jetonlari (kaynak text primary key, jeton text not null, uretildi timestamptz not null);
alter table public.bildirim_cihazlari enable row level security;
alter table public.bildirim_anahtari_gizli enable row level security;
alter table public.bildirim_jetonlari enable row level security;
revoke all on public.bildirim_cihazlari, public.bildirim_anahtari_gizli, public.bildirim_jetonlari from anon, authenticated;

create or replace function public.b64url(b bytea) returns text
language sql immutable set search_path = '' as $$ select translate(encode(b, 'base64'), E'+/=\n', '-_') $$;
create or replace function public.bayt_sayi(b bytea) returns numeric
language plpgsql immutable set search_path = '' as $$
declare n numeric := 0;
begin
  for i in 0..length(b) - 1 loop n := n * 256 + get_byte(b, i); end loop;
  return n;
end $$;
create or replace function public.sayi_bayt(n numeric) returns bytea -- 32 bayt
language plpgsql immutable set search_path = '' as $$
declare h text := '';
begin
  for i in 1..8 loop h := lpad(to_hex((n % 4294967296)::bigint), 8, '0') || h; n := div(n, 4294967296); end loop;
  return decode(h, 'hex');
end $$;
create or replace function public.mod_ters(a numeric, m numeric) returns numeric
language plpgsql immutable set search_path = '' as $$
declare r0 numeric := m; r1 numeric := a % m; t0 numeric := 0; t1 numeric := 1; q numeric; x numeric;
begin
  while r1 <> 0 loop
    q := div(r0, r1);
    x := r0 - q * r1; r0 := r1; r1 := x;
    x := t0 - q * t1; t0 := t1; t1 := x;
  end loop;
  return ((t0 % m) + m) % m;
end $$;
-- P-256 eğrisinde k × G. Bildirim servisleri ES256 imzası ister; PostgreSQL'de hazırı yok.
create or replace function public.p256_carp(k numeric, out x numeric, out y numeric)
language plpgsql immutable set search_path = '' as $$
declare
  p constant numeric := 115792089210356248762697446949407573530086143415290314195533631308867097853951;
  gx constant numeric := 48439561293906451759052585252797914202762949526041747995844080717082404635286;
  gy constant numeric := 36134250956749795798585127919587881956611106672985015071877198253568414405109;
  a numeric := 0; b numeric := 1; c numeric := 0; -- Jacobian (a, b, c); c = 0 sonsuzdaki nokta
  d numeric; g numeric; e numeric; f numeric; u numeric; s numeric; h numeric; r numeric; hh numeric; hhh numeric;
  bitler bit(256) := ('x' || encode(public.sayi_bayt(k), 'hex'))::bit(256);
begin
  for i in 0..255 loop
    if c <> 0 then
      d := c * c % p; g := b * b % p; e := a * g % p;
      f := 3 * ((a - d + p) * (a + d) % p) % p;
      u := (f * f + 8 * (p - e)) % p;
      c := ((b + c) * (b + c) % p + 2 * p - g - d) % p;
      b := (f * (4 * e - u + p) % p + 8 * (p - g * g % p)) % p;
      b := (b + p) % p; a := u;
    end if;
    if get_bit(bitler, i) = 1 then
      if c = 0 then a := gx; b := gy; c := 1;
      else
        d := c * c % p; u := gx * d % p; s := gy * (d * c % p) % p;
        h := (u - a + p) % p; r := (s - b + p) % p;
        if h = 0 then raise exception 'p256: beklenmeyen nokta'; end if;
        hh := h * h % p; hhh := hh * h % p; e := a * hh % p;
        a := (r * r + 3 * p - hhh - 2 * e) % p;
        b := (r * ((e - a + p) % p) + p * p - b * hhh) % p;
        c := c * h % p;
      end if;
    end if;
  end loop;
  d := public.mod_ters(c, p); e := d * d % p;
  x := a * e % p; y := b * (e * d % p) % p;
end $$;
create or replace function public.es256(gizli numeric, metin text) returns text
language plpgsql volatile set search_path = '' as $$
declare
  n constant numeric := 115792089210356248762697446949407573529996955224135760342422259061068512044369;
  ozet bytea := sha256(convert_to(metin, 'UTF8')); k numeric; r numeric; s numeric;
begin
  loop
    k := public.bayt_sayi(sha256(public.sayi_bayt(gizli) || ozet || extensions.gen_random_bytes(32))) % n;
    continue when k = 0;
    r := (public.p256_carp(k)).x % n;
    s := public.mod_ters(k, n) * ((public.bayt_sayi(ozet) + r * gizli) % n) % n;
    exit when r <> 0 and s <> 0;
  end loop;
  return public.b64url(public.sayi_bayt(r) || public.sayi_bayt(s));
end $$;

-- Anahtar çifti bir kez üretilir. Yeniden üretilirse bütün cihazların bildirimi yeniden açması gerekir.
insert into public.bildirim_anahtari_gizli (gizli, acik)
  select g, '\x04'::bytea || public.sayi_bayt(q.x) || public.sayi_bayt(q.y)
  from (select 1 + public.bayt_sayi(extensions.gen_random_bytes(32)) % 115792089210356248762697446949407573529996955224135760342422259061068512044368 g) s,
    lateral public.p256_carp(g) q
  where not exists (select 1 from public.bildirim_anahtari_gizli)
  on conflict do nothing;

-- Uygulamanın bildirim izni isterken kullandığı açık anahtar. Hazır parçalar yoksa boş döner, uygulama ayarı gizler.
create or replace function public.bildirim_anahtari() returns text
language sql stable security definer set search_path = '' as $$
  select public.b64url(acik) from public.bildirim_anahtari_gizli
  where (select count(distinct n.nspname) from pg_namespace n join pg_proc f on f.pronamespace = n.oid
         where (n.nspname, f.proname) in (('extensions', 'http'), ('cron', 'schedule'))) = 2
$$;

create or replace function public.bildirim_ac(adres text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ben uuid := auth.uid();
begin
  if ben is null then return '{"hata":"giris"}'; end if;
  insert into public.bildirim_cihazlari as c (adres, user_id) values (bildirim_ac.adres, ben)
    on conflict on constraint bildirim_cihazlari_pkey do update set user_id = ben, eklendi = case when c.user_id = ben then c.eklendi else now() end;
  -- Kişi başına en fazla 5 cihaz; en eskisi düşer.
  delete from public.bildirim_cihazlari c where c.user_id = ben and c.adres not in (
    select x.adres from public.bildirim_cihazlari x where x.user_id = ben order by x.adres = bildirim_ac.adres desc, x.eklendi desc limit 5);
  return '{"tamam":true}';
exception when check_violation then return '{"hata":"adres"}';
end $$;
create or replace function public.bildirim_kapat(adres text) returns void
language sql security definer set search_path = '' as $$
  delete from public.bildirim_cihazlari c where c.adres = bildirim_kapat.adres and c.user_id = auth.uid()
$$;

-- Bugün hedeften kalan süreler (sn). Son 7 günde egzersiz yapmayana egzersiz sayılmaz.
create or replace function public.bugun_kalan(kisi uuid, out okuma int, out nefes int, out okuyor boolean)
language plpgsql stable security definer set search_path = '' as $$
declare
  bugun date := (now() at time zone 'Europe/Istanbul')::date; ayar jsonb; durum jsonb; sn numeric; yakin boolean;
begin
  select veri into ayar from public.kayitlar where user_id = kisi and tablo = 'ayarlar' and id = 'ayar' and not silindi;
  select veri into durum from public.kayitlar where user_id = kisi and tablo = 'durum' and id = 'durum' and not silindi;
  ayar := coalesce(ayar, '{}'::jsonb);
  select coalesce(sum(least(public.js_sayi(veri, 'sure', 0), 43200)), 0) into sn from public.kayitlar
    where user_id = kisi and tablo = 'okumalar' and not silindi and veri -> 'olculdu' = 'true'::jsonb and veri ->> 'tarih' = to_char(bugun, 'YYYY-MM-DD');
  okuma := greatest(0, least(greatest(public.js_sayi(ayar, 'hedef_dk', 30), 1), 600) * 60 - sn)::int;
  select coalesce(sum(least(public.js_sayi(veri, 'sure', 0), 7200)) filter (where veri ->> 'tarih' = to_char(bugun, 'YYYY-MM-DD')), 0), count(*) > 0 into sn, yakin
    from public.kayitlar where user_id = kisi and tablo = 'nefesler' and not silindi and veri -> 'dondu' is distinct from 'true'::jsonb
      and veri ->> 'tarih' between to_char(bugun - 7, 'YYYY-MM-DD') and to_char(bugun, 'YYYY-MM-DD');
  nefes := case when yakin then greatest(0, least(greatest(public.js_sayi(ayar, 'nefes_hedef', 3), 1), 60) * 60 - sn)::int else 0 end;
  okuyor := public.js_sayi(durum, 'baslangic', 0) > extract(epoch from now()) * 1000 - 4 * 3600000;
end $$;

-- Bildirimi alan cihaz yazıyı hazırlarken sorar: başka cihazda okuduğun da hesaba katılsın.
-- Cihazın adresi tahmin edilemez, bu yüzden giriş istemez; sadece kalan süreler döner.
create or replace function public.bildirim_kalan(adres text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('okuma', k.okuma, 'nefes', k.nefes)
  from public.bildirim_cihazlari c, lateral public.bugun_kalan(c.user_id) k where c.adres = bildirim_kalan.adres
$$;

-- Tek cihaza "uyan" isteği gönderir, servisin cevap kodunu döndürür (201: alındı, 0: ulaşılamadı).
create or replace function public.bildirim_gonder(hedef_adres text) returns int
language plpgsql volatile security definer set search_path = extensions as $$
declare kaynak_ text := substring(hedef_adres from '^https://[^/]+'); a public.bildirim_anahtari_gizli; j text; kod int; cevap text; govde text;
begin
  select * into a from public.bildirim_anahtari_gizli;
  -- Kimlik jetonu 12 saat geçerlidir; Apple sık sık yenilenmesini istemiyor, 6 saat aynısı kullanılır.
  select jeton into j from public.bildirim_jetonlari where kaynak = kaynak_ and uretildi > now() - interval '6 hours';
  if j is null then
    govde := public.b64url(convert_to('{"typ":"JWT","alg":"ES256"}', 'UTF8')) || '.' || public.b64url(convert_to(json_build_object('aud', kaynak_,
      'exp', floor(extract(epoch from now()))::bigint + 43200, 'sub', 'https://ebutlpdl-spec.github.io/satirbasi/')::text, 'UTF8'));
    j := govde || '.' || public.es256(a.gizli, govde);
    insert into public.bildirim_jetonlari values (kaynak_, j, now()) on conflict (kaynak) do update set jeton = excluded.jeton, uretildi = excluded.uretildi;
  end if;
  begin perform extensions.http_set_curlopt('CURLOPT_CONNECTTIMEOUT_MS', '3000'); exception when others then null; end;
  begin
    -- TTL: telefon kapalıysa 3 saat, yani gün bitene kadar beklenir.
    select status, content into kod, cevap from extensions.http(('POST', hedef_adres, array[
      extensions.http_header('Authorization', 'vapid t=' || j || ', k=' || public.b64url(a.acik)),
      extensions.http_header('TTL', '10800'), extensions.http_header('Urgency', 'high')
    ], 'application/octet-stream', '')::extensions.http_request);
  exception when others then kod := 0; raise warning 'bildirim: %', sqlerrm;
  end;
  if kod in (404, 410) then delete from public.bildirim_cihazlari c where c.adres = hedef_adres; -- cihaz bildirimi kapatmış
  else
    if kod >= 300 then raise warning 'bildirim: % %', kod, left(cevap, 200); end if;
    update public.bildirim_cihazlari c set durum = kod, durum_zamani = now(), neden = case when kod >= 300 then substring(cevap from '"reason"\s*:\s*"(\w{1,40})"') end where c.adres = hedef_adres;
  end if;
  return kod;
end $$;

-- Ayar açılınca bir deneme bildirimi gider; dakikada en fazla bir kez.
create or replace function public.bildirim_dene(adres text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare kod int;
begin
  update public.bildirim_cihazlari c set denendi = now()
    where c.adres = bildirim_dene.adres and c.user_id = auth.uid() and (c.denendi is null or c.denendi < now() - interval '1 minute');
  if not found then return '{"hata":"bekle"}'; end if;
  kod := public.bildirim_gonder(bildirim_dene.adres);
  return jsonb_strip_nulls(jsonb_build_object('kod', kod, 'neden', (select c.neden from public.bildirim_cihazlari c where c.adres = bildirim_dene.adres)));
end $$;

create or replace function public.aksam_bildirimi() returns int
language plpgsql volatile security definer set search_path = '' as $$
declare c record; n int := 0;
begin
  for c in select b.adres from (select distinct user_id from public.bildirim_cihazlari) k, lateral public.bugun_kalan(k.user_id) h, public.bildirim_cihazlari b
    where b.user_id = k.user_id and (h.okuma > 0 or h.nefes > 0) and not h.okuyor -- o sırada okuyan rahatsız edilmez
  loop
    perform public.bildirim_gonder(c.adres); n := n + 1;
  end loop;
  return n;
end $$;
-- Saat 18:00 (UTC) = Türkiye'de 21:00. Aynı adla yeniden kurulunca eskisinin yerine geçer.
do $$ begin
  if exists (select 1 from pg_namespace n join pg_proc f on f.pronamespace = n.oid where n.nspname = 'cron' and f.proname = 'schedule') then
    perform cron.schedule('satirbasi-aksam', '0 18 * * *', 'select public.aksam_bildirimi()');
  end if;
end $$;

-- Yetkiler: iç fonksiyonlar kapalı, diğerleri sadece giriş yapanlara açık.
revoke execute on function public.uye_ozeti(uuid), public.yeni_kod(), public.kayit_zamani(), public.oda_temizle(),
  public.js_sayi(jsonb, text, numeric), public.js_acik(jsonb, text), public.js_metin(jsonb, text, int),
  public.odalarim(), public.odam(), public.oda_kur(text), public.odaya_katil(text), public.oda_ayril(uuid), public.odadan_ayril(),
  public.oda_uyesini_cikar(uuid, uuid), public.odadan_cikar(uuid), public.hesabimi_sil()
  , public.b64url(bytea), public.bayt_sayi(bytea), public.sayi_bayt(numeric), public.mod_ters(numeric, numeric), public.p256_carp(numeric), public.es256(numeric, text)
  , public.bugun_kalan(uuid), public.bildirim_gonder(text), public.aksam_bildirimi()
  , public.bildirim_anahtari(), public.bildirim_ac(text), public.bildirim_kapat(text), public.bildirim_dene(text), public.bildirim_kalan(text) from public, anon, authenticated;
grant execute on function public.odalarim(), public.odam(), public.oda_kur(text), public.odaya_katil(text), public.oda_ayril(uuid), public.odadan_ayril(),
  public.oda_uyesini_cikar(uuid, uuid), public.odadan_cikar(uuid), public.hesabimi_sil()
  , public.bildirim_anahtari(), public.bildirim_ac(text), public.bildirim_kapat(text), public.bildirim_dene(text) to authenticated;
grant execute on function public.bildirim_kalan(text) to anon, authenticated;

-- ---------------------------------------------------------------- fotoğraflar
-- Herkese kapalı alan; herkes sadece kendi klasörünü (kullanıcı kimliği) görür.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotolar', 'fotolar', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];
drop policy if exists "kendi fotograflari" on storage.objects;
create policy "kendi fotograflari" on storage.objects for all to authenticated
  using (bucket_id = 'fotolar' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'fotolar' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Yeni fonksiyonlar hemen kullanılabilsin.
notify pgrst, 'reload schema';
