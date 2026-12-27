// Uygulamada okunan süre. Sadece ekran açıkken ve son 5 dakikada bir dokunuş varken sayılır.
// Süre telefonda (localStorage) da tutulur: uygulama aniden kapansa bile kaybolmaz.
import { useSyncExternalStore } from 'react'
import { duraklat, sayacAl, sayacYaz } from '../core/sayac'
import { gunu } from '../core/tarih'
import { ayarAl, kaydet, kimlik, vt } from '../veri/db'
import { durumYaz } from '../veri/islemler'

interface Acik { id: string; kitapId: string; ilk: number; son: number; sn: number; yazilan: number; sayfaBas: number; sayfa: number }
const ANAHTAR = 'satirbasi-acik-okuma', EN_AZ = 60, BOSTA = 5 * 60_000, DEVAM = 10 * 60_000
const oku = (): Acik | null => { try { return JSON.parse(localStorage.getItem(ANAHTAR) ?? 'null') } catch { return null } }
let a: Acik | null = oku()
let saat: ReturnType<typeof setInterval> | undefined, dokunus = 0, mikrofon = false, sayiyor = false
const dinleyen = new Set<() => void>()
const sakla = () => { if (a) localStorage.setItem(ANAHTAR, JSON.stringify(a)); else localStorage.removeItem(ANAHTAR) }
const canli = () => void durumYaz(a!.kitapId, Date.now() - (a!.sn - a!.yazilan) * 1000)
const canliBitir = () => void durumYaz(null, null)

function adim() {
  if (!a) return
  const t = Date.now(), gecen = (t - a.son) / 1000
  a.son = t
  const say = !document.hidden && (mikrofon || t - dokunus < BOSTA)
  if (say !== sayiyor) { sayiyor = say; if (say) canli(); else { canliBitir(); void okumaYaz() } }
  // Uygulama dondurulup uyandırılırsa aradaki süre sayılmaz.
  if (say) { a.sn += Math.min(2, Math.max(0, gecen)); dinleyen.forEach((f) => f()) }
  if (Math.floor(a.sn) % 5 === 0) sakla()
}
/** Okunan süreyi kayda yazar. Bir dakikadan kısaysa yazılmaz. */
export async function okumaYaz(o = a) {
  if (!o || o.sn < EN_AZ || Math.round(o.sn) === o.yazilan) return
  const sure = Math.round(o.sn)
  o.yazilan = sure; if (o === a) sakla()
  await kaydet(vt.okumalar, o.id, { kitap_id: o.kitapId, tarih: gunu(o.ilk), zaman: o.ilk, sure, sayfa_bas: o.sayfaBas, sayfa_bit: o.sayfa, olculdu: true, hedef: (await ayarAl()).hedef_dk })
}
const gizlenince = () => { adim(); if (document.hidden) { sakla(); void okumaYaz() } }
export const etkilesim = () => { dokunus = Date.now() }
export const mikrofonAcik = (m: boolean) => { mikrofon = m; etkilesim() }
export const sayfaYaz = (n: number) => { if (a) a.sayfa = n }

/** Okuma ekranı açılınca. Basılı kitap sayacı çalışıyorsa duraklatılır (süre iki kez sayılmasın); öyleyse true döner. */
export function okumaAc(kitapId: string, sayfa: number) {
  const s = sayacAl(), t = Date.now()
  if (s?.devam) sayacYaz(duraklat(s))
  if (a && !(a.kitapId === kitapId && t - a.son < DEVAM && gunu(a.ilk) === gunu(t))) { void okumaYaz(a); a = null }
  a ??= { id: kimlik(), kitapId, ilk: t, son: t, sn: 0, yazilan: 0, sayfaBas: sayfa, sayfa }
  a.son = t; a.sayfa = sayfa
  etkilesim(); sayiyor = false; mikrofon = false
  sakla(); clearInterval(saat); saat = setInterval(adim, 1000); adim()
  document.addEventListener('visibilitychange', gizlenince); window.addEventListener('pagehide', gizlenince)
  return !!s?.devam
}
export async function okumaKapat() {
  clearInterval(saat); saat = undefined
  document.removeEventListener('visibilitychange', gizlenince); window.removeEventListener('pagehide', gizlenince)
  adim(); sakla(); mikrofon = false
  if (sayiyor) { sayiyor = false; canliBitir() }
  await okumaYaz()
}
/** Uygulama okuma ekranındayken kapandıysa kalan süre açılışta yazılır. */
export async function yarimOkumayiYaz() {
  if (!a || saat) return
  await okumaYaz()
  const d = await vt.durum.get('durum')
  if (d?.baslangic && d.kitap_id === a.kitapId && !sayacAl()?.devam) canliBitir()
  if (Date.now() - a.son > DEVAM && !saat) { a = null; sakla() }
}
/** Çıkış yapılınca ya da kitap silinince. */
export const okumaUnut = (kitapId?: string) => { if (!kitapId || a?.kitapId === kitapId) { a = null; sakla() } }
const dakika = () => (a ? Math.floor(a.sn / 60) : 0)
/** Bu okumanın dakikası ve bugünkü kayda henüz yazılmamış kısmı (sn). */
export function useAcikOkuma() {
  useSyncExternalStore((f) => { dinleyen.add(f); return () => dinleyen.delete(f) }, dakika)
  return { dk: dakika(), yazilmamis: a ? Math.max(0, a.sn - a.yazilan) : 0 }
}
