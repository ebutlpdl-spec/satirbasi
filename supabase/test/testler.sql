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
select pg_temp.esit(odam()::text ~ 'gizli|puan|alinti|nefes', false, 'puan, not, alıntı ve (açılmadıkça) nefes odada yok');
select pg_temp.esit(odalarim()::text ~ 'gizli|puan|alinti|nefes', false, 'odalarim da aynı bilgileri saklar');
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

-- Birden fazla oda
select pg_temp.giris('0a');
select set_config('t.o1', oda_kur('Birinci') ->> 'id', false);
select set_config('t.o2', oda_kur('İkinci') ->> 'id', false);
select set_config('t.k1', odalarim() -> 'odalar' -> 0 ->> 'kod', false), set_config('t.k2', odalarim() -> 'odalar' -> 1 ->> 'kod', false);
select pg_temp.esit(odalarim() -> 'odalar' -> 0 ->> 'ad', 'Birinci', 'odalar katılma sırasıyla');
select pg_temp.giris('0b');
select pg_temp.esit(odaya_katil(current_setting('t.k1')) ->> 'id', current_setting('t.o1'), 'birinci odaya katılınır');
select pg_temp.esit(odaya_katil(current_setting('t.k2')) ->> 'id', current_setting('t.o2'), 'ikinci odaya da katılınır');
select pg_temp.esit(odaya_katil(current_setting('t.k2')) ->> 'hata', 'zaten', 'aynı odaya iki kez girilmez');
select pg_temp.esit(jsonb_array_length(odalarim() -> 'odalar'), 2, 'iki oda görünür');
select pg_temp.esit(jsonb_array_length(odalarim() -> 'kisiler'), 2, 'iki odadaki aynı kişi bir kez gelir');
select pg_temp.esit(odalarim() ->> 'ben', '00000000-0000-0000-0000-00000000000b', 'ben');
select pg_temp.esit(odam() ->> 'ad', 'Birinci', 'eski sürüm ilk odayı görür');
select pg_temp.esit(oda_uyesini_cikar(current_setting('t.o1')::uuid, '00000000-0000-0000-0000-00000000000a') ->> 'hata', 'yetki', 'kurucu olmayan çıkaramaz (çoklu oda)');
select pg_temp.giris('0c');
select pg_temp.esit(odalarim() -> 'odalar', '[]'::jsonb, 'odası olmayan boş liste alır');
select pg_temp.esit(odalarim() -> 'kisiler', '[]'::jsonb, 'odası olmayan kimseyi göremez');
select pg_temp.esit(oda_uyesini_cikar(current_setting('t.o1')::uuid, '00000000-0000-0000-0000-00000000000b') ->> 'hata', 'yetki', 'dışarıdan biri çıkaramaz');
select oda_ayril(current_setting('t.o1')::uuid);
do $$ begin
  perform public.uye_ozeti('00000000-0000-0000-0000-00000000000a'); raise exception 'BAŞARISIZ: özet okundu';
exception when insufficient_privilege then raise notice 'tamam: üye özeti hâlâ doğrudan okunamaz'; end $$;
select pg_temp.giris('0a');
select pg_temp.esit(length(oda_uyesini_cikar(current_setting('t.o2')::uuid, '00000000-0000-0000-0000-00000000000b') ->> 'kod'), 6, 'ikinci odadan çıkarılır');
select pg_temp.esit(odalarim() -> 'odalar' -> 0 ->> 'kod', current_setting('t.k1'), 'diğer odanın kodu değişmez');
select pg_temp.giris('0b');
select pg_temp.esit(jsonb_array_length(odalarim() -> 'odalar'), 1, 'sadece o odadan çıkmış olur');
select count(oda_kur('Oda ' || n)) from generate_series(1, 4) n;
select pg_temp.esit(oda_kur('Altıncı') ->> 'hata', 'cok_oda', 'en fazla 5 oda kurulur');
select pg_temp.giris('0a');
select set_config('t.k2', odalarim() -> 'odalar' -> 1 ->> 'kod', false);
select pg_temp.giris('0b');
select pg_temp.esit(odaya_katil(current_setting('t.k2')) ->> 'hata', 'cok_oda', 'en fazla 5 odaya katılınır');
select odadan_ayril();
select pg_temp.esit(jsonb_array_length(odalarim() -> 'odalar'), 4, 'eski sürümde ayrılmak sadece ilk odadan ayırır');
select pg_temp.giris('0a');
select oda_ayril(current_setting('t.o1')::uuid);
select pg_temp.esit(odalarim() -> 'odalar' -> 0 ->> 'id', current_setting('t.o2'), 'ayrılınca diğer oda kalır');

