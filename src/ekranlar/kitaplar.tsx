import { BookOpen, CalendarCheck, Camera, Download, FileText, FileUp, Mic, Pencil, Play, Plus, Share, Star, Trash2, Library, Hourglass, Trophy } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { AcilanDosya } from '../okuyucu/dosya'
import { hiz, kalanGun, sade } from '../core/kurallar'
import { gunEkle, gunFarki, gunu, sureYaz, yakinGun } from '../core/tarih'
import type { Durum, Kitap } from '../core/turler'
import { Alan, Baslik, Bos, Cubuk, Kapak, KAPAK_RENKLERI, SayiKutu, Secim, usePencere } from '../ortak'
import { kaydet, kimlik, useAlintilar, useAyar, useDosyalar, useKitaplar, useOkumalar, vt } from '../veri/db'
import { fotoAl, fotoEkle, fotoSil } from '../veri/foto'
import { kitapSil, okumaKaydet, okumaSil } from '../veri/islemler'
import { dosyaVer } from '../veri/yedek'
import { geri, git } from '../yol'
import { okunanlar, useOkumayaBasla } from './anasayfa'
import { AlintiKarti } from './alintilar'
import { bitisKarti } from './bitiskarti'
import { DosyaSec, KitapEkleYaprak } from './kitapekle'
import { useSesliAcik } from './seslipanel'

let sonSecim: Durum = 'okunuyor'
export function Kitaplik() {
  const kitaplar = useKitaplar(), okumalar = useOkumalar()
  const [durum, setDurum] = useState(sonSecim), [ekle, setEkle] = useState(false)
  if (!kitaplar || !okumalar) return <main className="sayfa" />
  const liste = durum === 'okunuyor' ? okunanlar(kitaplar, okumalar)
    : kitaplar.filter((k) => k.durum === durum).sort((a, b) => (durum === 'bitti' ? (b.bitis ?? '').localeCompare(a.bitis ?? '') : 0) || b.eklendi - a.eklendi)
  const bos = { okunuyor: ['Okuduğun kitap yok', 'Sağ üstteki artıyla kitap ekleyebilirsin.'], okunacak: ['Liste boş', 'Okumak istediğin kitapları buraya ekleyebilirsin.'], bitti: ['Henüz biten kitap yok', 'Son sayfayı kaydedince kitap buraya geçer.'] }[durum]
  return (
    <main className="sayfa">
      <Baslik ad="Kitaplık" sag={<button className="yuvar dolu" aria-label="Kitap ekle" onClick={() => setEkle(true)}><Plus size={23} /></button>} />
      <Secim ad="Durum" deger={durum} secenekler={[['okunuyor', 'Okuyorum'], ['okunacak', 'Okuyacağım'], ['bitti', 'Bitti']]} sec={(d) => { sonSecim = d; setDurum(d) }} />
      <div key={durum} className="icerik-gel">
      {!liste.length && <Bos simge={<Library size={42} strokeWidth={1.5} />} baslik={bos[0]}>{bos[1]}</Bos>}
      {liste.map((k) => (
        <button key={k.id} className="kart sira" style={{ gap: 14 }} onClick={() => git('/kitap/' + k.id)}>
          <Kapak k={k} en={58} />
          <span className="esnek"><b className="kitap-ad">{k.ad}</b><span className="soluk" style={{ display: 'block', margin: '1px 0 8px' }}>{k.yazar}</span>
            {k.durum === 'okunuyor' && <><Cubuk oran={k.suanki / k.sayfa} /><span className="soluk" style={{ display: 'block', marginTop: 5 }}>{k.suanki} / {k.sayfa} sayfa</span></>}
            {k.durum === 'okunacak' && <span className="soluk">{k.sayfa} sayfa</span>}
            {k.durum === 'bitti' && <span className="sira" style={{ gap: 5 }}><Yildizlar n={k.puan} boy={15} /><span className="soluk">{k.bitis && yakinGun(k.bitis)}</span></span>}
          </span>
        </button>
      ))}
      </div>
      <KitapEkleYaprak acik={ekle} kapat={() => setEkle(false)} />
    </main>
  )
}
const Yildizlar = ({ n, boy }: { n: number; boy: number }) => n ? <span style={{ color: '#c08a3a', display: 'inline-flex' }} aria-label={`${n} yıldız`}>{Array.from({ length: n }, (_, i) => <Star key={i} size={boy} fill="currentColor" />)}</span> : null

