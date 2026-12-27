import { ChevronRight, Flame, Minus, Moon, Plus, SlidersHorizontal, Snowflake, Square, Volume2, Waves } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FAZ_ADI, nefesAni, RITIMLER, ritimYaz, turSayisi, turSuresi, type Fazlar } from '../core/nefes'
import { nefesDurumu, type NefesDurumu } from '../core/kurallar'
import { AYLAR, gunAdi, gunEkle, gunu, haftaGunu, tarihYaz } from '../core/tarih'
import { Alan, Anahtar, Baslik, Halka, Logo, SayiKutu, Secim, usePencere, Yaprak } from '../ortak'
import { ayarAl, ayarKaydet, kaydet, kimlik, useAyar, useHaftalar, useNefesler, vt } from '../veri/db'
import { geri, git } from '../yol'

const SIMGE: Record<string, typeof Square> = { kutu: Square, '478': Moon, uzun: Waves }
export function NefesListe() {
  const ayar = useAyar(), nefesler = useNefesler()
  const [acik, setAcik] = useState<'gunluk' | 'sure' | null>(null)
  if (!ayar || !nefesler) return <main className="sayfa" />
  const d = nefesDurumu(nefesler, gunu(), ayar.nefes_hedef), kalan = Math.ceil((ayar.nefes_hedef * 60 - d.sn) / 60)
  const elle = ![1, 3, 5].includes(ayar.nefes_dk)
  return (
    <main className="sayfa">
      <Baslik ad="Nefes" />
      <button className="kart sira" style={{ gap: 16 }} onClick={() => setAcik('gunluk')}>
        <Halka oran={d.sn / (ayar.nefes_hedef * 60)} boy={66} kalin={8}><b style={{ fontSize: 18, lineHeight: 1.1 }}>{Math.floor(d.sn / 60)}</b><span className="soluk" style={{ fontSize: 11 }}>/ {ayar.nefes_hedef} dk</span></Halka>
        <span className="esnek">
          <b>Günlük egzersiz</b>
          <span className="soluk" style={{ display: 'block', margin: '1px 0 6px' }}>{kalan > 0 ? `${kalan} dakika kaldı` : 'Tamamlandı'}</span>
          {/* Dondurmak istemeyene kartta iki günden fazla hatırlatılmaz; düğmesi içeride bir hafta durur. */}
          {d.kurtar && d.kurtar.gunler.at(-1)! >= gunEkle(gunu(), -2) ? <span className="cip"><Snowflake size={15} /> Serini dondurabilirsin</span> : <span className="cip"><Flame size={15} /> {d.seri ? `${d.seri} günlük seri` : 'Seri yok'}</span>}
        </span>
        <ChevronRight size={19} />
      </button>
      <Secim ad="Süre" deger={elle ? 0 : ayar.nefes_dk} secenekler={[[1, '1 dk'], [3, '3 dk'], [5, '5 dk'], [0, elle ? `${ayar.nefes_dk} dk` : 'Elle']]} sec={(n) => (n ? ayarKaydet({ nefes_dk: n }) : setAcik('sure'))} />
      {RITIMLER.map((r) => {
        const S = SIMGE[r.id]
        return <button key={r.id} className="kart sira" onClick={() => { sesHazirla(ayar.nefes_ses); git('/nefes/' + r.id) }}><span className="simge-kutu"><S size={22} /></span><span className="esnek"><b>{r.ad}</b><br /><span className="soluk">{r.aciklama}</span></span><b className="serif" style={{ color: 'var(--vurgu)' }}>{ritimYaz(r.fazlar)}</b></button>
      })}
      <div className="kart sira" style={{ padding: 0 }}>
        <button className="sira esnek" style={{ padding: '15px 0 15px 16px', textAlign: 'left' }} onClick={() => { sesHazirla(ayar.nefes_ses); git('/nefes/ozel') }}><span className="simge-kutu"><SlidersHorizontal size={22} /></span><span className="esnek"><b>Kendi ritmin</b><br /><span className="soluk">{ritimYaz(ayar.ozel)}</span></span></button>
        <button className="baglanti" style={{ padding: '14px 14px 14px 4px' }} onClick={() => git('/nefes/ozel-ayar')}>Ayarla</button>
      </div>
      <div className="kart krem sira" style={{ padding: '8px 16px' }}><Volume2 size={21} /><span className="esnek">Yumuşak ses</span><Anahtar ad="Yumuşak ses" acik={ayar.nefes_ses} degis={(a) => ayarKaydet({ nefes_ses: a })} /></div>
      <p className="soluk">Cihaz sessizdeyken ses duyulmayabilir. Başın dönerse bırak, normal nefes al.</p>
      <Yaprak acik={acik === 'gunluk'} kapat={() => setAcik(null)} ad="Günlük egzersiz" baslik="Günlük egzersiz"><Gunluk d={d} hedef={ayar.nefes_hedef} kapat={() => setAcik(null)} /></Yaprak>
      <Yaprak acik={acik === 'sure'} kapat={() => setAcik(null)} ad="Egzersiz süresi" baslik="Egzersiz süresi"><SureYaz ilk={elle ? ayar.nefes_dk : null} kapat={() => setAcik(null)} /></Yaprak>
    </main>
  )
}
const EN_COK_DK = 60
function SureYaz({ ilk, kapat }: { ilk: number | null; kapat: () => void }) {
  const [n, setN] = useState(ilk)
  return <form onSubmit={(e) => { e.preventDefault(); if (n) void ayarKaydet({ nefes_dk: n }).then(kapat) }}>
    <Alan ad="Kaç dakika?" ipucu={`1 ile ${EN_COK_DK} arası`}><SayiKutu deger={n} enCok={EN_COK_DK} placeholder="10" yaz={(x) => setN(x || null)} /></Alan>
    <button className="dugme" disabled={!n}>Kaydet</button>
  </form>
}
/** Günlük hedef ve serinin dondurulması. Dondurma sadece buradaki düğmeyle olur. */
function Gunluk({ d, hedef, kapat }: { d: NefesDurumu; hedef: number; kapat: () => void }) {
  const { soyle } = usePencere(), k = d.kurtar, bugun = gunu()
  const kisa = (g: string) => `${Number(g.slice(8))} ${AYLAR[Number(g.slice(5, 7)) - 1]}`
  const eskiAy = k?.gunler.find((g) => g.slice(0, 7) !== bugun.slice(0, 7))
  const dondur = async () => {
    for (const g of k!.gunler) await kaydet(vt.nefesler, 'dondur-' + g, { tarih: g, zaman: Date.now(), tur: 'dondur', sure: 0, dondu: true })
    soyle(`Serin sürüyor: ${k!.seri} gün`)
  }
  return <>
    <div className="kart">
      <div className="sira"><span className="esnek"><b>Hedef</b><br /><span className="soluk">Geçmiş günler değişmez</span></span>
        <button className="yuvar" aria-label="Hedefi azalt" disabled={hedef <= 1} onClick={() => ayarKaydet({ nefes_hedef: hedef - 1 })}><Minus size={20} /></button>
        <b className="serif orta" style={{ minWidth: 56, fontSize: 19 }}>{hedef} dk</b>
        <button className="yuvar" aria-label="Hedefi artır" disabled={hedef >= EN_COK_DK} onClick={() => ayarKaydet({ nefes_hedef: hedef + 1 })}><Plus size={20} /></button></div>
    </div>
    <div className={'kart' + (k ? ' krem' : '')}>
      <div className="sira"><Snowflake size={22} style={{ flex: 'none' }} /><span className="esnek"><b>Seri dondurma</b><br /><span className="soluk">{k
        ? `${k.gunler.length === 1 ? (k.gunler[0] === gunEkle(bugun, -1) ? 'Dün' : kisa(k.gunler[0])) : `${k.gunler.length} gün (${kisa(k.gunler[0])} – ${kisa(k.gunler.at(-1)!)})`} hedefin eksik kaldı. Dondurursan serin ${k.seri} gün olarak sürer.`
        : 'Eksik kalan bir günü sonradan dondurursan serin bozulmaz.'}</span></span></div>
      {k && <button className="dugme" style={{ marginTop: 12 }} onClick={dondur}><Snowflake size={18} /> {k.gunler.length === 1 ? 'Seriyi dondur' : `Seriyi dondur · ${k.gunler.length} hak`}</button>}
      <p className="soluk" style={{ marginTop: 10 }}>{eskiAy ? `${AYLAR[Number(eskiAy.slice(5, 7)) - 1]} ayının hakkından düşer. ` : ''}Bu ay {d.hak ? `${d.hak} hakkın kaldı.` : 'hakkın kalmadı, ay başında yenilenir.'}</p>
    </div>
    <button className="dugme ince" onClick={kapat}>Tamam</button>
  </>
}
export function OzelRitim() {
  const ayar = useAyar()
  if (!ayar) return <main className="sayfa" />
  const yaz = (i: number, n: number) => {
    const y = [...ayar.ozel] as Fazlar
    y[i] = Math.min(12, Math.max(i % 2 ? 0 : 2, n))
    void ayarKaydet({ ozel: y })
  }
  return (
    <main className="sayfa">
      <Baslik ad="Kendi ritmin" geriYol="/nefes" />
      <div className="kart liste">{['Nefes al', 'Tut', 'Nefes ver', 'Bekle'].map((ad, i) => (
        <div key={ad} className="satir"><b className="esnek">{ad}</b>
          <button className="yuvar" aria-label={ad + ' azalt'} onClick={() => yaz(i, ayar.ozel[i] - 1)}><Minus size={20} /></button>
          <b className="serif orta" style={{ width: 58, fontSize: 19 }}>{ayar.ozel[i]} sn</b>
          <button className="yuvar" aria-label={ad + ' artır'} onClick={() => yaz(i, ayar.ozel[i] + 1)}><Plus size={20} /></button></div>
      ))}</div>
      <p className="soluk">“Tut” ve “Bekle” 0 olabilir, o zaman atlanır. Bir tur {turSuresi(ayar.ozel)} saniye.</p>
    </main>
  )
}