-- Egzersiz: kapalı gelir, açılınca süre, hedef ve seri görünür
create function pg_temp.nefes() returns jsonb language sql as $$ select odalarim() -> 'kisiler' -> 0 -> 'nefes' $$;
delete from kayitlar where tablo = 'nefesler';
insert into kayitlar (tablo, id, veri, guncellendi) values
  ('nefesler','b1',jsonb_build_object('tarih',pg_temp.gun(0),'sure',60,'hedef',3,'zaman',90),1),
  ('nefesler','b2',jsonb_build_object('tarih',pg_temp.gun(0),'sure',64,'hedef',3,'zaman',91),1),
  ('nefesler','d1',jsonb_build_object('tarih',pg_temp.gun(1),'sure',180,'hedef',3,'zaman',80),1),
  ('nefesler','e1',jsonb_build_object('tarih',pg_temp.gun(3),'sure',57,'zaman',60),1),
  ('nefesler','e2',jsonb_build_object('tarih',pg_temp.gun(4),'sure',60,'hedef',2,'zaman',50),1);
select pg_temp.esit(pg_temp.nefes(), null::jsonb, 'egzersiz açılmadıkça görünmez');
update kayitlar set veri = veri || '{"goster_nefes":true,"nefes_hedef":3}', guncellendi = 9 where id = 'ayar';
select pg_temp.esit(pg_temp.nefes(), '{"sn":124,"seri":1,"hedef":3}'::jsonb, 'açılınca bugünkü süre, hedef, seri');
update kayitlar set veri = veri || '{"nefes_hedef":2}', guncellendi = 10 where id = 'ayar';
select pg_temp.esit((pg_temp.nefes() ->> 'seri')::int, 2, 'bugünkü hedefe ulaşınca bugün sayılır');
insert into kayitlar (tablo, id, veri, guncellendi) values ('nefesler','dondur',jsonb_build_object('tarih',pg_temp.gun(2),'sure',0,'zaman',95,'tur','dondur','dondu',true),1);
select pg_temp.esit((pg_temp.nefes() ->> 'seri')::int, 3, 'dondurulan gün seriyi sürdürür, gün eklemez');
insert into kayitlar (tablo, id, veri, guncellendi)
select 'nefesler', 'f' || n, jsonb_build_object('tarih', to_char(((now() at time zone 'Europe/Istanbul')::date - 2 - extract(day from (now() at time zone 'Europe/Istanbul')::date - 2)::int + n), 'YYYY-MM-DD'), 'sure', 0, 'dondu', true), 1
from generate_series(1, 2) n where extract(day from (now() at time zone 'Europe/Istanbul')::date - 2) > 2;
select pg_temp.esit((pg_temp.nefes() ->> 'seri')::int, case when extract(day from (now() at time zone 'Europe/Istanbul')::date - 2) > 2 then 2 else 3 end, 'ayda en çok iki gün dondurulur');
delete from kayitlar where tablo = 'nefesler';
select pg_temp.esit(pg_temp.nefes(), '{"sn":0,"seri":0,"hedef":2}'::jsonb, 'egzersiz yoksa sıfır');

select pg_temp.giris('20');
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

-- ---------------------------------------------------------------- akşam bildirimi
select pg_temp.esit((select count(*) || ' ' || min(schedule) from cron.job), '1 0 18 * * *', 'bildirim her akşam 21:00''e (18:00 UTC) kurulu, ikinci kurulum çoğaltmaz');
create function pg_temp.adres(h text, kod int default 201) returns text language sql as $$ select 'https://web.push.apple.com/' || h || '-kod' || kod $$;
create function pg_temp.akşam() returns text language plpgsql as $$
begin truncate extensions.istekler; perform public.aksam_bildirimi();
  return coalesce((select string_agg(substring((r).uri from '[^/]+$'), ' ' order by (r).uri) from extensions.istekler), ''); end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;
delete from public.kayitlar where user_id = '00000000-0000-0000-0000-00000000000b';

