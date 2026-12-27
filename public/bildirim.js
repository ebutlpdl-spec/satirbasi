// Akşam bildirimi. Servis çalışanının (uygulama kapalıyken de çalışan küçük parça) içinde çalışır.
// Sunucudan gelen istekte bilgi yoktur; yazı bu cihazdaki kayıtlardan oluşturulur.
(() => {
  const BASLIK = 'Günün son satırları hâlâ boş'
  /** Kalan süreler saniye. Bilinmiyorsa null. */
  function yazi({ okuma, nefes }) {
    const o = Math.ceil(okuma / 60), n = Math.ceil(nefes / 60)
    if (o > 0 && n > 0) return { baslik: BASLIK, metin: `${o} dakika okuma, ${n} dakika nefes kaldı.`, yol: '/' }
    if (o > 0) return { baslik: BASLIK, metin: `${o} dakika okursan tamamlanır.`, yol: '/' }
    if (n > 0) return { baslik: BASLIK, metin: `Okuman tamam, ${n} dakika nefes kaldı.`, yol: '/nefes' }
    // Hedef internetsizken tamamlandıysa sunucu bilmez ve istek yine gelir; her istekte bir yazı göstermek zorunlu.
    return { baslik: 'Bugünkü hedefin tamam', metin: '', yol: '/', sessiz: true }
  }
  const gun = (ms) => new Date(ms + 3 * 3600000).toISOString().slice(0, 10) // Türkiye saati
  function kalan({ ayar, okumalar, nefesler }, simdi) {
    const bugun = gun(simdi), hafta = gun(simdi - 7 * 86400000), topla = (l) => l.reduce((a, x) => a + (x.sure || 0), 0)
    const o = topla(okumalar.filter((x) => !x.silindi && x.olculdu && x.tarih === bugun))
    const n = nefesler.filter((x) => !x.silindi && !x.dondu && x.tarih >= hafta)
    return {
      okuma: Math.max(0, (ayar?.hedef_dk ?? 30) * 60 - o),
      nefes: n.length ? Math.max(0, (ayar?.nefes_hedef ?? 3) * 60 - topla(n.filter((x) => x.tarih === bugun))) : null, // bir haftadır yapmıyorsa hatırlatılmaz
    }
  }
  /** Cihazda ve sunucuda bilinenlerin birleşimi: başka cihazda ya da internetsizken okunan da sayılır. */
  function birlestir(yerel, sunucu) {
    if (!yerel || !sunucu) return { okuma: (yerel ?? sunucu)?.okuma ?? null, nefes: (yerel ?? sunucu)?.nefes ?? 0 }
    return { okuma: Math.min(yerel.okuma, sunucu.okuma), nefes: yerel.nefes === null ? sunucu.nefes : Math.min(yerel.nefes, sunucu.nefes) }
  }
  self.satirbasiBildirim = { yazi, kalan, birlestir }

  const soz = (i) => new Promise((t, r) => { i.onsuccess = () => t(i.result); i.onerror = () => r(i.error) })
  async function oku() {
    const i = indexedDB.open('satirbasi')
    i.onupgradeneeded = () => i.transaction.abort() // veritabanı yoksa boşunu oluşturma
    const db = await soz(i)
    try {
      const h = db.transaction(['ayarlar', 'okumalar', 'nefesler', 'meta'])
      const [ayar, okumalar, nefesler, kayit, deneme] = await Promise.all([
        soz(h.objectStore('ayarlar').get('ayar')), soz(h.objectStore('okumalar').index('tarih').getAll(gun(Date.now()))), soz(h.objectStore('nefesler').getAll()),
        soz(h.objectStore('meta').get('bildirim')), soz(h.objectStore('meta').get('bildirim_dene'))])
      return { ayar, okumalar, nefesler, kayit: kayit?.v, deneme: deneme?.v ?? 0 }
    } finally { db.close() }
  }
  async function sor(k) {
    if (!k) return null
    const c = await fetch(k.url + '/rest/v1/rpc/bildirim_kalan', { method: 'POST', headers: { apikey: k.anahtar, 'Content-Type': 'application/json' }, body: JSON.stringify({ adres: k.adres }) })
    return c.ok ? await c.json() : null
  }
  const enCok = (s, ms) => Promise.race([s, new Promise((t) => setTimeout(t, ms, null))])
  async function hazirla() {
    const v = await enCok(oku(), 4000).catch(() => null)
    if (v && Date.now() - v.deneme < 90_000) return { baslik: 'Akşam hatırlatması açık', metin: 'Hedefin kalırsa 21.00’de buradan haber gelir.', yol: '/' }
    const b = birlestir(v && kalan(v, Date.now()), await enCok(sor(v?.kayit), 5000).catch(() => null))
    return b.okuma === null ? { baslik: BASLIK, metin: 'Bugünkü hedefin henüz tamamlanmadı.', yol: '/' } : yazi(b)
  }
  self.addEventListener('push', (e) => e.waitUntil(hazirla().then((y) =>
    self.registration.showNotification(y.baslik, { body: y.metin, tag: 'aksam', lang: 'tr', icon: 'simge-192.png', silent: !!y.sessiz, data: { yol: y.yol } }))))
  self.addEventListener('notificationclick', (e) => {
    e.notification.close()
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => l.length ? l[0].focus() : self.clients.openWindow(self.registration.scope + '#' + (e.notification.data?.yol ?? '/'))))
  })
})()