export function KitapForm({ id }: { id?: string }) {
  const kitaplar = useKitaplar(), eski = kitaplar?.find((k) => k.id === id)
  if (!kitaplar) return <main className="sayfa" />
  if (id && !eski) return <main className="sayfa"><Baslik ad="Kitap bulunamadı" geriYol="/kitaplik" /></main>
  return <Form eski={eski} kitaplar={kitaplar} />
}
/** dosya: yeni eklenen e-kitap; bilgileri dosyadan dolar. */
export function Form({ eski, kitaplar, dosya, bitti }: { eski?: Kitap; kitaplar: Kitap[]; dosya?: AcilanDosya; bitti?: () => void }) {
  const [ad, setAd] = useState(eski?.ad ?? dosya?.ad ?? ''), [yazar, setYazar] = useState(eski?.yazar ?? dosya?.yazar ?? '')
  const [kapak, setKapak] = useState<string | null>(null)
  useEffect(() => { if (!dosya?.kapak) return; const u = URL.createObjectURL(dosya.kapak); setKapak(u); return () => URL.revokeObjectURL(u) }, [dosya])
  const tur = dosya?.tur ?? eski?.dosya
  const [sayfa, setSayfa] = useState<number | null>(eski?.sayfa ?? dosya?.sayfa ?? null), [suanki, setSuanki] = useState<number | null>(eski?.suanki ?? null)
  const [durum, setDurum] = useState<Durum>(eski?.durum ?? (dosya ? 'okunuyor' : sonSecim)), [foto, setFoto] = useState(eski?.foto ?? null)
  const [renk, setRenk] = useState(eski?.renk ?? KAPAK_RENKLERI[kitaplar.length % KAPAK_RENKLERI.length])
  const [hata, setHata] = useState(''), [mesgul, setMesgul] = useState(false)
  const { sor, soyle } = usePencere()
  const yazarlar = [...new Set(kitaplar.map((k) => k.yazar).filter(Boolean))]

  async function gonder(e: FormEvent) {
    e.preventDefault()
    if (mesgul) return
    if (!ad.trim()) return setHata('Kitabın adını yaz.')
    if (!sayfa) return setHata('Sayfa sayısını yaz.')
    if (durum === 'okunuyor' && (suanki ?? 0) > sayfa) return setHata('Kaldığın sayfa, sayfa sayısından büyük olamaz.')
    if (!eski && kitaplar.some((k) => sade(k.ad) === sade(ad.trim()) && sade(k.yazar) === sade(yazar.trim())) && !(await sor({ baslik: 'Bu kitap zaten var', metin: 'Yine de ekleyeyim mi?', evet: 'Ekle' }))) return
    setMesgul(true)
    const yeniId = eski?.id ?? kimlik()
    let kapakFoto = foto
    if (dosya) {
      try { await (await import('../okuyucu/dosya')).dosyaBagla(yeniId, dosya) } catch (x) { setMesgul(false); return setHata((x as Error).name === 'QuotaExceededError' ? 'Cihazda yer kalmamış.' : 'Kitap kaydedilemedi. Uygulamayı kapatıp yeniden dene.') }
      if (kapak && !foto && dosya.kapak) kapakFoto = await fotoEkle(dosya.kapak, 700).catch(() => null)
      bitti?.()
    }
    await kaydet(vt.kitaplar, yeniId, {
      ...(dosya && { dosya: dosya.tur }),
      ad: ad.trim(), yazar: yazar.trim(), sayfa, renk, foto: kapakFoto, durum,
      suanki: durum === 'bitti' ? sayfa : durum === 'okunacak' ? 0 : (suanki ?? 0),
      bitis: durum === 'bitti' ? (eski?.bitis ?? gunu()) : null,
      eklendi: eski?.eklendi ?? Date.now(), puan: eski?.puan ?? 0, favori: eski?.favori ?? null,
    })
    if (eski && eski.foto !== foto) await fotoSil(eski.foto)
    sonSecim = durum
    if (eski) geri('/kitap/' + yeniId); else git('/kitap/' + yeniId, true)
  }
  return (
    <main className="sayfa">
      <Baslik ad={eski ? 'Kitabı düzenle' : 'Kitap ekle'} kapat geriYol="/kitaplik" />
      <div style={{ display: 'flex', justifyContent: 'center' }}><Kapak k={{ ad: ad || 'Kitabın adı', yazar, renk, foto }} en={92} resim={kapak} /></div>
      <div className="renkler" role="group" aria-label="Kapak">
        {KAPAK_RENKLERI.map((r, i) => <button key={r} type="button" aria-label={`Kapak rengi ${i + 1}`} aria-pressed={!foto && !kapak && r === renk} onClick={() => { setRenk(r); setFoto(null); setKapak(null) }}><i style={{ background: r }} /></button>)}
        <span className="yuvar foto-dugme" style={{ width: 44, height: 44 }}><Camera size={19} /><FotoSec ad="Kapak fotoğrafı" enUzun={700} secildi={setFoto} /></span>
      </div>
      <form onSubmit={gonder} noValidate>
        <Alan ad="Kitabın adı"><input value={ad} maxLength={120} onChange={(e) => setAd(e.target.value)} /></Alan>
        <Alan ad="Yazar"><input value={yazar} maxLength={120} list="yazarlar" onChange={(e) => setYazar(e.target.value)} /></Alan>
        <datalist id="yazarlar">{yazarlar.map((y) => <option key={y} value={y} />)}</datalist>
        <div className="ikili">
          <Alan ad="Sayfa sayısı"><SayiKutu deger={sayfa} yaz={setSayfa} disabled={tur === 'pdf'} /></Alan>
          <Alan ad="Durum"><select value={durum} onChange={(e) => setDurum(e.target.value as Durum)}><option value="okunuyor">Okuyorum</option><option value="okunacak">Okuyacağım</option><option value="bitti">Bitti</option></select></Alan>
        </div>
        {tur === 'epub' && <p className="soluk" style={{ margin: '-4px 0 14px' }}>E-kitapta sayfa yoktur. Sayı, yazının uzunluğundan hesaplandı. Basılı kitabın sayfa sayısını biliyorsan onu yazabilirsin.</p>}
        {durum === 'okunuyor' && <Alan ad="Kaldığın sayfa" ipucu="Yeni başlıyorsan boş bırak."><SayiKutu deger={suanki} yaz={setSuanki} placeholder="0" /></Alan>}
        {hata && <p className="hata" role="alert">{hata}</p>}
        <button className="dugme" disabled={mesgul}>Kaydet</button>
      </form>
      {eski && <button className="baglanti kirmizi sira" style={{ margin: '14px auto 0', gap: 7 }} onClick={async () => {
        if (!(await sor({ baslik: 'Kitap silinsin mi?', metin: `Bu kitabın ${eski.dosya ? 'dosyası ve ' : ''}alıntıları da silinir. Okuma sürelerin istatistikte kalır.`, evet: 'Sil', tehlikeli: true }))) return
        git('/kitaplik', true); await kitapSil(eski); soyle('Kitap silindi')
      }}><Trash2 size={18} /> Kitabı sil</button>}
    </main>
  )
}
export function FotoSec({ secildi, ad, enUzun }: { secildi: (id: string) => void; ad: string; enUzun?: number }) {
  const { soyle } = usePencere()
  return <input type="file" accept="image/*" aria-label={ad} onChange={async (e) => {
    const d = e.target.files?.[0]
    e.target.value = ''
    if (d) try { secildi(await fotoEkle(d, enUzun)) } catch { soyle('Bu fotoğraf açılamadı') }
  }} />
}