set role anon;
do $$ begin perform public.bildirim_ac('https://web.push.apple.com/x'); raise exception 'BAŞARISIZ: girişsiz bildirim açıldı';
exception when insufficient_privilege then raise notice 'tamam: girişsiz bildirim açılamaz'; end $$;
set role authenticated;
do $$ declare f text; begin
  foreach f in array array['public.aksam_bildirimi()', 'public.bildirim_gonder(''x'')', 'public.bugun_kalan(auth.uid())', 'public.es256(1,''x'')', '(select gizli from public.bildirim_anahtari_gizli)', '(select count(*) from public.bildirim_cihazlari)', '(select count(*) from public.bildirim_jetonlari)'] loop
    begin execute 'select ' || f; raise exception 'BAŞARISIZ: % açık', f;
    exception when insufficient_privilege then raise notice 'tamam: % kapalı', f; end;
  end loop;
end $$;
select pg_temp.giris('0b');
select pg_temp.esit(length(bildirim_anahtari()), 87, 'açık anahtar 65 bayt');
select pg_temp.esit(bildirim_ac('https://kotu.example.com/x') ->> 'hata', 'adres', 'bilinmeyen adrese istek gitmez');
select pg_temp.esit(bildirim_ac('https://web.push.apple.com.kotu.com/x') ->> 'hata', 'adres', 'benzer adrese istek gitmez');
select pg_temp.esit(bildirim_ac('https://web.push.apple.com/x@kotu.com y') ->> 'hata', 'adres', 'boşluklu adres alınmaz');
select pg_temp.esit(bildirim_ac(pg_temp.adres('b')) ->> 'tamam', 'true', 'bildirim açıldı');
select pg_temp.esit(bildirim_dene(pg_temp.adres('b')) ->> 'kod', '201', 'deneme bildirimi gitti');
select pg_temp.esit(bildirim_dene(pg_temp.adres('b')) ->> 'hata', 'bekle', 'deneme dakikada bir kez');
select pg_temp.esit(bildirim_ac(pg_temp.adres('b', 400)) ->> 'tamam', 'true', 'ikinci cihaz');
select pg_temp.esit(bildirim_dene(pg_temp.adres('b', 400)), '{"kod":400,"neden":"BadWebPushTopic"}', 'servis reddederse nedeni görünür');
select bildirim_kapat(pg_temp.adres('b', 400));
select pg_temp.giris('0c');
select pg_temp.esit(bildirim_dene(pg_temp.adres('b')) ->> 'hata', 'bekle', 'başkasının cihazına deneme gitmez');
select bildirim_kapat(pg_temp.adres('b'));
reset role;
select pg_temp.esit((select count(*) from bildirim_cihazlari), 1::bigint, 'başkasının bildirimi kapatılamaz');
select pg_temp.esit((select (r).method || (r).content || length((r).content) || ((r).headers)[2].value from extensions.istekler limit 1), 'POST010800', 'istek içeriksiz, 3 saat bekler');
select pg_temp.esit((select count(*) from extensions.istekler, unnest((r).headers) h where h.field not in ('Authorization', 'TTL', 'Urgency')), 0::bigint, 'istekte fazladan başlık yok');

-- Hedef durumuna göre
select pg_temp.esit(pg_temp.akşam(), 'b-kod201', 'hiç okumayana gider');
set role authenticated; select pg_temp.giris('0b');
insert into kayitlar (tablo, id, veri, guncellendi) values ('ayarlar','ayar','{"hedef_dk":20,"nefes_hedef":2}',1),
  ('okumalar','o1',jsonb_build_object('tarih',pg_temp.gun(0),'sure',600,'olculdu',true),1), ('okumalar','elle',jsonb_build_object('tarih',pg_temp.gun(0),'sure',6000,'olculdu',false),1),
  ('okumalar','dun',jsonb_build_object('tarih',pg_temp.gun(1),'sure',6000,'olculdu',true),1);
