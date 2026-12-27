# Sesli okuma ölçümünün eğitimi

Uygulama bu araçları kullanmaz. `src/ses/agaclar.json` (takılma olasılığını veren karar ağaçları) bunlarla üretildi.

Çalışma klasörü `SES_KLASOR` ortam değişkeniyle verilir. İçinde `m/` (konuşma modeli), `tts/` (yapay sesler), `veri/` (kayıtlar) ve `dugum/` (onnxruntime-node) durur.

1. `sentez.py`: gerçek okuma kayıtlarına yapay takılma, soluk, tıkırtı, yankı ve gürültü ekler; her birinin yeri bilinir.
2. `ttsuret.py`: aynı şeyi yapay konuşmacılar ve kitap cümleleriyle yapar; tekrarlar her seferinde yeniden söylenir.
3. `yay.mjs`, `uzunyaz.mjs`: kayıtları uygulamadaki konuşma modelinden geçirir (kısa kayıtlar ve uzun, gürültülü, yankılı oturumlar).
4. `cikar.mjs`: her hece arasının ipuçlarını (`src/ses/aday.ts`) ve doğru cevabını yazar.
5. `egit.py`: ağaçları eğitir ve `agaclar.json` biçiminde kaydeder. Kullanılan ayar: 400 ağaç, 63 yaprak, öğrenme hızı 0,04.
6. `karsilastir.mjs`: eski kurallarla yeni ölçümü, eğitimde kullanılmayan kayıtlarda karşılaştırır. `kisi.mjs`: kişiye göre ayarın işe yarayıp yaramadığına bakar.

Kayıtlar: [FLEURS](https://huggingface.co/datasets/google/fleurs) Türkçe (CC BY 4.0) ve [Piper](https://github.com/rhasspy/piper) Türkçe sesleri. Kullanıcıların sesi hiçbir yerde kullanılmaz.
