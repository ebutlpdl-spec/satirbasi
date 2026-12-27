import { ChartNoAxesColumn, House, Library, Quote, Wind } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { acilistaSorulacakHafta } from './core/kurallar'
import { gunu } from './core/tarih'
import { AlintiForm, AlintiSayfa, Alintilar } from './ekranlar/alintilar'
import { AnaSayfa } from './ekranlar/anasayfa'
import { Ayarlar, Gorunenler } from './ekranlar/ayarlar'
import { Giris, YeniSifre } from './ekranlar/giris'
import { Istatistik } from './ekranlar/istatistik'
import { Dosyadan, HazirKitaplar } from './ekranlar/kitapekle'
import { ElleEkle, KitapForm, Kitaplik, KitapSayfa, SonKart } from './ekranlar/kitaplar'
import { Egzersiz, NefesListe, OzelRitim, PazarSorusu } from './ekranlar/nefes'
import { Davet, OdaKatil, OdaSayfa, UyeSayfa } from './ekranlar/oda'
import { Oku } from './ekranlar/oku'
import { Okuyucu } from './ekranlar/okuyucu'
import { SesliDeneme, SesliIstatistik, SesliSonuc } from './ekranlar/sesli'
import { sahipsizleriSil } from './okuyucu/dosya'
import { yarimOkumayiYaz } from './okuyucu/sure'
import { acilisiKapat, gecisOynat, hareketAz, kopyala, type Kopya } from './gecis'
import { metaAl, useVeriHazir, vt } from './veri/db'
import { sb, sifreBaglantisi, useOturum } from './veri/supabase'
import { Logo } from './ortak'
import { temaUygula, ustRenk } from './tema'
import { gecisDinle, git, kaydirmaAl, kaydirmaYaz, useYol, type YolDegisimi } from './yol'

const SEKMELER = [['/', 'Ana sayfa', House], ['/kitaplik', 'Kitaplık', Library], ['/nefes', 'Nefes', Wind], ['/alintilar', 'Alıntılar', Quote], ['/istatistik', 'İstatistik', ChartNoAxesColumn]] as const

function Ekran({ yol }: { yol: string }) {
  const [p, s] = yol.split('?')
  const [, a, b, c] = p.split('/')
  const q = new URLSearchParams(s)
  switch (a) {
    case 'kitaplik': return <Kitaplik />
    case 'kitap-ekle': return <KitapForm />
    case 'kitap': return c === 'duzenle' ? <KitapForm id={b} /> : c === 'elle' ? <ElleEkle id={b} /> : c === 'kart' ? <SonKart id={b} /> : c === 'oku' ? <Okuyucu id={b} sesli={q.get('sesli') === '1'} /> : <KitapSayfa id={b} />
    case 'oku': return <Oku />
    case 'hazir': return <HazirKitaplar />
    case 'dosyadan': return <Dosyadan />
    case 'sesli': return b === 'deneme' ? <SesliDeneme /> : b ? <SesliSonuc id={b} /> : <SesliIstatistik />
    case 'alintilar': return <Alintilar />
    case 'alinti-ekle': return <AlintiForm kitapId={q.get('kitap')} sayfa={q.get('sayfa')} />
    case 'alinti': return c === 'duzenle' ? <AlintiForm id={b} /> : <AlintiSayfa id={b} />
    case 'nefes': return b === 'ozel-ayar' ? <OzelRitim /> : b ? <Egzersiz tur={b} /> : <NefesListe />
    case 'pazar': return <PazarSorusu id={b} />
    case 'istatistik': return <Istatistik />
    case 'oda': return b === 'katil' ? <OdaKatil /> : b === 'davet' ? <Davet /> : b === 'kisi' ? <UyeSayfa id={c} /> : <OdaSayfa />
    case 'ayarlar': return b === 'oda' ? <Gorunenler /> : <Ayarlar />
    case 'giris': return <Giris geriVar />
    default: return <AnaSayfa />
  }
}

