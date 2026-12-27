// Ekranların ortak parçaları.
import { Check, ChevronLeft, X } from 'lucide-react'
import { createContext, useContext, useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import type { Kitap } from './core/turler'
import { useFoto } from './veri/foto'
import { bugunSn, type Uye } from './veri/oda'
import { hareketAz } from './gecis'
import { perdeAc } from './tema'
import { geri } from './yol'

export function Logo({ boy, zemin = true }: { boy: number | string; zemin?: boolean }) {
  const i = useId()
  return (
    <svg viewBox={zemin ? '0 0 512 512' : '96 96 320 320'} width={boy} height={boy} className={zemin ? 'logo' : ''} aria-hidden>
      <defs>
        <linearGradient id={i + 'b'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#1E6153" /><stop offset="1" stopColor="#0A322D" /></linearGradient>
        <linearGradient id={i + 'k'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#FFF9EA" /><stop offset="1" stopColor="#F1DDB2" /></linearGradient>
        <clipPath id={i + 'd'}><circle cx="256" cy="256" r="160" /></clipPath>
      </defs>
      {zemin && <rect width="512" height="512" fill={`url(#${i}b)`} />}
      <g clipPath={`url(#${i}d)`}>
        <path d="M0 0H512V212C400 206 310 222 256 262C202 222 112 206 0 212Z" fill={`url(#${i}k)`} />
        <g fill="none" stroke="#FFF6E2" strokeWidth="30">
          <path d="M60 250C150 246 216 266 256 300C296 266 362 246 452 250" />
          <path d="M60 302C150 298 216 318 256 352C296 318 362 298 452 302" opacity=".75" />
          <path d="M60 354C150 350 216 370 256 404C296 370 362 350 452 354" opacity=".5" />
        </g>
      </g>
    </svg>
  )
}

export const KAPAK_RENKLERI = ['#8A3B2C', '#2F6F8F', '#8F6420', '#1E6153', '#5B4A86', '#A0446A', '#3D4756']
/** resim: henüz kaydedilmemiş kapağın adresi */
export function Kapak({ k, en, resim }: { k: Pick<Kitap, 'ad' | 'yazar' | 'renk' | 'foto'>; en: number; resim?: string | null }) {
  const foto = useFoto(k.foto) ?? resim
  return (
    <div className="kapak" style={{ width: en, height: en * 1.5, background: `linear-gradient(150deg, ${k.renk}, color-mix(in srgb, ${k.renk} 62%, #000))`, fontSize: en * 0.145 }}>
      {foto ? <img src={foto} alt="" /> : <><b style={{ WebkitLineClamp: en < 70 ? 3 : 5 }}>{k.ad}</b>{en >= 70 && <span>{k.yazar}</span>}</>}
    </div>
  )
}
export function Halka({ oran, boy, kalin, renk = 'var(--ana)', iz = 'var(--iz)', children }: { oran: number; boy: number; kalin: number; renk?: string; iz?: string; children?: ReactNode }) {
  const r = (boy - kalin) / 2, c = 2 * Math.PI * r, o = Math.min(1, Math.max(0, oran))
  return (
    <div className="halka" style={{ width: boy, height: boy }}>
      <svg width={boy} height={boy} aria-hidden>
        <circle cx={boy / 2} cy={boy / 2} r={r} fill="none" stroke={iz} strokeWidth={kalin} />
        {o > 0 && <circle className="dolu" cx={boy / 2} cy={boy / 2} r={r} fill="none" stroke={renk} strokeWidth={kalin} strokeLinecap="round" strokeDasharray={`${c * o} ${c * 2}`} />}
      </svg>
      <div>{children}</div>
    </div>
  )
}
export const Cubuk = ({ oran, ad = 'İlerleme' }: { oran: number; ad?: string }) => (
  <div className="cubuk" role="progressbar" aria-label={ad} aria-valuenow={Math.round(oran * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.min(100, Math.max(0, oran * 100))}%` }} /></div>
)
const UYE_RENK = ['#8A3B2C', '#2F6F8F', '#5B4A86', '#8F6420', '#A0446A', '#3D4756', '#4A6B2A']
export function UyeSimge({ u, ben, alindi, boy }: { u: Uye; ben: boolean; alindi: number; boy: number }) {
  const sn = bugunSn(u, alindi), tamam = sn >= u.hedef_dk * 60
  const n = [...u.id].reduce((a, c) => a + c.charCodeAt(0), 0)
  return (
    <div className="uye-simge">
      <Halka oran={sn / (u.hedef_dk * 60)} boy={boy} kalin={boy > 70 ? 6 : 4}>
        <i style={{ width: boy * 0.74, height: boy * 0.74, fontSize: boy * 0.34, background: ben ? '#1E6153' : UYE_RENK[n % UYE_RENK.length] }}>{[...u.ad][0]?.toLocaleUpperCase('tr')}</i>
      </Halka>
      {tamam ? <em className="rozet"><Check size={12} strokeWidth={3} /></em> : u.okuyor_sn !== undefined ? <em className="rozet canli" /> : null}
    </div>
  )
}

/** kucuk: başlığı olmayan sayfada, aşağı kaydırınca üstte beliren ad. */
export function Baslik({ ad, alt, sag, geriYol, kapat, kucuk }: { ad: ReactNode; alt?: ReactNode; sag?: ReactNode; geriYol?: string; kapat?: boolean; kucuk?: string }) {
  return (
    <header className="baslik">
      {geriYol !== undefined && !kapat && <button className="yuvar" aria-label="Geri" onClick={() => geri(geriYol)}><ChevronLeft size={22} /></button>}
      <div className="ad">{kucuk ? <b className="kucuk-ad tek-satir" aria-hidden>{kucuk}</b> : <h1>{ad}</h1>}{alt && <span className="soluk">{alt}</span>}</div>
      {sag}
      {kapat && <button className="yuvar" aria-label="Kapat" onClick={() => geri(geriYol)}><X size={22} /></button>}
    </header>
  )
}
export function Secim<T extends string | number>({ deger, secenekler, sec, ad }: { deger: T; secenekler: [T, string][]; sec: (d: T) => void; ad: string }) {
  return (
    <div className="secim" role="group" aria-label={ad} style={{ '--n': secenekler.length, '--i': secenekler.findIndex(([d]) => d === deger) } as CSSProperties}>
      {secenekler.map(([d, y]) => <button key={d} type="button" aria-pressed={d === deger} onClick={() => sec(d)}>{y}</button>)}
    </div>
  )
}
export function Anahtar({ acik, degis, ad }: { acik: boolean; degis: (a: boolean) => void; ad: string }) {
  return <button type="button" className="anahtar" role="switch" aria-checked={acik} aria-label={ad} onClick={() => degis(!acik)}><i /></button>
}
export function Alan({ ad, children, ipucu }: { ad: string; children: ReactNode; ipucu?: string }) {
  return <label className="alan"><span>{ad}</span>{children}{ipucu && <small className="soluk">{ipucu}</small>}</label>
}
/** Sadece rakam alan kutu; boşken null. */
export function SayiKutu({ deger, yaz, enCok = 99999, ...o }: { deger: number | null; yaz: (n: number | null) => void; enCok?: number; placeholder?: string; autoFocus?: boolean; disabled?: boolean; className?: string; 'aria-label'?: string }) {
  return <input {...o} inputMode="numeric" pattern="[0-9]*" value={deger ?? ''} onChange={(e) => { const t = e.target.value.replace(/\D/g, ''); yaz(t ? Math.min(enCok, Number(t)) : null) }} />
}
export const Bos = ({ simge, baslik, children }: { simge: ReactNode; baslik: string; children?: ReactNode }) => (
  <div className="bos">{simge}<b className="serif">{baslik}</b>{children && <p className="soluk">{children}</p>}</div>
)

// ---- alttan açılan bölme ----
/** Tutamacından aşağı çekince, dışına ya da Esc'ye basınca kapanır. */
export function Yaprak({ acik, kapat, ad, baslik, children }: { acik: boolean; kapat: () => void; ad: string; baslik?: ReactNode; children: ReactNode }) {
  const d = useRef<HTMLDialogElement>(null), tut = useRef<{ y: number; t: number } | null>(null)
  const [dolu, setDolu] = useState(acik) // kapanırken içerik hemen kaybolmasın
  useEffect(() => (acik ? perdeAc(8 / 15) : undefined), [acik])
  useEffect(() => {
    const e = d.current!
    if (acik) { setDolu(true); if (!e.open) e.showModal(); return }
    if (!e.open) return
    const son = () => { e.close(); e.style.transform = ''; setDolu(false) }
    if (hareketAz()) return son()
    e.dataset.kapaniyor = ''
    const a = e.animate([{ transform: e.style.transform || 'none' }, { transform: 'translateY(100%)' }], { duration: 240, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' })
    const t = setTimeout(() => a.finish(), 500)
    a.onfinish = () => { clearTimeout(t); son(); a.cancel(); delete e.dataset.kapaniyor }
    return () => { clearTimeout(t); a.onfinish = null; a.cancel(); delete e.dataset.kapaniyor }
  }, [acik])
  const cek = (o: PointerEvent) => {
    const e = d.current!
    if (o.type === 'pointerdown') { if ((o.target as Element).closest('button')) return; tut.current = { y: o.clientY, t: o.timeStamp }; (o.currentTarget as Element).setPointerCapture(o.pointerId); return }
    if (!tut.current) return
    const dy = Math.max(0, o.clientY - tut.current.y)
    if (o.type === 'pointermove') { e.style.transform = `translateY(${dy}px)`; return }
    const hizli = dy > 30 && dy / Math.max(1, o.timeStamp - tut.current.t) > 0.5
    tut.current = null
    if (o.type === 'pointerup' && (dy > 110 || hizli)) return kapat()
    if (dy && !hareketAz()) e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.32,.72,0,1)' })
    e.style.transform = ''
  }
  return (
    <dialog ref={d} className="alt-yaprak" aria-label={ad} onCancel={(e) => { e.preventDefault(); kapat() }} onClick={(e) => { if (e.target === d.current) kapat() }}>
      {dolu && <>
        <div className="tutamac" onPointerDown={cek} onPointerMove={cek} onPointerUp={cek} onPointerCancel={cek}><i />{baslik && <h2>{baslik}</h2>}</div>
        <div className="alt-yaprak-ic">{children}</div>
      </>}
    </dialog>
  )
}

// ---- onay penceresi ve kısa bildirim ----
interface Soru { baslik: string; metin?: string; ayrinti?: string; evet: string; hayir?: string; tehlikeli?: boolean }
const Pencere = createContext<{ sor: (s: Soru) => Promise<boolean>; soyle: (m: string) => void }>(null!)
export const usePencere = () => useContext(Pencere)
export function PencereSaglayici({ children }: { children: ReactNode }) {
  const [soru, setSoru] = useState<(Soru & { cevap: (b: boolean) => void }) | null>(null)
  const [mesaj, setMesaj] = useState<{ m: string; n: number; gidiyor?: boolean } | null>(null)
  const d = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (soru) { d.current?.showModal(); return perdeAc(0.6) } }, [soru])
  useEffect(() => {
    if (!mesaj) return
    const t = setTimeout(() => setMesaj(mesaj.gidiyor ? null : { ...mesaj, gidiyor: true }), mesaj.gidiyor ? 200 : 3000)
    return () => clearTimeout(t)
  }, [mesaj])
  const [islev] = useState(() => ({
    sor: (s: Soru) => new Promise<boolean>((cevap) => setSoru({ ...s, cevap })),
    soyle: (m: string) => setMesaj({ m, n: Date.now() }),
  }))
  const bitir = (b: boolean) => {
    const e = d.current
    if (!soru || !e?.open) return
    soru.cevap(b)
    // Görüntüsü kısa bir süre daha kalır ama dokunmayı hemen bırakır.
    const k = hareketAz() ? null : (e.cloneNode(true) as HTMLElement)
    if (k) { k.className = 'pencere pencere-giden'; k.inert = true; k.setAttribute('aria-hidden', 'true'); e.after(k); setTimeout(() => k.remove(), 180) }
    e.close(); setSoru(null)
  }
  return (
    <Pencere.Provider value={islev}>
      {children}
      <dialog ref={d} className="pencere" onCancel={(e) => { e.preventDefault(); bitir(false) }}>
        {soru && <>
          <h2>{soru.baslik}</h2>
          {soru.metin && <p>{soru.metin}</p>}
          {soru.ayrinti && <p className="soluk ayrinti">Ayrıntı: {soru.ayrinti}</p>}
          <button className={'dugme' + (soru.tehlikeli ? ' tehlike' : '')} onClick={() => bitir(true)}>{soru.evet}</button>
          {soru.hayir !== '' && <button className="dugme ince" onClick={() => bitir(false)}>{soru.hayir ?? 'Vazgeç'}</button>}
        </>}
      </dialog>
      <div className="bildirim" role="status">{mesaj && <span key={mesaj.n} className={mesaj.gidiyor ? 'gidiyor' : undefined}>{mesaj.m}</span>}</div>
    </Pencere.Provider>
  )
}
