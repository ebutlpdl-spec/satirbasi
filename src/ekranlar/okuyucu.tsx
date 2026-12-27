// Kitabı uygulamanın içinde okuma ekranı: EPUB, hazır kitap ve PDF.
import { ALargeSmall, ChevronLeft, ChevronRight, FileWarning, Mic, Minus, Plus, Quote, Trophy } from 'lucide-react'
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { gunOzetleri } from '../core/kurallar'
import { gunu } from '../core/tarih'
import type { Kitap, Konum } from '../core/turler'
import { hareketAz } from '../gecis'
import { Anahtar, Cubuk, Secim, usePencere, Yaprak } from '../ortak'
import { devamYeri, hazirGetir, konumSayfa, metinAl, pdfBirak, pdfMetin, resimAl, sayfadanKonum } from '../okuyucu/dosya'
import { ARALIK, gorunumYaz, renkAl, useGorunum, YAZI, ZEMIN, type Renk } from '../okuyucu/gorunum'
import type { Paragraf } from '../okuyucu/konum'
import { PdfSayfalar } from '../okuyucu/pdfgorunum'
import { etkilesim, okumaAc, okumaKapat, sayfaYaz, useAcikOkuma } from '../okuyucu/sure'
import { kelimelere } from '../ses/metin'
import { solukYerleri } from '../ses/soluk'
import { kaydet, kimlik, useAyar, useDosyalar, useKitaplar, useOkumalar, vt, type Dosya, type Metin } from '../veri/db'
import { ustRenk } from '../tema'
import { geri, git } from '../yol'
import { DosyaSec } from './kitapekle'
import { SesliPanel, useSesliAcik, type SesliBolge } from './seslipanel'

const NOKTALI = /\p{L}/u
/** Soluk noktaları: cümle sonunda, virgülde ve noktalamasız uzayan yerde sözcük öbeğinin arasında. */
export function noktali(t: string): ReactNode {
  if (!NOKTALI.test(t)) return t
  const k = kelimelere(t), ara = solukYerleri(k, 5), r: ReactNode[] = []
  let son = 0, once = -1
  k.forEach((x, i) => {
    if (i === k.length - 1 || !(ara.has(i) || (x.durak && i - once >= 3))) return
    once = i
    // nokta, kelimenin noktalamasından sonra gelir ve ondan kopup alt satıra düşmez
    const bit = x.son + (/^\S*/.exec(t.slice(x.son, k[i + 1].bas))?.[0].length ?? 0)
    r.push(t.slice(son, x.bas), <span key={i} className="sol">{t.slice(x.bas, bit)}</span>)
    son = bit
  })
  return r.length ? [...r, t.slice(son)] : t
}
function Resim({ kitap, yol, yuklendi }: { kitap: string; yol: string; yuklendi: () => void }) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    let u = '', iptal = false
    void resimAl(kitap, yol).then((b) => { if (b && !iptal) setUrl((u = URL.createObjectURL(b))) })
    return () => { iptal = true; if (u) URL.revokeObjectURL(u) }
  }, [kitap, yol])
  return url ? <img src={url} alt="" onLoad={yuklendi} /> : null
}
export const Yazi = memo(function Yazi({ p, soluk, kitap, yuklendi }: { p: Paragraf[]; soluk: boolean; kitap: string; yuklendi: () => void }) {
  return <>{p.map((x, i) => x.tur === 'r' ? <figure key={i} data-p={i}><Resim kitap={kitap} yol={x.t} yuklendi={yuklendi} /></figure>
    : x.tur === 'b' ? <h2 key={i} data-p={i}>{x.t}</h2> : x.tur === 'a' ? <p key={i} data-p={i} className="ayrac">* * *</p> : <p key={i} data-p={i}>{soluk ? noktali(x.t) : x.t}</p>)}</>
})

/** Ekranı açık tutar. */
export function useEkranAcik(acik: boolean) {
  useEffect(() => {
    if (!acik) return
    let kilit: WakeLockSentinel | undefined, bitti = false
    const al = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((k) => { if (bitti) void k.release(); else kilit = k }).catch(() => {}) }
    al(); document.addEventListener('visibilitychange', al)
    return () => { bitti = true; document.removeEventListener('visibilitychange', al); void kilit?.release() }
  }, [acik])
}

