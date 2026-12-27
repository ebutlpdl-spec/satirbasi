import { BookOpen, ChevronRight, Flame, Play, Plus, Settings, UsersRound } from 'lucide-react'
import { useState } from 'react'
import { KitapEkleYaprak } from './kitapekle'
import { gununAlintisi, gunOzetleri, seri } from '../core/kurallar'
import { gecenSn, sayacAl, sayacYaz, baslat, useGecen, useSayac } from '../core/sayac'
import { gunAdi, gunu, saatYaz, tarihYaz } from '../core/tarih'
import type { Kitap, Okuma } from '../core/turler'
import { Baslik, Cubuk, Halka, Kapak, UyeSimge, usePencere } from '../ortak'
import { useAlintilar, useAyar, useDosyalar, useKitaplar, useOkumalar } from '../veri/db'
import { durumYaz } from '../veri/islemler'
import { bugunSn, useOda, type Oda } from '../veri/oda'
import { sb, useOturum } from '../veri/supabase'
import { git } from '../yol'
import { AnaEkranKarti, iosSafari } from './giris'

/** Okunan kitaplar, en son okunan başta. */
export function okunanlar(kitaplar: Kitap[], okumalar: Okuma[]) {
  const son = new Map<string, number>()
  for (const o of okumalar) son.set(o.kitap_id, Math.max(son.get(o.kitap_id) ?? 0, o.zaman))
  return kitaplar.filter((k) => k.durum === 'okunuyor').sort((a, b) => (son.get(b.id) ?? b.eklendi) - (son.get(a.id) ?? a.eklendi))
}
export function useOkumayaBasla() {
  const { soyle } = usePencere()
  return (k: Kitap) => {
    const s = sayacAl()
    if (s && s.kitapId !== k.id) soyle('Önce açık olan okumayı bitir')
    if (!s) { sayacYaz(baslat(k.id, k.suanki)); void durumYaz(k.id, Date.now()) }
    git('/oku')
  }
}

