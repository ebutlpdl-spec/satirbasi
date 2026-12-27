/** Sayfada çalışır: ses motorunu istenen biçimde bozar. ilk | motor | ortada | sifir | hepsi | yok */
export function bozMikrofon(tur) {
  if (!tur || tur === 'yok') return
  const Asil = window.AudioWorkletNode
  let n = 0
  window.AudioWorkletNode = class extends Asil {
    constructor(...a) {
      super(...a)
      const no = n++, bas = performance.now()
      let f = null
      this.port.addEventListener('message', (e) => {
        const g = performance.now() - bas
        if (tur === 'motor' || tur === 'hepsi' || (tur === 'ilk' && no === 0) || (tur === 'ortada' && no === 0 && g > 4000)) return
        if (tur === 'sifir') e.data.fill(0)
        f?.(e)
      })
      this.port.start()
      Object.defineProperty(this.port, 'onmessage', { get: () => f, set: (g) => { f = g } })
    }
  }
  if (tur === 'hepsi') delete window.MediaRecorder
}