export function Okuyucu({ id, sesli }: { id: string; sesli?: boolean }) {
  const k = useKitaplar()?.find((x) => x.id === id), d = useDosyalar()?.find((x) => x.id === id)
  const { renk } = useGorunum(), r = renkAl(renk)
  const [konum, setKonum] = useState<Konum | null>(null), [hata, setHata] = useState('')
  const iniyor = useRef(false)
  useEffect(() => {
    if (!k || d || !k.hazir || iniyor.current || hata) return
    iniyor.current = true
    hazirGetir(k).catch((e) => setHata((e as Error).message)).finally(() => { iniyor.current = false })
  }, [k, d, hata])
  useEffect(() => { if (k && d && !konum) void devamYeri(k, d).then(setKonum) }, [k, d, konum])
  useEffect(() => () => pdfBirak(), [])
  return (
    <main className="okur" data-tema={r === 'gece' ? 'koyu' : 'acik'} data-pdf={k?.dosya === 'pdf' ? '' : undefined} data-ust={ZEMIN[r]} style={{ '--zemin': ZEMIN[r], background: ZEMIN[r] } as CSSProperties}>
      {k && d && konum ? <Acik key={d.eklendi} k={k} d={d} ilk={konum} sesli={!!sesli} />
        : <><div className="okur-ust"><div className="sira"><button className="yuvar" aria-label="Geri" onClick={() => geri('/kitap/' + id)}><ChevronLeft size={23} /></button></div></div>
          <div className="tam okur-orta">{!k ? <p>Kitap bulunamadı.</p> : d || (k.hazir && !hata) ? <><i className="donen" />{!d && <p className="soluk">Kitap indiriliyor</p>}</>
            : <><FileWarning size={38} strokeWidth={1.5} /><p>{hata || (k.dosya ? 'Kitabın dosyası bu cihazda yok. Aynı dosyayı buraya da ekle, kaldığın yerden sürer.' : 'Bu kitabın dosyası yok.')}</p>
              {k.hazir ? <button className="dugme" onClick={() => setHata('')}>Tekrar dene</button> : <DosyaSec kitap={k} className="dugme">Dosya ekle</DosyaSec>}</>}</div></>}
    </main>
  )
}

