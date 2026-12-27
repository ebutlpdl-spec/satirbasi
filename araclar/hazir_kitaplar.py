"""Hazır kitapları Vikikaynak arşivinden üretir → public/kitaplar/ ve src/okuyucu/hazirliste.json

Kaynak: https://huggingface.co/datasets/wikimedia/wikisource (20231201.tr, parquet), CC BY-SA
Kullanım: python araclar/hazir_kitaplar.py <parquet dosyası>
Sadece telifi bitmiş (yazarı ölümünden 70 yıl geçmiş) ya da anonim metinler alınır.
"""
import json, os, re, sys, unicodedata
import pyarrow.parquet as pq

OMER = ['Kaşağı', 'Falaka', 'And', 'Forsa', 'Diyet', 'Pembe İncili Kaftan', 'Başını Vermeyen Şehit', 'Topuz', 'Kütük', 'Ferman',
        'Vire', 'Teke Tek', 'Yalnız Efe', 'Kızıl Elma Neresi?', 'Büyücü', 'Teselli', 'Üç Nasihat', 'Kurumuş Ağaçlar', 'Perili Köşk',
        'Yüksek Ökçeler', 'Külah', 'Binecek Şey', 'Nasıl Kurtarmış?', 'Rüşvet', 'Kerâmet', 'Kurbağa Duası', 'Velinimet', 'Havyar', 'Müjde', 'Tos']
HOCA = ['Kazan Doğurdu', 'Ye Kürküm Ye', 'Parayı Veren Düdüğü Çalar', 'Yorgan Gitti Kavga Bitti', 'Bilenler Bilmeyenlere Anlatsın', 'Tavşanın Suyunun Suyu',
        'Kırk Yıllık Sirke', 'Akıllı Çocuk', 'Dörtten Dördü Çıkarırken', 'Allah Versin', 'Ben de Senin Gibi Düşünüyorum', 'Boş Mektup',
        'Bu Nasıl Ülke?', 'Bulmak Zevki', 'Davetiye', 'Düşmesem de Zaten İnecektim', 'Elin Ağzı Torba değil ki Büzesin', 'Eski Aylar', 'Eşeğe Neden Ters Binmiş?',
        'Gönlüm Razı Olmadı', 'Güneş mi Daha Faydalıdır Yoksa Ay mı?', 'Halep Oradaysa Arşın Burada', 'Hepsini', 'Hoca Kabaktan Bıkınca', 'Hoca Üzerine Ne Aldı?',
        'Kibir', 'Kim Haber Verdi?', 'Minare Nasıl Yapılır?', 'O Konuşursa Bu da Düşünür', 'Perdeyi Ben Buldum', 'Pusula', 'Sana Ne!',
        'Sen de Dört Ayaklı Olursun', 'Sizin Eve Taşınmıyor muyuz?', 'Solak Hayvan', 'Tanrı Misafiri', 'Uykusu Kaçmış da', 'Yabancısıyım', 'Yarasaydı Sahibine Yarardı', 'Zelzele']
# arşivde satır sonu kaybolmuş ya da yanlış yazılmış yerler
DUZELT = {"\nYeni Mecmua, C. 2, S. 36, 21 Mart 1918, s. 196.": '', "Arnavut Meseli'  ": 'Arnavut Meseli\n', '–Çocukluk hatıralarından–': 'Çocukluk hatıralarından', '— Halk Edebiyatından —': 'Halk edebiyatından',
          'yapar."Maktûl': 'yapar."\nMaktûl', 'oyunu...Atasözü': 'oyunu...\nAtasözü', 'koyunu,Sonra': 'koyunu,\nSonra', 'Handune': 'Hamdune',
          'içindeböyle': 'içinde böyle', 'ikdâmne': 'ikdâm ne', 'düşmanıharâb': 'düşmanı harâb', 'başınageçürüp': 'başına geçürüp', 'Hoca‟': 'Hoca’',
          'sansıntısı': 'sarsıntısı', 'Kusra bakma': 'Kusura bakma', 'iftirak sız': 'iftiraksız', 
          ' 100 ': ' yüz ', ' 200 ': ' iki yüz '}