// ---- ses: nefes alırken yükselen, verirken alçalan yumuşak bir ton ----
let ses: AudioContext | null = null
/** iPhone sesi sadece dokunma anında açtırır; bu yüzden listede dokununca hazırlanır. */
function sesHazirla(acik: boolean) {
  if (!acik) return
  try { ses ??= new AudioContext(); void ses.resume() } catch { ses = null }
}
let calan: { o: OscillatorNode; g: GainNode } | null = null
function sesSus() {
  if (!calan || !ses) return
  const { o, g } = calan, t = ses.currentTime
  g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.08); o.stop(t + 0.5)
  calan = null
}
function sesCal(faz: number, sn: number) {
  sesSus()
  if (!ses || ses.state !== 'running' || faz % 2) return
  const o = ses.createOscillator(), g = ses.createGain(), t = ses.currentTime, [a, b] = faz === 0 ? [174, 261] : [261, 174]
  o.type = 'sine'
  o.frequency.setValueAtTime(a, t); o.frequency.linearRampToValueAtTime(b, t + sn)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + Math.min(0.8, sn / 3)); g.gain.setValueAtTime(0.16, t + sn * 0.65); g.gain.linearRampToValueAtTime(0, t + sn)
  o.connect(g).connect(ses.destination); o.start(t); o.stop(t + sn + 0.1)
  calan = { o, g }
}

