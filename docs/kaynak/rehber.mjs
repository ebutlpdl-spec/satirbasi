// Kurulum rehberini PDF'e çevirir: node docs/kaynak/rehber.mjs
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)('playwright')
const D = new URL('.', import.meta.url), KOK = new URL('../../', D)
const veri = (y, tip) => `data:${tip};base64,${readFileSync(new URL(y, KOK)).toString('base64')}`
const yazi = [['Inter', 'inter', 400], ['Inter', 'inter', 700], ['Lora', 'lora', 600]].flatMap(([a, p, k]) => ['latin', 'latin-ext'].map((l) =>
  `@font-face{font-family:${a}${l === 'latin' ? '' : 'X'};font-weight:${k};src:url(${veri(`node_modules/@fontsource/${p}/files/${p}-${l}-${k}-normal.woff2`, 'font/woff2')})}`)).join('')
const g = (ad) => `<img src="${veri(`docs/kaynak/${ad}.jpg`, 'image/jpeg')}">`
let no = 0
const bolum = (m) => { no = 0; return m }
const adim = (baslik, metin, gor, hata) => `<div class="adim"><b class="no">${++no}</b><div><h3>${baslik}</h3><p>${metin}</p>${gor ? `<p class="gor"><b>Bunu görüyorsan doğru yoldasın:</b> ${gor}</p>` : ''}${hata ? `<p class="hata"><b>Olmadıysa:</b> ${hata}</p>` : ''}</div></div>`
const adres = (u) => `<a class="adres" href="${u}">${u.replace('https://', '')}</a>`
const genis = (ad) => `<img src="${veri(`docs/kaynak/${ad}.jpg`, 'image/jpeg')}" style="width:78%;display:block;margin-inline:auto;border-radius:2mm;border:.3mm solid #dfd6bf;margin-bottom:3mm">`
const kod = (m) => `<code>${m}</code>`
const DEPO = 'https://github.com/ebutlpdl-spec/satirbasi', SITE = 'https://ebutlpdl-spec.github.io/satirbasi/'