def tirnak(p: str) -> str:
    """düz tırnakları kitap tırnağına çevirir"""
    p = re.sub(r"['´`‟]", '’', p)
    acik = False
    r = []
    for c in p:
        if c == '"':
            r.append('”' if acik else '“'); acik = not acik
        else:
            if c == '“': acik = True
            if c == '”': acik = False
            r.append(c)
    return ''.join(r)


def paragraflar(t: str, kir=False) -> list[str]:
    t = unicodedata.normalize('NFC', t).replace('\u00a0', ' ').replace('\u200b', '')
    for a, b in DUZELT.items(): t = t.replace(a, b)
    t = re.split(r'\n\s*(?:Dipnotlar|Kaynakça|Notlar)\b', t)[0]
    t = re.sub(r'(?:\n+\s*(?:Ömer Seyfettin hikayeleri|Nasreddin Hoca fıkraları|Atasözü hikâyeleri|Deyim hikâyeleri|Konya|Kaynak: .*))+\s*$', '', t.rstrip())
    if kir: t = re.sub(r'(?<=[\wçğıöşüâîû,])\s*\n(?=[a-zçğıöşü])', ' ', t)  # cümle ortasında kırılmış satır
    r = []
    for p in t.split('\n'):
        p = re.sub(r'\[\d+\]|\(\d\)|\'\'+', '', p)
        p = re.sub(r'\s+', ' ', p).strip()
        if not p: continue
        if not re.search(r'\w', p): p = '* * *' if not r or r[-1] != '* * *' else ''
        if not p: continue
        p = re.sub(r'^[-–—]\s*', '— ', p)
        p = re.sub(r' ([,;:!?…]|\.\.\.)', r'\1', p)
        p = re.sub(r'([,;:!?…”"])([A-ZÇĞİÖŞÜ])', lambda m: m[1] + ('' if m[1] in '"“' else ' ') + m[2], p)
        p = re.sub(r'([a-zçğıöşü]\.)([A-ZÇĞİÖŞÜ])', r'\1 \2', p)
        p = re.sub(r'(\.\.\."?)([A-ZÇĞİÖŞÜ])', r'\1 \2', p).replace('....', '...').replace('...', '…')
        p = tirnak(p)
        p = re.sub(r'“\s+', '“', p); p = re.sub(r'\s+”', '”', p)
        if r and re.match(r'[a-zçğıöşü]', p) and r[-1] != '* * *': r[-1] += ' ' + p  # "diye sormuş." yeni satıra düşmüş
        else: r.append(p)
    if kir and re.search(r'[\wçğıöşü]$', r[-1]): r[-1] += '.'
    while r and r[-1] == '* * *': r.pop()
    return r


def ad_kimlik(s: str) -> str:
    s = s.replace('ı', 'i').replace('İ', 'I')
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')


d = {x['title']: x['text'] for x in pq.read_table(sys.argv[1]).to_pylist()}
cikis = os.path.join(os.path.dirname(__file__), '..', 'public', 'kitaplar')
liste = []


def yaz(kimlik, ad, yazar, tur, bolumler):
    harf = sum(len(p) for b in bolumler for p in b['p'])
    with open(os.path.join(cikis, kimlik + '.json'), 'w', encoding='utf-8') as f:
        json.dump({'ad': ad, 'yazar': yazar, 'bolumler': bolumler}, f, ensure_ascii=False, separators=(',', ':'))
    liste.append({'id': kimlik, 'ad': ad, 'yazar': yazar, 'tur': tur, 'harf': harf})


for ad in OMER:
    yaz('omer-seyfettin-' + ad_kimlik(ad), {'And': 'Ant', 'Kerâmet': 'Keramet'}.get(ad, ad), 'Ömer Seyfettin', 'Hikâye', [{'p': paragraflar(d[ad])}])
yaz('nasreddin-hoca', 'Nasreddin Hoca Fıkraları', 'Anonim', f'{len(HOCA)} fıkra', [{'ad': tirnak(a.replace('değil ki', 'Değil ki')), 'p': paragraflar(d[a], True)} for a in HOCA])
with open(os.path.join(os.path.dirname(__file__), '..', 'src', 'okuyucu', 'hazirliste.json'), 'w', encoding='utf-8') as f:
    json.dump(liste, f, ensure_ascii=False, indent=0)
print(len(liste), 'kitap,', sum(x['harf'] for x in liste), 'harf')
