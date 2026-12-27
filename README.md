# Satırbaşı

Kitap okuma takibi ve nefes egzersizi. Ana ekrana eklenen, ücretsiz bir web uygulaması.

- Okuma sayacı, günlük hedef, seri, tahmini bitiş, alıntılar, okuma takvimi
- EPUB, PDF ve telifi bitmiş hazır kitapları uygulamada okuma
- Sesli okurken takılan yerleri bulma; ses cihazdan çıkmaz
- Dört nefes ritmi, günlük egzersiz hedefi, isteğe bağlı dondurulabilen seri ve haftada bir "Bu hafta nasıldın?" sorusu
- Arkadaş odaları: hedefler, süreler ve seriler; egzersiz kişi isterse görünür, notlar ve alıntılar gizli kalır
- Akşam hatırlatması: hedef eksik kaldıysa 21.00'de tek bildirim
- İnternetsiz çalışır, hesap açılırsa cihazlar arasında eşitlenir

Adres: https://ebutlpdl-spec.github.io/satirbasi/

## Kullanılanlar

- Konuşma modeli: [ufakzeka-kulak](https://huggingface.co/ufakai/ufakzeka-kulak) (Apache 2.0), [ONNX Runtime Web](https://onnxruntime.ai) (MIT)
- PDF: [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0). Taranmış sayfalar: [Tesseract.js](https://tesseract.projectnaptha.com) (Apache 2.0)
- Takılma ölçümünün eğitimi (`araclar/ses`): [FLEURS](https://huggingface.co/datasets/google/fleurs) Türkçe kayıtları (CC BY 4.0), [Piper](https://github.com/rhasspy/piper) Türkçe sesleri
- Hazır kitapların metinleri: [Vikikaynak](https://tr.wikisource.org) (CC BY-SA 4.0). Yazarlarının telif süresi dolmuştur.

Kurulum: [docs/Satirbasi_Kurulum_Rehberi.pdf](docs/Satirbasi_Kurulum_Rehberi.pdf)
