import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { gunOzetleri, seri } from '../core/kurallar'
import { AYLAR, aydakiGun, gunu, haftaGunu, kisaTarih, sureYaz } from '../core/tarih'
import { Baslik } from '../ortak'
import { useAyar, useHaftalar, useKitaplar, useOkumalar } from '../veri/db'
import { git } from '../yol'
import { SesliKart } from './sesli'

export function Istatistik() {
  const okumalar = useOkumalar(), haftalar = useHaftalar(), kitaplar = useKitaplar(), ayar = useAyar()
  const bugun = gunu(), [ay, setAy] = useState(bugun.slice(0, 7))
  if (!okumalar || !haftalar || !kitaplar || !ayar) return <main className="sayfa" />
  const ozet = gunOzetleri(okumalar), [y, a] = ay.split('-').map(Number)
  const kaydir = (n: number) => setAy(new Date(Date.UTC(y, a - 1 + n, 1)).toISOString().slice(0, 7))
  const gunler = Array.from({ length: aydakiGun(y, a) }, (_, i) => `${ay}-${String(i + 1).padStart(2, '0')}`)
  const sn = (g: string) => ozet.get(g)?.toplam ?? 0
  // Renk tonu hedefe göre: boş, yarının altı, hedefin altı, hedef, hedefin 1,5 katı.
  const ton = (g: string) => { const o = sn(g) / (ayar.hedef_dk * 60); return o === 0 ? 0 : o < 0.5 ? 1 : o < 1 ? 2 : o < 1.5 ? 3 : 4 }
  const biten = kitaplar.filter((k) => k.durum === 'bitti' && k.bitis?.startsWith(ay)).length
  const buYil = kitaplar.filter((k) => k.durum === 'bitti' && k.bitis?.startsWith(bugun.slice(0, 4)))
  const puanli = haftalar.filter((h) => h.puan !== null).sort((x, z) => (x.id < z.id ? -1 : 1)).slice(-6)
  return (
    <main className="sayfa">
      <Baslik ad="İstatistik" />
      <div className="kart">
        <div className="sira ara" style={{ margin: '-6px -8px 8px' }}>
          <button aria-label="Önceki ay" style={{ width: 44, height: 44 }} onClick={() => kaydir(-1)}><ChevronLeft size={21} /></button>
          <b>{AYLAR[a - 1]} {y}</b>
          <button aria-label="Sonraki ay" style={{ width: 44, height: 44 }} disabled={ay >= bugun.slice(0, 7)} onClick={() => kaydir(1)}><ChevronRight size={21} /></button>
        </div>
        <div className="takvim">
          {['P', 'S', 'Ç', 'P', 'C', 'C', 'P'].map((g, i) => <span key={i} aria-hidden>{g}</span>)}
          {gunler.map((g, i) => <i key={g} aria-label={`${i + 1} ${AYLAR[a - 1]}: ${g > bugun ? 'gelecek' : sureYaz(sn(g))}`} className={(g > bugun ? 'gelecek' : 't' + ton(g)) + (g === bugun ? ' bugun' : '')} style={i ? undefined : { gridColumnStart: haftaGunu(g) + 1 }}>{i + 1}</i>)}
        </div>
        <div className="lejant">Az {[0, 1, 2, 3, 4].map((i) => <i key={i} className={'t' + i} />)} Çok</div>
      </div>
      <div className="kart uclu" style={{ padding: '13px 6px' }}>
        <div><b>{sureYaz(gunler.reduce((t, g) => t + sn(g), 0))}</b><span>bu ay okuma</span></div>
        <div><b>{gunler.filter((g) => sn(g) > 0).length}</b><span>okunan gün</span></div>
        <div><b>{biten}</b><span>biten kitap</span></div>
      </div>
      <div className="kart uclu" style={{ padding: '13px 6px' }}>
        <div><b>{seri(ozet, bugun, ayar.hedef_dk)}</b><span>günlük seri</span></div>
        <div><b>{buYil.length}</b><span>bu yıl biten</span></div>
        <div><b>{buYil.reduce((t, k) => t + k.sayfa, 0)}</b><span>bu yıl sayfa</span></div>
      </div>
      <div className="kart">
        <b>Haftalık puanların</b>
        {puanli.length ? <>
          <div className="sutunlar">{puanli.map((h) => <button key={h.id} aria-label={`${kisaTarih(h.id)} haftası: ${h.puan}`} onClick={() => git('/pazar/' + h.id)}><b>{h.puan}</b><i style={{ height: h.puan! * 7 }} /><span>{kisaTarih(h.id)}</span></button>)}</div>
          {puanli.at(-1)!.not && <p className="soluk" style={{ marginTop: 10 }}>{kisaTarih(puanli.at(-1)!.id)}: {puanli.at(-1)!.not}</p>}
        </> : <p className="soluk" style={{ marginTop: 5 }}>Henüz puan yok. Pazar günü nefes egzersizinden sonra sorulur.</p>}
      </div>
      <SesliKart />
    </main>
  )
}