export function AnaSayfa() {
  const kitaplar = useKitaplar(), okumalar = useOkumalar(), alintilar = useAlintilar(), ayar = useAyar(), dosyalar = useDosyalar()
  const sayac = useSayac(), gecen = useGecen(sayac), basla = useOkumayaBasla()
  const [ekle, setEkle] = useState(false)
  const [ipucu, setIpucu] = useState(() => iosSafari && !localStorage.getItem('satirbasi-ipucu'))
  const bugun = gunu()
  if (!kitaplar || !okumalar || !alintilar || !ayar || !dosyalar) return <main className="sayfa" />
  const ozet = gunOzetleri(okumalar), okuma = okunanlar(kitaplar, okumalar), kitap = (sayac && kitaplar.find((k) => k.id === sayac.kitapId)) || okuma[0]
  const sn = (ozet.get(bugun)?.olculen ?? 0) + (sayac && gunu(sayac.ilk) === bugun ? gecenSn(sayac) : 0)
  const hedefSn = ayar.hedef_dk * 60, s = seri(ozet, bugun, ayar.hedef_dk)
  const alinti = gununAlintisi(alintilar, bugun)
  return (
    <main className="sayfa">
      <p className="soluk">{tarihYaz(bugun)}, {gunAdi(bugun)}</p>
      <Baslik ad="Bugün" sag={<button className="yuvar" aria-label="Ayarlar" onClick={() => git('/ayarlar')}><Settings size={22} /></button>} />
      {ipucu && <div onClick={() => { localStorage.setItem('satirbasi-ipucu', '1'); setIpucu(false) }}><AnaEkranKarti metin="Ana ekrana eklersen uygulama gibi açılır." /></div>}
      <button className="kart sira" style={{ gap: 16 }} onClick={() => git('/istatistik', true)}>
        <Halka oran={sn / hedefSn} boy={78} kalin={9}><b style={{ fontSize: 20, lineHeight: 1.1 }}>{Math.floor(sn / 60)}</b><span className="soluk" style={{ fontSize: 11.5 }}>/ {ayar.hedef_dk} dk</span></Halka>
        <span>
          <b>Günlük hedef</b>
          <span className="soluk" style={{ display: 'block', margin: '2px 0 7px' }}>{sn >= hedefSn ? 'Tamamlandı' : `${Math.ceil((hedefSn - sn) / 60)} dakika kaldı`}</span>
          <span className="cip"><Flame size={15} /> {s ? `${s} günlük seri` : 'Seri yok'}</span>
        </span>
      </button>
      {kitap ? <>
        <button className="kart" onClick={() => git('/kitap/' + kitap.id)}>
          <span className="etiket">ŞU AN OKUDUĞUN</span>
          <span className="sira" style={{ marginTop: 9, gap: 14 }}>
            <Kapak k={kitap} en={54} />
            <span className="esnek"><b className="kitap-ad">{kitap.ad}</b><span className="soluk" style={{ display: 'block', margin: '1px 0 8px' }}>{kitap.yazar}</span>
              <Cubuk oran={kitap.suanki / kitap.sayfa} /><span className="soluk" style={{ display: 'block', marginTop: 5 }}>{kitap.suanki} / {kitap.sayfa} sayfa · %{Math.round((kitap.suanki / kitap.sayfa) * 100)}</span></span>
          </span>
        </button>
        {sayac ? <button className="dugme" onClick={() => git('/oku')}><BookOpen size={19} /> {sayac.devam ? 'Okuyorsun' : 'Duraklatıldı'} · {saatYaz(gecen)}</button>
          : kitap.hazir || dosyalar.some((d) => d.id === kitap.id) ? <button className="dugme" onClick={() => git(`/kitap/${kitap.id}/oku`)}><BookOpen size={19} /> Uygulamada oku</button>
            : <button className="dugme" onClick={() => basla(kitap)}><Play size={19} /> Okumaya başla</button>}
        {!sayac && okuma.length > 1 && <button className="baglanti" style={{ width: '100%' }} onClick={() => git('/kitaplik', true)}>Başka kitap seç</button>}
      </> : (
        <div className="kart orta" style={{ padding: 22 }}>
          <b className="serif" style={{ fontSize: 19 }}>Henüz kitap yok</b>
          <p className="soluk" style={{ margin: '5px 0 15px' }}>{kitaplar.length ? 'Kitaplığından birini seç ya da yenisini ekle.' : 'Okuduğun kitabı ekle, sayacı başlat.'}</p>
          <button className="dugme" onClick={() => setEkle(true)}><Plus size={19} /> Kitap ekle</button>
        </div>
      )}
      {sb && <OdaKarti />}
      {alinti && <button className="kart krem" style={{ marginTop: 12 }} onClick={() => git('/alinti/' + alinti.id)}>
        <span className="etiket">GÜNÜN ALINTISI</span>
        <span className="alinti-metin" style={{ display: 'block', margin: '5px 0 4px', fontSize: 16 }}>“{alinti.metin.length > 220 ? alinti.metin.slice(0, 217) + '…' : alinti.metin}”</span>
        <span className="soluk">{kitaplar.find((k) => k.id === alinti.kitap_id)?.ad}</span>
      </button>}
      <KitapEkleYaprak acik={ekle} kapat={() => setEkle(false)} />
    </main>
  )
}
/** Ana sayfadaki kartta: hedefe en yakın beş kişi, kullanıcının kendisi her zaman içinde. */
function secilenler(o: Oda) {
  const l = [...o.uyeler].sort((a, b) => bugunSn(b, o.alindi) - bugunSn(a, o.alindi))
  const ilk = l.slice(0, 5)
  return ilk.some((u) => u.id === o.ben) ? ilk : [...l.slice(0, 4), l.find((u) => u.id === o.ben)!]
}
function OdaKarti() {
  const oturum = useOturum(), { oda, odalar } = useOda()
  if (oturum === null) return <button className="kart sira" style={{ marginTop: 12 }} onClick={() => git('/giris')}><span className="simge-kutu"><UsersRound size={22} /></span><span className="esnek"><b>Arkadaşlarınla oku</b><br /><span className="soluk">Oda için hesap aç ya da giriş yap</span></span><ChevronRight size={19} /></button>
  if (oda === undefined) return null
  if (oda === null) return <button className="kart sira" style={{ marginTop: 12 }} onClick={() => git('/oda/katil')}><span className="simge-kutu"><UsersRound size={22} /></span><span className="esnek"><b>Arkadaşlarınla oku</b><br /><span className="soluk">Oda kur ya da kodla katıl</span></span><ChevronRight size={19} /></button>
  const tamam = oda.uyeler.filter((u) => bugunSn(u, oda.alindi) >= u.hedef_dk * 60).length
  return (
    <button className="kart" style={{ marginTop: 12, padding: '13px 12px 12px' }} onClick={() => git('/oda')}>
      <span className="sira ara" style={{ padding: '0 4px' }}><span className="etiket tek-satir">{odalar.length > 1 ? oda.ad.toLocaleUpperCase('tr') : 'ODA'} · {tamam} / {oda.uyeler.length} HEDEFE ULAŞTI</span><ChevronRight size={18} /></span>
      <div className="oda-kart">{secilenler(oda).map((u) => (
        <div key={u.id}><UyeSimge u={u} ben={u.id === oda.ben} alindi={oda.alindi} boy={50} /><b>{u.id === oda.ben ? 'Sen' : u.ad}</b><span className="soluk">{Math.floor(bugunSn(u, oda.alindi) / 60)} dk</span></div>
      ))}</div>
    </button>
  )
}
