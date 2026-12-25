// Sons feitos no próprio navegador (sem arquivos): cidade ao fundo, pássaros, acerto, alerta e conquista.
export function criarSom() {
  let ctx, ambiente, timer, ligado = true
  const nota = (f, dur, quando = 0, vol = 0.12, tipo = 'sine') => {
    if (!ligado || !ctx) return
    const o = ctx.createOscillator(), g = ctx.createGain(), i = ctx.currentTime + quando
    o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(vol, i); g.gain.exponentialRampToValueAtTime(0.001, i + dur)
    o.connect(g).connect(ctx.destination); o.start(i); o.stop(i + dur)
  }
  return {
    iniciar() {
      const A = window.AudioContext || window.webkitAudioContext
      if (ctx || !A) return
      ctx = new A()
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0)
      let u = 0; for (let i = 0; i < d.length; i++) { u = (u + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = u * 3 }
      const fonte = ctx.createBufferSource(); fonte.buffer = buf; fonte.loop = true
      ambiente = ctx.createGain(); ambiente.gain.value = ligado ? 0.06 : 0; fonte.connect(ambiente).connect(ctx.destination); fonte.start()
      timer = setInterval(() => { const f = 2200 + Math.random() * 900; nota(f, 0.09, 0, 0.03); nota(f * 1.2, 0.09, 0.12, 0.03) }, 4500)
    },
    ligar(v) { ligado = v; if (ambiente) ambiente.gain.value = v ? 0.06 : 0 },
    toque: () => nota(660, 0.08),
    acerto: () => { nota(660, 0.15); nota(880, 0.2, 0.12) },
    erro: () => { nota(240, 0.25, 0, 0.12, 'square'); nota(180, 0.3, 0.2, 0.12, 'square') },
    conquista: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, 0.25, i * 0.14)),
    fechar() { clearInterval(timer); ctx?.close(); ctx = null },
  }
}
