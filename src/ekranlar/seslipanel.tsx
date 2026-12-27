// Sesli okuma paneli: ses paketini indirir, kaydı yürütür, bitince sonucu açar. Okurken hiçbir uyarı göstermez.
import { Download, Pause, Play, Square } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { gunu, saatYaz } from '../core/tarih'
import { Cubuk, usePencere, Yaprak } from '../ortak'
import { mikrofonAcik } from '../okuyucu/sure'
import { Kayit, SES_YOK } from '../ses/kayit'
import { kisiAyari } from '../ses/ogren'
import { paketIndir, PAKET_MB, paketVar } from '../ses/paket'
import { bekleyenYaz, gecersiz, sonucKur } from '../ses/sonuc'
import { kimlik, vt } from '../veri/db'
import { git } from '../yol'

const ANAHTAR = 'satirbasi-sesli', dinleyen = new Set<() => void>()
/** Sesli okuma cihaza özel bir ayardır, kapalı gelir. */
export const sesliAcikMi = () => localStorage.getItem(ANAHTAR) === '1'
export function sesliYaz(a: boolean) { if (a) localStorage.setItem(ANAHTAR, '1'); else localStorage.removeItem(ANAHTAR); dinleyen.forEach((f) => f()) }
export const useSesliAcik = () => useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, sesliAcikMi)

export interface SesliBolge {
  ad: string; kitap_id: string | null
  basladi: () => void
  /** okunan yerin metni; kayıt bitince istenir */
  metin: () => Promise<string>
  taranmis?: () => Promise<boolean>
}
type Hal = 'kapali' | 'paket' | 'aciliyor' | 'kayit' | 'olcuyor'
const genis = matchMedia('(min-width: 900px)')

export function SesliPanel({ istek, bolge, durum }: { istek: number; bolge: SesliBolge; durum: (kayitta: boolean) => void }) {
  const [hal, setHal] = useState<Hal>('kapali'), [, yenile] = useState(0), [oran, setOran] = useState(0)
  const kayit = useRef<Kayit>(undefined), b = useRef(bolge), son = useRef(istek), calisiyor = useRef(false)
  const paketHazir = useRef(false)
  useEffect(() => { void paketVar().then((v) => { paketHazir.current = v }, () => {}) }, [hal])
  b.current = bolge
  const { sor, soyle } = usePencere()
  const uyar = (baslik: string, metin: string, ayrinti?: string) => sor({ baslik, metin, ayrinti, evet: 'Tamam', hayir: '' })
  const gec = (h: Hal) => { setHal(h); durum(h === 'kayit' || h === 'aciliyor' || h === 'olcuyor') }

  const basla = async () => {
    if (calisiyor.current) return
    calisiyor.current = true
    // Mikrofon dokunma anında istenmeli; paket yoksa açılan kayıt hemen kapatılır.
    if (!paketHazir.current && !(await paketVar().catch(() => false))) { calisiyor.current = false; return gec('paket') }
    gec('aciliyor')
    const k = new Kayit(() => yenile((n) => n + 1), (neden) => { k.duraklat(); if (neden) void uyar('Kayıt duraklatıldı', neden) })
    kayit.current = k
    try {
      await k.baslat()
      if (kayit.current !== k) return
      b.current.basladi(); mikrofonAcik(true); gec('kayit')
    } catch (e) {
      if (kayit.current !== k) return // vazgeçildi
      const m = (e as Error).message
      kayit.current = undefined; gec('kapali'); void uyar('Kayıt başlamadı', m, m === SES_YOK ? k.ayrinti : undefined)
    } finally { calisiyor.current = false }
  }
  useEffect(() => { if (istek > son.current || (istek && !son.current)) { son.current = istek; void basla() } }, [istek])
  useEffect(() => {
    if (istek === 1) void basla() // "Sesli oku" düğmesiyle gelindi
    // Ekran kapanınca ya da başka uygulamaya geçince mikrofon zaten durur; kayıt da duraklar.
    const f = () => { if (document.hidden) kayit.current?.duraklat() }
    document.addEventListener('visibilitychange', f)
    return () => { document.removeEventListener('visibilitychange', f); const k = kayit.current; kayit.current = undefined; if (k) { k.iptal(); mikrofonAcik(false) } }
  }, [])

  const vazgec = async () => {
    if (!(await sor({ baslik: 'Kayıt silinsin mi?', metin: 'Bu okumanın sonucu çıkmaz.', evet: 'Sil', tehlikeli: true }))) return
    kayit.current?.iptal(); kayit.current = undefined; mikrofonAcik(false); gec('kapali')
  }
  const bitir = async () => {
    const k = kayit.current
    if (!k || hal !== 'kayit') return
    setOran(0); gec('olcuyor'); mikrofonAcik(false)
    try {
      let metin = ''
      const { rapor, ses } = await k.bitir(async () => (metin = await b.current.metin()), kisiAyari(await vt.sesli.toArray()), (o) => { if (kayit.current === k) setOran(o) })
      if (kayit.current !== k) return // ekrandan çıkıldı
      kayit.current = undefined
      const neden = gecersiz(rapor)
      if (neden) { gec('kapali'); return void uyar('Sonuç çıkmadı', neden, `${k.ayrinti} · ${rapor.kelime} kelime · uyum %${Math.round(rapor.uyum * 100)}`) }
      const id = kimlik(), zaman = Date.now(), s = sonucKur(metin, rapor, k.duraklar)
      await vt.sesli.put({ id, kitap_id: b.current.kitap_id, ad: b.current.ad, zaman, tarih: gunu(zaman), ...(b.current.kitap_id === null && { bilgi: `${k.ayrinti} · uyum %${Math.round(rapor.uyum * 100)}` }), sure: rapor.sure, okuma: rapor.okuma, kelime: rapor.kelime, fark: rapor.fark, silinen: 0, ...s, ...((await b.current.taranmis?.()) && { taranmis: true }) })
      bekleyenYaz({ id, veri: ses, sure: rapor.sure })
      gec('kapali'); git('/sesli/' + id)
    } catch (e) { if (kayit.current === k || !kayit.current) { kayit.current = undefined; gec('kapali'); void uyar('Sonuç çıkmadı', (e as Error).message, k.ayrinti) } }
  }

  const k = kayit.current
  return <>
    <PaketYaprak acik={hal === 'paket'} kapat={() => gec('kapali')} tamam={() => { gec('kapali'); soyle('Ses paketi hazır, mikrofona dokunup başlayabilirsin') }} />
    {(hal === 'kayit' || hal === 'aciliyor' || hal === 'olcuyor') && <section className="sesli-panel yesil" aria-label="Sesli okuma">
      {hal === 'aciliyor' || k?.kuruluyor ? <div className="sesli-olcum" role="status">
        <p><i className="donen" /></p><p><b>{hal === 'aciliyor' ? 'Mikrofon açılıyor' : 'Mikrofon yeniden açılıyor'}</b></p><p className="soluk">{hal === 'aciliyor' ? 'Süre işlemeye başlayınca oku' : 'Süre yeniden işleyince kaldığın yerden oku'}</p>
        {hal === 'aciliyor' && <button className="baglanti" onClick={() => { kayit.current?.iptal(); kayit.current = undefined; gec('kapali') }}>Vazgeç</button>}
      </div> : hal === 'olcuyor' ? <div className="sesli-olcum" role="status"><p><b>Okuman ölçülüyor</b></p><Cubuk oran={Math.max(0.04, oran)} /></div> : <>
        <div className="sira"><i className="kayit-nokta" data-acik={hal === 'kayit' && !k?.duruyor ? '' : undefined} /><b className="serif sesli-saat" role="timer">{saatYaz(Math.floor(k?.sn ?? 0))}</b>
          {k?.yol === 'dosya' ? <span className="esnek soluk">Ses kaydediliyor</span> : <div className="dalga" aria-hidden>{Array.from({ length: 28 }, (_, i) => <i key={i} style={{ transform: `scaleY(${0.09 + 0.91 * (k && !k.duruyor ? (k.seviye[k.seviye.length - 28 + i] ?? 0) : 0)})` }} />)}</div>}</div>
        <div className="ikili">
          <button className="dugme saydam" disabled={hal !== 'kayit'} onClick={() => { if (k?.duruyor) k.surdur().catch((e) => uyar('Kayıt sürdürülemedi', (e as Error).message)); else k?.duraklat() }}>{k?.duruyor && hal === 'kayit' ? <><Play size={19} /> Sürdür</> : <><Pause size={19} /> Duraklat</>}</button>
          <button className="dugme acik" disabled={hal !== 'kayit'} onClick={bitir}><Square size={17} /> Bitir</button>
        </div>
        {k?.duruyor && hal === 'kayit' ? <button className="baglanti" onClick={vazgec}>Kaydı sil</button> : <p className="soluk sesli-not">{k?.sessiz ? 'Mikrofondan ses gelmiyor' : `Sesin ${genis.matches ? 'bilgisayardan' : 'telefondan'} çıkmaz`}</p>}
      </>}
    </section>}
  </>
}