export function KitapSayfa({ id }: { id: string }) {
  const kitaplar = useKitaplar(), okumalar = useOkumalar(), alintilar = useAlintilar(), ayar = useAyar(), basla = useOkumayaBasla()
  const dosyalar = useDosyalar(), sesli = useSesliAcik()
  const [hepsi, setHepsi] = useState(false)
  const { sor, soyle } = usePencere()
  if (!kitaplar || !okumalar || !alintilar || !ayar || !dosyalar) return <main className="sayfa" />
  const k = kitaplar.find((x) => x.id === id), dosya = dosyalar.find((x) => x.id === id), okunur = !!dosya || !!k?.hazir
  if (!k) return <main className="sayfa"><Baslik ad="Kitap bulunamadı" geriYol="/kitaplik" /></main>
  const ok = okumalar.filter((o) => o.kitap_id === id).sort((a, b) => b.zaman - a.zaman), al = alintilar.filter((a) => a.kitap_id === id).sort((a, b) => b.eklendi - a.eklendi)
  const h = hiz(ok), kalan = k.sayfa - k.suanki, g = kalanGun(kalan, h, ayar.hedef_dk)
  return (
    <main className="sayfa">
      <Baslik ad="" kucuk={k.ad} geriYol="/kitaplik" sag={<button className="yuvar" aria-label="Düzenle" onClick={() => git(`/kitap/${id}/duzenle`)}><Pencil size={19} /></button>} />
      <div className="sira" style={{ gap: 16, marginBottom: 16 }}>
        <Kapak k={k} en={88} />
        <div className="esnek"><h2 style={{ overflowWrap: 'anywhere' }}>{k.ad}</h2><p className="soluk" style={{ margin: '3px 0 12px' }}>{k.yazar}</p>
          {k.durum === 'bitti' ? <Yildizlar n={k.puan} boy={18} /> : <><Cubuk oran={k.suanki / k.sayfa} /><p className="soluk" style={{ marginTop: 6 }}>{k.suanki} / {k.sayfa} sayfa · %{Math.round((k.suanki / k.sayfa) * 100)}</p></>}</div>
      </div>
      <div className="kart uclu" style={{ padding: '13px 6px' }}>
        <div><b>{sureYaz(ok.reduce((a, o) => a + o.sure, 0))}</b><span>toplam süre</span></div>
        <div><b>{h ? Math.round(h) : '–'}</b><span>sayfa / saat</span></div>
        <div><b>{kalan}</b><span>sayfa kaldı</span></div>
      </div>
      {k.durum === 'bitti' ? <button className="dugme" onClick={() => git(`/kitap/${id}/kart`)}><Trophy size={19} /> Kitap sonu kartı</button> : <>
        <div className="kart krem sira">{g ? <><CalendarCheck size={22} style={{ flex: 'none' }} /><span>Günde {ayar.hedef_dk} dakikayla yaklaşık <b>{g} günde</b> biter</span></> : <><Hourglass size={20} style={{ flex: 'none' }} /><span className="soluk">Bitiş tahmini, 5 dakika okuyunca hesaplanır.</span></>}</div>
      </>}
      {okunur && <button className={k.durum === 'bitti' ? 'dugme ince' : 'dugme'} onClick={() => git(`/kitap/${id}/oku`)}><BookOpen size={19} /> {k.durum === 'bitti' ? 'Yeniden aç' : 'Uygulamada oku'}</button>}
      {okunur && sesli && <button className="dugme ince" onClick={() => git(`/kitap/${id}/oku?sesli=1`)}><Mic size={19} /> Sesli oku</button>}
      {k.durum !== 'bitti' && (okunur ? <button className="baglanti" style={{ width: '100%', marginTop: 4 }} onClick={() => basla(k)}>Basılı kitaptan okuyorum, sayacı başlat</button>
        : <button className="dugme" onClick={() => basla(k)}><Play size={19} /> Okumaya başla</button>)}
      <div className="sira ara" style={{ marginTop: 4 }}>
        <button className="baglanti" onClick={() => git(`/kitap/${id}/elle`)}>Elle süre ekle</button>
        {k.durum !== 'bitti' && <button className="baglanti" onClick={async () => {
          if (!(await sor({ baslik: 'Kitap bitti mi?', metin: 'Kitap “Bitti” listesine geçer.', evet: 'Evet, bitti' }))) return
          await kaydet(vt.kitaplar, id, { durum: 'bitti', bitis: gunu(), suanki: k.sayfa }); git(`/kitap/${id}/kart`)
        }}>Bitti olarak işaretle</button>}
      </div>
      <h3>Kitap dosyası</h3>
      <div className="kart liste">{dosya ? <div className="satir"><FileText size={20} /><span className="esnek"><span className="tek-satir" style={{ display: 'block' }}>{k.hazir ? 'Hazır kitap' : dosya.ad}</span><span className="soluk">{k.hazir ? 'İnternetsiz de okunur' : 'Sadece bu cihazda durur'}</span></span>
        {!k.hazir && <button className="baglanti" style={{ marginRight: -10 }} onClick={async () => {
          if (!(await sor({ baslik: 'Dosya kaldırılsın mı?', metin: 'Kitap, sürelerin ve alıntıların kalır. Sadece bu cihazdaki dosya silinir.', evet: 'Kaldır', tehlikeli: true }))) return
          await (await import('../okuyucu/dosya')).dosyaSil(id); await kaydet(vt.kitaplar, id, { dosya: undefined, konum: null }); soyle('Dosya kaldırıldı')
        }}>Kaldır</button>}</div>
        : k.hazir ? <div className="satir"><Download size={20} /><span className="esnek">Hazır kitap<br /><span className="soluk">Açınca bu cihaza iner</span></span></div>
          : <DosyaSec kitap={k} className="satir"><FileUp size={20} /><span className="esnek">Dosya ekle<br /><span className="soluk">{k.dosya ? 'Dosyası diğer cihazında. Buraya da ekleyebilirsin.' : 'EPUB ya da PDF’si varsa uygulamada okuyabilirsin'}</span></span></DosyaSec>}</div>
      <h3>Son okumalar</h3>
      {ok.length ? <div className="kart liste">{(hepsi ? ok : ok.slice(0, 5)).map((o) => (
        <div key={o.id} className="satir"><span className="esnek">{yakinGun(o.tarih)}{!o.olculdu && <span className="soluk"> · elle</span>}</span><span className="soluk">{o.sayfa_bas} → {o.sayfa_bit}</span><b>{sureYaz(o.sure)}</b>
          <button aria-label="Okumayı sil" style={{ color: 'var(--soluk)', width: 44, height: 44, marginRight: -12 }} onClick={async () => { if (await sor({ baslik: 'Bu okuma silinsin mi?', metin: 'Süre, hedef ve serin buna göre değişir.', evet: 'Sil', tehlikeli: true })) { await okumaSil(o); soyle('Okuma silindi') } }}><Trash2 size={17} /></button></div>
      ))}{ok.length > 5 && !hepsi && <button className="baglanti satir" style={{ justifyContent: 'center' }} onClick={() => setHepsi(true)}>Hepsini göster ({ok.length})</button>}</div> : <p className="soluk">Henüz okuma yok.</p>}
      <div className="sira ara" style={{ marginTop: 12 }}><h3 style={{ margin: 0 }}>Alıntılar</h3><button className="baglanti" onClick={() => git('/alinti-ekle?kitap=' + id)}>Ekle</button></div>
      {al.length ? al.map((a) => <AlintiKarti key={a.id} a={a} />) : <p className="soluk">Bu kitaptan alıntı yok.</p>}
    </main>
  )
}