function Acik({ k, d, ilk, sesli }: { k: Kitap; d: Dosya; ilk: Konum; sesli: boolean }) {
  const g = useGorunum(), ayar = useAyar()!, okumalar = useOkumalar()!, sesliAcik = useSesliAcik()
  const pdf = d.tur === 'pdf', resimli = pdf && g.pdf === 'sayfa'
  const [b, setB] = useState(ilk.b), [m, setM] = useState<Metin>(), [taraniyor, setTaraniyor] = useState(false), [hata, setHata] = useState('')
  const [gizli, setGizli] = useState(false), [ayarAcik, setAyarAcik] = useState(false), [gezAcik, setGezAcik] = useState(false), [secili, setSecili] = useState('')
  const [kayit, setKayit] = useState(false)
  const { sor, soyle } = usePencere()
  const kay = useRef<HTMLDivElement>(null), konum = useRef<Konum>(ilk), [oran, setOran] = useState(0)
  const kitap = useRef(k); kitap.current = k
  const metin = useRef<Metin>(undefined); metin.current = m
  const gosterilen = m?.no === b ? m : undefined

  // ---- süre ve kaldığın yer ----
  const [sayfa, setSayfa] = useState(k.durum === 'bitti' ? k.sayfa : Math.max(1, k.suanki))
  const yazilan = useRef(''), acildi = useRef(Date.now())
  const yeriYaz = useCallback(async () => {
    const q = kitap.current, y = konum.current, n = sonSayfa.current, imza = `${y.b}/${y.p}`
    if (imza === yazilan.current || q.silindi) return
    yazilan.current = imza
    const basladi = Date.now() - acildi.current > 30_000 || n > Math.max(1, q.suanki)
    await kaydet(vt.kitaplar, q.id, q.durum === 'bitti' ? { konum: y } : { konum: y, suanki: n, ...(q.durum === 'okunacak' && basladi && { durum: 'okunuyor' as const }) })
  }, [])
  const sonSayfa = useRef(sayfa)
  const yerDegisti = useCallback((y: Konum, met?: Metin) => {
    konum.current = y
    const n = konumSayfa(d.bolumler, y, met, kitap.current.sayfa)
    sonSayfa.current = n; setSayfa(n); sayfaYaz(n)
  }, [d])
  useEffect(() => {
    if (okumaAc(k.id, sonSayfa.current)) soyle('Basılı kitap sayacı duraklatıldı')
    yazilan.current = kitap.current.konum ? `${ilk.b}/${ilk.p}` : ''
    const gizlenince = () => { if (document.hidden) void yeriYaz() }
    const t = setInterval(yeriYaz, 60_000)
    document.addEventListener('visibilitychange', gizlenince)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', gizlenince); void yeriYaz(); void okumaKapat() }
  }, [])
  const acik = useAcikOkuma()
  useEkranAcik(true)
  const hedefSn = ayar.hedef_dk * 60, bugunSn = (gunOzetleri(okumalar).get(gunu())?.olculen ?? 0) + acik.yazilmamis
  const tamam = bugunSn >= hedefSn, oncekiTamam = useRef(tamam)
  useEffect(() => { if (tamam && !oncekiTamam.current && !kayit) soyle('Günlük hedef tamam'); oncekiTamam.current = tamam }, [tamam, kayit])

  // ---- metin ----
  useEffect(() => {
    if (resimli) return
    let iptal = false
    setHata(''); setTaraniyor(false)
    void (pdf ? pdfMetin(k.id, b, () => { if (!iptal) setTaraniyor(true) }) : metinAl(k.id, b)).then((x) => {
      if (iptal) return
      setTaraniyor(false)
      if (!x) return setHata('Bu bölüm açılamadı.')
      setM(x)
      if (pdf && b + 1 < d.bolumler.length) setTimeout(async () => {
        // Sonraki sayfa hazır beklesin. Her sayfada tekrar eden üst yazı ancak o zaman anlaşılır ve buradan da silinir.
        if (iptal || !(await pdfMetin(k.id, b + 1).catch(() => null))) return
        const y = await metinAl(k.id, b)
        if (iptal || !y || y.p.length >= x.p.length) return
        if (konum.current.b === b && konum.current.p > 0) konum.current.p--
        setM(y)
      }, 600)
    }, () => { if (!iptal) { setTaraniyor(false); setHata(navigator.onLine ? 'Bu sayfanın metni çıkarılamadı.' : 'Taranmış sayfayı yazıya çevirmek ilk seferde internet ister.') } })
    return () => { iptal = true }
  }, [b, k.id, resimli])

  // ---- kaydırma yeri ----
  const paragrafYeri = (i: number) => kay.current?.querySelector<HTMLElement>(`[data-p="${i}"]`)
  const bosluk = () => parseFloat(getComputedStyle(kay.current!).paddingTop) || 0
  const otur = useCallback(() => {
    const e = kay.current
    if (!e || metin.current?.no !== konum.current.b) return
    const p = konum.current.p, x = p > 0 ? paragrafYeri(p) : null
    e.scrollTop = x ? x.offsetTop - bosluk() : 0
  }, [])
  const kendi = useRef(false) // kullanıcı kaydırdıysa geç yüklenen resim yeri değiştirmesin
  // Sabit kalmalı: değişirse kaydırırken her karede bütün yazı yeniden çizilir.
  const resimYuklendi = useCallback(() => { if (!kendi.current) otur() }, [otur])
  useLayoutEffect(() => { kendi.current = false; otur(); olc() }, [gosterilen, g.yazi, g.aralik, g.soluk, otur])
  useEffect(() => {
    const e = kay.current
    if (!e) return
    let en = e.clientWidth
    const o = new ResizeObserver(() => { if (e.clientWidth !== en) { en = e.clientWidth; otur() } })
    o.observe(e)
    void document.fonts.ready.then(() => { if (!kendi.current) otur() })
    return () => o.disconnect()
  }, [resimli, otur])
  const olc = () => {
    const e = kay.current, met = metin.current
    if (!e || !met) return
    const l = e.querySelectorAll<HTMLElement>('[data-p]'), ust = e.scrollTop + bosluk() + 6
    let a = 0, z = l.length - 1
    while (a < z) { const o = (a + z) >> 1; if (l[o].offsetTop + l[o].offsetHeight > ust) z = o; else a = o + 1 }
    // Bölüm ekrana sığıyorsa "sonuna geldi" sayılmaz; kullanıcı kaydırıp dibe varmış olmalı.
    const sonda = e.scrollTop > 6 && e.scrollTop + e.clientHeight >= e.scrollHeight - 6
    gorunen()
    yerDegisti({ b: met.no, p: sonda ? met.p.length - 1 : a }, met)
    const parca = d.bolumler[met.no].harf / d.bolumler.reduce((t, x) => t + x.harf, 0), once = d.bolumler.slice(0, met.no).reduce((t, x) => t + x.harf, 0) / d.bolumler.reduce((t, x) => t + x.harf, 0)
    // Çubuk ancak gözle görülecek kadar değişince yeniden çizilir.
    setOran(Math.round((once + parca * (sonda ? 1 : Math.min(1, e.scrollTop / Math.max(1, e.scrollHeight - e.clientHeight)))) * 400) / 400)
  }
  /** Sesli okuma sürerken her bölümde ekrana gelen ilk ve son paragraf. */
  const izlenen = useRef<Map<number, [number, number]> | null>(null)
  const gorunen = () => {
    const e = kay.current, met = metin.current, m = izlenen.current
    if (!e || !met || !m) return
    const ust = e.scrollTop + bosluk(), alt = e.scrollTop + e.clientHeight
    let [ilk, son] = m.get(met.no) ?? [Infinity, -1]
    e.querySelectorAll<HTMLElement>('[data-p]').forEach((x, i) => { if (x.offsetTop < alt && x.offsetTop + x.offsetHeight > ust) { ilk = Math.min(ilk, i); son = Math.max(son, i) } })
    if (son >= 0) m.set(met.no, [ilk, son])
  }
  const kare = useRef(0), sonKay = useRef(0)
  const kaydi = () => {
    etkilesim()
    const e = kay.current!, f = e.scrollTop - sonKay.current
    if (Math.abs(f) > 24) { sonKay.current = e.scrollTop; if (kendi.current && !kayit) setGizli(f > 0 && e.scrollTop > 120 && e.scrollTop + e.clientHeight < e.scrollHeight - 90) }
    cancelAnimationFrame(kare.current); kare.current = requestAnimationFrame(olc)
  }

  const bolumeGit = useCallback((n: number, p = 0) => {
    if (n < 0 || n >= d.bolumler.length) return
    etkilesim(); setGizli(false); sonKay.current = 0
    konum.current = { b: n, p }
    if (resimli) { yerDegisti({ b: n, p: 0 }); setOran((n + 1) / d.bolumler.length) } else if (n === metin.current?.no) otur()
    setB(n); gezilen.current.add(n)
    void yeriYaz()
  }, [d, resimli, otur, yerDegisti, yeriYaz])
  useEffect(() => { if (resimli) { yerDegisti({ b, p: 0 }); setOran((b + 1) / d.bolumler.length) } }, [resimli])
  const sayfayaGit = async (n: number) => { const y = await sayfadanKonum(k, d, n); bolumeGit(y.b, y.p) }
  useEffect(() => {
    if (resimli) return
    const f = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('input,textarea,dialog') || e.metaKey || e.ctrlKey || e.altKey) return
      const s = kay.current
      if (!s) return
      if (e.key === 'ArrowRight') bolumeGit(b + 1); else if (e.key === 'ArrowLeft') bolumeGit(b - 1)
      else if (e.key === ' ' || e.key === 'PageDown' || e.key === 'PageUp') { const y = e.key === 'PageUp' || e.shiftKey ? -1 : 1; if ((e.target as Element).closest?.('button')) return; s.scrollBy({ top: y * (s.clientHeight - 90), behavior: hareketAz() ? 'auto' : 'smooth' }) }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') s.scrollBy({ top: e.key === 'ArrowUp' ? -90 : 90 }); else return
      kendi.current = true; e.preventDefault()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [b, resimli, bolumeGit])

  // ---- seçilen cümleyi alıntıya ekleme ----
  useEffect(() => {
    const f = () => {
      const s = document.getSelection(), t = s && !s.isCollapsed && kay.current?.contains(s.anchorNode) ? s.toString().trim() : ''
      setSecili(t.length > 2 ? t : '')
    }
    document.addEventListener('selectionchange', f)
    return () => document.removeEventListener('selectionchange', f)
  }, [])
  const alintiEkle = async () => {
    await kaydet(vt.alintilar, kimlik(), { kitap_id: k.id, metin: secili.replace(/\n{2,}/g, '\n').slice(0, 3000), not: '', sayfa: sonSayfa.current, foto: null, yildiz: false, eklendi: Date.now() })
    document.getSelection()?.removeAllRanges(); setSecili(''); soyle('Alıntı kaydedildi')
  }
  const bitir = async () => {
    if (k.durum !== 'bitti') {
      if (!(await sor({ baslik: 'Kitabı bitirdin mi?', metin: 'Kitap “Bitti” listesine geçer.', evet: 'Evet, bitti' }))) return
      sonSayfa.current = k.sayfa; sayfaYaz(k.sayfa)
      yazilan.current = `${konum.current.b}/${konum.current.p}`
      await kaydet(vt.kitaplar, k.id, { durum: 'bitti', bitis: gunu(), suanki: k.sayfa, konum: konum.current })
    }
    git(`/kitap/${k.id}/kart`, true)
  }

  // ---- sesli okuma: hangi metnin okunduğu ----
  const gezilen = useRef(new Set<number>())
  const bolge: SesliBolge = {
    ad: k.ad, kitap_id: k.id,
    taranmis: async () => pdf && (await Promise.all([...gezilen.current].map((n) => metinAl(k.id, n)))).some((x) => x?.kenar),
    basladi: () => { gezilen.current = new Set([b]); izlenen.current = new Map(); gorunen() },
    // Okunan yerin metni: ekrana gelen ilk paragrafın bir öncesinden, son görünenin iki sonrasına kadar.
    metin: async () => {
      gorunen()
      const yer = izlenen.current, l: string[] = []
      izlenen.current = null
      for (const n of [...gezilen.current].sort((x, y) => x - y)) {
        const x = pdf ? await pdfMetin(k.id, n) : await metinAl(k.id, n), [ilk, son] = yer?.get(n) ?? [0, Infinity]
        x?.p.forEach((q, i) => { if (q.tur !== 'r' && q.tur !== 'a' && i >= ilk - 1 && i <= son + 2) l.push(q.t) })
      }
      return l.join('\n')
    },
  }
  const [istek, setIstek] = useState(sesli ? 1 : 0)

  const baslik = d.bolumler[b]?.ad || k.ad, sonBolum = b === d.bolumler.length - 1
  const s = { '--yazi-boy': `${g.yazi}px`, '--aralik': g.aralik } as CSSProperties
  const dokun = () => { if (!kayit && !resimli) setGizli((x) => !x) }
  const cik = async () => { if (!kayit || (await sor({ baslik: 'Okumadan çıkılsın mı?', metin: 'Ses kaydı silinir, sonucu çıkmaz.', evet: 'Çık', tehlikeli: true }))) geri('/kitap/' + k.id) }
  return <>
    <header className="okur-ust" data-gizli={gizli && !kayit && !resimli ? '' : undefined}><div className="sira">
      <button className="yuvar" aria-label="Geri" onClick={cik}><ChevronLeft size={23} /></button>
      <b className="tek-satir">{pdf ? k.ad : baslik}</b>
      {kayit ? <span className="yuvar" /> : <button className="yuvar" aria-label="Görünüm" onClick={() => setAyarAcik(true)}><ALargeSmall size={25} /></button>}
      {sesliAcik && !kayit && <button className="yuvar" aria-label="Sesli oku" style={{ color: 'var(--vurgu)' }} onClick={() => setIstek((n) => n + 1)}><Mic size={21} /></button>}</div>
      {pdf && !kayit && <Secim ad="Görünüş" deger={g.pdf} secenekler={[['sayfa', 'Sayfa'], ['metin', 'Metin']]} sec={(x) => { konum.current = { b, p: 0 }; gorunumYaz({ pdf: x }) }} />}
    </header>
    {resimli
      ? <PdfSayfalar id={k.id} sayfa={b} adet={d.bolumler.length} degis={bolumeGit} dokun={() => { etkilesim(); dokun() }} />
      : <div ref={kay} className="okur-kay kayar" tabIndex={-1} onScroll={kaydi} onPointerDown={etkilesim} onTouchMove={() => { kendi.current = true }} onWheel={() => { kendi.current = true }}
          onClick={(e) => { if (!(e.target as Element).closest('button') && document.getSelection()?.isCollapsed !== false) dokun() }}>
          <article key={gosterilen ? b : 'bos'} className="okur-metin secilir icerik-gel" style={s} lang="tr">
            {gosterilen ? <>
              {b > 0 && !kayit && <button className="baglanti bolum-dugme" onClick={() => bolumeGit(b - 1)}><ChevronLeft size={18} /> {pdf ? 'Önceki sayfa' : 'Önceki bölüm'}</button>}
              {!pdf && d.bolumler[b].ad && !(gosterilen.p[0]?.tur === 'b') && d.bolumler.length > 1 && <h2>{d.bolumler[b].ad}</h2>}
              <Yazi p={gosterilen.p} soluk={g.soluk} kitap={k.id} yuklendi={resimYuklendi} />
              {!gosterilen.p.length && <p className="soluk orta" style={{ textIndent: 0 }}>Bu sayfada yazı yok.</p>}
              <div className="okur-son">{sonBolum ? (kayit ? null : <button className="dugme" onClick={bitir}><Trophy size={19} /> {k.durum === 'bitti' ? 'Kitap sonu kartı' : 'Kitabı bitirdim'}</button>)
                : <button className="dugme ince" onClick={() => bolumeGit(b + 1)}>{pdf ? 'Sonraki sayfa' : (d.bolumler[b + 1].ad || 'Sonraki bölüm')} <ChevronRight size={19} /></button>}</div>
            </> : <div className="tam okur-orta">{hata ? <><FileWarning size={34} strokeWidth={1.5} /><p>{hata}</p>{pdf && <button className="dugme ince" onClick={() => gorunumYaz({ pdf: 'sayfa' })}>Sayfanın aslını göster</button>}</> : <><i className="donen" />{taraniyor && <p className="soluk">Taranmış sayfa yazıya çevriliyor</p>}</>}</div>}
          </article>
        </div>}
    {!kayit && <footer className="okur-alt">
      <button aria-label="Sayfaya git" onClick={() => setGezAcik(true)}>
        <Cubuk oran={oran} />
        <span className="sira ara"><span>Sayfa {sayfa} / {k.sayfa}</span><span>{acik.dk} dk · {tamam ? 'hedef tamam' : `hedefe ${Math.ceil((hedefSn - bugunSn) / 60)} dk`}</span></span>
      </button>
      {resimli && sonBolum && <button className="dugme" style={{ marginTop: 10 }} onClick={bitir}><Trophy size={19} /> {k.durum === 'bitti' ? 'Kitap sonu kartı' : 'Kitabı bitirdim'}</button>}
    </footer>}
    {secili && !kayit && <button className="dugme alinti-serit" onPointerDown={(e) => e.preventDefault()} onClick={alintiEkle}><Quote size={18} /> Alıntı ekle</button>}
    <SesliPanel istek={istek} bolge={bolge} durum={setKayit} />

    <Yaprak ad="Görünüm" acik={ayarAcik} kapat={() => setAyarAcik(false)}>
      <Kademe ad="Yazı boyutu" pasif={resimli} deger={String(g.yazi)} az={g.yazi > YAZI.enAz} cok={g.yazi < YAZI.enCok} degis={(n) => gorunumYaz({ yazi: g.yazi + n })} />
      <Kademe ad="Satır aralığı" pasif={resimli} deger={g.aralik.toFixed(1).replace('.', ',')} az={g.aralik > ARALIK.enAz + 0.01} cok={g.aralik < ARALIK.enCok - 0.01} degis={(n) => gorunumYaz({ aralik: Math.round((g.aralik + n / 10) * 10) / 10 })} />
      <Secim<Renk> ad="Renk" deger={renkAl(g.renk)} secenekler={[['kagit', 'Kâğıt'], ['beyaz', 'Beyaz'], ['gece', 'Gece']]} sec={(renk) => { gorunumYaz({ renk }); ustRenk(ZEMIN[renk]) }} />
      <div className="sira" style={{ opacity: resimli ? 0.45 : 1 }}><span className="esnek"><b>Soluk yerleri</b><br /><span className="soluk">Uzun cümlelerde nefes alabileceğin yerleri gösterir</span></span><Anahtar ad="Soluk yerleri" acik={g.soluk} degis={(soluk) => gorunumYaz({ soluk })} /></div>
      {resimli && <p className="soluk" style={{ marginTop: 12 }}>Yazı ayarları “Metin” görünümünde çalışır. Sayfayı iki parmağınla büyütebilirsin.</p>}
    </Yaprak>
    <Yaprak ad="Sayfaya git" acik={gezAcik} kapat={() => setGezAcik(false)}>
      <Gez k={k} d={d} sayfa={sayfa} b={b} sayfayaGit={(n) => void sayfayaGit(n)} bolumeGit={(n) => { setGezAcik(false); bolumeGit(n) }} />
    </Yaprak>
  </>
}
function Kademe({ ad, deger, az, cok, degis, pasif }: { ad: string; deger: string; az: boolean; cok: boolean; degis: (n: 1 | -1) => void; pasif?: boolean }) {
  return <div className="sira" style={{ marginBottom: 12, opacity: pasif ? 0.45 : 1 }}><b className="esnek">{ad}</b>
    <button className="yuvar" aria-label={ad + ' azalt'} disabled={!az || pasif} onClick={() => degis(-1)}><Minus size={20} /></button>
    <b className="serif orta" style={{ minWidth: 40, fontSize: 18 }}>{deger}</b>
    <button className="yuvar" aria-label={ad + ' artır'} disabled={!cok || pasif} onClick={() => degis(1)}><Plus size={20} /></button></div>
}
function Gez({ k, d, sayfa, b, sayfayaGit, bolumeGit }: { k: Kitap; d: Dosya; sayfa: number; b: number; sayfayaGit: (n: number) => void; bolumeGit: (n: number) => void }) {
  const [n, setN] = useState(sayfa)
  const liste = useMemo(() => d.tur === 'pdf' ? d.icindekiler.map((x) => ({ ad: x.ad, b: x.sayfa - 1 })) : d.bolumler.length > 1 ? d.bolumler.map((x, i) => ({ ad: x.ad || `${i + 1}. bölüm`, b: i })) : [], [d])
  const secili = liste.reduce((s, x, i) => (x.b <= b ? i : s), -1), ref = useRef<HTMLButtonElement>(null)
  useEffect(() => { ref.current?.scrollIntoView({ block: 'center' }) }, [])
  return <>
    <p className="orta serif" style={{ fontSize: 21, fontWeight: 600 }}>Sayfa {n} / {k.sayfa}</p>
    <input type="range" className="surgu" min={1} max={k.sayfa} value={n} aria-label="Sayfa" style={{ '--dolu': `${k.sayfa > 1 ? ((n - 1) / (k.sayfa - 1)) * 100 : 100}%` } as CSSProperties}
      onChange={(e) => setN(Number(e.target.value))} onPointerUp={() => sayfayaGit(n)} onKeyUp={() => sayfayaGit(n)} />
    {liste.length > 0 && <><h3>İçindekiler</h3><div className="kart liste icindekiler">{liste.map((x, i) => <button key={i} ref={i === secili ? ref : undefined} className="satir" aria-current={i === secili || undefined} onClick={() => bolumeGit(x.b)}><span className="esnek">{x.ad}</span>{d.tur === 'pdf' && <span className="soluk">{x.b + 1}</span>}</button>)}</div></>}
  </>
}
