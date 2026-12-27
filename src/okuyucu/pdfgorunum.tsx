// PDF sayfaları: yana kaydırınca çevrilir, iki parmakla ya da çift dokunuşla büyür.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { hareketAz } from '../gecis'
import { pdfBelge } from './dosya'

const YAY = 'cubic-bezier(.32,.72,0,1)', EN_BUYUK = 5, EN_GENIS = 860
const kenet = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
const boylar = new Map<string, [number, number]>()

/** Tek sayfa. en: ekrandaki genişliği (css piksel), net: çizilecek genişlik (gerçek piksel). */
function PdfYaprak({ id, no, en, net, boy }: { id: string; no: number; en: number; net: number; boy: (no: number, b: [number, number]) => void }) {
  const tuval = useRef<HTMLCanvasElement>(null), [hata, setHata] = useState(''), [hazir, setHazir] = useState(false)
  useEffect(() => {
    const iptal = new AbortController()
    void (async () => {
      try {
        const { sayfaCiz } = await import('./pdf')
        const s = await (await pdfBelge(id)).getPage(no + 1), v = s.getViewport({ scale: 1 })
        if (iptal.signal.aborted) return
        boylar.set(`${id}/${no}`, [v.width, v.height]); boy(no, [v.width, v.height])
        // Önce görünmeyen tuvale çizilir: büyütürken sayfa beyaza dönüp göz kırpmasın.
        const c = document.createElement('canvas')
        await sayfaCiz(s, net, c, iptal.signal)
        const t = tuval.current
        if (!t || iptal.signal.aborted) return
        t.width = c.width; t.height = c.height
        t.getContext('2d')!.drawImage(c, 0, 0)
        c.width = c.height = 0
        setHazir(true); setHata('')
      } catch (e) { if (!iptal.signal.aborted && (e as Error).name !== 'RenderingCancelledException') setHata((e as Error).message) }
    })()
    return () => iptal.abort()
  }, [id, no, net, boy])
  return <>{!hazir && !hata && <i className="donen" />}{hata && <p className="soluk">Bu sayfa açılamadı.</p>}<canvas ref={tuval} aria-label={`Sayfa ${no + 1}`} role="img" style={{ width: en, opacity: hazir ? 1 : 0 }} /></>
}

