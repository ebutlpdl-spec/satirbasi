# İlerleme

## Biten
- Tüm ekranlar, okuma sayacı, nefes egzersizleri, alıntılar, istatistik, kitap sonu kartı, yedek.
- Hesap, eşitleme, oda (`supabase/schema.sql`). Güvenlik kuralları yerel PostgreSQL ile test edildi.
- İki kullanıcı ve iki cihazla uçtan uca test (`e2e/calistir.mjs`), internetsiz ve dar ekran testi (`e2e/internetsiz.mjs`).
- Bilgisayar düzeni (solda menü) ve "Bu cihaza yükle" düğmesi (Chrome, Edge). Kurulum rehberi bilgisayara göre yazıldı.
- GitHub Pages açıldı, uygulama yayında: https://ebutlpdl-spec.github.io/satirbasi/
- Kitabı uygulamada okuma: EPUB, PDF (sayfa ve metin görünümü), taranmış PDF (yazıya çevirme cihazda), 31 hazır kitap, yazı boyutu, renk, soluk yerleri, kaldığın yer, süre.
- Sesli okuma: kayıt, takılma ve farklı okuma bulma (cihazda), sonuç, düzeltme, haftalık gidiş, deneme okuması. Ayarlar'dan açılır.
- Ekran geçişleri, aşağıdan açılan bölmeler, dokunma tepkileri, iPhone açılış resimleri.
- Testler: `npm test`, `node e2e/calistir.mjs`, `node e2e/internetsiz.mjs`, `node e2e/okuma.mjs` (yayın sürümü, internetsiz okuma ve sesli okuma).
- Egzersiz: günlük hedef (varsayılan 3 dk), elle süre (1-60 dk), seri, ayda 2 isteğe bağlı dondurma (Nefes ekranındaki kart).
- Birden fazla oda (en fazla 5; oda adına dokununca liste açılır) ve egzersizi odada isteğe bağlı gösterme (kapalı gelir).
- Akşam hatırlatması (1.4): Ayarlar'dan açılır, hedef eksikse 21.00'de günde tek bildirim. Testi `node e2e/bildirim.mjs`.
- Veritabanı 27 Aralık 2026'da 1.3'e yükseltildi; birden fazla oda ve odada egzersiz gerçek sunucuda denendi (`e2e/canli.mjs`).
- Supabase projesi kuruldu ve bağlandı. Gerçek sunucuda deneme: `ADRES=… node e2e/canli.mjs` (geçici hesap açar ve siler).

## Kalan
- Gerçek iPhone'da deneme: geçişler, mikrofon, sesli okumanın doğruluğu.
- Bildirim düzeltmesi (1.4.1) için `supabase/schema.sql` Supabase'de bir kez daha çalıştırılacak (kullanıcı). 1.4.0'da Apple 400 verdi: `Topic: aksam` 5 harfti, Apple etiketi base64url olarak çözüyor ve bu uzunluğu reddediyor. Etiket kaldırıldı; reddedilirse nedeni artık uygulamada yazar. İmza doğru (bozuk imzada 403 dönüyor). Gerçek telefona ulaştığı henüz görülmedi.

