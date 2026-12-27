// Sesli okumanın sonucu, istatistiği ve deneme sayfası. Bunları sadece kişinin kendisi görür.
import { ChartLine, ChevronLeft, ChevronRight, CircleHelp, Lock, Mic, Pause, Play, Trash2, TriangleAlert, Volume2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { gunu, kisaTarih, pazar, saatYaz, sureYaz, yakinGun } from '../core/tarih'
import { Anahtar, Baslik, Bos, usePencere, Yaprak } from '../ortak'
import { useEkranAcik } from './okuyucu'
import { SesliPanel, useSesliAcik, type SesliBolge } from './seslipanel'
import { wavYap } from '../ses/adpcm'
import type { Isaret } from '../ses/degerlendir'
import { kelimelere } from '../ses/metin'
import { cevapla, kacan, type Cevap } from '../ses/ogren'
import { bekleyenSes, bekleyenYaz, haftalik, ortalama, sayilan, sikKelimeler, sonGunler, takilmaSay, YANLIS, yanlisSay } from '../ses/sonuc'
import { useSesli, vt, type Sesli } from '../veri/db'
import { geri, git } from '../yol'

export const ondalik = (n: number, h = 1) => n.toFixed(h).replace('.', ',')

// ---- kaydı dinleme ----
/** Kayıt varsa oynatıcı; an: şu an çalan yer (sn), çalmıyorsa null. */
function useOynatici(id: string, sure: number, anda: (sn: number | null) => void) {
  const ses = useRef<HTMLAudioElement>(null), url = useRef(''), dur = useRef(Infinity), kare = useRef(0), f = useRef(anda)
  f.current = anda
  const [caliyor, setCaliyor] = useState(false), [sn, setSn] = useState(0), [var_, setVar] = useState<boolean>()
  useEffect(() => { void vt.sesKayitlari.get(id).then((k) => setVar(!!k || !!bekleyenSes(id))) }, [id])
  const durdur = () => { ses.current?.pause() }
  const cal = async (bas: number, son = Infinity) => {
    let a = ses.current
    if (!a) {
      a = ses.current = new Audio()
      a.preload = 'auto'
      a.onplay = () => { setCaliyor(true); const adim = () => { const t = a!.currentTime; f.current(t); if (t >= dur.current) return a!.pause(); kare.current = requestAnimationFrame(adim) }; cancelAnimationFrame(kare.current); adim() }
      a.onpause = a.onended = () => { cancelAnimationFrame(kare.current); setCaliyor(false); setSn(a!.ended ? 0 : a!.currentTime); f.current(null) }
      a.ontimeupdate = () => setSn(a!.currentTime)
    }
    // iPhone sesi yalnızca dokunma anında açtığı için önce çalma başlatılır, kayıt hazır olunca yeri ayarlanır.
    if (!url.current) {
      const k = bekleyenSes(id) ?? (await vt.sesKayitlari.get(id))
      if (!k) return setVar(false)
      a.src = url.current = URL.createObjectURL(wavYap(k.veri))
    }
    dur.current = son
    const git = () => { a!.currentTime = Math.max(0, bas) }
    if (a.readyState >= 1) git(); else a.addEventListener('loadedmetadata', git, { once: true })
    await a.play().catch(() => {})
  }
  useEffect(() => () => { cancelAnimationFrame(kare.current); ses.current?.pause(); if (url.current) URL.revokeObjectURL(url.current); ses.current = null; url.current = '' }, [id])
  return { var_, caliyor, sn: Math.min(sn, sure), cal, durdur }
}

const birim = (n: number) => ondalik(n) + ' sn'
/** İşaretin kısa anlatımı. "Yanlış" demez: ölçüm yanılabilir. */
export function isaretYaz(x: Isaret) {
  switch (x.tur) {
    case 'durma': return `Burada ${birim(x.olcu)} durdun`
    case 'uzatma': return `Ses ${birim(x.olcu)} uzadı`
    case 'tekrar': return x.olcu > 1 ? `${x.olcu} kez tekrar` : 'Tekrar'
    case 'farkli': return x.duyulan ? `“${x.duyulan}” diye duyuldu` : 'Farklı duyuldu'
    case 'atlama': return x.olcu > 1 ? `${x.olcu} kelime atlandı` : 'Bu kelime atlandı'
    case 'ekleme': return x.duyulan ? `Burada “${x.duyulan}” diye fazladan bir söz duyuldu` : 'Burada fazladan bir söz duyuldu'
    case 'elle': return 'Bunu sen işaretledin'
  }
}
/** Ölçümün emin olamadığı tek bir yer. */
function Soru({ s, x, kel, sira, toplam, dinle, caliyor, cevap, gec }: { s: Sesli; x: Isaret; kel: ReturnType<typeof kelimelere>; sira: number; toplam: number; dinle?: () => void; caliyor: boolean; cevap: (evet: boolean) => void; gec: () => void }) {
  const a = kel[Math.max(0, x.k - 3)].bas, b = kel[Math.min(kel.length - 1, x.k + 3)].son, w = kel[x.k]
  return (
    <section className="kart soru-kart" aria-label="Emin olunamayan yer">
      <div className="sira ara"><b>Burada takıldın mı?</b><span className="soluk">{toplam > 1 ? `${sira} / ${toplam}` : ''}</span></div>
      <p className="serif" lang="tr">{a > 0 && '… '}{s.metin.slice(a, w.bas)}<mark className="soru">{s.metin.slice(w.bas, w.son)}</mark>{s.metin.slice(w.son, b)}{b < s.metin.length && ' …'}</p>
      {dinle && <button className="dugme ince" onClick={dinle}>{caliyor ? <><Pause size={19} /> Durdur</> : <><Volume2 size={19} /> Burayı dinle</>}</button>}
      <div className="ikili"><button className="dugme ince" onClick={() => cevap(false)}>Hayır</button><button className="dugme" onClick={() => cevap(true)}>Evet</button></div>
      <button className="baglanti" onClick={gec}>Geç</button>
      <p className="soluk">Ölçüm burada emin olamadı. Cevaplamadıkların sayılmaz. Cevapların ölçümü zamanla senin sesine göre ayarlar.</p>
    </section>
  )
}
const TUR_AD: [Isaret['tur'], string][] = [['durma', 'uzun durma'], ['uzatma', 'ses uzatma'], ['tekrar', 'tekrar'], ['elle', 'senin eklediğin'], ['farkli', 'farklı okuma'], ['atlama', 'atlama'], ['ekleme', 'fazladan söz']]

export function SesliSonuc({ id }: { id: string }) {
  const hepsi = useSesli(), s = hepsi?.find((x) => x.id === id)
  if (!hepsi) return <main className="sayfa" />
  if (!s) return <main className="sayfa"><Baslik ad="Kayıt bulunamadı" geriYol="/sesli" /></main>
  return <Sonuc s={s} hepsi={hepsi} />
}
function Sonuc({ s, hepsi }: { s: Sesli; hepsi: Sesli[] }) {
  const { sor, soyle } = usePencere(), deneme = s.kitap_id === null
  const [yeni] = useState(() => !!bekleyenSes(s.id)), [sakli, setSakli] = useState<boolean>(), [secili, setSecili] = useState<number | null>(null)
  const yazi = useRef<HTMLDivElement>(null), okunan = useRef<Element | null>(null)
  const kel = useMemo(() => kelimelere(s.metin), [s.metin])
  // Çalarken okunan kelimenin altı çizilir; ekranın tamamı yeniden çizilmesin diye doğrudan işaretlenir.
  const anda = (sn: number | null) => {
    let k = -1
    if (sn !== null) s.anlar.forEach((z, i) => { if (z !== null && z <= sn + 0.05) k = i })
    const e = k < 0 ? null : (yazi.current?.querySelector(`[data-k="${k}"]`) ?? null)
    if (e === okunan.current) return
    okunan.current?.removeAttribute('data-okunan'); e?.setAttribute('data-okunan', ''); okunan.current = e
  }
  const o = useOynatici(s.id, s.sure, anda)
  useEffect(() => { void vt.sesKayitlari.get(s.id).then((k) => setSakli(!!k)); return () => { if (bekleyenSes(s.id)) bekleyenYaz(null) } }, [s.id])
  const sakla = async (v: boolean) => {
    const b = bekleyenSes(s.id) ?? (await vt.sesKayitlari.get(s.id))
    if (!b) return
    if (v) { try { await vt.sesKayitlari.put({ id: b.id, veri: b.veri, sure: b.sure }) } catch { return soyle('Cihazda yer kalmamış') } } else { bekleyenYaz({ id: b.id, veri: b.veri, sure: b.sure }); await vt.sesKayitlari.delete(s.id) }
    setSakli(v); soyle(v ? 'Kayıt saklandı' : 'Kayıt bu ekrandan çıkınca silinecek')
  }
  const isaretle = new Map(s.isaret.map((x) => [x.k, x]))
  // Atlanan yerde atlanan kelimelerin hepsi boyanır.
  const atlanan = new Map<number, number>()
  for (const x of s.isaret) if (x.tur === 'atlama') for (let k = x.k, t = 0; k < kel.length && t < x.olcu; k++) { t += kel[k].okunus.length; atlanan.set(k, x.k) }
  const yaz = (isaret: Isaret[], silinen = s.silinen, cevap: Cevap[] = [], geri?: number) => vt.sesli.update(s.id, { isaret, silinen, cevap: [...(s.cevap ?? []).filter((c) => c.k !== geri), ...cevap] })
  const say = (n: Isaret['tur']) => s.isaret.filter((x) => x.tur === n && !x.soru).length
  // Ölçümün emin olamadığı yerler tek tek sorulur; cevapsız kalan hiçbir sayıya girmez.
  const sorular = s.isaret.filter((x) => x.soru), [gecilen, setGecilen] = useState<ReadonlySet<number>>(new Set())
  const soru = sorular.find((x) => !gecilen.has(x.k))
  const cevapVer = (x: Isaret, evet: boolean) => {
    o.durdur()
    const { soru: _, ...kalan } = x
    void yaz(evet ? s.isaret.map((q) => (q === x ? { ...kalan, onay: true as const } : q)) : s.isaret.filter((q) => q !== x), s.silinen, cevapla(x, evet))
  }
  const dinle = (x: Isaret) => (o.caliyor ? o.durdur() : void o.cal(x.t0 - 0.9, x.t1 + 1.1))
  const dk = s.okuma / 60, hiz = Math.round(s.kelime / dk), takilma = takilmaSay(s), yanlis = yanlisSay(s)
  const once = deneme ? null : ortalama(sonGunler(sayilan(hepsi).filter((x) => x.id !== s.id && x.zaman < s.zaman), s.tarih, 28))
  const parcalar = useMemo(() => {
    const r: { bas: number; son: number; k: [number, number] }[] = []
    let bas = 0, i = 0
    for (const p of s.metin.split('\n')) { const a = i; while (i < kel.length && kel[i].bas < bas + p.length) i++; r.push({ bas, son: bas + p.length, k: [a, i] }); bas += p.length + 1 }
    return r
  }, [s.metin, kel])
  const sec = secili === null ? undefined : (isaretle.get(secili) ?? isaretle.get(atlanan.get(secili) ?? -1))
  const an = sec ? [sec.t0 - 0.6, sec.t1 + 0.9] : secili !== null && s.anlar[secili] != null ? [s.anlar[secili]! - 0.3, Infinity] : null
  const bulunan = s.isaret.filter((x) => x.tur !== 'elle' && !x.soru).length, eklenen = say('elle')
  return (
    <main className="sayfa">
      <Baslik ad={yeni ? 'Okuma bitti' : deneme ? 'Deneme' : 'Sesli okuma'} alt={`${s.ad} · ${sureOkuma(s.okuma)}${yeni ? '' : ' · ' + yakinGun(s.tarih)}`} kapat={yeni} geriYol="/sesli" />
      <div className="kart uclu" style={{ padding: '14px 6px' }}>
        <div><b>{hiz}</b><span>kelime / dk</span></div><div><b>{takilma}</b><span>takılma</span></div><div><b>{yanlis}</b><span>farklı okuma</span></div>
      </div>
      {deneme ? <div className="kart krem"><b>Deneme sonucu</b><p style={{ marginTop: 4 }}>{bulunan + eklenen + s.silinen === 0 ? 'Uygulama hiç yer işaretlemedi. Takıldığın bir yer olduysa kelimesine dokunup ekle.' : <>Uygulama {eklenen ? <>takıldığın <b>{bulunan + eklenen}</b> yerin <b>{bulunan}</b> tanesini buldu</> : <><b>{bulunan + s.silinen}</b> yer işaretledi</>}{s.silinen ? <>, <b>{s.silinen}</b> yeri yanlış işaretledi</> : ''}.</>}</p><p className="soluk" style={{ marginTop: 6 }}>Yanlış işaretlenen ya da atlanan yerlere dokunup düzeltince bu cümle de değişir. Deneme, istatistiğe girmez.</p></div>
        : <div className="kart krem sira"><ChartLine size={22} style={{ flex: 'none' }} /><span>Dakikada <b>{ondalik(takilma / dk)}</b> takılma<br /><span className="soluk">{once ? `Son 4 haftadaki ortalaman ${ondalik(once.takilma)}` : 'Birkaç okuma sonra kendi ortalamanla karşılaştırılır'}</span></span></div>}
      {(s.fark < 18 || s.taranmis) && <div className="kart sira"><TriangleAlert size={20} style={{ flex: 'none', color: 'var(--kahve)' }} /><span className="soluk">{s.fark < 18 ? 'Ortam gürültülüydü ya da sesin mikrofona az geldi. Bu sonuç her zamankinden daha az kesin.' : 'Bu metin taranmış sayfadan okundu. Yazısı hatalı çıkan kelimeler farklı okumuşsun gibi görünebilir.'}</span></div>}
      {soru ? <Soru key={soru.k} s={s} x={soru} kel={kel} sira={sorular.indexOf(soru) + 1} toplam={sorular.length} dinle={o.var_ ? () => dinle(soru) : undefined} caliyor={o.caliyor} cevap={(e) => cevapVer(soru, e)} gec={() => { o.durdur(); setGecilen(new Set([...gecilen, soru.k])) }} />
        : sorular.length > 0 && <div className="kart sira"><CircleHelp size={20} style={{ flex: 'none', color: 'var(--kahve)' }} /><span className="esnek soluk">{sorular.length} yerin cevabı yok, sayılara girmedi</span><button className="baglanti" onClick={() => setGecilen(new Set())}>Cevapla</button></div>}
      <h3>Okuduğun yer</h3>
      {s.isaret.length > 0 && <div className="cipler">{TUR_AD.filter(([t]) => say(t)).map(([t, ad]) => <span key={t} className={'cip ' + (YANLIS.has(t) ? 'yanlis' : '')}>{say(t)} {ad}</span>)}</div>}
      <div className="kart sesli-yazi" ref={yazi} lang="tr" onClick={(e) => { const k = (e.target as HTMLElement).closest<HTMLElement>('[data-k]')?.dataset.k; if (k !== undefined) setSecili(Number(k)) }}>
        {parcalar.map((p) => {
          const r: ReactNode[] = []
          let son = p.bas
          for (let k = p.k[0]; k < p.k[1]; k++) {
            const w = kel[k], x = isaretle.get(k) ?? (atlanan.has(k) ? isaretle.get(atlanan.get(k)!) : undefined), yz = s.metin.slice(w.bas, w.son)
            r.push(s.metin.slice(son, w.bas), x ? <mark key={k} data-k={k} role="button" tabIndex={0} aria-label={`${yz}: ${x.soru ? 'Burada takıldın mı?' : isaretYaz(x)}`} className={x.soru ? 'soru' : YANLIS.has(x.tur) ? 'yanlis' : undefined} onKeyDown={(e) => { if (e.key === 'Enter') setSecili(k) }}>{yz}</mark> : <span key={k} data-k={k}>{yz}</span>)
            son = w.son
          }
          return <p key={p.bas}>{r}{s.metin.slice(son, p.son)}</p>
        })}
      </div>
      <p className="soluk" style={{ margin: '-4px 4px 14px' }}>Ölçüm her yeri bulamaz, bazen de yanlış işaretler. Kelimeye dokunup {o.var_ ? 'dinleyebilir ya da ' : ''}düzeltebilirsin.</p>
      {(o.var_ || sakli) && <div className="kart liste">
        <button className="satir" onClick={() => (o.caliyor ? o.durdur() : void o.cal(o.sn >= s.sure - 0.3 ? 0 : o.sn))}>{o.caliyor ? <Pause size={20} /> : <Play size={20} />}<span className="esnek">{o.caliyor ? 'Duraklat' : 'Kaydı dinle'}</span><span className="soluk" style={{ fontVariantNumeric: 'tabular-nums' }}>{o.sn > 0.3 ? saatYaz(Math.floor(o.sn)) + ' / ' : ''}{saatYaz(Math.round(s.sure))}</span></button>
        <div className="satir"><span className="esnek">Kaydı sakla<br /><span className="soluk">Kapalıysa bu ekrandan çıkınca silinir</span></span><Anahtar ad="Kaydı sakla" acik={!!sakli} degis={sakla} /></div>
      </div>}
      {yeni && <button className="dugme" onClick={() => geri('/sesli')}>Tamam</button>}
      <button className="baglanti kirmizi sira" style={{ margin: '10px auto 0', gap: 7 }} onClick={async () => {
        if (!(await sor({ baslik: 'Bu sonuç silinsin mi?', metin: 'İstatistikten de çıkar. Okuma süren silinmez.', evet: 'Sil', tehlikeli: true }))) return
        o.durdur(); geri('/sesli'); await vt.sesKayitlari.delete(s.id); await vt.sesli.delete(s.id); soyle('Sonuç silindi')
      }}><Trash2 size={18} /> Sonucu sil</button>
      {s.bilgi && <p className="soluk ayrinti orta">Ayrıntı: {s.bilgi}</p>}
      <Yaprak ad="İşaret" acik={secili !== null} kapat={() => { o.durdur(); setSecili(null) }} baslik={secili !== null && kel[secili] ? s.metin.slice(kel[secili].bas, kel[secili].son) : ''}>
        <p className="soluk" style={{ marginBottom: 14, fontSize: 15.5 }}>{sec ? (sec.soru ? 'Ölçüm burada emin olamadı. Takıldın mı?' : isaretYaz(sec)) : 'İşaret yok'}</p>
        {o.var_ && an && <button className="dugme ince" style={{ marginBottom: 11 }} onClick={() => (o.caliyor ? o.durdur() : void o.cal(an[0], an[1]))}>{o.caliyor ? <><Pause size={19} /> Durdur</> : <><Volume2 size={19} /> {sec ? 'Burayı dinle' : 'Buradan dinle'}</>}</button>}
        {sec?.soru ? <div className="ikili"><button className="dugme ince" onClick={() => { cevapVer(sec, false); setSecili(null) }}>Hayır</button><button className="dugme" onClick={() => { cevapVer(sec, true); setSecili(null) }}>Evet, takıldım</button></div>
          : sec ? <button className="dugme" onClick={() => { void yaz(s.isaret.filter((x) => x !== sec), sec.tur === 'elle' ? s.silinen : s.silinen + 1, cevapla(sec, false), sec.k); o.durdur(); setSecili(null) }}>{sec.tur === 'elle' ? 'İşareti kaldır' : YANLIS.has(sec.tur) ? 'Doğru okudum, işareti kaldır' : 'Burada takılmadım'}</button>
          : <button className="dugme" onClick={() => { const t = s.anlar[secili!] ?? 0; void yaz([...s.isaret, { tur: 'elle' as const, k: secili!, t0: t, t1: t + 0.5, olcu: 1 }].sort((x, y) => x.k - y.k), s.silinen, kacan(s, secili!)); o.durdur(); setSecili(null) }}>Burada takıldım</button>}
      </Yaprak>
    </main>
  )
}
/** Kısa okumalarda saniye de yazılır. */
const sureOkuma = (sn: number) => { const t = Math.round(sn), d = Math.floor(t / 60); return [d ? `${d} dk` : '', t % 60 ? `${t % 60} sn` : ''].filter(Boolean).join(' ') }

const kisaSure = (sn: number) => (sn > 0 && sn < 60 ? `${Math.round(sn)} sn` : sureYaz(sn))

/** İstatistik ekranının altındaki kart. */
export function SesliKart() {
  const acik = useSesliAcik(), l = useSesli()
  if (!l || (!acik && !l.length)) return null
  const h = sayilan(l).filter((s) => pazar(s.tarih) === pazar(gunu()))
  return (
    <button className="kart sira" onClick={() => git('/sesli')}><span className="simge-kutu"><Mic size={22} /></span>
      <span className="esnek"><b>Sesli okuma</b><br /><span className="soluk">{h.length ? `Bu hafta ${h.length} okuma, ${kisaSure(h.reduce((t, s) => t + s.okuma, 0))}` : 'Bu hafta okuma yok'}</span><br /><span className="soluk sira" style={{ gap: 5 }}><Lock size={13} /> Sadece sen görürsün</span></span><ChevronRight size={19} /></button>
  )
}
export function SesliIstatistik() {
  const hepsi = useSesli(), acik = useSesliAcik()
  const [sakli, setSakli] = useState<Set<string>>(), [tum, setTum] = useState(false)
  useEffect(() => { void vt.sesKayitlari.toCollection().primaryKeys().then((k) => setSakli(new Set(k))) }, [hepsi])
  const son28 = useMemo(() => sikKelimeler(sonGunler(sayilan(hepsi ?? []), gunu(), 28)), [hepsi])
  if (!hepsi) return <main className="sayfa" />
  const l = sayilan(hepsi), bu = l.filter((s) => pazar(s.tarih) === pazar(gunu())), h = haftalik(l), o = ortalama(sonGunler(l, gunu(), 28))
  const enCok = Math.max(1, ...h.map((x) => x.takilma)), ters = [...l].reverse(), kayitli = [...hepsi].reverse().filter((s) => sakli?.has(s.id))
  const satir = (s: Sesli, I: typeof Play) => <button key={s.id} className="satir" onClick={() => git('/sesli/' + s.id)}><I size={20} /><span className="esnek">{yakinGun(s.tarih)} · {s.ad}</span><span className="soluk">{I === Play ? saatYaz(Math.round(s.sure)) : `${ondalik(takilmaSay(s) / (s.okuma / 60))} / dk`}</span></button>
  return (
    <main className="sayfa">
      <Baslik ad="Sesli okuma" geriYol="/istatistik" />
      {!l.length && <Bos simge={<Mic size={40} strokeWidth={1.5} />} baslik="Henüz sesli okuma yok">{acik ? 'Uygulamadaki bir kitabı açıp mikrofona dokununca başlar.' : 'Ayarlar’dan sesli okumayı açınca kullanabilirsin.'}</Bos>}
      {l.length > 0 && <>
        <div className="kart"><b>Dakikada takılma</b><br /><span className="soluk">Haftalık ortalama</span>
          <div className="sutunlar" style={{ minHeight: 120 }}>{h.map((x) => <div key={x.id} aria-label={`${kisaTarih(x.id)} haftası: ${ondalik(x.takilma)}`}><b>{ondalik(x.takilma)}</b><i style={{ height: Math.max(3, (x.takilma / enCok) * 74) }} /><span>{kisaTarih(x.id)}</span></div>)}</div>
          {h.length < 2 && <p className="soluk" style={{ marginTop: 8 }}>Haftalar geçtikçe yanına yenileri eklenir.</p>}</div>
        <div className="kart uclu" style={{ padding: '13px 6px' }}>
          <div><b>{o ? Math.round(o.hiz) : '–'}</b><span>kelime / dk</span></div><div><b>{kisaSure(bu.reduce((t, s) => t + s.okuma, 0))}</b><span>bu hafta</span></div><div><b>{bu.length}</b><span>okuma</span></div></div>
        <div className="kart"><b>Sık tekrar eden kelimeler</b>{son28.length ? <div className="cipler" style={{ margin: '11px 0 0' }}>{son28.map((x) => <span key={x.ad} className="cip">{x.ad} · {x.n}</span>)}</div> : <p className="soluk" style={{ marginTop: 4 }}>Son 4 haftada aynı kelimede en az 3 kez takılırsan burada görünür.</p>}</div>
        <h3>Okumaların</h3>
        <div className="kart liste">{(tum ? ters : ters.slice(0, 5)).map((s) => satir(s, ChartLine))}{ters.length > 5 && !tum && <button className="baglanti satir" style={{ justifyContent: 'center' }} onClick={() => setTum(true)}>Hepsini göster ({ters.length})</button>}</div>
      </>}
      {kayitli.length > 0 && <><h3>Sakladığın kayıtlar</h3><div className="kart liste">{kayitli.map((s) => satir(s, Play))}</div></>}
      {acik && <button className={l.length ? 'baglanti' : 'dugme'} style={{ width: '100%' }} onClick={() => git('/sesli/deneme')}>Deneme okuması yap</button>}
    </main>
  )
}

/** Denemede okunan yazı (bu uygulama için yazıldı). */
export const DENEME_YAZISI = [
  'Sabah erkenden pencereyi açtım. Serin bir rüzgâr perdeyi hafifçe kaldırdı, masanın üstündeki kâğıtlar yere dağıldı.',
  'Kâğıtları toplarken dün akşam yarım bıraktığım kitabı gördüm. Kaldığım sayfanın arasına kuru bir çınar yaprağı koymuşum. Yaprağı yavaşça kenara çekip okumaya başladım.',
  'Kitaptaki çocuk, dedesinin eski sandığında küçük bir pusula buluyordu. Pusulanın iğnesi hep aynı yönü gösteriyor, ama o yönde ne bir köy ne de bir yol görünüyordu. Çocuk yine de çantasını hazırladı, kapıyı sessizce kapattı ve tepelere doğru yürüdü.',
  'Tam o sırada mutfaktan çaydanlığın sesi geldi. Kitabı kapatmak istemedim, bir sayfa daha okudum. Sonra bir sayfa daha. Çay çoktan soğumuştu, ama ben hâlâ o tepelerde pusulanın gösterdiği yere doğru yürüyordum.',
]
export function SesliDeneme() {
  const [istek, setIstek] = useState(0), [kayitta, setKayitta] = useState(false), kay = useRef<HTMLDivElement>(null), { sor } = usePencere()
  useEkranAcik(kayitta)
  const bolge: SesliBolge = { ad: 'Deneme', kitap_id: null, basladi: () => kay.current?.scrollTo({ top: 0 }), metin: async () => DENEME_YAZISI.join('\n') }
  const cik = async () => { if (!kayitta || (await sor({ baslik: 'Denemeden çıkılsın mı?', metin: 'Ses kaydı silinir, sonucu çıkmaz.', evet: 'Çık', tehlikeli: true }))) geri('/ayarlar') }
  return (
    <main className="okur" style={{ background: 'var(--zemin)' }}>
      <header className="okur-ust"><div className="sira"><button className="yuvar" aria-label="Geri" onClick={cik}><ChevronLeft size={23} /></button><b className="tek-satir">Sesli okuma denemesi</b><span className="yuvar" /></div></header>
      <div ref={kay} className="okur-kay kayar" tabIndex={0} aria-label="Okunacak yazı">
        {!kayitta && <div className="kart krem" style={{ margin: '4px 0 18px' }}><p>Bu yazıyı kendi hızında, sesli oku. Takılsan da okumayı sürdür. Bitince uygulamanın işaretlediği yerlere bak, yanlış olanı dokunup düzelt.</p></div>}
        <article className="okur-metin" lang="tr">{DENEME_YAZISI.map((p) => <p key={p}>{p}</p>)}</article>
      </div>
      {!kayitta && <footer className="okur-alt" style={{ paddingTop: 10 }}><div><button className="dugme" onClick={() => setIstek((n) => n + 1)}><Mic size={19} /> Başla</button></div></footer>}
      <SesliPanel istek={istek} bolge={bolge} durum={setKayitta} />
    </main>
  )
}
