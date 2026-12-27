import { useState, type FormEvent } from 'react'
import { SquarePlus } from 'lucide-react'
import { Alan, Baslik, Logo, usePencere } from '../ortak'
import { ayarAl, ayarKaydet, metaYaz } from '../veri/db'
import { hataYaz, sb } from '../veri/supabase'
import { git } from '../yol'

export const iosSafari = /iPhone|iPad|iPod/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone
export const AnaEkranKarti = ({ metin }: { metin: string }) => (
  <div className="kart krem sira" style={{ textAlign: 'left' }}>
    <SquarePlus size={26} style={{ flex: 'none' }} /><span style={{ fontSize: 14.5 }}><b>{metin}</b><br />Safari’de Paylaş simgesine, sonra “Ana Ekrana Ekle”ye dokun.</span>
  </div>
)
type Mod = 'giris' | 'kayit' | 'unuttum'
export function Giris({ geriVar }: { geriVar?: boolean }) {
  const [mod, setMod] = useState<Mod>('giris')
  const [ad, setAd] = useState(''), [eposta, setEposta] = useState(''), [sifre, setSifre] = useState('')
  const [hata, setHata] = useState(''), [bilgi, setBilgi] = useState(''), [mesgul, setMesgul] = useState(false)
  const { soyle } = usePencere()
  const degis = (m: Mod) => { setMod(m); setHata(''); setBilgi('') }

  async function gonder(e: FormEvent) {
    e.preventDefault()
    if (mesgul) return
    setHata(''); setBilgi('')
    const email = eposta.trim()
    if (mod === 'kayit' && !ad.trim()) return setHata('Adını yaz.')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setHata('E-posta adresini kontrol et.')
    if (mod === 'kayit' && sifre.length < 8) return setHata('Şifre en az 8 karakter olmalı.')
    if (mod === 'giris' && !sifre) return setHata('Şifreni yaz.')
    setMesgul(true)
    try {
      if (mod === 'unuttum') {
        const { error } = await sb!.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname })
        if (error) return setHata(hataYaz(error))
        return setBilgi('Bu adrese ait bir hesap varsa şifre yenileme bağlantısı gönderildi. Gereksiz klasörüne de bak.')
      }
      if (mod === 'kayit') {
        const { data, error } = await sb!.auth.signUp({ email, password: sifre, options: { data: { ad: ad.trim() }, emailRedirectTo: location.origin + location.pathname } })
        if (error) return setHata(hataYaz(error))
        await ayarKaydet({ ad: ad.trim() })
        if (!data.session) { setMod('giris'); return setBilgi('E-postana gelen onay bağlantısına dokun, sonra buradan giriş yap.') }
      } else {
        const { error } = await sb!.auth.signInWithPassword({ email, password: sifre })
        if (error) return setHata(hataYaz(error))
      }
      soyle((await ayarAl()).ad ? 'Giriş yapıldı' : 'Hoş geldin')
      git('/', true)
    } catch (x) { setHata(hataYaz(x as Error)) } finally { setMesgul(false) }
  }
  return (
    <main className="sayfa">
      {geriVar && <Baslik ad="" geriYol="/" />}
      <div className="tam" style={{ paddingTop: geriVar ? 0 : 'min(6vh, 48px)', marginBottom: 26 }}>
        <Logo boy={96} />
        <h1 style={{ fontSize: 35, margin: '18px 0 3px' }}>Satırbaşı</h1>
        <p className="soluk">Bir nefes al, sayfayı çevir.</p>
      </div>
      {iosSafari && !geriVar && <AnaEkranKarti metin="Önce ana ekrana ekle, hesabı oradan aç." />}
      <form onSubmit={gonder} noValidate>
        {mod === 'kayit' && <Alan ad="Adın" ipucu="Odada arkadaşların bunu görür."><input value={ad} maxLength={24} autoComplete="given-name" onChange={(e) => setAd(e.target.value)} /></Alan>}
        <Alan ad="E-posta"><input type="email" value={eposta} autoComplete="username" autoCapitalize="none" onChange={(e) => setEposta(e.target.value)} /></Alan>
        {mod !== 'unuttum' && <Alan ad="Şifre" ipucu={mod === 'kayit' ? 'En az 8 karakter. Cihazın şifreyi kaydetmeyi önerirse kabul et.' : undefined}>
          <input type="password" value={sifre} autoComplete={mod === 'kayit' ? 'new-password' : 'current-password'} onChange={(e) => setSifre(e.target.value)} />
        </Alan>}
        {hata && <p className="hata" role="alert">{hata}</p>}
        {bilgi && <p className="kart krem" role="status">{bilgi}</p>}
        <button className="dugme" disabled={mesgul}>{mesgul ? <><i className="donen" /> Bekle</> : { giris: 'Giriş yap', kayit: 'Hesap oluştur', unuttum: 'Bağlantı gönder' }[mod]}</button>
      </form>
      {mod === 'giris' ? <button className="dugme ince" style={{ marginTop: 11 }} onClick={() => degis('kayit')}>Hesap oluştur</button>
        : <button className="dugme ince" style={{ marginTop: 11 }} onClick={() => degis('giris')}>Hesabım var, giriş yap</button>}
      <div className="tam" style={{ marginTop: 8 }}>
        {mod === 'giris' && <button className="baglanti" onClick={() => degis('unuttum')}>Şifremi unuttum</button>}
        {!geriVar && <button className="baglanti" onClick={() => metaYaz('hesapsiz', 1)}>Hesapsız devam et</button>}
      </div>
    </main>
  )
}
export function YeniSifre({ bitti }: { bitti: () => void }) {
  const [sifre, setSifre] = useState(''), [hata, setHata] = useState(''), [mesgul, setMesgul] = useState(false)
  const { soyle } = usePencere()
  return (
    <main className="sayfa">
      <Baslik ad="Yeni şifre" />
      <form onSubmit={async (e) => {
        e.preventDefault()
        if (sifre.length < 8) return setHata('Şifre en az 8 karakter olmalı.')
        setMesgul(true)
        const { error } = await sb!.auth.updateUser({ password: sifre })
        setMesgul(false)
        if (error) return setHata(/session/i.test(error.message) ? 'Bağlantının süresi dolmuş. Yeniden “Şifremi unuttum”a dokun.' : hataYaz(error))
        soyle('Şifren değişti'); bitti()
      }}>
        <Alan ad="Yeni şifren" ipucu="En az 8 karakter"><input type="password" autoComplete="new-password" value={sifre} onChange={(e) => setSifre(e.target.value)} /></Alan>
        {hata && <p className="hata" role="alert">{hata}</p>}
        <button className="dugme" disabled={mesgul}>Kaydet</button>
        <button type="button" className="dugme ince" onClick={bitti}>Vazgeç</button>
      </form>
    </main>
  )
}
