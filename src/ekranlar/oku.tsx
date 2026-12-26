import { Flame, Minus, Pause, Play, Plus, Quote, Square } from 'lucide-react'
import { useState } from 'react'
import { gunOzetleri, seri } from '../core/kurallar'
import { duraklat, gecenSn, sayacYaz, surdur, useGecen, useSayac } from '../core/sayac'
import { gunu, saatYaz, sureYaz } from '../core/tarih'
import { Baslik, Halka, SayiKutu, usePencere } from '../ortak'
import { kaydet, useAyar, useKitaplar, useOkumalar, vt } from '../veri/db'
import { durumYaz, okumaKaydet } from '../veri/islemler'
import { git } from '../yol'

export function Oku() {
  const sayac = useSayac(), gecen = useGecen(sayac)
  const kitaplar = useKitaplar(), okumalar = useOkumalar(), ayar = useAyar()
  const [bitir, setBitir] = useState(false), [sayfa, setSayfa] = useState<number | null>(null)
  const [dk, setDk] = useState<number | null>(null), [mesgul, setMesgul] = useState(false)
  const { sor, soyle } = usePencere()
  if (!kitaplar || !okumalar || !ayar) return <main className="sayfa yesil" />
  const kitap = sayac && kitaplar.find((k) => k.id === sayac.kitapId)
  if (!sayac || !kitap) return (
    <main className="sayfa"><Baslik ad="Okuma" geriYol="/" /><p className="soluk">Açık bir okuma yok.</p>
      {sayac && <button className="dugme" style={{ marginTop: 16 }} onClick={() => { sayacYaz(null); void durumYaz(null, null) }}>Sayacı kapat</button>}</main>
  )
  const tarih = gunu(sayac.ilk), ozet = gunOzetleri(okumalar), onceki = ozet.get(tarih)?.olculen ?? 0
  const hedefSn = ayar.hedef_dk * 60
  const degistir = () => {
    const y = sayac.devam ? duraklat(sayac) : surdur(sayac)
    sayacYaz(y)
    void durumYaz(y.devam ? kitap.id : null, y.devam ? Date.now() - gecenSn(y) * 1000 : null)
  }
  const vazgec = async () => {
    if (!(await sor({ baslik: 'Bu okuma silinsin mi?', metin: 'Tuttuğun süre kaydedilmez.', evet: 'Sil', tehlikeli: true }))) return
    sayacYaz(null); void durumYaz(null, null); git('/', true)
  }

  if (!bitir) return (
    <main className="sayfa yesil tam">
      <div style={{ width: '100%' }}><button className="baglanti" style={{ float: 'left' }} onClick={() => git('/', true)}>Küçült</button></div>
      <div className="bosluk" />
      <p className="soluk">{sayac.devam ? 'Okuyorsun' : 'Duraklatıldı'}</p>
      <h2 style={{ margin: '3px 0 5px' }}>{kitap.ad}</h2>
      <p className="soluk" style={{ marginBottom: '4vh' }}>{sayac.sayfaBas ? `${sayac.sayfaBas}. sayfadan başladın` : 'Baştan başladın'}</p>
      <Halka oran={(onceki + gecen) / hedefSn} boy={232} kalin={12} renk="#F1DDB2" iz="#ffffff22">
        <span className="sayac" role="timer">{saatYaz(gecen)}</span>
        <span className="soluk" style={{ marginTop: 9 }}>{onceki + gecen >= hedefSn ? 'hedefe ulaştın' : `hedefe ${Math.ceil((hedefSn - onceki - gecen) / 60)} dk`}</span>
      </Halka>
      <div className="ikili" style={{ width: '100%', marginTop: '5vh' }}>
        <button className="dugme saydam" onClick={degistir}>{sayac.devam ? <><Pause size={19} /> Duraklat</> : <><Play size={19} /> Sürdür</>}</button>
        <button className="dugme acik" style={{ marginTop: 0 }} onClick={() => { if (sayac.devam) degistir(); setDk(null); setSayfa(kitap.suanki || null); setBitir(true) }}><Square size={17} /> Bitir</button>
      </div>
      <button className="dugme saydam" style={{ marginTop: 13 }} onClick={() => git(`/alinti-ekle?kitap=${kitap.id}`)}><Quote size={18} /> Alıntı ekle</button>
      <div className="bosluk" />
    </main>
  )

  const olculen = gecenSn(sayac)
  const sure = dk === null ? olculen : Math.min(olculen, dk * 60)
  const s = sayfa ?? 0, okunan = s - sayac.sayfaBas
  const hata = sayfa === null ? '' : s < sayac.sayfaBas ? `Başladığın sayfadan (${sayac.sayfaBas}) küçük olamaz.` : s > kitap.sayfa ? `Bu kitap ${kitap.sayfa} sayfa.` : ''
  const hedefTamam = onceki + sure >= hedefSn, bugunMu = tarih === gunu()
  const yeniSeri = seri(gunOzetleri(okumalar), gunu(), ayar.hedef_dk) + (bugunMu && hedefTamam && onceki < hedefSn ? 1 : 0)
  const kaydetVeCik = async () => {
    if (mesgul || hata || sayfa === null) return
    setMesgul(true)
    await okumaKaydet(kitap, { sure, sayfaBas: sayac.sayfaBas, sayfaBit: s, olculdu: true, zaman: sayac.ilk })
    sayacYaz(null)
    void durumYaz(null, null)
    if (s === kitap.sayfa) {
      await kaydet(vt.kitaplar, kitap.id, { durum: 'bitti', bitis: gunu() })
      git(`/kitap/${kitap.id}/kart`, true)
    } else { soyle('Okuma kaydedildi'); git('/', true) }
  }
  return (
    <main className="sayfa yesil tam">
      <div className="bosluk" />
      <p className="soluk">Okuma bitti</p>
      <b className="serif" style={{ fontSize: 42 }}>{sureYaz(sure)}</b>
      {dk === null && olculen >= 60 && <button className="baglanti" onClick={() => setDk(Math.floor(olculen / 60))}>Süreyi azalt</button>}
      {dk === null && olculen > 3 * 3600 && <p className="soluk" style={{ maxWidth: 300 }}>Sayaç uzun süre açık kalmış. Unuttuysan süreyi azaltabilirsin.</p>}
      <div className="bosluk" />
      <form className="yaprak" onSubmit={(e) => { e.preventDefault(); void kaydetVeCik() }}>
        {dk !== null && <label className="sira ara" style={{ marginBottom: 16, textAlign: 'left' }}>
          <span>Kaç dakika okudun?<br /><span className="soluk">En fazla {Math.floor(olculen / 60)}</span></span>
          <span style={{ width: 90 }}><SayiKutu deger={dk} enCok={Math.floor(olculen / 60)} yaz={(n) => setDk(n ?? 0)} /></span></label>}
        <h2>Kaçıncı sayfadasın?</h2>
        <div className="sayfa-sec">
          <button type="button" aria-label="Bir sayfa azalt" onClick={() => setSayfa(Math.max(sayac.sayfaBas, s - 1))}><Minus size={22} /></button>
          <SayiKutu deger={sayfa} yaz={setSayfa} placeholder="0" aria-label="Kaldığın sayfa" />
          <button type="button" aria-label="Bir sayfa artır" onClick={() => setSayfa(Math.min(kitap.sayfa, Math.max(sayac.sayfaBas, s) + 1))}><Plus size={22} /></button>
        </div>
        {hata ? <p className="hata" role="alert">{hata}</p> : <div className="uclu">
          <div><b>{Math.max(0, okunan)}</b><span>sayfa okudun</span></div>
          <div><b>{okunan > 0 && sure >= 60 ? Math.round(okunan / (sure / 3600)) : '–'}</b><span>sayfa / saat</span></div>
          <div><b>{kitap.sayfa - Math.max(s, sayac.sayfaBas)}</b><span>sayfa kaldı</span></div>
        </div>}
        {hedefTamam && bugunMu && <div className="kart krem sira" style={{ margin: '16px 0 0' }}><Flame size={22} /><span><b>Günlük hedef tamam</b><br /><span className="soluk">Seri {yeniSeri} gün</span></span></div>}
        <button className="dugme" style={{ marginTop: 16 }} disabled={mesgul || !!hata || sayfa === null}>{s === kitap.sayfa ? 'Kaydet, kitap bitti' : 'Kaydet'}</button>
        <div className="sira ara" style={{ marginTop: 6 }}>
          <button type="button" className="baglanti" onClick={() => { setBitir(false); degistir() }}>Okumaya devam et</button>
          <button type="button" className="baglanti kirmizi" onClick={vazgec}>Kaydetme</button>
        </div>
      </form>
    </main>
  )
}
