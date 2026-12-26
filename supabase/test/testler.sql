-- schema.sql güvenlik ve oda testleri. Başarısız kontrol hata verip durdurur.
set client_min_messages = warning;
create function pg_temp.giris(h text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', case when h is null then '' else '00000000-0000-0000-0000-0000000000' || h end, false) $$;
create function pg_temp.esit(gercek anyelement, beklenen anyelement, ad text) returns void language plpgsql as $$
begin
  if gercek is distinct from beklenen then raise exception 'BAŞARISIZ: % (beklenen %, gelen %)', ad, beklenen, gercek; end if;
  raise notice 'tamam: %', ad;
end $$;
create function pg_temp.gun(n int) returns text language sql as $$
  select to_char((now() at time zone 'Europe/Istanbul')::date - n, 'YYYY-MM-DD') $$;
create function pg_temp.uye(h text) returns jsonb language sql as $$
  select u from jsonb_array_elements(public.odam() -> 'uyeler') u where u ->> 'id' = '00000000-0000-0000-0000-0000000000' || h $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
set client_min_messages = notice;

insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000' || h)::uuid, h || '@ornek.test', '{"ad":"Kayıt Adı"}'
from unnest(array['0a','0b','0c']) h;
insert into auth.users (id, email) select ('00000000-0000-0000-0000-0000000000' || n)::uuid, n || '@ornek.test' from generate_series(20, 40) n;

set role authenticated;
select pg_temp.giris('0a');
insert into kayitlar (tablo, id, veri, guncellendi) values
  ('ayarlar','ayar','{"ad":"Elif","hedef_dk":20}',1),
  ('kitaplar','k1','{"ad":"Çalıkuşu","yazar":"R. N. Güntekin","sayfa":400,"suanki":210,"durum":"okunuyor","renk":"#2F6F8F"}',1),
  ('kitaplar','k2',jsonb_build_object('ad','Biten','durum','bitti','bitis',pg_temp.gun(0)),1),
  ('haftalar','h1','{"puan":3,"not":"gizli not"}',1),
  ('alintilar','a1','{"metin":"gizli alinti"}',1),
  ('nefesler','n1','{"sure":60}',1);
insert into kayitlar (tablo, id, veri, guncellendi)
select 'okumalar', 'o' || n, jsonb_build_object('kitap_id','k1','tarih',pg_temp.gun(n),'sure',1200,'hedef',20,'olculdu',true,'zaman',100-n), 1
from unnest(array[0,1,2,4]) n;
insert into kayitlar (tablo, id, veri, guncellendi) values
  ('okumalar','elle',jsonb_build_object('kitap_id','k1','tarih',pg_temp.gun(3),'sure',9000,'hedef',20,'olculdu',false),1),
  ('okumalar','bozuk','{"tarih":"2026-99-99","sure":"abc","olculdu":true}',1);
update kayitlar set veri = '{"ad":"eski"}', guncellendi = 0 where id = 'ayar';
select pg_temp.esit((select veri ->> 'ad' from kayitlar where id = 'ayar'), 'Elif', 'eski değişiklik yenisini ezemez');

select pg_temp.giris('0b');
select pg_temp.esit((select count(*) from kayitlar), 0::bigint, 'B, A''nın kayıtlarını göremez');
with g as (update kayitlar set silindi = true returning 1) select pg_temp.esit((select count(*) from g), 0::bigint, 'B, A''nın kayıtlarını değiştiremez');
do $$ begin
  insert into public.kayitlar (user_id, tablo, id) values ('00000000-0000-0000-0000-00000000000a','okumalar','x');
  raise exception 'BAŞARISIZ: başkası adına yazıldı';
exception when insufficient_privilege then raise notice 'tamam: başkası adına yazılamaz'; end $$;
do $$ begin
  perform 1 from public.oda_uyeleri; raise exception 'BAŞARISIZ: üye tablosu okundu';
exception when insufficient_privilege then raise notice 'tamam: üye tablosu doğrudan okunamaz'; end $$;
do $$ begin
  perform public.uye_ozeti('00000000-0000-0000-0000-00000000000a'); raise exception 'BAŞARISIZ: özet okundu';
exception when insufficient_privilege then raise notice 'tamam: üye özeti doğrudan okunamaz'; end $$;

select pg_temp.giris('0a');
select set_config('t.kod', oda_kur('Okuma odası') ->> 'kod', false);
select pg_temp.esit(length(current_setting('t.kod')), 6, 'kod 6 karakter');
select pg_temp.esit(oda_kur('İkinci') ->> 'hata', 'zaten', 'ikinci oda kurulamaz');
select pg_temp.giris('0c');
select pg_temp.esit(odam(), null::jsonb, 'üye olmayan odayı göremez');
select pg_temp.esit(odaya_katil('YANLIS') ->> 'hata', 'kod', 'yanlış kod');
select count(odaya_katil('YANLIS')) from generate_series(1, 9);
select pg_temp.esit(odaya_katil(current_setting('t.kod')) ->> 'hata', 'cok_deneme', 'çok deneme engellenir');
select pg_temp.giris('0b');
select pg_temp.esit(odaya_katil(' ' || lower(current_setting('t.kod')) || ' ') ->> 'tamam', 'true', 'küçük harfle katılınır');
select pg_temp.esit(jsonb_array_length(odam() -> 'uyeler'), 2, 'iki üye');
select pg_temp.esit(pg_temp.uye('0a') ->> 'ad', 'Elif', 'ad ayardan gelir');
select pg_temp.esit(pg_temp.uye('0b') ->> 'ad', 'Kayıt Adı', 'ayar yoksa kayıt adı');
select pg_temp.esit((pg_temp.uye('0a') ->> 'bugun_sn')::int, 1200, 'bugünkü süre');
select pg_temp.esit((pg_temp.uye('0a') ->> 'seri')::int, 3, 'seri: elle eklenen gün sayılmaz');
select pg_temp.esit((pg_temp.uye('0b') ->> 'seri')::int, 0, 'okumayanın serisi 0');
select pg_temp.esit(jsonb_array_length(pg_temp.uye('0a') -> 'hafta_sn'), extract(isodow from now() at time zone 'Europe/Istanbul')::int, 'hafta bugüne kadar');
select pg_temp.esit(pg_temp.uye('0a') -> 'kitap' ->> 'ad', 'Çalıkuşu', 'okuduğu kitap');
select pg_temp.esit((pg_temp.uye('0a') ->> 'biten_yil')::int, 1, 'biten kitap');
select pg_temp.esit(odam()::text ~ 'gizli|puan|alinti|nefes', false, 'puan, not, alıntı ve nefes odada yok');
select pg_temp.esit(odadan_cikar('00000000-0000-0000-0000-00000000000a') ->> 'hata', 'yetki', 'kurucu olmayan çıkaramaz');

select pg_temp.giris('0a');
insert into kayitlar (tablo, id, veri, guncellendi) values ('durum','durum',jsonb_build_object('kitap_id','k1','baslangic',extract(epoch from now())*1000-60000),1);
select pg_temp.esit((pg_temp.uye('0a') ->> 'okuyor_sn')::int between 59 and 62, true, 'şu an okuyor');
update kayitlar set veri = veri || '{"hedef_dk":45,"goster_kitap":false,"goster_suan":false,"goster_biten":false}', guncellendi = 5 where id = 'ayar';
select pg_temp.giris('0b');
select pg_temp.esit(pg_temp.uye('0a') ?| array['kitap','okuyor_sn','biten_yil'], false, 'kapatılan bilgiler gelmez');
select pg_temp.esit((pg_temp.uye('0a') ->> 'seri')::int, 2, 'hedef artınca geçmiş günler bozulmaz, bugün yeniden bakılır');

-- 20 kişi sınırı
select pg_temp.esit((select count(*) from (select n, pg_temp.giris(n::text), odaya_katil(current_setting('t.kod')) s from generate_series(20, 40) n offset 0) q where s ? 'tamam'), 18::bigint, 'oda 20 kişiyle sınırlı');
select pg_temp.giris('0a');
select pg_temp.esit(length(odadan_cikar('00000000-0000-0000-0000-00000000000b') ->> 'kod'), 6, 'kurucu çıkarır, kod yenilenir');
select pg_temp.esit(odam() ->> 'kod' <> current_setting('t.kod'), true, 'eski kod geçersiz');
select odadan_ayril();
select pg_temp.esit(odam(), null::jsonb, 'ayrılınca oda görünmez');
select pg_temp.giris('20');
select pg_temp.esit(odam() ->> 'kuran', '00000000-0000-0000-0000-000000000020', 'oda en eski üyeye geçer');

insert into storage.objects (bucket_id, name) values ('fotolar', '00000000-0000-0000-0000-000000000020/f.jpg');
select pg_temp.giris('0b');
select pg_temp.esit((select count(*) from storage.objects), 0::bigint, 'başkasının fotoğrafı görünmez');
do $$ begin
  insert into storage.objects (bucket_id, name) values ('fotolar', '00000000-0000-0000-0000-000000000020/g.jpg');
  raise exception 'BAŞARISIZ: başkasının klasörüne yazıldı';
exception when insufficient_privilege then raise notice 'tamam: başkasının klasörüne yazılamaz'; end $$;
set role anon;
do $$ begin perform 1 from public.kayitlar; raise exception 'BAŞARISIZ: girişsiz okundu';
exception when insufficient_privilege then raise notice 'tamam: girişsiz okunamaz'; end $$;
do $$ begin perform public.odam(); raise exception 'BAŞARISIZ: girişsiz oda';
exception when insufficient_privilege then raise notice 'tamam: girişsiz oda okunamaz'; end $$;
set role authenticated;
select pg_temp.giris('0a');
select hesabimi_sil();
reset role;
select pg_temp.esit((select count(*) from kayitlar where user_id = '00000000-0000-0000-0000-00000000000a'), 0::bigint, 'hesap silinince kayıtlar silinir');
