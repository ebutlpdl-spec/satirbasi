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
-- Bir kişi aynı anda tek odada olabilir (user_id birincil anahtar).
create table if not exists public.oda_uyeleri (
  user_id uuid primary key references auth.users(id) on delete cascade,
  oda_id uuid not null references public.odalar(id) on delete cascade,
  katildi timestamptz not null default now()
);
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

-- Bir kişinin odada görünen bilgileri. Sadece odam() çağırır.
create or replace function public.uye_ozeti(kisi uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  bugun date := (now() at time zone 'Europe/Istanbul')::date;
  pzt date := bugun - (extract(isodow from bugun)::int - 1);
  ayar jsonb; durum jsonb; kitap jsonb; sonuc jsonb;
  hedef int; seri int; bugun_sn int; hafta jsonb; hafta_tamam jsonb; biten int;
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
  return sonuc;
end $$;

-- Oda ekranının TEK kaynağı: sadece çağıranın kendi odası döner.
create or replace function public.odam() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare ben uuid := auth.uid(); o public.odalar;
begin
  if ben is null then return null; end if;
  select od.* into o from public.oda_uyeleri u join public.odalar od on od.id = u.oda_id where u.user_id = ben;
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
  if exists (select 1 from public.oda_uyeleri where user_id = ben) then return '{"hata":"zaten"}'; end if;
  loop
    k := public.yeni_kod();
    exit when not exists (select 1 from public.odalar where kod = k);
  end loop;
  insert into public.odalar (ad, kod, kuran) values (trim(oda_adi), k, ben) returning id into yeni;
  insert into public.oda_uyeleri (user_id, oda_id) values (ben, yeni);
  return jsonb_build_object('kod', k);
end $$;

create or replace function public.odaya_katil(davet_kodu text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare ben uuid := auth.uid(); hedef_oda uuid;
begin
  if ben is null then return '{"hata":"giris"}'; end if;
  perform pg_advisory_xact_lock(hashtext(ben::text));
  if exists (select 1 from public.oda_uyeleri where user_id = ben) then return '{"hata":"zaten"}'; end if;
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
  if (select count(*) from public.oda_uyeleri where oda_id = hedef_oda) >= 20 then return '{"hata":"dolu"}'; end if;
  insert into public.oda_uyeleri (user_id, oda_id) values (ben, hedef_oda);
  return '{"tamam":true}';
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

create or replace function public.odadan_ayril() returns void
language sql security definer set search_path = '' as $$
  delete from public.oda_uyeleri where user_id = auth.uid()
$$;

-- Odayı kuran kişi birini çıkarabilir; kod da değişir ki aynı kodla geri girilmesin.
create or replace function public.odadan_cikar(kisi uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o uuid; k text;
begin
  select id into o from public.odalar where kuran = auth.uid()
    and id = (select oda_id from public.oda_uyeleri where user_id = auth.uid());
  if o is null or kisi = auth.uid() then return '{"hata":"yetki"}'; end if;
  delete from public.oda_uyeleri where user_id = kisi and oda_id = o;
  if not found then return '{"hata":"yok"}'; end if;
  loop
    k := public.yeni_kod();
    exit when not exists (select 1 from public.odalar where kod = k);
  end loop;
  update public.odalar set kod = k where id = o;
  return jsonb_build_object('kod', k);
end $$;

create or replace function public.hesabimi_sil() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

-- Yetkiler: iç fonksiyonlar kapalı, diğerleri sadece giriş yapanlara açık.
revoke execute on function public.uye_ozeti(uuid), public.yeni_kod(), public.kayit_zamani(), public.oda_temizle(),
  public.js_sayi(jsonb, text, numeric), public.js_acik(jsonb, text), public.js_metin(jsonb, text, int),
  public.odam(), public.oda_kur(text), public.odaya_katil(text), public.odadan_ayril(),
  public.odadan_cikar(uuid), public.hesabimi_sil() from public, anon, authenticated;
grant execute on function public.odam(), public.oda_kur(text), public.odaya_katil(text), public.odadan_ayril(),
  public.odadan_cikar(uuid), public.hesabimi_sil() to authenticated;

-- ---------------------------------------------------------------- fotoğraflar
-- Herkese kapalı alan; herkes sadece kendi klasörünü (kullanıcı kimliği) görür.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotolar', 'fotolar', false, 1048576, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 1048576, allowed_mime_types = array['image/jpeg'];
drop policy if exists "kendi fotograflari" on storage.objects;
create policy "kendi fotograflari" on storage.objects for all to authenticated
  using (bucket_id = 'fotolar' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'fotolar' and (storage.foldername(name))[1] = (select auth.uid())::text);
