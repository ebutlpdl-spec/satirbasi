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
const DEPO = 'https://github.com/ebutlpdl-spec/satirbasi', SITE = 'https://ebutlpdl-spec.github.io/satirbasi/'

const html = `<!doctype html><html lang="tr"><meta charset="utf-8"><title>Satırbaşı Kurulum Rehberi</title><style>${yazi}
@page{size:A5;margin:12mm 13mm 14mm}*{box-sizing:border-box}body{font:10.1pt/1.46 Inter,InterX,sans-serif;color:#22302c;margin:0}
h1,h2{font-family:Lora,LoraX,serif;font-weight:600;color:#1e6153;margin:0}h2{font-size:19pt;break-before:page;margin-bottom:3mm;line-height:1.2}h2 small{display:block;font:400 9.5pt Inter,InterX;color:#7a5a1f;margin-bottom:1mm}
h3{font-size:11.2pt;margin:0 0 1mm}p{margin:0 0 2mm}a{color:#1e6153}.adres{font-weight:700;overflow-wrap:anywhere}
.adim{display:grid;grid-template-columns:9mm 1fr;gap:3mm;break-inside:avoid;margin:0 0 4mm}.no{width:9mm;height:9mm;border-radius:50%;background:#1e6153;color:#fff6e2;display:flex;align-items:center;justify-content:center}
.gor,.hata{border-left:1mm solid #1e6153;padding:1mm 3mm;font-size:9.5pt;background:#eef4ee}.hata{border-color:#b5792a;background:#fbf2de}
.kutu{background:#fbf2de;border-radius:3mm;padding:3.5mm 4mm;margin:0 0 4mm;break-inside:avoid}.kutu p:last-child{margin:0}
.kapak{height:180mm;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}.kapak h1{font-size:33pt;margin:7mm 0 1mm}
table{border-collapse:collapse;width:100%;margin-bottom:4mm}td{border-bottom:.3mm solid #dfd6bf;padding:1.2mm 2mm 1.2mm 0;vertical-align:top}td:first-child{font-weight:700;width:33%}tr{break-inside:avoid}
.res{display:flex;gap:4mm;justify-content:center;margin:2mm 0 4mm;break-inside:avoid}.res figure{margin:0;width:33mm;text-align:center;font-size:8.6pt}.res img{width:100%;border-radius:3mm;border:.3mm solid #dfd6bf;display:block;margin-bottom:1mm}
.soru{break-inside:avoid;margin-bottom:2.6mm}.kucuk{font-size:9pt;color:#5b6a62}ul{margin:0 0 3mm;padding-left:5mm}li{margin-bottom:1.2mm}
</style><body>
<div class="kapak"><img src="${veri('logo/satirbasi.svg', 'image/svg+xml')}" style="width:38mm"><h1>Satırbaşı</h1><p>Kurulum rehberi</p><p class="kucuk" style="margin-top:14mm">Sadece telefonla, adım adım.<br>Bilgisayar gerekmez, her şey ücretsizdir.</p></div>

<h2>Önce bunu oku</h2>
<p>Uygulama yazıldı ve denendi. Senin hesaplarınla yapılması gereken birkaç küçük iş kaldı. Bu rehber onları tek tek anlatır.</p>
<table><tr><td>1. iş · 2 dakika</td><td>Uygulamanın internet adresini aç (GitHub)</td></tr><tr><td>2. iş · 5 dakika</td><td>Claude’a Supabase için geçici izin ver. Hesap sistemini ve odayı o kuracak.</td></tr><tr><td>3. iş · 3 dakika</td><td>Uygulamayı ana ekranına ekle, hesabını aç</td></tr><tr><td>4. iş · 2 dakika</td><td>Arkadaşlarını odaya çağır</td></tr></table>
<div class="kutu"><p><b>Nasıl kullanılır?</b> Sırayla git. Her numara tek bir iştir. “Bunu görüyorsan doğru yoldasın” yazısı tutuyorsa sonrakine geç. Takılırsan ekran görüntüsünü al, Claude sohbetine gönder.</p></div>
<div class="kutu"><p><b>1. iş biter bitmez</b> uygulamayı kullanmaya başlayabilirsin. Hesap ve oda dışında her şey çalışır. 2. işten sonra hesap açınca telefondaki kayıtların hesabına eklenir.</p></div>
<h3>Küçük sözlük</h3>
<table><tr><td>GitHub</td><td>Uygulamanın kodunun durduğu site.</td></tr><tr><td>Depo</td><td>Bir uygulamanın GitHub’daki klasörü. Seninkinin adı satirbasi.</td></tr><tr><td>GitHub Pages</td><td>Depodaki uygulamayı bir internet adresinde ücretsiz yayınlayan özellik.</td></tr><tr><td>Supabase</td><td>Hesapların ve kayıtların internette durduğu yer.</td></tr><tr><td>Erişim anahtarı</td><td>Şifre gibi uzun bir yazı. Kimde varsa Supabase’inde senin adına iş yapabilir.</td></tr></table>

${bolum('')}<h2><small>1. İŞ</small>Uygulamanın adresini aç</h2>
${adim('Ayar sayfasını aç', `Safari’de şu adresi aç:<br>${adres(DEPO + '/settings/pages')}<br>Giriş isterse, depoyu açtığın GitHub hesabıyla gir.`, 'Sayfanın üstünde “GitHub Pages” yazıyor.', '“404” yazıyorsa başka bir hesapla girmişsin demektir. Çıkış yapıp ebutlpdl-spec hesabıyla gir. Bağlantı GitHub uygulamasını açarsa adresi Safari’nin adres çubuğuna yapıştır.')}
${adim('Source menüsüne dokun', 'Sayfada “Build and deployment” başlığını bul. Altında “Source” yazısı, onun altında bir seçim düğmesi var. Büyük olasılıkla “Deploy from a branch” yazıyor. Ona dokun.', 'Küçük bir liste açılıyor.')}
${adim('“GitHub Actions” seç', 'Listede <b>GitHub Actions</b> yazısına dokun. Kaydet düğmesi yok, seçince kendiliğinden kaydedilir.', 'Düğmede artık “GitHub Actions” yazıyor. Altta çıkan önerilere (Static HTML, Jekyll) dokunma.')}
${adim('Claude’a haber ver', 'Claude sohbetine dön ve <b>“sayfayı açtım”</b> yaz. Yayını o başlatır, birkaç dakika sürer.', `Claude “yayında” dedikten sonra ${adres(SITE)} adresinde yeşil logoyu görürsün.`, `Claude yerine kendin de başlatabilirsin: ${adres(DEPO + '/actions/workflows/yayinla.yml')} adresinde “Run workflow” düğmesine, açılan kutuda yeşil “Run workflow” düğmesine dokun. Birkaç dakika sonra yeşil tik çıkar.`)}

${bolum('')}<h2><small>2. İŞ</small>Supabase iznini ver</h2>
<p>Kızılelma için bir Supabase hesabın var. Satırbaşı aynı hesapta <b>ayrı bir proje</b> olacak, Kızılelma’ya dokunulmayacak.</p>
<div class="kutu"><p><b>Bilmen gereken:</b> Bu anahtar hesabındaki bütün projelere erişebilir, yani Kızılelma’ya da. Claude onu sadece Satırbaşı’nı kurmak için kullanacak. İş bitince 8. adımda anahtarı sileceksin. Bunu istemezsen sondaki “Anahtar vermeden elle kurma” bölümünü kullan.</p></div>
${adim('Claude’a “anahtara hazırım” yaz', 'Sohbette iki kart çıkacak. Birincisi, Claude’un bağlanacağı siteler için izin ister. Onayla.', 'Kartta api.supabase.com ve ebutlpdl-spec.github.io yazıyor. İkinci kart anahtar soran bir form. Onu açık bırak, önce anahtarı alacağız.')}
${adim('Anahtar sayfasını aç', `Safari’de aç:<br>${adres('https://supabase.com/dashboard/account/tokens')}<br>Kızılelma için kullandığın hesapla gir.`, 'Sayfada “Access Tokens” yazıyor.')}
${adim('“Create legacy token” seçeneğini bul', 'Yeni anahtar oluşturma düğmesinin yanında ya da menüsünde <b>Create legacy token</b> yazar. Ona dokun.', 'Anahtara ad vermeni isteyen küçük bir pencere açılıyor.', 'Supabase bu sayfayı yakın zamanda değiştirdi, düğmenin yerini kendim göremedim. Bulamazsan ekran görüntüsünü Claude’a gönder.')}
${adim('Adını yaz ve oluştur', 'Ad olarak <b>satirbasi</b> yaz. Bitiş süresi sorarsa en kısasını seç. Sonra oluşturma düğmesine dokun (Generate token ya da Create token).', '<b>sbp_</b> ile başlayan uzun bir yazı çıkıyor.')}
${adim('Anahtarı kopyala', 'Yanındaki <b>Copy</b> düğmesine dokun. Bu yazı bir daha gösterilmez, sayfayı hemen kapatma.', '', 'Kopyalamadan kapattıysan sorun değil. Yenisini oluştur, eskisini sil.')}
${adim('Forma yapıştır', 'Claude uygulamasına dön. Anahtar soran <b>forma</b> yapıştır ve kaydet.', 'Form kapanır, Claude çalışmaya başlar.', 'Anahtarı <b>mesaj olarak yazma</b>. Form görünmüyorsa Claude’a “form çıkmadı” yaz.')}
${adim('Bekle', 'Claude projeyi açar, veritabanını kurar, uygulamaya bağlar ve dener. Senin yapacağın bir şey yok.', 'Claude “hesap sistemi çalışıyor” yazar.')}
${adim('Anahtarı sil', `Claude “anahtarı silebilirsin” deyince 2. adımdaki sayfaya dön. <b>satirbasi</b> adlı anahtarın yanındaki menüden silme seçeneğine (Delete) dokun ve onayla.`, 'Anahtar listeden kayboluyor. Uygulama çalışmaya devam eder.')}

${bolum('')}<h2><small>3. İŞ</small>Ana ekrana ekle ve hesabını aç</h2>
${adim('Adresi Safari’de aç', adres(SITE), 'Yeşil logo ve “Satırbaşı” yazısı çıkıyor.', 'WhatsApp ya da Instagram içinde açıldıysa ana ekrana ekleyemezsin. Adresi Safari’ye yapıştır.')}
${adim('Paylaş simgesine dokun', 'Yukarı ok çıkan kare simge. Bazı iPhone’larda ekranın altında durur, bazılarında önce adres çubuğunun yanındaki üç noktaya (…) dokunup “Paylaş”ı seçersin.', 'Alttan bir menü açılıyor.')}
${adim('“Ana Ekrana Ekle”ye dokun', 'Menüyü yukarı kaydır, <b>Ana Ekrana Ekle</b>’yi bul.', 'Logo ve “Satırbaşı” adı görünen bir sayfa açılıyor.', 'Listede yoksa en alttaki “İşlemleri Düzenle” bölümünden ekleyebilirsin.')}
${adim('“Ekle”ye dokun', '“Web Uygulaması Olarak Aç” seçeneği varsa açık kalsın. Sağ üstten <b>Ekle</b>’ye dokun.', 'Yeşil simge ana ekranında.')}
${adim('Uygulamayı simgesinden aç', 'Bundan sonra hep buradan gir. Safari’deki sayfa ile simgeden açılan uygulama kayıtları ayrı tutar.', 'Adres çubuğu görünmüyor, tam ekran açılıyor.')}
${adim('Hesap oluştur', '“Hesap oluştur”a dokun. Adını, e-postanı ve en az 8 karakterli bir şifre yaz. iPhone şifreyi kaydetmeyi önerirse kabul et.', '“Bugün” yazan ana sayfa açılıyor.', 'Bu ekran çıkmıyorsa 2. iş henüz bitmemiştir. Bittikten sonra uygulamayı kapatıp aç. Üstte “Yeni sürüm hazır” yazarsa dokun.')}
<div class="res"><figure>${g('giris')}Giriş ekranı</figure><figure>${g('kitap')}Kitap sayfası</figure><figure>${g('sayac')}Okuma sayacı</figure></div>
<p class="kucuk">Bu rehberdeki ekranlar uygulamanın gerçek görüntüleridir, içlerindeki kişiler ve sayılar denemedir.</p>

${bolum('')}<h2><small>4. İŞ</small>Arkadaşlarını çağır</h2>
${adim('Odayı kur', 'Ana sayfada <b>Arkadaşlarınla oku</b> kartına dokun. “Yeni oda kur” bölümünde odanın adını yaz, <b>Oda kur</b>’a dokun.', '6 karakterlik davet kodu çıkıyor.')}
${adim('Daveti gönder', '<b>Daveti gönder</b>’e dokun, WhatsApp’tan arkadaşını seç. Adres ve kod mesajda hazır yazılı gelir.', 'Mesajda uygulamanın adresi ve oda kodun var.')}
${adim('Arkadaşın katılsın', 'Arkadaşın 3. işteki adımları kendi telefonunda yapar. Sonra “Arkadaşlarınla oku”ya dokunup kodu yazar.', 'Odada adı görünür. Bir oda en fazla 20 kişidir.')}
<div class="res"><figure>${g('katil')}Oda kurma ve katılma</figure><figure>${g('davet')}Davet kodu</figure><figure>${g('oda')}Oda</figure></div>
<div class="kutu"><p><b>Android kullanan arkadaşın</b> adresi Chrome’da açar, sağ üstteki üç noktaya dokunur ve “Ana ekrana ekle”yi seçer. Uygulama mağazası gerekmez.</p></div>
<h3>Odada ne görünür?</h3>
<ul><li><b>Her zaman:</b> hedefe ulaşma, okuma süresi, seri.</li><li><b>Kapatılabilir:</b> okuduğun kitap, “şu an okuyor” bilgisi, bitirdiğin kitap sayısı. Ayarlar › Odada görünenler.</li><li><b>Asla:</b> pazar puanların, notların, alıntıların, nefes egzersizlerin.</li></ul>

<h2>Sorun olursa</h2>
${[['Siteyi açınca “404” yazıyor.', '1. iş tamamlanmamıştır ya da yayın sürüyordur. 5 dakika bekle, sonra Claude’a “site açılmıyor” yaz.'],
['Hesap, oda ya da eşitleme aniden çalışmaz oldu.', `Ücretsiz Supabase projesi bir hafta hiç kullanılmazsa duraklatılır. ${adres('https://supabase.com/dashboard/projects')} adresinde satirbasi projesini aç, devam ettirme düğmesine (Resume ya da Restore) dokun. Bu sürede kayıtların telefonunda durur, sonra kendiliğinden eşitlenir.`],
['Arkadaşım şifresini unuttu.', 'Supabase’in ücretsiz e-postası sadece proje sahibinin kendi adresine gider, arkadaşına şifre yenileme mesajı ulaşmaz. Arkadaşın yeni bir hesap açabilir. Bu yüzden şifreyi telefona kaydetmek önemli.'],
['Sayacı kapatmayı unuttum.', 'Bitir’e dokun, “Süreyi azalt”ı seç ve gerçekten okuduğun dakikayı yaz.'],
['Nefes egzersizinde ses yok.', 'iPhone sessizdeyken web uygulamalarının sesi duyulmayabilir. Sessiz modu kapat ve sesi aç.'],
['Uygulama eski görünüyor.', 'Kapatıp aç. “Yeni sürüm hazır · Yenile” yazısı çıkarsa dokun.'],
['Telefonumu değiştirdim.', '3. işi yeni telefonda yap, aynı e-posta ve şifreyle giriş yap. Kayıtların geri gelir.'],
['Hesabım olmadan simgeyi sildim.', 'Hesapsız kayıtlar sadece telefonda durur, simge silinince gider. Hesap aç ya da ara sıra Ayarlar › Yedek al’ı kullan.']].map(([a, b]) => `<div class="soru"><h3>${a}</h3><p>${b}</p></div>`).join('')}

<h2>Ücretsiz kalma ve güvenlik</h2>
<ul><li>GitHub’da depo <b>Public</b> (herkese açık) kalsın. Ücretsiz yayın buna bağlı. Kod görünür, senin ve arkadaşlarının kayıtları görünmez.</li>
<li>Supabase’de <b>Free</b> planda kal. “Upgrade” yazan düğmelere dokunma. Kart bilgisi isteyen hiçbir ekranı doldurma, bu kurulumda gerekmez.</li>
<li>Free planda aynı anda en fazla <b>2 aktif proje</b> olur. Kızılelma ve Satırbaşı ikisini doldurur.</li>
<li>Free planın sınırı proje başına 500 MB veritabanı ve 1 GB dosyadır. Fotoğraflar küçültülerek yüklenir. Güncel sınırlar: ${adres('https://supabase.com/pricing')}</li>
<li>Free planda otomatik yedek yoktur. Ayda bir Ayarlar › Yedek al’a dokunabilirsin.</li>
<li>Hesap açarken e-posta onayı istenmez, çünkü ücretsiz e-posta arkadaşlarına ulaşmaz. Eksisi: biri yanlış ya da başkasına ait bir adres yazabilir.</li>
<li>Supabase şifreni, erişim anahtarını ya da <b>secret</b> ve <b>service_role</b> yazan anahtarları kimseye gönderme.</li></ul>
<h3>Yaş şartı</h3>
<p>GitHub hesabı için en az 13 yaş gerekir. Supabase’in yaş şartını doğrulayamadım, resmî metin burada: ${adres('https://supabase.com/terms')}</p>
<h3>Neler bu sürümde yok?</h3>
<p>Bildirimler sonraki adım, Claude ile birlikte ekleyeceksiniz. iPhone’da web uygulamaları titreşim veremediği için nefes ritmi görüntü ve sesle gösterilir.</p>
<p class="kucuk">GitHub, Supabase ve iPhone ekranlarının adları Aralık 2026’da resmî belgelerin arama sonuçlarından kontrol edildi, ekranların kendisi görülmedi. Siteler düğmelerin yerini değiştirebilir.</p>

${bolum('')}<h2><small>EK · SADECE 2. İŞTEKİ ANAHTARI VERMEK İSTEMEZSEN</small>Anahtar vermeden elle kurma</h2>
<p>Yaklaşık 15 dakika sürer. 2. işi yaptıysan bu bölümü atla.</p>
<div class="kutu"><p><b>Dikkat:</b> Aşağıdaki sayfalar hangi proje olduğunu sorarsa her seferinde <b>satirbasi</b>’yı seç, Kızılelma’yı değil. Projenin adı sayfanın üstünde yazar.</p></div>
${adim('Yeni proje sayfasını aç', `Şu adresi aç:<br>${adres('https://supabase.com/dashboard/new')}`, 'Name, Database Password ve Region alanları olan bir form açılıyor.')}
${adim('Adı ve şifreyi doldur', 'Name alanına <b>satirbasi</b> yaz. Database Password için “Generate a password”a dokun, çıkan şifreyi Notlar’a kaydet.', 'İki alan da dolu.')}
${adim('Bölgeyi seç ve oluştur', 'Region için Avrupa’yı (Europe) seç. <b>Create new project</b>’e dokun.', 'Birkaç dakika sonra projenin ana sayfası açılıyor.')}
${adim('Kurulum metnini kopyala', `Şu adresi aç:<br>${adres('https://raw.githubusercontent.com/ebutlpdl-spec/satirbasi/main/supabase/schema.sql')}<br>Yazıya basılı tut, <b>Tümünü Seç</b>’e, sonra <b>Kopyala</b>’ya dokun.`, 'Sayfa düz yazıdan oluşuyor, ilk satırlarında Satırbaşı geçiyor.')}
${adim('Metni Supabase’e yapıştır', `${adres('https://supabase.com/dashboard/project/_/sql/new')} adresini aç, satirbasi’yı seç. Boş alana basılı tut, <b>Yapıştır</b>’a dokun.`, 'Boş alan uzun bir metinle doluyor.')}
${adim('Çalıştır', '<b>Run</b> düğmesine dokun. “Destructive operations” diye bir uyarı çıkarsa onayla. Metin, tekrar çalıştırılabilsin diye bazı kuralları silip yeniden kurar.', '“Success. No rows returned” yazıyor.', 'Kırmızı bir hata çıkarsa ekran görüntüsünü Claude’a gönder. Metni ikinci kez çalıştırmak zarar vermez.')}
${adim('E-posta onayını kapat', `${adres('https://supabase.com/dashboard/project/_/auth/providers')} adresini aç, satirbasi’yı seç. <b>Confirm email</b> anahtarını kapat, <b>Save</b>’e dokun. Anahtarı görmüyorsan listede <b>Email</b> satırına dokun.`, 'Confirm email kapalı görünüyor.')}
${adim('Adresi yaz', `${adres('https://supabase.com/dashboard/project/_/auth/url-configuration')} adresini aç. <b>Site URL</b> alanına ${SITE} yaz, <b>Save</b>’e dokun.`, 'Site URL alanında bu adres görünüyor.')}
${adim('Açık anahtarı kopyala', `${adres('https://supabase.com/dashboard/project/_/settings/api-keys')} adresini aç, satirbasi’yı seç. <b>Publishable key</b>’i kopyala ve Claude sohbetine yapıştır.`, 'Yazı <b>sb_publishable_</b> ile başlıyor. Bu anahtar gizli değildir, sohbete yazılabilir.', '<b>secret</b> ya da <b>service_role</b> yazan anahtarı gönderme, o gizlidir.')}
${adim('Proje adresini kopyala', 'Aynı sayfanın üstündeki <b>Connect</b> düğmesine dokun. <b>Project URL</b>’yi kopyala, onu da sohbete yapıştır.', 'Adres https:// ile başlıyor, supabase.co ile bitiyor. Claude uygulamayı bağlar ve dener.')}
</body></html>`
const t = await chromium.launch(), s = await t.newPage()
await s.setContent(html, { waitUntil: 'load' }); await s.evaluate(() => document.fonts.ready)
await s.pdf({ path: new URL('../Satirbasi_Kurulum_Rehberi.pdf', D).pathname, preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<i></i>', footerTemplate: '<div style="font:7pt sans-serif;color:#5b6a62;width:100%;text-align:center"><span class="pageNumber"></span></div>' })
await t.close()