set role anon; select pg_temp.giris(null);
select pg_temp.esit(bildirim_kalan(pg_temp.adres('b')), '{"okuma":600,"nefes":0}', 'kalan süre: elle ve dünkü sayılmaz, hiç egzersiz yapmayana egzersiz yok');
select pg_temp.esit(bildirim_kalan(pg_temp.adres('yok')), null, 'bilinmeyen adrese bilgi dönmez');
reset role;
select pg_temp.esit(pg_temp.akşam(), 'b-kod201', 'hedefi eksik olana gider');
set role authenticated; select pg_temp.giris('0b');
insert into kayitlar (tablo, id, veri, guncellendi) values ('durum','durum',jsonb_build_object('baslangic', extract(epoch from now())*1000 - 600000),1);
reset role; select pg_temp.esit(pg_temp.akşam(), '', 'o sırada okuyana gitmez');
set role authenticated; select pg_temp.giris('0b');
update kayitlar set veri = jsonb_build_object('baslangic', extract(epoch from now())*1000 - 5*3600000), guncellendi = 2 where tablo = 'durum';
reset role; select pg_temp.esit(pg_temp.akşam(), 'b-kod201', 'unutulmuş sayaç bildirimi engellemez');
set role authenticated; select pg_temp.giris('0b');
insert into kayitlar (tablo, id, veri, guncellendi) values ('okumalar','o2',jsonb_build_object('tarih',pg_temp.gun(0),'sure',600,'olculdu',true),1);
reset role; select pg_temp.esit(pg_temp.akşam(), '', 'hedefi tamam olana gitmez');
set role authenticated; select pg_temp.giris('0b');
insert into kayitlar (tablo, id, veri, guncellendi) values ('nefesler','n1',jsonb_build_object('tarih',pg_temp.gun(9),'sure',300),1), ('nefesler','n2',jsonb_build_object('tarih',pg_temp.gun(1),'sure',0,'dondu',true),1);
reset role; select pg_temp.esit(pg_temp.akşam(), '', 'bir haftadır egzersiz yapmayana egzersiz hatırlatılmaz');
set role authenticated; select pg_temp.giris('0b');
insert into kayitlar (tablo, id, veri, guncellendi) values ('nefesler','n3',jsonb_build_object('tarih',pg_temp.gun(2),'sure',60),1), ('nefesler','n4',jsonb_build_object('tarih',pg_temp.gun(0),'sure',60),1);
reset role; select pg_temp.esit(pg_temp.akşam(), 'b-kod201', 'egzersizi eksik kalana gider');
select pg_temp.esit(bildirim_kalan(pg_temp.adres('b')), '{"okuma":0,"nefes":60}', 'sadece egzersiz kaldı');

-- Cihazlar
set role authenticated; select pg_temp.giris('0b');
select bildirim_ac(pg_temp.adres('b2', 410)), bildirim_ac(pg_temp.adres('b3', 0)), bildirim_ac(pg_temp.adres('b4', 403));
reset role; select pg_temp.esit(pg_temp.akşam(), 'b-kod201 b2-kod410 b4-kod403', 'bir cihazın hatası diğerlerini durdurmaz');
select pg_temp.esit((select string_agg(coalesce(durum, -1)::text, ' ' order by adres) from bildirim_cihazlari), '201 0 403', 'kapanan cihaz silinir, son cevap yazılır');
set role authenticated; select pg_temp.giris('0b');
do $$ begin for i in 5..9 loop perform public.bildirim_ac('https://fcm.googleapis.com/fcm/send/' || i); perform pg_sleep(0.002); end loop; end $$;
reset role;
select pg_temp.esit((select count(*) from bildirim_cihazlari), 5::bigint, 'kişi başına en fazla 5 cihaz');
set role authenticated; select pg_temp.giris('0c');
select bildirim_ac('https://fcm.googleapis.com/fcm/send/9');
reset role;
select pg_temp.esit((select right(user_id::text, 2) from bildirim_cihazlari where adres like '%/9'), '0c', 'aynı cihazda hesap değişince bildirim yeni hesaba geçer');
select pg_temp.akşam(); select pg_temp.akşam();
select pg_temp.esit((select count(*) from bildirim_jetonlari), 2::bigint, 'servis başına tek kimlik jetonu');
set role authenticated; select pg_temp.giris('0c'); select hesabimi_sil(); reset role;
select pg_temp.esit((select count(*) from bildirim_cihazlari where adres like '%/9'), 0::bigint, 'hesap silinince cihaz da silinir');
alter function extensions.http(extensions.http_request) rename to http_yok; create function cron.schedule(text, text) returns bigint language sql as 'select 1::bigint';
set role authenticated; select pg_temp.giris('0b');
select pg_temp.esit(bildirim_anahtari(), null, 'gönderme parçası yoksa uygulama ayarı gizler');
reset role; alter function extensions.http_yok(extensions.http_request) rename to http;
