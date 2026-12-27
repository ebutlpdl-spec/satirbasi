import { Bell, BookOpen, ChevronRight, CircleDot, Clock, Download, EyeOff, Flame, KeyRound, Library, Lock, LogOut, Mic, Minus, MonitorDown, Plus, RefreshCw, Target, Trash2, Upload, UsersRound, Wind } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Alan, Anahtar, Baslik, Secim, usePencere } from '../ortak'
import { ayarKaydet, metaAl, useAyar, vt } from '../veri/db'
import { gonderilmemis, senkronla, useSenkron, yereliSil } from '../veri/senkron'
import { hataYaz, sb, useOturum } from '../veri/supabase'
import { dosyaVer, yedekAl, yedekYukle } from '../veri/yedek'
import { temaAl, temaUygula } from '../tema'
import { uygulamayiYukle, useYuklenebilir } from '../yukle'
import { bildirimAc, bildirimKapat, useBildirim } from '../bildirim'
import { git } from '../yol'
import { YeniSifre } from './giris'
import { PaketYaprak, sesliYaz, useSesliAcik } from './seslipanel'
import { paketSil, paketVar, PAKET_MB } from '../ses/paket'

export function Ayarlar() {
  const ayar = useAyar(), oturum = useOturum()
  const [tema, setTema] = useState(temaAl), [ad, setAd] = useState<string>(), [sifre, setSifre] = useState(false), [mesgul, setMesgul] = useState(false)
  const { sor, soyle } = usePencere(), yuklenebilir = useYuklenebilir()
  if (sifre) return <YeniSifre bitti={() => setSifre(false)} />
  if (!ayar) return <main className="sayfa" />
  const adYaz = () => { const a = (ad ?? '').trim(); if (ad !== undefined && a && a !== ayar.ad) void ayarKaydet({ ad: a }).then(() => soyle('Adın kaydedildi')); setAd(undefined) }
  const cik = async () => {
    setMesgul(true)
    await senkronla()
    const n = await gonderilmemis(), cihazda = (await vt.dosyalar.filter((d) => d.tur !== 'hazir').count()) + (await vt.sesli.count())
    setMesgul(false)
    if (!(await sor({ baslik: 'Çıkış yapılsın mı?', metin: n ? `${n} kayıt henüz sunucuya gitmedi. Şimdi çıkarsan bunlar silinir. İnternete bağlanıp tekrar deneyebilirsin.` : 'Kayıtların hesabında duruyor. Giriş yapınca geri gelir.' + (cihazda ? ' Kitap dosyaların ve sesli okuma sonuçların sadece bu cihazda duruyor, çıkınca silinir.' : ''), evet: n ? 'Yine de çık' : 'Çıkış yap', tehlikeli: n > 0 }))) return
    await bildirimKapat(); await sb!.auth.signOut({ scope: 'local' }); await yereliSil(); git('/', true)
  }
  const hesapSil = async () => {
    if (!(await sor({ baslik: 'Hesabın silinsin mi?', metin: 'Tüm kitapların, okumaların, alıntıların ve puanların kalıcı olarak silinir. Geri alınamaz.', evet: 'Devam et', tehlikeli: true }))) return
    if (!(await sor({ baslik: 'Emin misin?', metin: 'İstersen önce yedek alabilirsin.', evet: 'Hesabımı sil', tehlikeli: true }))) return
    setMesgul(true)
    try {
      const depo = sb!.storage.from('fotolar'), kisi = oturum!.user.id
      for (;;) {
        const { data } = await depo.list(kisi, { limit: 100 })
        if (!data?.length) break
        const { data: s, error } = await depo.remove(data.map((d) => `${kisi}/${d.name}`))
        if (error || !s?.length) break
      }
      const { error } = await sb!.rpc('hesabimi_sil')
      if (error) return soyle(hataYaz(error))
      await sb!.auth.signOut({ scope: 'local' }); await yereliSil(); git('/', true); soyle('Hesabın silindi')
    } finally { setMesgul(false) }
  }
  return (
    <main className="sayfa">
      <Baslik ad="Ayarlar" geriYol="/" />
      <div className="kart">
        <Alan ad="Adın"><input value={ad ?? ayar.ad} maxLength={24} placeholder="Adını yaz" onChange={(e) => setAd(e.target.value)} onBlur={adYaz} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} /></Alan>
        <div className="sira"><span className="esnek"><b>Günlük okuma hedefi</b><br /><span className="soluk">Geçmiş günler değişmez</span></span>
          <button className="yuvar" aria-label="Hedefi azalt" disabled={ayar.hedef_dk <= 5} onClick={() => ayarKaydet({ hedef_dk: Math.max(5, ayar.hedef_dk - 5) })}><Minus size={20} /></button>
          <b className="serif orta" style={{ minWidth: 60, fontSize: 19 }}>{ayar.hedef_dk} dk</b>
          <button className="yuvar" aria-label="Hedefi artır" disabled={ayar.hedef_dk >= 300} onClick={() => ayarKaydet({ hedef_dk: Math.min(300, ayar.hedef_dk + 5) })}><Plus size={20} /></button></div>
      </div>
      <BildirimAyar />
      <h3>Görünüm</h3>
      <Secim ad="Görünüm" deger={tema} secenekler={[['acik', 'Açık'], ['koyu', 'Koyu'], ['sistem', 'Otomatik']]} sec={(t) => { setTema(t); temaUygula(t) }} />
      <SesliAyar />
      {sb && <>
        <h3>Hesap ve oda</h3>
        {oturum ? <div className="kart liste">
          <SenkronSatiri eposta={oturum.user.email ?? ''} />
          <button className="satir" onClick={() => git('/ayarlar/oda')}><UsersRound size={20} /><span className="esnek">Odada görünenler</span><ChevronRight size={18} /></button>
          <button className="satir" onClick={() => setSifre(true)}><KeyRound size={20} /><span className="esnek">Şifre değiştir</span><ChevronRight size={18} /></button>
          <button className="satir" disabled={mesgul} onClick={cik}><LogOut size={20} /><span className="esnek">Çıkış yap</span></button>
          <button className="satir" disabled={mesgul} style={{ color: 'var(--hata)' }} onClick={hesapSil}><Trash2 size={20} style={{ color: 'inherit' }} /><span className="esnek">Hesabımı sil</span></button>
        </div> : <div className="kart"><p className="soluk" style={{ marginBottom: 12 }}>Hesap açarsan kayıtların kaybolmaz ve odaya katılabilirsin. Bu cihazdaki kayıtlar hesabına eklenir.</p><button className="dugme" onClick={() => git('/giris')}>Giriş yap ya da hesap aç</button></div>}
      </>}
      {yuklenebilir && <>
        <h3>Uygulama</h3>
        <button className="kart sira" onClick={uygulamayiYukle}><MonitorDown size={20} /><span className="esnek">Bu cihaza yükle<br /><span className="soluk">Kendi penceresinde, uygulama gibi açılır</span></span><ChevronRight size={18} /></button>
      </>}
      <h3>Yedek</h3>
      <div className="kart liste">
        <button className="satir" disabled={mesgul} onClick={async () => { setMesgul(true); try { const f = await yedekAl(); setMesgul(false); if (await sor({ baslik: 'Yedek hazır', metin: 'Dosyayı “Dosyalar”a kaydedebilir ya da kendine gönderebilirsin.', evet: 'Kaydet ya da paylaş' })) await dosyaVer(f) } catch { soyle('Yedek alınamadı') } finally { setMesgul(false) } }}><Download size={20} /><span className="esnek">Yedek al</span></button>
        <label className="satir" style={{ position: 'relative', cursor: 'pointer' }}><Upload size={20} /><span className="esnek">Yedekten geri yükle</span>
          <input type="file" accept="application/json,.json" aria-label="Yedekten geri yükle" style={{ position: 'absolute', inset: 0, opacity: 0, height: '100%' }} onChange={async (e) => {
            const d = e.target.files?.[0]; e.target.value = ''
            if (!d) return
            try { const n = await yedekYukle(await d.text()); void senkronla(); soyle(n ? `${n} kayıt geri yüklendi` : 'Yedekteki her şey zaten var') } catch { soyle('Bu dosya bir Satırbaşı yedeği değil') }
          }} /></label>
      </div>
      <p className="soluk orta" style={{ marginTop: 18 }}>Satırbaşı {__SURUM__}</p>
    </main>
  )
}
/** Günde en fazla bir bildirim; bu cihaz için açılır. */
function BildirimAyar() {
  const durum = useBildirim(), { soyle } = usePencere(), [mesgul, setMesgul] = useState(false)
  if (durum === 'yok') return null
  const metin = { ekle: 'Ana ekrana eklediğin uygulamada açılır', engelli: 'Bildirim izni kapalı. Cihazının bildirim ayarlarından Satırbaşı’na izin ver.', kapali: 'Hedefin kalırsa 21.00’de gelir', acik: 'Hedefin kalırsa 21.00’de gelir' }[durum]
  return <div className="kart sira">
    <Bell size={20} style={{ flex: 'none', color: 'var(--vurgu)' }} /><span className="esnek"><b>Akşam hatırlatması</b><br /><span className="soluk">{metin}</span></span>
    {(durum === 'acik' || durum === 'kapali') && <Anahtar ad="Akşam hatırlatması" acik={durum === 'acik'} degis={async (a) => {
      if (mesgul) return
      setMesgul(true)
      try { if (a) soyle(await bildirimAc()); else await bildirimKapat() } finally { setMesgul(false) }
    }} />}
  </div>
}
function SesliAyar() {
  const acik = useSesliAcik(), { sor, soyle } = usePencere()
  const [paket, setPaket] = useState<boolean>(), [indir, setIndir] = useState(false)
  useEffect(() => { void paketVar().then(setPaket, () => setPaket(false)) }, [acik, indir])
  return <>
    <h3>Sesli okuma</h3>
    <div className="kart liste">
      <div className="satir"><Mic size={20} /><span className="esnek">Sesli okuma<br /><span className="soluk">Uygulamadaki kitabı sesli okurken takıldığın yerleri bulur. Sonuçlar bu cihazda durur, sadece sen görürsün.</span></span><Anahtar ad="Sesli okuma" acik={acik} degis={sesliYaz} /></div>
      {acik && <>
        <button className="satir" onClick={() => git('/sesli/deneme')}><BookOpen size={20} /><span className="esnek">Deneme okuması<br /><span className="soluk">Sesini ne kadar doğru ölçtüğünü gör</span></span><ChevronRight size={18} /></button>
        <button className="satir" disabled={paket === undefined} onClick={async () => {
          if (!paket) return setIndir(true)
          if (await sor({ baslik: 'Ses paketi kaldırılsın mı?', metin: `${PAKET_MB} MB yer açılır. Sesli okumak istersen yeniden iner.`, evet: 'Kaldır' })) { await paketSil(); setPaket(false); soyle('Ses paketi kaldırıldı') }
        }}><Download size={20} /><span className="esnek">Ses paketi<br /><span className="soluk">{paket ? `İndirildi, ${PAKET_MB} MB` : `Bir kez ${PAKET_MB} MB iner`}</span></span><span className="soluk">{paket ? 'Kaldır' : 'İndir'}</span></button>
      </>}
    </div>
    <PaketYaprak acik={indir} kapat={() => setIndir(false)} tamam={() => { setIndir(false); soyle('Ses paketi indirildi') }} />
  </>
}
function SenkronSatiri({ eposta }: { eposta: string }) {
  const durum = useSenkron(), son = useLiveQuery(() => metaAl<number>('son_senkron')), { soyle } = usePencere()
  const y = durum === 'calisiyor' ? 'Eşitleniyor…' : durum === 'hata' ? 'Eşitlenemedi, sonra tekrar denenecek' : son ? `Son eşitleme ${new Date(son).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}` : 'Henüz eşitlenmedi'
  return <button className="satir" onClick={async () => soyle((await senkronla()) ? 'Eşitlendi' : 'Eşitlenemedi, internetini kontrol et')}><RefreshCw size={20} /><span className="esnek"><span className="tek-satir" style={{ display: 'block' }}>{eposta}</span><span className="soluk">{y}</span></span></button>
}
export function Gorunenler() {
  const ayar = useAyar()
  if (!ayar) return <main className="sayfa" />
  const S = [[Target, 'Hedefe ulaşma durumu', ''], [Clock, 'Okuma süren', 'Bugün ve bu hafta'], [Flame, 'Serin', '']] as const
  const D = [[BookOpen, 'Okuduğun kitap', 'Adı ve kaçıncı sayfada olduğun', 'goster_kitap'], [CircleDot, 'Şu an okuyor', 'Sayaç açıkken görünür', 'goster_suan'], [Library, 'Bitirdiğin kitap sayısı', 'Bu yıl', 'goster_biten'], [Wind, 'Nefes egzersizin', 'Bugünkü süren ve serin', 'goster_nefes']] as const
  return (
    <main className="sayfa">
      <Baslik ad={<span style={{ fontSize: 24, fontFamily: 'inherit' }}>Odada görünenler</span>} kapat geriYol="/ayarlar" />
      <h3 style={{ marginTop: 0 }}>Her zaman görünür</h3>
      <div className="kart liste">{S.map(([I, a, b]) => <div key={a} className="satir"><I size={20} /><span className="esnek">{a}{b && <><br /><span className="soluk">{b}</span></>}</span><Lock size={18} /></div>)}</div>
      <h3>Sana bağlı</h3>
      <div className="kart liste">{D.map(([I, a, b, k]) => <div key={k} className="satir"><I size={20} /><span className="esnek">{a}<br /><span className="soluk">{b}</span></span><Anahtar ad={a} acik={ayar[k]} degis={(v) => ayarKaydet({ [k]: v })} /></div>)}</div>
      <div className="kart krem sira"><EyeOff size={22} style={{ flex: 'none' }} /><span><b>Asla görünmez</b><br /><span className="soluk">Pazar puanların, notların, alıntıların ve sesli okuma sonuçların</span></span></div>
      <p className="soluk orta">Bütün odaların için geçerli.</p>
    </main>
  )
}
