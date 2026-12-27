import { BookOpen, Check, ChevronDown, Copy, Flame, LogOut, Plus, Share, SlidersHorizontal, Target, UserPlus, UsersRound, Wind } from 'lucide-react'
import { useState } from 'react'
import { gunu, haftaGunu, sureYaz } from '../core/tarih'
import { Baslik, Bos, Cubuk, Kapak, Logo, Secim, UyeSimge, usePencere, Yaprak } from '../ortak'
import { bugunSn, canliSn, EN_COK_ODA, haftaSn, odaIslemi, odaSec, useOda, type Oda, type Uye } from '../veri/oda'
import { useOturum } from '../veri/supabase'
import { git } from '../yol'

const adi = (u: Uye, o: Oda) => (u.id === o.ben ? 'Sen' : u.ad)
const HARF = ['P', 'S', 'Ç', 'P', 'C', 'C', 'P'], KISA = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const ulasan = (o: Oda) => o.uyeler.filter((u) => bugunSn(u, o.alindi) >= u.hedef_dk * 60).length
let sonGorunum: 'bugun' | 'hafta' = 'bugun'

export function OdaSayfa() {
  const { oda, odalar, tek, hata } = useOda(30_000), oturum = useOturum()
  const [g, setG] = useState(sonGorunum), [liste, setListe] = useState(false)
  const { sor, soyle } = usePencere()
  if (!oda) return <main className="sayfa"><Baslik ad="Oda" geriYol="/" />{oda === null || oturum === null
    ? <><Bos simge={<UsersRound size={44} strokeWidth={1.5} />} baslik="Henüz odan yok" /><button className="dugme" onClick={() => git(oturum ? '/oda/katil' : '/giris', true)}>{oturum ? 'Oda kur ya da katıl' : 'Giriş yap'}</button></>
    : <p className="soluk">{hata ? 'Oda yüklenemedi. İnternetini kontrol et.' : 'Yükleniyor…'}</p>}</main>
  const bugunS = [...oda.uyeler].sort((a, b) => bugunSn(b, oda.alindi) - bugunSn(a, oda.alindi)), haftaS = [...oda.uyeler].sort((a, b) => haftaSn(b) - haftaSn(a))
  const tamam = ulasan(oda)
  return (
    <main className="sayfa">
      <Baslik ad={tek ? <span style={{ fontSize: 23, fontFamily: 'inherit' }}>{oda.ad}</span> : <button className="oda-adi" aria-label={`${oda.ad}, odalarım`} onClick={() => setListe(true)}><span>{oda.ad}</span><ChevronDown size={20} /></button>} alt={`${oda.uyeler.length} kişi`} geriYol="/" sag={<button className="yuvar" aria-label="Davet et" onClick={() => git('/oda/davet')}><UserPlus size={20} /></button>} />
      <Secim ad="Görünüm" deger={g} secenekler={[['bugun', 'Bugün'], ['hafta', 'Bu hafta']]} sec={(x) => { sonGorunum = x; setG(x) }} />
      {hata && <p className="soluk" style={{ marginBottom: 10 }}>İnternet yok, son bilinen hâli görüyorsun.</p>}
      <div key={g + oda.id} className="icerik-gel">{g === 'bugun' ? <>
        <div className="kart krem sira" style={{ padding: '12px 16px' }}><Target size={22} /><span><b>{tamam} / {oda.uyeler.length} kişi</b> bugünkü hedefine ulaştı</span></div>
        {bugunS.map((u) => (
          <button key={u.id} className={'kart sira' + (u.id === oda.ben ? ' ben' : '')} style={{ padding: '10px 14px', marginBottom: 9 }} onClick={() => git('/oda/kisi/' + u.id)}>
            <UyeSimge u={u} ben={u.id === oda.ben} alindi={oda.alindi} boy={54} />
            <span className="esnek"><b className="tek-satir" style={{ display: 'block' }}>{adi(u, oda)}</b>
              <span className={'tek-satir ' + (u.okuyor_sn !== undefined ? 'canli-yazi' : 'soluk')} style={{ display: 'block' }}>{u.okuyor_sn !== undefined ? `${u.kitap ? u.kitap.ad + ' okuyor' : 'Şu an okuyor'} · ${Math.floor(canliSn(u, oda.alindi) / 60)} dk` : u.bugun_sn ? (u.kitap?.ad ?? 'Bugün okudu') : 'Bugün henüz okumadı'}</span>
              <span className="seri"><Flame size={14} /> {u.seri} gün</span>{!!u.nefes && u.nefes.sn >= 60 && <span className="seri" style={{ marginLeft: 12 }} aria-label={`Nefes egzersizi ${Math.floor(u.nefes.sn / 60)} dakika`}><Wind size={14} /> {Math.floor(u.nefes.sn / 60)} dk</span>}</span>
            <span style={{ textAlign: 'right' }}><b className="serif" style={{ fontSize: 21 }}>{Math.floor(bugunSn(u, oda.alindi) / 60)}</b><br /><span className="soluk">/ {u.hedef_dk} dk</span></span>
          </button>
        ))}
      </> : <>
        <div className="kart krem sira" style={{ padding: '12px 16px' }}><BookOpen size={22} /><span>Birlikte <b>{sureYaz(oda.uyeler.reduce((t, u) => t + haftaSn(u), 0))}</b> okudunuz</span></div>
        {haftaS.map((u, i) => (
          <button key={u.id} className={'kart' + (u.id === oda.ben ? ' ben' : '')} style={{ padding: '11px 14px', marginBottom: 9 }} onClick={() => git('/oda/kisi/' + u.id)}>
            <span className="sira" style={{ gap: 10 }}><b className="serif" style={{ minWidth: 18, fontSize: 18 }}>{i + 1}</b><b className="esnek tek-satir">{adi(u, oda)}</b><b>{sureYaz(haftaSn(u))}</b></span>
            <span className="gunler">{HARF.map((h, j) => <i key={j} className={j >= u.hafta_sn.length ? 'gelecek' : u.hafta_tamam[j] ? 'tamam' : ''}>{h}</i>)}<span className="soluk" style={{ marginLeft: 'auto' }}>{u.hafta_tamam.filter(Boolean).length} gün</span></span>
          </button>
        ))}
        <p className="soluk orta">Koyu günler: hedefe ulaşılan günler</p>
      </>}</div>
      <p className="soluk orta" style={{ marginTop: 10 }}>Sadece sayaçla ölçülen süre sayılır.</p>
      <div className="sira" style={{ justifyContent: 'center', flexWrap: 'wrap', marginTop: 6 }}>
        <button className="baglanti sira" style={{ gap: 7 }} onClick={() => git('/ayarlar/oda')}><SlidersHorizontal size={17} /> Odada görünenler</button>
        <button className="baglanti kirmizi sira" style={{ gap: 7 }} onClick={async () => {
          if (!(await sor({ baslik: 'Odadan ayrılsın mı?', metin: oda.uyeler.length === 1 ? 'Odada başka kimse yok, oda silinir.' : 'Aynı kodla tekrar katılabilirsin.', evet: 'Ayrıl', tehlikeli: true }))) return
          const h = await odaIslemi('oda_ayril', { oda: oda.id })
          if (h) soyle(h); else { soyle('Odadan ayrıldın'); if (odalar.length < 2) git('/', true) }
        }}><LogOut size={17} /> Odadan ayrıl</button>
      </div>
      <Yaprak acik={liste} kapat={() => setListe(false)} ad="Odaların" baslik="Odaların">
        <div className="kart liste">{odalar.map((o) => (
          <button key={o.id} className="satir" aria-current={o.id === oda.id || undefined} onClick={() => { void odaSec(o.id); setListe(false) }}><UsersRound size={20} /><span className="esnek"><span className="tek-satir" style={{ display: 'block', fontWeight: 600 }}>{o.ad}</span><span className="soluk">{o.uyeler.length} kişi · {ulasan(o)} kişi hedefe ulaştı</span></span>{o.id === oda.id && <Check size={20} color="var(--vurgu)" />}</button>
        ))}</div>
        {odalar.length < EN_COK_ODA ? <button className="dugme ince" onClick={() => { setListe(false); git('/oda/katil') }}><Plus size={19} /> Oda kur ya da katıl</button> : <p className="soluk orta">En fazla {EN_COK_ODA} odada olabilirsin.</p>}
      </Yaprak>
    </main>
  )
}
export function UyeSayfa({ id }: { id: string }) {
  const { oda } = useOda(30_000), { sor, soyle } = usePencere(), u = oda?.uyeler.find((x) => x.id === id)
  if (!oda || !u) return <main className="sayfa"><Baslik ad="Kişi" geriYol="/oda" /><p className="soluk">{oda ? 'Bu kişi artık odada değil.' : 'Yükleniyor…'}</p></main>
  const sn = bugunSn(u, oda.alindi), enCok = Math.max(u.hedef_dk * 60, ...u.hafta_sn), bugunI = haftaGunu(gunu())
  return (
    <main className="sayfa">
      <Baslik ad="" kucuk={adi(u, oda)} geriYol="/oda" />
      <div className="tam" style={{ marginTop: -54, marginBottom: 16 }}>
        <UyeSimge u={u} ben={u.id === oda.ben} alindi={oda.alindi} boy={94} />
        <h1 style={{ marginTop: 9, fontSize: 25, overflowWrap: 'anywhere' }}>{adi(u, oda)}</h1>
        <span className={u.okuyor_sn !== undefined ? 'canli-yazi' : 'soluk'}>{u.okuyor_sn !== undefined ? 'Şu an okuyor' : sn >= u.hedef_dk * 60 ? 'Bugünkü hedefine ulaştı' : `Hedefine ${Math.ceil((u.hedef_dk * 60 - sn) / 60)} dakika kaldı`}</span>
      </div>
      <div className="kart uclu" style={{ padding: '13px 6px' }}><div><b>{Math.floor(sn / 60)} / {u.hedef_dk} dk</b><span>bugün</span></div><div><b>{u.seri} gün</b><span>seri</span></div><div><b>{sureYaz(haftaSn(u))}</b><span>bu hafta</span></div></div>
      <div className="kart"><b>Bu hafta (dakika)</b><div className="sutunlar">{KISA.map((g, i) => <div key={g}><b>{i <= bugunI && Math.floor((u.hafta_sn[i] ?? 0) / 60)}</b><i style={{ height: Math.max(i <= bugunI ? 3 : 0, ((u.hafta_sn[i] ?? 0) / enCok) * 72) }} /><span>{g}</span></div>)}</div></div>
      {u.kitap && <div className="kart"><span className="etiket">ŞU AN OKUDUĞU</span><div className="sira" style={{ gap: 14, marginTop: 9 }}>
        <Kapak k={{ ad: u.kitap.ad, yazar: u.kitap.yazar ?? '', renk: /^#[0-9a-f]{6}$/i.test(u.kitap.renk ?? '') ? u.kitap.renk! : '#1E6153', foto: null }} en={56} />
        <div className="esnek"><b className="kitap-ad">{u.kitap.ad}</b><p className="soluk" style={{ margin: '1px 0 8px' }}>{u.kitap.yazar}</p><Cubuk oran={u.kitap.sayfa ? u.kitap.suanki / u.kitap.sayfa : 0} /><p className="soluk" style={{ marginTop: 5 }}>{u.kitap.suanki} / {u.kitap.sayfa} sayfa</p></div></div></div>}
      {u.nefes && <div className="kart sira ara"><span>Nefes egzersizi</span><b>{Math.floor(u.nefes.sn / 60)} / {u.nefes.hedef} dk{u.nefes.seri ? ` · ${u.nefes.seri} gün seri` : ''}</b></div>}
      {u.biten_yil !== undefined && <div className="kart sira ara"><span>Bu yıl bitirdiği</span><b>{u.biten_yil} kitap</b></div>}
      {oda.kuran === oda.ben && u.id !== oda.ben && <button className="baglanti kirmizi" style={{ width: '100%' }} onClick={async () => {
        if (!(await sor({ baslik: `${u.ad} odadan çıkarılsın mı?`, metin: 'Davet kodu da değişir, eski kodla geri giremez.', evet: 'Çıkar', tehlikeli: true }))) return
        const h = await odaIslemi('oda_uyesini_cikar', { oda: oda.id, kisi: u.id })
        if (h) soyle(h); else { soyle('Odadan çıkarıldı'); git('/oda', true) }
      }}>Odadan çıkar</button>}
    </main>
  )
}
export function OdaKatil() {
  const [kod, setKod] = useState(''), [ad, setAd] = useState('Okuma odası'), [hata, setHata] = useState<[string, string]>(['', '']), [mesgul, setMesgul] = useState(false)
  const yap = async (islem: 'oda_kur' | 'odaya_katil', p: Record<string, string>) => {
    if (mesgul) return
    setMesgul(true); setHata(['', ''])
    const h = await odaIslemi(islem, p)
    setMesgul(false)
    if (h) setHata(islem === 'odaya_katil' ? [h, ''] : ['', h]); else git(islem === 'oda_kur' ? '/oda/davet' : '/oda', true)
  }
  return (
    <main className="sayfa">
      <Baslik ad="Oda" kapat geriYol="/" />
      <div className="tam" style={{ margin: '6px 16px 24px' }}><UsersRound size={54} strokeWidth={1.6} color="var(--vurgu)" /><p style={{ marginTop: 10 }}>Arkadaşlarınla aynı odada okuyun, birbirinizin hedefini görün.</p></div>
      <form className="kart" style={{ padding: '18px 16px' }} onSubmit={(e) => { e.preventDefault(); void yap('odaya_katil', { davet_kodu: kod }) }}>
        <b>Davet kodun varsa</b>
        <input className="kod" value={kod} placeholder="······" aria-label="Davet kodu" autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false}
          onChange={(e) => setKod(e.target.value.replace(/[ıi]/g, 'I').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))} />
        {hata[0] && <p className="hata" role="alert">{hata[0]}</p>}
        <button className="dugme" disabled={mesgul || kod.length < 6}>Odaya katıl</button>
      </form>
      <form className="kart" style={{ padding: '18px 16px' }} onSubmit={(e) => { e.preventDefault(); void yap('oda_kur', { oda_adi: ad }) }}>
        <b>Yeni oda kur</b>
        <input value={ad} maxLength={40} aria-label="Odanın adı" style={{ margin: '10px 0 12px' }} onChange={(e) => setAd(e.target.value)} />
        {hata[1] && <p className="hata" role="alert">{hata[1]}</p>}
        <button className="dugme ince" disabled={mesgul || !ad.trim()}>Oda kur</button>
      </form>
    </main>
  )
}
export function Davet() {
  const { oda } = useOda(), { soyle } = usePencere()
  if (!oda) return <main className="sayfa"><Baslik ad="Davet et" kapat geriYol="/oda" /></main>
  const kopyala = async (m: string, s: string) => { try { await navigator.clipboard.writeText(m); soyle(s) } catch { soyle('Kopyalanamadı') } }
  const metin = `Satırbaşı’nda birlikte kitap okuyalım.\n1) ${location.origin + location.pathname} adresini aç, ana ekranına ekle ve hesap oluştur.\n2) Ana sayfada “Arkadaşlarınla oku”ya dokun, bu kodu yaz: ${oda.kod}`
  return (
    <main className="sayfa">
      <Baslik ad="Davet et" kapat geriYol="/oda" />
      <div className="son-kart" style={{ padding: '32px 18px 28px' }}><Logo boy={64} /><p style={{ opacity: 0.8, margin: '18px 0 4px' }}>{oda.ad} davet kodu</p><b className="serif" style={{ fontSize: 38, letterSpacing: '.12em', marginRight: '-.12em' }}>{oda.kod}</b></div>
      <div style={{ marginTop: 18 }}>
        <button className="dugme" onClick={async () => { if (navigator.share) await navigator.share({ text: metin }).catch(() => {}); else await kopyala(metin, 'Davet mesajı kopyalandı') }}><Share size={19} /> Daveti gönder</button>
        <button className="dugme ince" onClick={() => kopyala(oda.kod, 'Kod kopyalandı')}><Copy size={18} /> Kodu kopyala</button>
      </div>
      <p className="soluk orta" style={{ margin: '18px 10px 0' }}>Odada en fazla 20 kişi olabilir. Kodu yalnızca tanıdığın kişilere gönder.</p>
    </main>
  )
}