const html = `<!doctype html><html lang="tr"><meta charset="utf-8"><title>Satırbaşı Kurulum Rehberi</title><style>${yazi}
@page{size:A4;margin:16mm 24mm 17mm}*{box-sizing:border-box}body{font:11pt/1.5 Inter,InterX,sans-serif;color:#22302c;margin:0}
h1,h2{font-family:Lora,LoraX,serif;font-weight:600;color:#1e6153;margin:0}h2{font-size:22pt;break-before:page;margin-bottom:3mm;line-height:1.2}h2 small{display:block;font:400 9.5pt Inter,InterX;color:#7a5a1f;margin-bottom:1mm}
h3{font-size:12.2pt;margin:0 0 1mm}p{margin:0 0 2mm}a{color:#1e6153}.adres{font-weight:700;overflow-wrap:anywhere}
.adim{display:grid;grid-template-columns:9mm 1fr;gap:3mm;break-inside:avoid;margin:0 0 4mm}.no{width:9mm;height:9mm;border-radius:50%;background:#1e6153;color:#fff6e2;display:flex;align-items:center;justify-content:center}
.gor,.hata{border-left:1mm solid #1e6153;padding:1mm 3mm;font-size:10.3pt;background:#eef4ee}.hata{border-color:#b5792a;background:#fbf2de}
.kutu{background:#fbf2de;border-radius:3mm;padding:3.5mm 4mm;margin:0 0 4mm;break-inside:avoid}.kutu p:last-child{margin:0}
.kapak{height:250mm;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}.kapak h1{font-size:33pt;margin:7mm 0 1mm}
table{border-collapse:collapse;width:100%;margin-bottom:4mm}td{border-bottom:.3mm solid #dfd6bf;padding:1.2mm 2mm 1.2mm 0;vertical-align:top}td:first-child{font-weight:700;width:33%}tr{break-inside:avoid}
.res{display:flex;gap:4mm;justify-content:center;margin:2mm 0 4mm;break-inside:avoid}.res figure{margin:0;width:40mm;text-align:center;font-size:8.6pt}.res img{width:100%;border-radius:3mm;border:.3mm solid #dfd6bf;display:block;margin-bottom:1mm}
.kisa figure{width:31mm}
.soru{break-inside:avoid;margin-bottom:2.6mm}.kucuk{font-size:9pt;color:#5b6a62}ul{margin:0 0 3mm;padding-left:5mm}li{margin-bottom:1.2mm}
code{font:700 10pt monospace;background:#eef4ee;padding:.3mm 1.5mm;border-radius:1mm}
</style><body>
<div class="kapak"><img src="${veri('logo/satirbasi.svg', 'image/svg+xml')}" style="width:38mm"><h1>Satırbaşı</h1><p>Kurulum rehberi · bilgisayar</p><p class="kucuk" style="margin-top:14mm">Her şey ücretsizdir. Kod yazman gerekmez,<br>bilgisayarına bir şey kurman da gerekmez.</p></div>

<h2>Önce bunu oku</h2>
<p>Uygulama yazıldı ve denendi. Senin hesaplarınla yapılması gereken birkaç küçük iş kaldı. Hepsini bilgisayarında, tarayıcıda yaparsın. Windows ya da Mac olması fark etmez.</p>
<table><tr><td>1. iş · 2 dakika</td><td>Uygulamanın internet adresini aç (GitHub)</td></tr><tr><td>2. iş · 5 dakika</td><td>Claude’a Supabase için geçici izin ver. Hesap sistemini ve odayı o kuracak.</td></tr><tr><td>3. iş · 4 dakika</td><td>Uygulamayı bilgisayarına ve telefonuna ekle, hesabını aç</td></tr><tr><td>4. iş · 2 dakika</td><td>Arkadaşlarını odaya çağır</td></tr></table>
<div class="kutu"><p><b>Hazırlık:</b> Tarayıcıda bir sekmede <a class="adres" href="https://claude.ai/code">claude.ai/code</a> adresini aç ve bu sohbete gir. Diğer sayfaları yeni sekmelerde açarsın (Windows’ta Ctrl + T, Mac’te Cmd + T).</p></div>
<div class="kutu"><p><b>Nasıl kullanılır?</b> Sırayla git, her numara tek bir iştir. “Bunu görüyorsan doğru yoldasın” yazısı tutuyorsa sonrakine geç. Takılırsan ekran görüntüsü al (Windows: Win + Shift + S, Mac: Cmd + Shift + 4) ve sohbete ekle.</p></div>
<h3>Küçük sözlük</h3>
<table><tr><td>GitHub</td><td>Uygulamanın kodunun durduğu site.</td></tr><tr><td>Depo</td><td>Bir uygulamanın GitHub’daki klasörü. Seninkinin adı satirbasi.</td></tr><tr><td>GitHub Pages</td><td>Depodaki uygulamayı bir internet adresinde ücretsiz yayınlayan özellik.</td></tr><tr><td>Supabase</td><td>Hesapların ve kayıtların internette durduğu yer.</td></tr><tr><td>Erişim anahtarı</td><td>Şifre gibi uzun bir yazı. Kimde varsa Supabase’inde senin adına iş yapabilir.</td></tr></table>

${bolum('')}<h2><small>1. İŞ</small>Uygulamanın adresini aç</h2>
${adim('Ayar sayfasını aç', `Yeni sekmede şu adresi aç:<br>${adres(DEPO + '/settings/pages')}<br>Giriş isterse, depoyu açtığın GitHub hesabıyla gir.`, 'Sayfada “GitHub Pages” başlığı var.', '“404” yazıyorsa başka bir hesapla girmişsin demektir. Çıkış yapıp ebutlpdl-spec hesabıyla gir.')}
${adim('Source düğmesine tıkla', '“Build and deployment” başlığının altında “Source” yazısı var. Onun altındaki düğmede büyük olasılıkla “Deploy from a branch” yazıyor. Ona tıkla.', 'Küçük bir liste açılıyor.')}
${adim('“GitHub Actions” seç', 'Listede <b>GitHub Actions</b> yazısına tıkla. Kaydet düğmesi yok, seçince kendiliğinden kaydedilir.', 'Düğmede artık “GitHub Actions” yazıyor. Altta çıkan önerilere (Static HTML, Jekyll) tıklama.')}
${adim('Claude’a haber ver', 'Sohbet sekmesine dön ve <b>“sayfayı açtım”</b> yaz. Yayını Claude başlatır, birkaç dakika sürer.', `Claude “yayında” dedikten sonra ${adres(SITE)} adresinde yeşil logoyu görürsün.`, `Kendin de başlatabilirsin: ${adres(DEPO + '/actions/workflows/yayinla.yml')} adresinde sağdaki “Run workflow” düğmesine, açılan kutuda yeşil “Run workflow” düğmesine tıkla. Birkaç dakika sonra yeşil tik çıkar.`)}
<div class="kutu"><p>Yayın tamamlanınca uygulamayı hesapsız kullanabilirsin. Sonra hesap açınca o cihazdaki kayıtlar hesabına eklenir.</p></div>

${bolum('')}<h2><small>2. İŞ</small>Supabase iznini ver</h2>
<p>Kızılelma için bir Supabase hesabın var. Satırbaşı aynı hesapta <b>ayrı bir proje</b> olacak, Kızılelma’ya dokunulmayacak.</p>
<div class="kutu"><p><b>Bilmen gereken:</b> Bu anahtar hesabındaki bütün projelere erişebilir, yani Kızılelma’ya da. Claude onu sadece Satırbaşı’nı kurmak için kullanacak. İş bitince 7. adımda anahtarı sileceksin. Bunu istemezsen sondaki “Anahtar vermeden elle kurma” bölümünü kullan.</p></div>
${adim('Claude’a “anahtara hazırım” yaz', 'Sohbette bir izin kartı çıkar. Claude’un bağlanacağı siteler içindir, onayla. Ardından anahtar soran bir form çıkar, onu açık bırak.', 'İzin kartında api.supabase.com ve ebutlpdl-spec.github.io yazıyor.')}
${adim('Anahtar sayfasını aç', `Yeni sekmede aç:<br>${adres('https://supabase.com/dashboard/account/tokens')}<br>Kızılelma için kullandığın hesapla gir.`, 'Sayfada “Access Tokens” yazıyor.')}
${adim('“Create legacy token” yazısına tıkla', 'Anahtar oluşturma düğmesine tıkla, sağda bir form açılır. Formu doldurma. <b>Resource access</b> başlığının altındaki gri satırın sonunda altı çizili <b>Create legacy token</b> yazar, ona tıkla.', 'Turuncu bir uyarı, altında Name ve Expires in alanları var.')}
${adim('Anahtarı oluştur', 'Ad olarak <b>satirbasi</b> yaz. Bitiş süresi sorarsa en kısasını seç. Sonra oluşturma düğmesine tıkla (Generate token ya da Create token).', '<b>sbp_</b> ile başlayan uzun bir yazı çıkıyor.')}
${adim('Kopyala ve forma yapıştır', 'Yazının yanındaki <b>Copy</b> düğmesine tıkla. Sohbet sekmesindeki <b>forma</b> yapıştır (Ctrl + V, Mac’te Cmd + V) ve kaydet.', 'Form kapanıyor, Claude çalışmaya başlıyor.', 'Anahtarı <b>mesaj olarak yazma</b>. Form görünmüyorsa “form çıkmadı” yaz. Kopyalamadan sayfayı kapattıysan yeni bir anahtar oluştur, eskisini sil.')}
${adim('Bekle', 'Claude projeyi açar, veritabanını kurar, uygulamaya bağlar ve dener. Senin yapacağın bir şey yok.', 'Claude “hesap sistemi çalışıyor” yazıyor.')}
${adim('Anahtarı sil', 'Claude “anahtarı silebilirsin” deyince 2. adımdaki sayfaya dön. <b>satirbasi</b> adlı anahtarın yanından silme seçeneğine (Delete) tıkla ve onayla.', 'Anahtar listeden kayboluyor. Uygulama çalışmaya devam eder.')}

${bolum('')}<h2><small>3. İŞ · BİLGİSAYAR</small>Bilgisayarına ekle, hesabını aç</h2>
${genis('bilgisayar')}
${adim('Uygulamayı aç', `Chrome ya da Edge’de aç:<br>${adres(SITE)}`, 'Yeşil logo ve “Satırbaşı” yazısı çıkıyor.')}
${adim('Hesap oluştur', '“Hesap oluştur”a tıkla. Adını, e-postanı ve en az 8 karakterli bir şifre yaz. Tarayıcı şifreyi kaydetmeyi önerirse kabul et.', '“Bugün” yazan ana sayfa açılıyor.', 'Bu ekran çıkmıyorsa 2. iş henüz bitmemiştir. Bittikten sonra sayfayı yenile. “Yeni sürüm hazır” yazarsa tıkla.')}
${adim('Uygulama gibi yükle (isteğe bağlı)', 'Sağ üstteki dişliye tıkla, Ayarlar’da <b>Bu cihaza yükle</b>’yi seç ve onayla.', 'Satırbaşı kendi penceresinde açılıyor, masaüstünde ya da uygulama listesinde simgesi var.', 'Seçenek yoksa Chrome’da üç nokta › Yayınla, kaydet ve paylaş › <b>Sayfayı uygulama olarak yükle</b>. Yüklemeden de tarayıcıda aynı şekilde çalışır.')}

${bolum('')}<h2><small>3. İŞ · iPHONE</small>Telefonuna da ekle</h2>
<div style="display:flex;gap:6mm;align-items:center;margin-bottom:4mm"><img src="${veri('docs/kaynak/qr.svg', 'image/svg+xml')}" style="width:36mm;flex:none"><p>iPhone’un <b>Kamera</b> uygulamasını bu kareye tut, çıkan bağlantıya dokun. Uygulamanın adresi Safari’de açılır.</p></div>
${adim('Paylaş simgesine dokun', 'Yukarı ok çıkan kare simge. Bazı iPhone’larda ekranın altında durur, bazılarında önce adres çubuğunun yanındaki üç noktaya (…) dokunup “Paylaş”ı seçersin.', 'Alttan bir menü açılıyor.')}
${adim('“Ana Ekrana Ekle”ye dokun', 'Menüyü yukarı kaydır, <b>Ana Ekrana Ekle</b>’yi bul. Açılan sayfada sağ üstten <b>Ekle</b>’ye dokun. “Web Uygulaması Olarak Aç” seçeneği varsa açık kalsın.', 'Yeşil simge ana ekranında.', 'Listede yoksa en alttaki “İşlemleri Düzenle” bölümünden ekleyebilirsin.')}
${adim('Simgesinden aç ve giriş yap', 'Yeni hesap açma. Bilgisayardaki <b>aynı e-posta ve şifreyle</b> giriş yap.', 'Bilgisayarda eklediğin kitaplar telefonda da görünüyor.', 'Bundan sonra hep simgeden gir. Safari’deki sayfa ile simgeden açılan uygulama kayıtları ayrı tutar.')}
<div class="kutu"><p><b>İkisini birlikte kullanırken:</b> Kitapların, okumaların ve alıntıların eşitlenir. Çalışan sayaç ise başlattığın cihazda kalır, okumayı o cihazda bitir.</p></div>

${bolum('')}<h2><small>4. İŞ</small>Arkadaşlarını çağır</h2>
${adim('Odayı kur', 'Ana sayfada <b>Arkadaşlarınla oku</b> kartını aç. “Yeni oda kur” bölümünde odanın adını yaz, <b>Oda kur</b>’u seç.', '6 karakterlik davet kodu çıkıyor.')}
${adim('Daveti gönder', '<b>Daveti gönder</b>’i seç. Telefonda WhatsApp’ı seçersin. Bilgisayarda paylaşma penceresi açılmazsa mesaj kopyalanır, WhatsApp Web’e yapıştırırsın.', 'Mesajda uygulamanın adresi ve oda kodun var.')}
${adim('Arkadaşın katılsın', 'Arkadaşın adresi açar, ana ekranına ekler ve kendi hesabını oluşturur. Sonra “Arkadaşlarınla oku”ya dokunup kodu yazar.', 'Odada adı görünür. Bir oda en fazla 20 kişidir.')}
<div class="res kisa"><figure>${g('katil')}Kurma, katılma</figure><figure>${g('davet')}Davet kodu</figure><figure>${g('oda')}Oda</figure></div>
<p>İkinci bir oda için odanın adına dokun, <b>Oda kur ya da katıl</b>’ı seç. En fazla 5 odada olabilirsin.</p>
<p class="kucuk">Bu rehberdeki ekranlar uygulamanın gerçek görüntüleridir, içlerindeki kişiler ve sayılar denemedir.</p>
<div class="kutu"><p><b>Android kullanan arkadaşın</b> adresi Chrome’da açar, sağ üstteki üç noktaya dokunur ve “Ana ekrana ekle”yi seçer.</p></div>
<h3>Odada ne görünür?</h3>
<ul><li><b>Her zaman:</b> hedefe ulaşma, okuma süresi, seri.</li><li><b>Sana bağlı:</b> okuduğun kitap, “şu an okuyor” bilgisi, biten kitap sayısı, nefes egzersizin (kapalı gelir). Ayarlar › Odada görünenler.</li><li><b>Asla:</b> pazar puanların, notların, alıntıların, sesli okuma sonuçların.</li></ul>

<h2>Kitabı uygulamada okumak</h2>
<ul><li><b>Kitap ekle:</b> Kitaplık’ta artıya dokun. “Dosyadan” kendi EPUB ya da PDF dosyanı, “Hazır kitaplar” telifi bitmiş hikâyeleri ekler. Dosya, eklediğin cihazda kalır. Diğer cihaza ayrıca eklersin, kaldığın yer eşitlenir.</li>
<li><b>Sesli okuma:</b> Kapalı gelir. Ayarlar › Sesli okuma’dan aç, sonra ses paketini indir (bir kez 53 MB, Wi-Fi iyi olur). Aynı yerdeki “Deneme okuması” ile sesini ne kadar doğru ölçtüğüne bak.</li>
<li><b>Sonuç:</b> Okurken uyarı çıkmaz. Bitirince takıldığın yerler işaretlenir. Yanlış işarete dokunup kaldırabilirsin. Sesin cihazdan çıkmaz, sonuçları sadece sen görürsün.</li></ul>
<div class="res"><figure>${g('ekle')}Kitap ekleme</figure><figure>${g('okuma')}Okuma ekranı</figure><figure>${g('sonuc')}Sesli okuma sonucu</figure></div>
<h3>Akşam hatırlatması</h3>
<ul><li><b>Açma:</b> Ayarlar’da <b>Akşam hatırlatması</b>’nı aç, izin sorusunda <b>İzin Ver</b>’i seç. Hemen bir deneme bildirimi gelir.</li>
<li><b>Ne zaman gelir:</b> 21.00’de, günde en fazla bir kez. Hedefin tamamsa ya da o sırada okuyorsan gelmez.</li>
<li><b>iPhone:</b> Sadece ana ekrandaki simgeden açılan uygulamada çalışır, iOS 16.4 ya da üstü gerekir.</li>
<li><b>Bilgisayar:</b> Chrome ya da Edge tamamen kapalıysa gelmeyebilir. Her cihazda ayrı açılır.</li></ul>

<h2>Sorun olursa</h2>
${[['Siteyi açınca “404” yazıyor.', '1. iş tamamlanmamıştır ya da yayın sürüyordur. 5 dakika bekle, sonra Claude’a “site açılmıyor” yaz.'],
['Hesap, oda ya da eşitleme aniden çalışmaz oldu.', `Ücretsiz Supabase projesi bir hafta hiç kullanılmazsa duraklatılır. ${adres('https://supabase.com/dashboard/projects')} adresinde satirbasi projesini aç, devam ettirme düğmesine (Resume ya da Restore) tıkla. Bu sürede kayıtların cihazında durur, sonra kendiliğinden eşitlenir.`],
['Bilgisayardaki kitap telefonda görünmüyor.', 'İki cihazda da aynı e-postayla girdiğini Ayarlar’dan kontrol et. Aynı yerdeki e-posta satırına dokununca hemen eşitlenir.'],
['Arkadaşım şifresini unuttu.', 'Supabase’in ücretsiz e-postası sadece proje sahibinin kendi adresine gider, arkadaşına şifre yenileme mesajı ulaşmaz. Arkadaşın yeni bir hesap açabilir. Bu yüzden şifreyi cihaza kaydetmek önemli.'],
['Sayacı kapatmayı unuttum.', 'Bitir’i seç, “Süreyi azalt” ile gerçekten okuduğun dakikayı yaz.'],
['Akşam hatırlatması gelmiyor.', 'Hesabına giriş yapmış olmalısın ve cihazın Satırbaşı’nın bildirimlerine izin vermeli. Ayarlar’daki anahtarı kapatıp yeniden aç, deneme bildirimi gelirse çalışıyordur.'],
['Nefes egzersizinde ses yok.', 'iPhone sessizdeyken web uygulamalarının sesi duyulmayabilir. Sessiz modu kapat ve sesi aç.'],
['Satın aldığım e-kitap açılmıyor.', 'Bazı kitaplar kilitli satılır ve sadece satıcının kendi uygulamasında açılır. Bunlar Satırbaşı’na eklenemez. Almadan önce “DRM’siz EPUB” ya da “PDF” yazıp yazmadığına bak.'],
['Sesli okumada mikrofon açılmıyor.', 'Mikrofon izni sorusunda “İzin Ver”i seç. Soru çıkmıyorsa uygulamayı kapatıp yeniden aç.'],
['Uygulama eski görünüyor.', 'Kapatıp aç. “Yeni sürüm hazır · Yenile” yazısı çıkarsa seç.'],
['Hesabım olmadan uygulamayı sildim.', 'Hesapsız kayıtlar sadece o cihazda durur. Tarayıcı verisi ya da simge silinince gider. Hesap aç ya da ara sıra Ayarlar › Yedek al’ı kullan.']].map(([a, b]) => `<div class="soru"><h3>${a}</h3><p>${b}</p></div>`).join('')}

<h2>Ücretsiz kalma ve güvenlik</h2>
<ul><li>GitHub’da depo <b>Public</b> (herkese açık) kalsın. Ücretsiz yayın buna bağlı. Kod görünür, senin ve arkadaşlarının kayıtları görünmez.</li>
<li>Supabase’de <b>Free</b> planda kal. “Upgrade” yazan düğmelere tıklama. Kart bilgisi isteyen hiçbir ekranı doldurma, bu kurulumda gerekmez.</li>
<li>Free planda aynı anda en fazla <b>2 aktif proje</b> olur. Kızılelma ve Satırbaşı ikisini doldurur.</li>
<li>Free planın sınırı proje başına 500 MB veritabanı ve 1 GB dosyadır. Fotoğraflar küçültülerek yüklenir. Güncel sınırlar: ${adres('https://supabase.com/pricing')}</li>
<li>Free planda otomatik yedek yoktur. Ayda bir Ayarlar › Yedek al’ı kullanabilirsin.</li>
<li>Hesap açarken e-posta onayı istenmez, çünkü ücretsiz e-posta arkadaşlarına ulaşmaz. Eksisi: biri yanlış ya da başkasına ait bir adres yazabilir.</li>
<li>Bilgisayarı başkasıyla ortak kullanıyorsan işin bitince Ayarlar › Çıkış yap’ı seç.</li>
<li>Supabase şifreni, erişim anahtarını ya da <b>secret</b> ve <b>service_role</b> yazan anahtarları kimseye gönderme.</li></ul>
<h3>Yaş şartı</h3>
<p>GitHub hesabı için en az 13 yaş gerekir. Supabase’in yaş şartı doğrulanamadı, resmî metin burada: ${adres('https://supabase.com/terms')}</p>
<h3>Neler bu sürümde yok?</h3>
<p>iPhone’da web uygulamaları titreşim veremediği için nefes ritmi görüntü ve sesle gösterilir.</p>
<p class="kucuk">GitHub, Supabase, Chrome ve iPhone ekranlarının adları Aralık 2026’da internet araması sonuçlarından kontrol edildi, ekranların kendisi görülmedi. Siteler düğmelerin yerini değiştirebilir.</p>

${bolum('')}<h2><small>EK 1 · SADECE 2. İŞTEKİ ANAHTARI VERMEK İSTEMEZSEN</small>Anahtar vermeden elle kurma</h2>
<p>Yaklaşık 10 dakika sürer. 2. işi yaptıysan bu bölümü atla.</p>
<div class="kutu"><p><b>Dikkat:</b> Aşağıdaki sayfalar hangi proje olduğunu sorarsa her seferinde <b>satirbasi</b>’yı seç, Kızılelma’yı değil. Projenin adı sayfanın üstünde yazar.</p></div>
${adim('Yeni proje sayfasını aç', `Şu adresi aç:<br>${adres('https://supabase.com/dashboard/new')}`, 'Name, Database Password ve Region alanları olan bir form açılıyor.')}
${adim('Formu doldur ve oluştur', 'Name: <b>satirbasi</b>. Database Password: “Generate a password”a tıkla, çıkan şifreyi güvenli bir yere kaydet. Region: Avrupa (Europe). Sonra <b>Create new project</b>’e tıkla.', 'Birkaç dakika sonra projenin ana sayfası açılıyor.')}
${adim('Kurulum metnini kopyala', `Şu adresi aç:<br>${adres('https://raw.githubusercontent.com/ebutlpdl-spec/satirbasi/main/supabase/schema.sql')}<br>Ctrl + A ile tümünü seç, Ctrl + C ile kopyala. Mac’te Ctrl yerine Cmd.`, 'Sayfa düz yazıdan oluşuyor, ilk satırlarında Satırbaşı geçiyor.')}
${adim('Yapıştır ve çalıştır', `${adres('https://supabase.com/dashboard/project/_/sql/new')} adresini aç, satirbasi’yı seç. Boş alana tıkla, Ctrl + V ile yapıştır, <b>Run</b>’a tıkla. “Destructive operations” uyarısı çıkarsa onayla. Metin, tekrar çalıştırılabilsin diye bazı kuralları silip yeniden kurar.`, '“Success. No rows returned” yazıyor.', 'Kırmızı bir hata çıkarsa ekran görüntüsünü Claude’a gönder. Metni ikinci kez çalıştırmak zarar vermez.')}
${adim('E-posta onayını kapat', `${adres('https://supabase.com/dashboard/project/_/auth/providers')} adresini aç, satirbasi’yı seç. <b>Confirm email</b> anahtarını kapat, <b>Save</b>’e tıkla. Anahtarı görmüyorsan listede <b>Email</b> satırına tıkla.`, 'Confirm email kapalı görünüyor.')}
${adim('Adresi yaz', `${adres('https://supabase.com/dashboard/project/_/auth/url-configuration')} adresini aç. <b>Site URL</b> alanına ${SITE} yaz, <b>Save</b>’e tıkla.`, 'Site URL alanında bu adres görünüyor.')}
${adim('Açık anahtarı gönder', `${adres('https://supabase.com/dashboard/project/_/settings/api-keys')} adresinde <b>Publishable key</b>’i kopyala, Claude sohbetine yapıştır.`, 'Yazı <b>sb_publishable_</b> ile başlıyor. Bu anahtar gizli değildir, sohbete yazılabilir. <b>secret</b> yazanı gönderme, o gizlidir.')}
${adim('Proje adresini gönder', 'Aynı sayfanın üstündeki <b>Connect</b> düğmesine tıkla. <b>Project URL</b>’yi kopyala, onu da sohbete yapıştır.', 'Adres https:// ile başlıyor, supabase.co ile bitiyor. Claude uygulamayı bağlar ve dener.')}

${bolum('')}<h2><small>EK 2 · İSTEĞE BAĞLI</small>Projeyi kendi bilgisayarında çalıştırma</h2>
<p>Uygulamayı kullanmak için bu gerekmez. Koda bakmak ya da değişiklik denemek istersen kullanırsın.</p>
${adim('Node.js’i kur', `${adres('https://nodejs.org')} adresinden <b>LTS</b> yazan sürümü indir ve kur. Node.js, uygulamanın kodunu bilgisayarda çalıştıran ücretsiz programdır.`, 'Kurulum hatasız bitiyor.')}
${adim('Kodu indir', `${adres(DEPO)} adresinde yeşil <b>Code</b> düğmesine, sonra <b>Download ZIP</b>’e tıkla. İnen dosyayı bir klasöre çıkar.`, 'Klasörün içinde package.json adlı bir dosya var.')}
${adim('Komut penceresini aç', `Windows: package.json’un olduğu klasörde adres çubuğuna ${kod('cmd')} yazıp Enter’a bas. Mac: Terminal’i aç, ${kod('cd')} ve bir boşluk yaz, klasörü pencereye sürükle, Enter’a bas.`, 'Klasörün adını gösteren bir satır çıkıyor.')}
${adim('İki komutu sırayla çalıştır', `Önce ${kod('npm install')} yazıp Enter’a bas ve bitmesini bekle. Sonra ${kod('npm run dev')} yazıp Enter’a bas.`, '“Local: http://localhost:5173/satirbasi/” yazıyor. Bu adresi tarayıcıda aç.', '“npm bulunamadı” gibi bir hata çıkarsa pencereyi kapatıp yeniden aç. Durdurmak için Ctrl + C.')}
<p>Burada yaptığın değişiklik sadece kendi bilgisayarında görünür. Yayındaki uygulama, kod GitHub’a gönderilince değişir.</p>
</body></html>`
const t = await chromium.launch(), s = await t.newPage()
await s.setContent(html, { waitUntil: 'load' }); await s.evaluate(() => document.fonts.ready)
await s.pdf({ path: new URL('../Satirbasi_Kurulum_Rehberi.pdf', D).pathname, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<i></i>', footerTemplate: '<div style="font:7pt sans-serif;color:#5b6a62;width:100%;text-align:center"><span class="pageNumber"></span></div>' })
await t.close()
