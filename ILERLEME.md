# İlerleme

## Biten
- Tüm ekranlar, okuma sayacı, nefes egzersizleri, alıntılar, istatistik, kitap sonu kartı, yedek.
- Hesap, eşitleme, oda (`supabase/schema.sql`). Güvenlik kuralları yerel PostgreSQL ile test edildi.
- İki kullanıcı ve iki cihazla uçtan uca test (`e2e/calistir.mjs`), internetsiz ve dar ekran testi (`e2e/internetsiz.mjs`).

- Bilgisayar düzeni (solda menü) ve "Bu cihaza yükle" düğmesi (Chrome, Edge). Kurulum rehberi bilgisayara göre yazıldı.

## Kalan
- GitHub Pages'in açılması (Settings > Pages > Source: GitHub Actions). Depo sahibi yapar.
- Supabase projesinin kurulması ve `supabase.ayar.json` içine adres ile publishable anahtarın yazılması.
  Boşken uygulama telefonda tek başına çalışır; hesap ve oda gizlidir.
- Bildirimler: kullanıcıyla birlikte, sonra.

## Kararlar
- Pazar sorusu: pazar günü ilk egzersizden sonra sorulur, aynı gün değiştirilebilir. O gün egzersiz yoksa sonraki açılışta bir kez sorulur.
- Sayacı unutan kişi bitirirken süreyi azaltabilir, artıramaz.
- Hedef değişince geçmiş günler etkilenmez: her okuma o günkü hedefi saklar.
- Odadan çıkarılan kişi geri giremesin diye davet kodu değişir.
- Şifre yenileme: Supabase'in ücretsiz e-postası sadece proje sahibinin adresine gider; arkadaşlar için çalışmaz.
- Hesaba girerken hesaptaki ayarlar telefondakinin yerine geçer; kitaplar ve okumalar birleşir.
- Çalışan sayaç cihaza özeldir, eşitlenmez; kaydedilen okuma eşitlenir.
- Tarayıcı testleri aynı anda değil sırayla çalıştırılır (ikisi de derleme yapar).