export function PdfSayfalar({ id, sayfa, adet, degis, dokun }: { id: string; sayfa: number; adet: number; degis: (no: number) => void; dokun: () => void }) {
  const kap = useRef<HTMLDivElement>(null), serit = useRef<HTMLDivElement>(null), ic = useRef<HTMLDivElement>(null)
  const [olcu, setOlcu] = useState<[number, number]>([0, 0]), [, yenile] = useState(0), [net, setNet] = useState(1)
  const boy = useCallback((no: number, b: [number, number]) => { boylar.set(`${id}/${no}`, b); yenile((n) => n + 1) }, [id])
  useLayoutEffect(() => {
    const e = kap.current!, f = () => setOlcu([e.clientWidth, e.clientHeight])
    f()
    const o = new ResizeObserver(f)
    o.observe(e)
    return () => o.disconnect()
  }, [])
  const [W, H] = olcu, yer = (no: number) => {
    const [w, h] = boylar.get(`${id}/${no}`) ?? [210, 297], en = Math.min(W - (W > 600 ? 40 : 0), EN_GENIS)
    return { en, boy: (en * h) / w }
  }
  const o = yer(sayfa)
  // Büyütme ve kaydırma ekran her çizildiğinde değil, doğrudan parçaya yazılır: parmağı gecikmesiz izler.
  const d = useRef({ s: 1, x: 0, y: 0 })
  const uygula = useCallback(() => {
    const q = d.current, w = o.en * q.s, h = o.boy * q.s
    q.x = w <= W ? (W - w) / 2 : kenet(q.x, W - w, 0)
    q.y = h <= H ? (H - h) / 2 : kenet(q.y, H - h, 0)
    if (ic.current) ic.current.style.transform = `translate(${q.x}px,${q.y}px) scale(${q.s})`
  }, [o.en, o.boy, W, H])
  useLayoutEffect(uygula, [uygula])
  const alttan = useRef(false) // tekerlekle geri dönülünce önceki sayfa sonundan açılır
  useLayoutEffect(() => { d.current = { s: 1, x: 0, y: alttan.current ? -1e6 : 0 }; alttan.current = false; setNet(1); uygula(); if (serit.current) { serit.current.getAnimations().forEach((a) => a.cancel()); serit.current.style.transform = '' } }, [sayfa])
  const bekle = useRef<ReturnType<typeof setTimeout>>(undefined)
  const netlestir = () => { clearTimeout(bekle.current); bekle.current = setTimeout(() => setNet(Math.min(4, Math.max(1, Math.round(d.current.s * 2) / 2))), 180) }

  const cevir = useCallback((yon: number, dx = 0) => {
    const e = serit.current, hedef = sayfa + yon
    if (!e || hedef < 0 || hedef >= adet) return
    if (hareketAz() || document.hidden) return degis(hedef)
    const a = e.animate([{ transform: `translateX(${dx}px)` }, { transform: `translateX(${-yon * W}px)` }], { duration: 280, easing: YAY, fill: 'forwards' })
    let oldu = false
    const son = () => { if (!oldu) { oldu = true; clearTimeout(t); degis(hedef) } }
    a.onfinish = son
    const t = setTimeout(son, 450)
  }, [sayfa, adet, W, degis])

  const el = useRef(new Map<number, { x: number; y: number }>()), hareket = useRef<null | { tur: '' | 'cevir' | 'gez' | 'iki'; x: number; y: number; qx: number; qy: number; qs: number; ara: number; t: number; hiz: [number, number]; sx: number; sy: number; st: number }>(null)
  const sonDokunus = useRef({ t: 0, x: 0, y: 0 }), tekDokunus = useRef<ReturnType<typeof setTimeout>>(undefined), savrul = useRef(0)
  const orta = () => { const l = [...el.current.values()], r = kap.current!.getBoundingClientRect(); return { x: l.reduce((t, p) => t + p.x, 0) / l.length - r.left, y: l.reduce((t, p) => t + p.y, 0) / l.length - r.top, ara: l.length > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0 } }
  const basla = (t: number) => { const c = orta(), q = d.current; hareket.current = { tur: el.current.size > 1 ? 'iki' : '', x: c.x, y: c.y, qx: q.x, qy: q.y, qs: q.s, ara: c.ara, t, hiz: [0, 0], sx: c.x, sy: c.y, st: t } }
  const buyut = (s: number, x: number, y: number, yumusak = false) => {
    const q = d.current, once = ic.current!.style.transform, n = kenet(s, 1, EN_BUYUK)
    q.x = x - ((x - q.x) * n) / q.s; q.y = y - ((y - q.y) * n) / q.s; q.s = n
    uygula()
    if (yumusak && !hareketAz()) ic.current!.animate([{ transform: once }, { transform: ic.current!.style.transform }], { duration: 280, easing: YAY })
    netlestir()
  }
  const olay = (e: React.PointerEvent) => {
    const h = hareket.current
    if (e.type === 'pointerdown') {
      if (e.pointerType === 'mouse' && e.button) return
      cancelAnimationFrame(savrul.current)
      kap.current!.setPointerCapture(e.pointerId)
      el.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); basla(e.timeStamp)
      return
    }
    if (!el.current.has(e.pointerId) || !h) return
    if (e.type === 'pointermove') {
      el.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      const c = orta(), dx = c.x - h.x, dy = c.y - h.y, q = d.current
      const ara = Math.max(1, e.timeStamp - h.st)
      if (ara > 12) { h.hiz = [(c.x - h.sx) / ara, (c.y - h.sy) / ara]; h.sx = c.x; h.sy = c.y; h.st = e.timeStamp }
      if (h.tur === 'iki') {
        const n = kenet((h.qs * c.ara) / Math.max(1, h.ara), 1, EN_BUYUK)
        q.s = n; q.x = c.x - ((h.x - h.qx) * n) / h.qs; q.y = c.y - ((h.y - h.qy) * n) / h.qs
        uygula(); return
      }
      if (!h.tur && Math.hypot(dx, dy) > 8) h.tur = q.s < 1.02 && Math.abs(dx) > Math.abs(dy) ? 'cevir' : 'gez'
      if (h.tur === 'cevir') { const son = (dx > 0 && sayfa === 0) || (dx < 0 && sayfa === adet - 1); serit.current!.style.transform = `translateX(${son ? dx * 0.25 : dx}px)` }
      if (h.tur === 'gez') { q.x = h.qx + dx; q.y = h.qy + dy; uygula() }
      return
    }
    const c = orta()
    el.current.delete(e.pointerId)
    if (el.current.size) { netlestir(); basla(e.timeStamp); hareket.current!.tur = 'gez'; return }
    hareket.current = null
    if (h.tur === 'iki') return netlestir()
    if (h.tur === 'cevir') {
      const dx = c.x - h.x, yon = dx < 0 ? 1 : -1, var_ = yon > 0 ? sayfa < adet - 1 : sayfa > 0
      serit.current!.style.transform = ''
      if (var_ && e.type === 'pointerup' && (Math.abs(dx) > W * 0.25 || (Math.abs(h.hiz[0]) > 0.35 && Math.sign(h.hiz[0]) === Math.sign(dx)))) return cevir(yon, dx)
      serit.current!.animate([{ transform: `translateX(${var_ ? dx : dx * 0.25}px)` }, { transform: 'none' }], { duration: 260, easing: YAY })
      return
    }
    if (h.tur === 'gez') {
      let [vx, vy] = h.hiz, son = performance.now()
      if (e.timeStamp - h.st > 60) return
      const kay = (t: number) => { const s = t - son; son = t; const q = d.current; q.x += vx * s; q.y += vy * s; const k = Math.exp(-s / 260); vx *= k; vy *= k; uygula(); if (Math.hypot(vx, vy) > 0.03) savrul.current = requestAnimationFrame(kay) }
      savrul.current = requestAnimationFrame(kay)
      return
    }
    if (e.type !== 'pointerup' || e.timeStamp - h.t > 350) return
    const s = sonDokunus.current
    if (e.timeStamp - s.t < 300 && Math.hypot(c.x - s.x, c.y - s.y) < 40) { clearTimeout(tekDokunus.current); sonDokunus.current.t = 0; buyut(d.current.s > 1.3 ? 1 : 2.2, c.x, c.y, true) }
    else { sonDokunus.current = { t: e.timeStamp, x: c.x, y: c.y }; tekDokunus.current = setTimeout(dokun, 300) }
  }
  // Bilgisayar: tekerlek kaydırır, Ctrl ile büyütür; ok tuşları sayfa çevirir.
  // Sayfanın sonunda kısa bir ara verip tekerleği çevirmeye devam edince sonraki sayfaya geçilir.
  const tek = useRef({ t: 0, birik: 0, kilit: true })
  useEffect(() => {
    const e = kap.current!
    const f = (o: WheelEvent) => {
      o.preventDefault()
      const r = e.getBoundingClientRect(), q = d.current
      if (o.ctrlKey) return buyut(q.s * Math.exp(-o.deltaY / 200), o.clientX - r.left, o.clientY - r.top)
      const once = q.y, dy = o.deltaMode === 1 ? o.deltaY * 32 : o.deltaY, k = tek.current
      q.x -= o.deltaX; q.y -= dy; uygula()
      if (o.timeStamp - k.t > 180) { k.birik = 0; k.kilit = false } // yeni bir itiş
      k.t = o.timeStamp
      if (Math.abs(q.y - once) > 0.5) { k.kilit = true; return } // bu itişle sayfa kaydı, aynı itiş sayfa çevirmesin
      if (k.kilit || Math.abs(o.deltaX) > Math.abs(dy)) return
      k.birik += dy
      if (Math.abs(k.birik) < 60) return
      k.kilit = true
      const yon = k.birik > 0 ? 1 : -1
      if (yon < 0 && sayfa > 0) {
        alttan.current = true
        const y = yer(sayfa - 1), onceki = serit.current!.lastElementChild!.firstElementChild as HTMLElement
        if (y.boy > H) onceki.style.transform = `translate(${(W - y.en) / 2}px,${H - y.boy}px)`
      }
      cevir(yon)
    }
    const t = (o: KeyboardEvent) => {
      if ((o.target as Element).closest?.('input,textarea,dialog')) return
      if (o.key === 'ArrowRight' || o.key === 'PageDown') cevir(1); else if (o.key === 'ArrowLeft' || o.key === 'PageUp') cevir(-1)
      else if (o.key === 'ArrowDown' || o.key === 'ArrowUp') { d.current.y += o.key === 'ArrowUp' ? 70 : -70; uygula() } else return
      o.preventDefault()
    }
    e.addEventListener('wheel', f, { passive: false }); window.addEventListener('keydown', t)
    return () => { e.removeEventListener('wheel', f); window.removeEventListener('keydown', t) }
  }, [cevir, uygula, sayfa, W, H]) // yer() boyları her çağrıda güncel listeden okur
  useEffect(() => () => { clearTimeout(bekle.current); clearTimeout(tekDokunus.current); cancelAnimationFrame(savrul.current) }, [])

  const dpr = Math.min(3, window.devicePixelRatio || 1)
  return (
    <div ref={kap} className="pdf-kap" onPointerDown={olay} onPointerMove={olay} onPointerUp={olay} onPointerCancel={olay}>
      <div ref={serit} className="pdf-serit">
        {W > 0 && [sayfa, sayfa + 1, sayfa - 1].filter((n) => n >= 0 && n < adet).map((n) => {
          const y = yer(n)
          return <div key={n} className="pdf-kat" style={{ transform: `translateX(${(n - sayfa) * 100}%)` }} aria-hidden={n !== sayfa}>
            <div ref={n === sayfa ? ic : undefined} className="pdf-ic" style={{ width: y.en, height: y.boy, ...(n !== sayfa && { transform: `translate(${(W - y.en) / 2}px,${Math.max(0, (H - y.boy) / 2)}px)` }) }}>
              <PdfYaprak id={id} no={n} en={y.en} net={Math.round(y.en * dpr * (n === sayfa ? net : 1))} boy={boy} />
            </div>
          </div>
        })}
      </div>
    </div>
  )
}
