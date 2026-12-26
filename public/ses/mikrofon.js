// Mikrofondan gelen sesi parçalar hâlinde uygulamaya verir (AudioWorklet).
class Mikrofon extends AudioWorkletProcessor {
  constructor() {
    super()
    this.t = new Float32Array(4096)
    this.n = 0
    this.acik = true
    this.port.onmessage = (e) => {
      if (e.data === 'kapat') { this.port.postMessage(this.t.slice(0, this.n)); this.n = 0; this.acik = false; this.port.postMessage('bitti') }
    }
  }
  process(girdi) {
    const x = girdi[0] && girdi[0][0]
    if (x && this.acik) for (let i = 0; i < x.length; i++) {
      this.t[this.n++] = x[i]
      if (this.n === this.t.length) { this.port.postMessage(this.t.slice()); this.n = 0 }
    }
    return this.acik
  }
}
registerProcessor('mikrofon', Mikrofon)