export function PaketYaprak({ acik, kapat, tamam }: { acik: boolean; kapat: () => void; tamam: () => void }) {
  const [oran, setOran] = useState<number | null>(null), [hata, setHata] = useState(''), dur = useRef<AbortController>(undefined)
  useEffect(() => { if (!acik) { dur.current?.abort(); setOran(null); setHata('') } }, [acik])
  useEffect(() => () => dur.current?.abort(), [])
  const indir = async () => {
    const c = (dur.current = new AbortController())
    setHata(''); setOran(0)
    try { await paketIndir(setOran, c.signal); tamam() } catch (e) {
      if (c.signal.aborted) return
      setOran(null); setHata((e as Error).name === 'QuotaExceededError' ? 'Cihazda yer kalmamış.' : 'İndirme yarıda kaldı. İnternetini kontrol edip tekrar dene, inen dosyalar yeniden inmez.')
    }
  }
  return (
    <Yaprak ad="Ses paketi" baslik="Ses paketi" acik={acik} kapat={kapat}>
      <p style={{ marginBottom: 14 }}>Okumanı {genis.matches ? 'bilgisayarın' : 'telefonun'} kendisi dinleyip ölçüyor, sesin hiçbir yere gitmiyor. Bunun için bir kez <b>{PAKET_MB} MB</b> iniyor. Wi-Fi kullanmak iyi olur.</p>
      {hata && <p className="hata" role="alert">{hata}</p>}
      {oran === null ? <button className="dugme" onClick={indir}><Download size={19} /> İndir</button>
        : <div style={{ padding: '8px 0 14px' }}><Cubuk oran={oran} /><p className="soluk orta" style={{ marginTop: 9 }}>{Math.round(oran * PAKET_MB)} / {PAKET_MB} MB</p></div>}
    </Yaprak>
  )
}