const HAZIRLIK = 3
export function Egzersiz({ tur }: { tur: string }) {
  const [ayar, setAyar] = useState<Awaited<ReturnType<typeof ayarAl>>>()
  const [an, setAn] = useState({ tur: 1, faz: -1, kalan: HAZIRLIK })
  const [bitti, setBitti] = useState<number | null>(null)
  const daire = useRef<HTMLDivElement>(null), gecen = useRef(-HAZIRLIK)
  useEffect(() => { void ayarAl().then(setAyar) }, [])
  const ritim = tur === 'ozel' ? { ad: 'Kendi ritmin', fazlar: ayar?.ozel } : RITIMLER.find((r) => r.id === tur)
  const f = ritim?.fazlar, turlar = f && ayar ? turSayisi(f, ayar.nefes_dk) : 0

  const tamamla = async (gercek: number, sonuna = false) => {
    sesSus()
    // Ritim tam bölünmeyince birkaç saniye eksik kalabilir; sonuna kadar yapılan egzersiz seçilen süre kadar sayılır.
    const sn = Math.round(sonuna ? Math.max(gercek, ayar!.nefes_dk * 60) : gercek)
    setBitti(sn)
    await kaydet(vt.nefesler, kimlik(), { tarih: gunu(), zaman: Date.now(), tur, sure: sn, hedef: ayar!.nefes_hedef })
    // Pazar günüyse ve bu hafta puan verilmediyse haftanın nasıl geçtiği sorulur.
    const h = await vt.haftalar.get(gunu())
    if (haftaGunu(gunu()) === 6 && (h?.puan ?? null) === null) git('/pazar/' + gunu(), true)
  }
  useEffect(() => {
    if (!f || !turlar || bitti !== null) return
    let son = performance.now(), kare = 0, onceki = ''
    let kilit: WakeLockSentinel | undefined, kapandi = false
    const kilitle = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then((k) => { if (kapandi) void k.release(); else kilit = k }).catch(() => {}) }
    kilitle()
    document.addEventListener('visibilitychange', kilitle)
    const ciz = (t: number) => {
      // Uygulama arka plandayken egzersiz bekler.
      gecen.current += Math.min(0.25, (t - son) / 1000); son = t
      const g = gecen.current
      const a = g < 0 ? { bitti: false, tur: 1, faz: -1, kalan: Math.ceil(-g), buyukluk: 0 } : nefesAni(f, turlar, g)
      if (a.bitti) { void tamamla(turSuresi(f) * turlar, true); return }
      if (daire.current) daire.current.style.transform = `scale(${0.55 + 0.45 * a.buyukluk})`
      const k = `${a.tur}-${a.faz}-${a.kalan}`
      if (k !== onceki) {
        if (a.faz >= 0 && !onceki.startsWith(`${a.tur}-${a.faz}-`)) { if (ayar?.nefes_ses) sesCal(a.faz, f[a.faz]); navigator.vibrate?.(a.faz % 2 ? 15 : 35) }
        onceki = k; setAn(a)
      }
      kare = requestAnimationFrame(ciz)
    }
    kare = requestAnimationFrame(ciz)
    return () => { kapandi = true; cancelAnimationFrame(kare); document.removeEventListener('visibilitychange', kilitle); void kilit?.release(); sesSus() }
  }, [f, turlar, bitti])

  if (!ayar || !f) return <main className="sayfa yesil" />
  if (bitti !== null) return <EgzersizBitti sn={bitti} tur={tur} />
  return (
    <main className="sayfa yesil tam">
      <p className="soluk" style={{ marginTop: 14 }}>{ritim!.ad} · {an.tur}. tur / {turlar}</p>
      <div className="bosluk" />
      <div className="nefes-daire"><i /><i /><div ref={daire} style={{ transform: 'scale(.55)' }}><Logo boy="100%" zemin={false} /></div></div>
      <div aria-live="polite"><h1 style={{ fontSize: 34 }}>{an.faz < 0 ? 'Hazırlan' : FAZ_ADI[an.faz]}</h1></div>
      <b className="serif" style={{ fontSize: 26, opacity: 0.85, marginTop: 6 }}>{an.kalan}</b>
      <div className="bosluk" />
      <button className="dugme saydam" style={{ width: '60%' }} onClick={() => {
        // En az bir tur yapıldıysa kaydedilir.
        if (gecen.current >= turSuresi(f)) void tamamla(gecen.current); else geri('/nefes')
      }}>Bitir</button>
    </main>
  )
}
function EgzersizBitti({ sn, tur }: { sn: number; tur: string }) {
  const h = useHaftalar()?.find((x) => x.id === gunu()), d = Math.floor(sn / 60), k = Math.round(sn % 60)
  const nefesler = useNefesler(), ayar = useAyar(), g = nefesler && ayar && nefesDurumu(nefesler, gunu(), ayar.nefes_hedef), kalan = g ? Math.ceil((ayar.nefes_hedef * 60 - g.sn) / 60) : 0
  return (
    <main className="sayfa yesil tam">
      <div className="bosluk" /><Logo boy={150} zemin={false} />
      <h1 style={{ marginTop: 26 }}>Egzersiz bitti</h1>
      <p className="soluk" style={{ marginTop: 5 }}>{[d && `${d} dk`, k && `${k} sn`].filter(Boolean).join(' ')}</p>
      {!!g?.sn && <p style={{ marginTop: 16 }}>{kalan > 0 ? `Bugünkü hedefine ${kalan} dakika kaldı` : `Bugünkü hedefin tamam · ${g.seri} günlük seri`}</p>}
      {haftaGunu(gunu()) === 6 && h?.puan && <button className="baglanti" style={{ marginTop: 18 }} onClick={() => git('/pazar/' + gunu())}>Bu haftaki puanın {h.puan} · Değiştir</button>}
      <div className="bosluk" />
      <button className="dugme acik" onClick={() => geri('/nefes')}>Tamam</button>
      <button className="dugme saydam" onClick={() => { sesHazirla(true); git('/nefes', true); setTimeout(() => git('/nefes/' + tur), 0) }}>Tekrar yap</button>
    </main>
  )
}