export function ElleEkle({ id }: { id: string }) {
  const k = useKitaplar()?.find((x) => x.id === id), bugun = gunu()
  const [dk, setDk] = useState<number | null>(null), [sayfa, setSayfa] = useState<number | null>(null), [gun, setGun] = useState(bugun), [hata, setHata] = useState(''), [mesgul, setMesgul] = useState(false)
  const { soyle } = usePencere()
  if (!k) return <main className="sayfa"><Baslik ad="Elle süre ekle" geriYol="/kitaplik" /></main>
  return (
    <main className="sayfa">
      <Baslik ad="Elle süre ekle" alt={k.ad} kapat geriYol={'/kitap/' + id} />
      <form noValidate onSubmit={async (e) => {
        e.preventDefault()
        if (mesgul) return
        if (!dk) return setHata('Kaç dakika okuduğunu yaz.')
        if (sayfa !== null && (sayfa < k.suanki || sayfa > k.sayfa)) return setHata(`Sayfa ${k.suanki} ile ${k.sayfa} arasında olmalı.`)
        if (gun > bugun || gun < gunEkle(bugun, -365)) return setHata('Son bir yıldan bir gün seç.')
        setMesgul(true)
        // Geçmiş günler için öğle saati yazılır; bugünse şimdi.
        await okumaKaydet(k, { sure: dk * 60, sayfaBas: k.suanki, sayfaBit: sayfa ?? k.suanki, olculdu: false, zaman: gun === bugun ? Date.now() : Date.parse(gun + 'T12:00:00+03:00') })
        soyle('Süre eklendi'); geri('/kitap/' + id)
      }}>
        <Alan ad="Kaç dakika okudun?"><SayiKutu deger={dk} yaz={setDk} enCok={720} /></Alan>
        <Alan ad="Kaçıncı sayfaya geldin? (isteğe bağlı)" ipucu={`Şu an ${k.suanki}. sayfa görünüyor.`}><SayiKutu deger={sayfa} yaz={setSayfa} /></Alan>
        <Alan ad="Gün"><input type="date" value={gun} max={bugun} onChange={(e) => setGun(e.target.value || bugun)} /></Alan>
        {hata && <p className="hata" role="alert">{hata}</p>}
        <p className="soluk" style={{ marginBottom: 14 }}>Elle eklenen süre istatistikte görünür. Günlük hedefe, seriye ve odaya sayılmaz.</p>
        <button className="dugme" disabled={mesgul}>Ekle</button>
      </form>
    </main>
  )
}

