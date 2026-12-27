import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const depo = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => depo.get(k) ?? null, setItem: (k: string, v: string) => void depo.set(k, v), removeItem: (k: string) => void depo.delete(k) })
const belge = { hidden: false, addEventListener() {}, removeEventListener() {} }
vi.stubGlobal('document', belge)
vi.stubGlobal('location', { hash: '', href: 'http://localhost/', origin: 'http://localhost' })
vi.stubGlobal('window', { addEventListener() {}, removeEventListener() {} })
const S = await import('../src/okuyucu/sure.ts')
const { vt } = await import('../src/veri/db.ts')
const { sayacAl, sayacYaz } = await import('../src/core/sayac.ts')

/** Uygulama açık dururken geçen süre. dokun: ara ara ekrana dokunuluyor mu? */
const gecir = (sn: number, dokun = true) => { for (let i = 0; i < sn; i++) { if (dokun && i % 60 === 0) S.etkilesim(); vi.advanceTimersByTime(1000) } }
const sureler = async () => (await new Promise((r) => setTimeout(r, 30)), await vt.okumalar.toArray()).map((o) => o.sure)

describe('uygulamada okuma süresi', () => {
  beforeEach(async () => { vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'], now: new Date('2026-12-20T15:00:00+03:00') }); depo.clear(); S.okumaUnut(); sayacYaz(null); belge.hidden = false; await vt.okumalar.clear() })
  afterEach(() => vi.useRealTimers())

  it('kapanınca tek kayıt yazılır; 1 dakikadan kısası yazılmaz', async () => {
    S.okumaAc('k', 3); gecir(40); await S.okumaKapat()
    expect(await sureler()).toEqual([])
    S.okumaAc('k', 3); gecir(80); S.sayfaYaz(6); await S.okumaKapat()
    const [o] = await vt.okumalar.toArray()
    expect(o).toMatchObject({ kitap_id: 'k', sure: 120, sayfa_bas: 3, sayfa_bit: 6, olculdu: true, tarih: '2026-12-20' })
  })
  it('kısa aradan sonra aynı kayda eklenir, uzun aradan sonra yeni kayıt açılır', async () => {
    S.okumaAc('k', 1); gecir(120); await S.okumaKapat()
    vi.advanceTimersByTime(5 * 60_000); S.okumaAc('k', 2); gecir(60); await S.okumaKapat()
    expect(await sureler()).toEqual([180])
    vi.advanceTimersByTime(11 * 60_000); S.okumaAc('k', 2); gecir(90); await S.okumaKapat()
    expect((await sureler()).sort()).toEqual([180, 90].sort())
  })
  it('5 dakika dokunulmazsa sayma durur, mikrofon açıkken durmaz', async () => {
    S.okumaAc('k', 1); gecir(20 * 60, false); await S.okumaKapat()
    const [a] = await sureler()
    expect(a).toBeGreaterThan(290); expect(a).toBeLessThan(310)
    await vt.okumalar.clear(); S.okumaUnut()
    S.okumaAc('k', 1); S.mikrofonAcik(true); gecir(10 * 60, false); await S.okumaKapat()
    expect((await sureler())[0]).toBe(600)
  })
  it('uygulama arka plandayken sayılmaz', async () => {
    S.okumaAc('k', 1); gecir(90); belge.hidden = true; gecir(300); belge.hidden = false; gecir(30); await S.okumaKapat()
    const [a] = await sureler()
    expect(a).toBeGreaterThanOrEqual(119); expect(a).toBeLessThanOrEqual(121)
  })
  it('basılı kitap sayacı çalışıyorsa duraklatılır', () => {
    sayacYaz({ kitapId: 'x', sayfaBas: 0, ilk: Date.now(), birikmis: 0, devam: Date.now() })
    vi.advanceTimersByTime(30_000)
    expect(S.okumaAc('k', 1)).toBe(true)
    expect(sayacAl()).toMatchObject({ devam: null, birikmis: 30_000 })
    void S.okumaKapat()
  })
})
