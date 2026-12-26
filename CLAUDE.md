# Satırbaşı

Kitap okuma takibi + nefes egzersizi. Ana ekrana eklenen web uygulaması (PWA), tamamen ücretsiz.
Kullanıcı kod bilmez. Uygulamayı iPhone'da ve bilgisayarda kullanır; kurulum adımları bilgisayara göre yazılır. Anlatım kısa ve basit Türkçe.

## Kurallar
- Ücretli hizmet, deneme sürümü ya da kart isteyen kayıt kullanılmaz.
- Kod açıklamaları ve arayüz Türkçe. Gün Europe/Istanbul saatiyle 00.00'da biter.
- Günlük hedef dakikadır. Hedefe, seriye ve odaya sadece sayaçla ölçülen süre sayılır; elle eklenen sadece istatistikte görünür.
- Odada asla görünmez: pazar puanları, notlar, alıntılar, nefes egzersizleri. Oda verisi tek yerden, `odam()` fonksiyonundan okunur.
- PDF kitap, barkod ve "önce nefes sonra oku" özelliği istenmedi; eklenmez.
- Bildirimler sonra birlikte eklenecek.
- Bu depo herkese açık: service_role anahtarı, erişim anahtarı ya da şifre asla konmaz. `supabase.ayar.json` içindeki
  adres ve publishable/anon anahtar herkese açık olacak şekilde tasarlanmıştır (veriyi satır güvenliği korur).
- Aynı alan adında (github.io) başka uygulama da var: yerel depolama adları `satirbasi` ile başlar.

## Yapı
- `src/core` iş kuralları, `src/veri` yerel veritabanı (Dexie) + eşitleme + oda, `src/ekranlar` ekranlar.
- `supabase/schema.sql` tüm sunucu; `supabase/test/calistir.sh` güvenlik testleri (yerel PostgreSQL).
- `npm test` birim testleri, `node e2e/calistir.mjs` ve `node e2e/internetsiz.mjs` tarayıcı testleri (Playwright + yerel PostgreSQL ister).
- `main`e her gönderimde testler çalışır ve GitHub Pages'e yayınlanır.
- Durum ve kararlar: `ILERLEME.md`.