export function App() {
  const yol = useYol(), oturum = useOturum()
  const meta = useLiveQuery(async () => ({ sahip: await metaAl('sahip'), hesapsiz: await metaAl('hesapsiz') }))
  const [sifre, setSifre] = useState(sifreBaglantisi)
  const kap = useRef<HTMLDivElement>(null)
  const { needRefresh: [yeni], updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_u, r) { if (r) document.addEventListener('visibilitychange', () => { if (!document.hidden && navigator.onLine) void r.update().catch(() => {}) }) },
  })
  useEffect(() => { temaUygula(); void yarimOkumayiYaz(); const t = setTimeout(sahipsizleriSil, 4000); return () => clearTimeout(t) }, [])

  // Geçen pazar cevapsız kaldıysa açılışta bir kez sorulur.
  const veri = useVeriHazir(), hazir = veri && !!meta && (!!meta.sahip || !!meta.hesapsiz || oturum === null)
  const girisGerek = hazir && !meta?.sahip && !meta?.hesapsiz && oturum === null && !!sb
  const soruldu = useRef(false)
  useEffect(() => {
    if (!hazir || girisGerek || sifre) return
    const bak = async () => {
      if (document.hidden || location.hash.length > 2 || soruldu.current) return
      const h = acilistaSorulacakHafta(gunu(), await vt.haftalar.toArray(), (await metaAl<string>('ilk_gun')) ?? null)
      if (h) { soruldu.current = true; git('/pazar/' + h) }
    }
    const t = setTimeout(bak, 1200) // önce senkron başka cihazdaki cevabı getirebilsin
    document.addEventListener('visibilitychange', bak)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', bak) }
  }, [hazir, girisGerek, sifre])

  // Ekran geçişi: eski ekranın kopyası değişmeden hemen önce alınır, yenisi çizilince birlikte oynatılır.
  const bekleyen = useRef<{ d: YolDegisimi; k: Kopya } | null>(null)
  useEffect(() => gecisDinle((d) => {
    const k = kap.current && !d.sessiz && !hareketAz() ? kopyala(kap.current) : null
    bekleyen.current = k && { d, k }
  }), [])
  // Sekmelerde kaydırma yeri hatırlanır, yeni sayfa baştan başlar.
  useLayoutEffect(() => {
    const k = kap.current, s = k?.querySelector<HTMLElement>(':scope > main')
    if (!k || !s) return
    s.scrollTop = kaydirmaAl(yol)
    k.toggleAttribute('data-kaymis', s.scrollTop > 10)
    const g = bekleyen.current
    bekleyen.current = null
    if (g && g.d.yeni === yol) gecisOynat(k, g.k, g.d)
    const f = (e: Event) => {
      const t = e.target as HTMLElement
      if (t.parentElement !== k || t.tagName !== 'MAIN') return
      kaydirmaYaz(yol, t.scrollTop); k.toggleAttribute('data-kaymis', t.scrollTop > 10)
    }
    k.addEventListener('scroll', f, { passive: true, capture: true })
    return () => k.removeEventListener('scroll', f, { capture: true })
  }, [yol, hazir, girisGerek, sifre])
  useLayoutEffect(() => {
    const s = kap.current?.querySelector<HTMLElement>(':scope > main')
    if (s) ustRenk(s.classList.contains('yesil') ? '#1e6153' : s.dataset.ust)
  })
  useEffect(() => { if (hazir || sifre) acilisiKapat() }, [hazir, sifre])

  if (sifre) return <div className="uygulama" ref={kap}><YeniSifre bitti={() => setSifre(false)} /></div>
  if (!hazir) return null // açılış resmi görünüyor (index.html)
  if (girisGerek) return <div className="uygulama" ref={kap}><Giris /></div>
  const sekme = SEKMELER.findIndex(([y]) => y === yol)
  return (
    <div className={'uygulama' + (sekme >= 0 ? ' sekmeli' : '')} ref={kap}>
      <Ekran key={yol} yol={yol} />
      {yeni && sekme >= 0 && (
        <button className="uste-serit dugme" onClick={() => updateServiceWorker(true)}>Yeni sürüm hazır · Yenile</button>
      )}
      {/* Telefonda sadece ana sekmelerde altta, bilgisayarda hep solda durur (stil.css). */}
      {<nav className="sekmeler" style={{ '--i': sekme } as CSSProperties} data-secili={sekme >= 0 ? '' : undefined}>
          <div className="marka"><Logo boy={38} /><b className="serif">Satırbaşı</b></div>
          {SEKMELER.map(([y, ad, S], i) => (
            <button key={y} aria-current={i === sekme ? 'page' : undefined} onClick={() => (i === sekme ? kap.current?.querySelector(':scope > main')?.scrollTo({ top: 0, behavior: hareketAz() ? 'auto' : 'smooth' }) : git(y, true))}><S size={23} /><span>{ad}</span></button>
          ))}
        </nav>}
    </div>
  )
}
