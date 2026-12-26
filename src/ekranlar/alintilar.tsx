import { Camera, Pencil, Plus, Quote, Search, Star, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { sade } from '../core/kurallar'
import { tarihYaz, gunu } from '../core/tarih'
import type { Alinti } from '../core/turler'
import { Alan, Baslik, Bos, SayiKutu, usePencere } from '../ortak'
import { kaydet, kimlik, sil, useAlintilar, useKitaplar, vt } from '../veri/db'
import { fotoSil, useFoto } from '../veri/foto'
import { geri, git } from '../yol'
import { okunanlar } from './anasayfa'
import { FotoSec } from './kitaplar'

const Foto = ({ id, liste }: { id: string; liste?: boolean }) => {
  const u = useFoto(id)
  if (u === null) return <p className="soluk kart orta">Fotoğraf şu an yüklenemiyor.</p>
  return u ? <img className={'alinti-foto' + (liste ? ' liste-foto' : '')} src={u} alt="Sayfanın fotoğrafı" loading="lazy" /> : <div className="alinti-foto" style={{ height: 140 }} />
}
const yildizla = (a: Alinti) => kaydet(vt.alintilar, a.id, { yildiz: !a.yildiz })
const YildizDugme = ({ a }: { a: Alinti }) => <button aria-label={a.yildiz ? 'Yıldızı kaldır' : 'Yıldızla'} aria-pressed={a.yildiz} style={{ color: 'var(--kahve)', width: 44, height: 44, margin: '-8px -10px -10px 0' }} onClick={() => yildizla(a)}><Star size={20} fill={a.yildiz ? 'currentColor' : 'none'} /></button>
export function AlintiKarti({ a, kitap }: { a: Alinti; kitap?: string }) {
  return (
    <div className="kart">
      <button style={{ display: 'block', width: '100%', textAlign: 'left' }} onClick={() => git('/alinti/' + a.id)}>
        {a.foto && <Foto id={a.foto} liste />}
        {a.metin && <p className="alinti-metin">“{a.metin}”</p>}
        {a.not && <p style={{ marginBottom: 10 }}>{a.not}</p>}
      </button>
      <div className="sira ara"><span className="soluk">{[kitap, a.sayfa && `s. ${a.sayfa}`].filter(Boolean).join(' · ')}</span><YildizDugme a={a} /></div>
    </div>
  )
}
let sonArama = ''
export function Alintilar() {
  const alintilar = useAlintilar(), kitaplar = useKitaplar()
  const [ara, setAra] = useState(sonArama), [yildizli, setYildizli] = useState(false)
  if (!alintilar || !kitaplar) return <main className="sayfa" />
  const ad = new Map(kitaplar.map((k) => [k.id, k])), q = sade(ara.trim())
  const liste = alintilar.filter((a) => (!yildizli || a.yildiz) && (!q || sade([a.metin, a.not, ad.get(a.kitap_id)?.ad, ad.get(a.kitap_id)?.yazar].join(' ')).includes(q))).sort((a, b) => b.eklendi - a.eklendi)
  return (
    <main className="sayfa">
      <Baslik ad="Alıntılar" sag={<button className="yuvar dolu" aria-label="Alıntı ekle" onClick={() => git('/alinti-ekle')}><Plus size={23} /></button>} />
      {alintilar.length > 0 && <div className="sira" style={{ alignItems: 'flex-start', gap: 9 }}>
        <div className="ara-kutu esnek"><Search size={19} /><input type="search" value={ara} placeholder="Alıntılarda ara" aria-label="Alıntılarda ara" onChange={(e) => { sonArama = e.target.value; setAra(e.target.value) }} /></div>
        <button className="yuvar" style={{ width: 50, height: 50, borderRadius: 13, color: 'var(--kahve)' }} aria-label="Sadece yıldızlılar" aria-pressed={yildizli} onClick={() => setYildizli(!yildizli)}><Star size={20} fill={yildizli ? 'currentColor' : 'none'} /></button>
      </div>}
      {!alintilar.length ? <Bos simge={<Quote size={42} strokeWidth={1.5} />} baslik="Henüz alıntı yok">Beğendiğin cümleyi yazabilir ya da sayfanın fotoğrafını çekebilirsin.</Bos>
        : !liste.length && <Bos simge={<Search size={38} strokeWidth={1.5} />} baslik="Sonuç yok" />}
      {liste.map((a) => <AlintiKarti key={a.id} a={a} kitap={ad.get(a.kitap_id)?.ad} />)}
    </main>
  )
}
export function AlintiSayfa({ id }: { id: string }) {
  const a = useAlintilar()?.find((x) => x.id === id), k = useKitaplar()?.find((x) => x.id === a?.kitap_id)
  const { sor, soyle } = usePencere()
  if (!a) return <main className="sayfa"><Baslik ad="Alıntı" geriYol="/alintilar" /></main>
  return (
    <main className="sayfa">
      <Baslik ad="Alıntı" geriYol="/alintilar" sag={<button className="yuvar" aria-label="Düzenle" onClick={() => git(`/alinti/${id}/duzenle`)}><Pencil size={19} /></button>} />
      <div className="kart">
        {a.foto && <Foto id={a.foto} />}
        {a.metin && <p className="alinti-metin" style={{ fontSize: 20 }}>“{a.metin}”</p>}
        {a.not && <p style={{ marginBottom: 12, whiteSpace: 'pre-wrap' }}>{a.not}</p>}
        <div className="sira ara"><span className="soluk">{[k?.ad, a.sayfa && `s. ${a.sayfa}`].filter(Boolean).join(' · ')}<br />{tarihYaz(gunu(a.eklendi))}</span><YildizDugme a={a} /></div>
      </div>
      <button className="baglanti kirmizi sira" style={{ margin: '10px auto', gap: 7 }} onClick={async () => {
        if (!(await sor({ baslik: 'Alıntı silinsin mi?', evet: 'Sil', tehlikeli: true }))) return
        await fotoSil(a.foto); await sil(vt.alintilar, id); soyle('Alıntı silindi'); geri('/alintilar')
      }}><Trash2 size={18} /> Alıntıyı sil</button>
    </main>
  )
}
export function AlintiForm({ id, kitapId, sayfa }: { id?: string; kitapId?: string | null; sayfa?: string | null }) {
  const alintilar = useAlintilar(), kitaplar = useKitaplar(), eski = alintilar?.find((a) => a.id === id)
  if (!alintilar || !kitaplar) return <main className="sayfa" />
  if (!kitaplar.length) return <main className="sayfa"><Baslik ad="Alıntı ekle" kapat geriYol="/alintilar" /><Bos simge={<Quote size={42} strokeWidth={1.5} />} baslik="Önce bir kitap ekle">Alıntılar kitaba bağlı kaydedilir.</Bos><button className="dugme" onClick={() => git('/kitap-ekle', true)}>Kitap ekle</button></main>
  return <Form eski={eski} ilkKitap={eski?.kitap_id ?? kitapId ?? okunanlar(kitaplar, [])[0]?.id ?? kitaplar[0].id} ilkSayfa={sayfa ? Number(sayfa) : null} />
}
function Form({ eski, ilkKitap, ilkSayfa }: { eski?: Alinti; ilkKitap: string; ilkSayfa: number | null }) {
  const kitaplar = useKitaplar() ?? []
  const [kitap, setKitap] = useState(ilkKitap), [metin, setMetin] = useState(eski?.metin ?? ''), [not, setNot] = useState(eski?.not ?? '')
  const [sayfa, setSayfa] = useState(eski ? eski.sayfa : ilkSayfa), [foto, setFoto] = useState(eski?.foto ?? null), [hata, setHata] = useState(''), [mesgul, setMesgul] = useState(false)
  const { soyle } = usePencere()
  return (
    <main className="sayfa">
      <Baslik ad={eski ? 'Alıntıyı düzenle' : 'Alıntı ekle'} kapat geriYol="/alintilar" />
      <form noValidate onSubmit={async (e) => {
        e.preventDefault()
        if (mesgul) return
        if (!metin.trim() && !foto) return setHata('Cümleyi yaz ya da fotoğraf ekle.')
        setMesgul(true)
        await kaydet(vt.alintilar, eski?.id ?? kimlik(), { kitap_id: kitap, metin: metin.trim(), not: not.trim(), sayfa, foto, yildiz: eski?.yildiz ?? false, eklendi: eski?.eklendi ?? Date.now() })
        if (eski && eski.foto !== foto) await fotoSil(eski.foto)
        soyle('Alıntı kaydedildi'); geri('/alintilar')
      }}>
        {foto ? <div style={{ position: 'relative' }}><Foto id={foto} /><button type="button" className="yuvar" style={{ position: 'absolute', top: 10, right: 10 }} aria-label="Fotoğrafı kaldır" onClick={() => setFoto(null)}><X size={20} /></button></div>
          : <span className="dugme ince foto-dugme" style={{ marginBottom: 14 }}><Camera size={19} /> Sayfanın fotoğrafını ekle<FotoSec ad="Sayfanın fotoğrafını ekle" secildi={(f) => { setFoto(f); setHata('') }} /></span>}
        <Alan ad="Cümle"><textarea value={metin} maxLength={3000} onChange={(e) => setMetin(e.target.value)} /></Alan>
        <Alan ad="Notun (isteğe bağlı)"><input value={not} maxLength={500} onChange={(e) => setNot(e.target.value)} /></Alan>
        <div className="ikili">
          <Alan ad="Kitap"><select value={kitap} onChange={(e) => setKitap(e.target.value)}>{kitaplar.map((k) => <option key={k.id} value={k.id}>{k.ad}</option>)}</select></Alan>
          <Alan ad="Sayfa"><SayiKutu deger={sayfa} yaz={setSayfa} /></Alan>
        </div>
        {hata && <p className="hata" role="alert">{hata}</p>}
        <button className="dugme" disabled={mesgul}>Kaydet</button>
      </form>
    </main>
  )
}