export function SonKart({ id }: { id: string }) {
  const kitaplar = useKitaplar(), okumalar = useOkumalar(), alintilar = useAlintilar()
  const k = kitaplar?.find((x) => x.id === id)
  const [dosya, setDosya] = useState<File | null>(null)
  const { soyle } = usePencere()
  const al = useMemo(() => (alintilar ?? []).filter((a) => a.kitap_id === id && a.metin.trim()), [alintilar, id])
  const ok = useMemo(() => (okumalar ?? []).filter((o) => o.kitap_id === id), [okumalar, id])
  const favori = al.find((a) => a.id === k?.favori)
  const sn = ok.reduce((a, o) => a + o.sure, 0), ilk = ok.map((o) => o.tarih).sort()[0]
  const gun = k?.bitis ? Math.max(1, gunFarki(ilk && ilk < k.bitis ? ilk : k.bitis, k.bitis) + 1) : 1
  // Resim önceden hazırlanır: iPhone paylaşımı sadece dokunma anında açar.
  useEffect(() => {
    if (!k || !okumalar || !alintilar) return
    let iptal = false
    setDosya(null)
    void (async () => {
      const foto = k.foto ? await fotoAl(k.foto).catch(() => null) : null
      const f = await bitisKarti({ k, foto, gun, sure: sn ? sureYaz(sn) : null, alinti: favori?.metin })
      if (!iptal) setDosya(f)
    })()
    return () => { iptal = true }
  }, [k, okumalar, alintilar, gun, sn, favori])
  if (!k) return <main className="sayfa"><Baslik ad="Kitap sonu kartı" geriYol="/kitaplik" /></main>
  return (
    <main className="sayfa">
      <Baslik ad="Kitap bitti" kapat geriYol={'/kitap/' + id} />
      <div className="son-kart">
        <Kapak k={k} en={104} />
        <h2 style={{ marginTop: 16 }}>{k.ad}</h2><p style={{ opacity: 0.8, margin: '3px 0 8px' }}>{k.yazar}</p>
        <div className="yildizlar" role="group" aria-label="Puan">{[1, 2, 3, 4, 5].map((i) => <button key={i} aria-label={`${i} yıldız`} aria-pressed={k.puan === i} onClick={() => kaydet(vt.kitaplar, id, { puan: k.puan === i ? 0 : i })}><Star size={26} fill={i <= k.puan ? 'currentColor' : 'none'} /></button>)}</div>
        <div className="uclu" style={{ width: '100%', margin: '12px 0' }}><div><b>{gun}</b><span>günde</span></div><div><b>{k.sayfa}</b><span>sayfa</span></div>{sn > 0 && <div><b>{sureYaz(sn)}</b><span>okuma</span></div>}</div>
        {favori && <p className="alinti-metin" style={{ margin: '4px 0 6px', fontSize: 16 }}>“{favori.metin}”</p>}
      </div>
      <div style={{ marginTop: 16 }}>
        {al.length > 0 && <Alan ad="Karttaki alıntı"><select value={favori?.id ?? ''} onChange={(e) => kaydet(vt.kitaplar, id, { favori: e.target.value || null })}><option value="">Alıntı olmasın</option>{al.map((a) => <option key={a.id} value={a.id}>{a.metin.slice(0, 60)}</option>)}</select></Alan>}
        <button className="dugme" disabled={!dosya} onClick={() => dosya && dosyaVer(dosya).catch(() => soyle('Paylaşılamadı'))}><Share size={19} /> Resim olarak paylaş</button>
      </div>
    </main>
  )
}
