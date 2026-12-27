// Kitap ekleme yolları: dosyadan, hazır kitaplardan ya da elindeki basılı kitap.
import { BookMarked, BookOpen, Check, ChevronRight, Download, FileUp, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { sade } from '../core/kurallar'
import type { Kitap } from '../core/turler'
import { Baslik, Bos, Kapak, KAPAK_RENKLERI, usePencere, Yaprak } from '../ortak'
import type { AcilanDosya, HazirKitap } from '../okuyucu/dosya'
import HAZIR from '../okuyucu/hazirliste.json'
import { useKitaplar } from '../veri/db'
import { git } from '../yol'
import { Form } from './kitaplar'

let bekleyen: AcilanDosya | null = null
/** Dosya seçtiren düğme. kitap verilirse dosya o kitaba bağlanır, verilmezse yeni kitap formu açılır. */
export function DosyaSec({ kitap, className, children, secildi }: { kitap?: Kitap; className: string; children: ReactNode; secildi?: () => void }) {
  const [mesgul, setMesgul] = useState(false)
  const { sor, soyle } = usePencere()
  return (
    <label className={className} style={{ position: 'relative', cursor: 'pointer' }} aria-busy={mesgul}>{mesgul ? <><i className="donen" /><span className="esnek" style={{ flex: className.includes('dugme') ? 'none' : undefined }}>Kitap açılıyor</span></> : children}
      <input type="file" className="gizli-dosya" accept=".epub,.pdf,.acsm,application/epub+zip,application/pdf" aria-label="Kitap dosyası seç" disabled={mesgul} onChange={async (e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (!f) return
        setMesgul(true)
        try {
          const D = await import('../okuyucu/dosya'), d = await D.dosyaAc(f)
          if (!kitap) { bekleyen = d; secildi?.(); git('/dosyadan'); return }
          if (d.tur === 'pdf' && d.sayfa !== kitap.sayfa && !(await sor({ baslik: 'Sayfa sayısı değişecek', metin: `Bu PDF ${d.sayfa} sayfa, kitapta ${kitap.sayfa} yazıyor. Kaldığın yer yeni sayfa sayısına göre taşınır.`, evet: 'Dosyayı ekle' }))) return
          await D.dosyaEkle(kitap, d); soyle('Dosya eklendi')
        } catch (x) { const m = (x as Error).name === 'QuotaExceededError' ? 'Cihazda yer kalmamış.' : (x as Error).message; await sor({ baslik: 'Dosya açılamadı', metin: m, evet: 'Tamam', hayir: '' }) } finally { setMesgul(false) }
      }} />
    </label>
  )
}
export function KitapEkleYaprak({ acik, kapat }: { acik: boolean; kapat: () => void }) {
  const satir = (I: typeof BookOpen, ad: string, alt: string) => <><span className="simge-kutu"><I size={21} /></span><span className="esnek"><b>{ad}</b><br /><span className="soluk">{alt}</span></span><ChevronRight size={18} /></>
  return (
    <Yaprak ad="Kitap ekle" baslik="Kitap ekle" acik={acik} kapat={kapat}>
      <div className="kart liste" style={{ marginBottom: 0 }}>
        <DosyaSec className="satir" secildi={kapat}>{satir(FileUp, 'Dosyadan', 'Kendi EPUB ya da PDF dosyan')}</DosyaSec>
        <button className="satir" onClick={() => { kapat(); git('/hazir') }}>{satir(BookOpen, 'Hazır kitaplar', 'Telifi bitmiş, ücretsiz')}</button>
        <button className="satir" onClick={() => { kapat(); git('/kitap-ekle') }}>{satir(BookMarked, 'Elimdeki basılı kitap', 'Şimdiki gibi, bilgilerini yazarsın')}</button>
      </div>
    </Yaprak>
  )
}
export function Dosyadan() {
  const kitaplar = useKitaplar(), [d] = useState(() => bekleyen)
  if (!kitaplar) return <main className="sayfa" />
  if (!d) return <main className="sayfa"><Baslik ad="Dosyadan ekle" kapat geriYol="/kitaplik" /><DosyaSec className="dugme"><FileUp size={19} /> Dosya seç</DosyaSec></main>
  return <Form kitaplar={kitaplar} dosya={d} bitti={() => { bekleyen = null }} />
}

let sonArama = ''
export function HazirKitaplar() {
  const kitaplar = useKitaplar(), [ara, setAra] = useState(sonArama), [inen, setInen] = useState<Set<string>>(new Set())
  const { soyle } = usePencere()
  if (!kitaplar) return <main className="sayfa" />
  const var_ = new Map(kitaplar.filter((k) => k.hazir).map((k) => [k.hazir, k.id])), q = sade(ara.trim())
  const l = (HAZIR as HazirKitap[]).filter((h) => !q || sade(h.ad + ' ' + h.yazar).includes(q)), yazarlar = [...new Set(l.map((h) => h.yazar))]
  const ekle = async (h: HazirKitap, renk: string) => {
    if (inen.has(h.id)) return
    setInen((s) => new Set(s).add(h.id))
    try { await (await import('../okuyucu/dosya')).hazirEkle(h, renk); soyle(`${h.ad} kitaplığına eklendi`) } catch (e) { soyle((e as Error).message) } finally { setInen((s) => { const y = new Set(s); y.delete(h.id); return y }) }
  }
  return (
    <main className="sayfa">
      <Baslik ad="Hazır kitaplar" geriYol="/kitaplik" />
      <div className="ara-kutu"><Search size={19} /><input type="search" value={ara} placeholder="Kitap ya da yazar ara" aria-label="Kitap ya da yazar ara" onChange={(e) => { sonArama = e.target.value; setAra(e.target.value) }} /></div>
      {!l.length && <Bos simge={<Search size={38} strokeWidth={1.5} />} baslik="Sonuç yok">Kendi kitabını “Dosyadan” ekleyebilirsin.</Bos>}
      {yazarlar.map((y) => <section key={y}><p className="etiket" style={{ margin: '6px 0 9px' }}>{y.toLocaleUpperCase('tr')}</p>
        {l.filter((h) => h.yazar === y).map((h) => {
          const renk = KAPAK_RENKLERI[(HAZIR as HazirKitap[]).findIndex((x) => x.id === h.id) % KAPAK_RENKLERI.length], id = var_.get(h.id)
          return <button key={h.id} className="kart sira" style={{ gap: 14, padding: '10px 14px', marginBottom: 9 }} aria-label={`${h.ad}, ${id ? 'kitaplığında' : 'kitaplığa ekle'}`} onClick={() => (id ? git('/kitap/' + id) : void ekle(h, renk))}>
            <Kapak k={{ ad: h.ad, yazar: '', renk, foto: null }} en={42} />
            <span className="esnek"><b className="kitap-ad">{h.ad}</b><span className="soluk" style={{ display: 'block' }}>{h.tur} · {Math.max(1, Math.ceil(h.harf / 1500))} sayfa</span></span>
            {id ? <span className="cip icerik-gel"><Check size={14} /> Eklendi</span> : <span className="yuvar" style={{ width: 42, height: 42 }}>{inen.has(h.id) ? <i className="donen" /> : <Download size={18} />}</span>}
          </button>
        })}</section>)}
      <p className="soluk orta" style={{ marginTop: 14 }}>Yazarlarının ölümünden 70 yıldan uzun süre geçtiği için telifleri bitmiş kitaplar. Metinler Vikikaynak’tan (CC BY-SA).</p>
    </main>
  )
}