## Kararlar
- Pazar sorusu: pazar günü ilk egzersizden sonra sorulur, aynı gün değiştirilebilir. O gün egzersiz yoksa sonraki açılışta bir kez sorulur.
- Egzersiz serisinde eksik gün kendiliğinden dondurulmaz; son bir haftadaki eksik, haklar yetiyorsa önerilir. Hak, dondurulan günün ayından düşer. Dondurulan gün seriyi bozmaz, gün de eklemez. Hedef gelmeden önceki egzersizler hedefe ulaşmış sayılır.
- Eski sürümler için `odam()`, `odadan_ayril()` ve `odadan_cikar()` ilk katılınan odayla çalışmayı sürdürür. `supabase/test/sema_1_2.sql` yükseltme testi içindir.
- Bildirim ücretsiz ve ek sunucusuz: zamanlamayı `pg_cron` (18:00 UTC), gönderimi `http` eklentisi yapar, kimlik imzası (ES256) `schema.sql` içindedir ve testte Node ile doğrulanır. İstek içeriksizdir; yazıyı cihazdaki `public/bildirim.js` yazar, kalan süreyi cihazdan ve sunucudan alıp küçüğünü gösterir.
- Son 7 günde egzersiz yapmayana egzersiz hatırlatılmaz; o sırada sayacı açık olana bildirim gitmez. Arkadaş bildirimi yok (kullanıcı istemedi).
- Sayacı unutan kişi bitirirken süreyi azaltabilir, artıramaz.
- Hedef değişince geçmiş günler etkilenmez: her okuma o günkü hedefi saklar.
- Odadan çıkarılan kişi geri giremesin diye davet kodu değişir.
- Şifre yenileme: Supabase'in ücretsiz e-postası sadece proje sahibinin adresine gider; arkadaşlar için çalışmaz.
- Hesaba girerken hesaptaki ayarlar telefondakinin yerine geçer; kitaplar ve okumalar birleşir.
- Çalışan sayaç cihaza özeldir, eşitlenmez; kaydedilen okuma eşitlenir.
- Ses ölçümü: konuşma modeli kitabın metniyle hizalanır (`src/ses`). Her hece arasından 48 ipucu çıkarılır (`aday.ts`), karar ağaçları takılma olasılığı verir (`tart.ts`, `agaclar.json`; eğitimi `araclar/ses`). Uzun durma, farklı okuma ve atlama kuralla bulunur.
- Ölçümün emin olamadığı yerler sonuçta "Burada takıldın mı?" diye sorulur (okuma başına en çok 10); cevapsız kalan hiçbir sayıya girmez. Cevaplar cihazda kalır, `ogren.ts` bunlarla sınırları kişiye göre az az kaydırır. Taklit cevaplarla denendi: ölçümün iyi olduğu seste değiştirmiyor, gürültülü ve farklı seslerde yanlış işareti azaltıyor.
- Eğitimde kullanılmayan kayıtlarda sonuç (yapay takılmalar, 1.1 → 1.2): 1003 takılmanın %89,0 → %94,1'i, sorularla %97,7'si; dakikada yanlış işaret 0,38 → 0,22. Daha zor 1083 takılmada %82,1 → %90,3, sorularla %95,9; yanlış 0,89 → 0,43. Uzun, gürültülü ve yankılı oturumlarda yanlış 1,2-2,1 → 0,5-0,6. Gerçek kişilerin sesinde sonuç farklı olabilir.
- Ses kaydı kendi biçimimizde saklanır (dakikası 0,5 MB); kullanıcı istemezse sonuç ekranından çıkınca silinir. Sesli okuma sonuçları ve kitap dosyaları sunucuya gitmez.
- iPhone'da ses motoru "çalışıyor" deyip hiç ses vermeyebiliyor (27 Aralık'ta gerçek cihazda görüldü). Motor artık mikrofondan sonra kurulur; ses gelmezse sırayla uyandırma, yeni motor, yeni mikrofon ve telefonun kendi kaydedicisi denenir (`src/ses/kayit.ts`). Ses gelmeden kayıt başlamaz. Taklidi: `node e2e/mikrofon.mjs`.
- iPhone'da saatin olduğu şerit `theme-color` ile değil `html`/`body` zemin rengiyle boyanır (iOS 26 ve sonrası). `src/tema.ts` bu rengi ekrana göre değiştirir, ekranların kendi zemini `#root`'tadır.
- Uygulamada okurken 5 dakika dokunulmazsa süre durur; mikrofon açıkken durmaz.
- `main` dalına gönderilen her değişiklik yayına çıkar; büyük işler `gelistirme` dalında yapılır.
- Tarayıcı testleri aynı anda değil sırayla çalıştırılır (ikisi de derleme yapar).