export function PazarSorusu({ id }: { id: string }) {
  const haftalar = useHaftalar()
  const h = haftalar?.find((x) => x.id === id)
  const [puan, setPuan] = useState<number | null>(), [not, setNot] = useState<string>()
  if (!haftalar || !/^\d{4}-\d\d-\d\d$/.test(id)) return <main className="sayfa" />
  const p = puan === undefined ? (h?.puan ?? null) : puan, n = not ?? h?.not ?? ''
  const bugunMu = id === gunu()
  return (
    <main className="sayfa orta">
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '5vh' }}><Logo boy={76} /></div>
      <p className="soluk" style={{ margin: '22px 0 4px' }}>{tarihYaz(id, false)}, {gunAdi(id)}</p>
      <h1>{bugunMu ? 'Bu hafta nasıldın?' : 'O hafta nasıldın?'}</h1>
      <p className="soluk" style={{ margin: '7px 0 24px' }}>1 çok kötü, 10 çok iyi</p>
      <div className="onluk">{Array.from({ length: 10 }, (_, i) => i + 1).map((i) => <button key={i} aria-pressed={p === i} onClick={() => setPuan(i)}>{i}</button>)}</div>
      <div style={{ textAlign: 'left' }}><Alan ad="Kısa not (isteğe bağlı)"><textarea value={n} maxLength={500} placeholder="Bu haftadan aklında kalan…" onChange={(e) => setNot(e.target.value)} /></Alan></div>
      <button className="dugme" disabled={p === null} onClick={async () => { await kaydet(vt.haftalar, id, { puan: p, not: n.trim() }); geri('/') }}>Kaydet</button>
      <button className="baglanti" style={{ marginTop: 8 }} onClick={async () => { if (!h) await kaydet(vt.haftalar, id, { puan: null, not: '' }); geri('/') }}>{h?.puan ? 'Vazgeç' : 'Şimdi değil'}</button>
      <p className="soluk" style={{ marginTop: 10 }}>Puanını ve notunu sadece sen görürsün.</p>
    </main>
  )
}
