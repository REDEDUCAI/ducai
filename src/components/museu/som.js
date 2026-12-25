// Sons criados no próprio aparelho (Web Audio): nada é baixado.
let ctx, saida, parar = []

export function ligarSom() {
  if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); saida = ctx.createGain(); saida.gain.value = .5; saida.connect(ctx.destination) }
  ctx.resume()
}
export const volume = (v) => { if (saida) saida.gain.value = v ? .5 : 0 }

function ruido(tipo, freq, ganho, ondas = 0, q = .7) {
  const n = ctx.sampleRate * 2, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0)
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1
  const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true
  const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = q
  const g = ctx.createGain(); g.gain.value = ganho
  s.connect(f); f.connect(g); g.connect(saida); s.start(); parar.push(() => s.stop())
  if (ondas) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = ondas; lg.gain.value = ganho * .8; l.connect(lg); lg.connect(g.gain); l.start(); parar.push(() => l.stop()) }
}
function nota(freq, dur, forma = 'sine', ganho = .15, desliza = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime
  o.type = forma; o.frequency.setValueAtTime(freq, t)
  if (desliza) o.frequency.exponentialRampToValueAtTime(freq * desliza, t + dur)
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(ganho, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + dur)
  o.connect(g); g.connect(saida); o.start(t); o.stop(t + dur + .05)
}
const cada = (ms, f) => { let i = 0; const id = setInterval(() => ctx.state === 'running' && f(i++), ms); parar.push(() => clearInterval(id)) }
// Melodias próprias, na escala pentatônica
const ESCALA = [262, 294, 330, 392, 440, 523, 587, 659]
const melodia = (ms, notas, forma, dur, ganho = .14, oitava = 1) => cada(ms, (i) => { const n = notas[i % notas.length]; if (n >= 0) nota(ESCALA[n] * oitava, dur, forma, ganho) })
const sorte = (p, f) => { if (Math.random() < p) f() }
const passaro = () => { const f = 1800 + Math.random() * 1600; nota(f, .12, 'sine', .07, 1.3); setTimeout(() => ctx && nota(f * 1.1, .1, 'sine', .06, .8), 140) }

const SONS = {
  vento: () => ruido('bandpass', 420, .3, .13, 1.2),
  mar: () => { ruido('lowpass', 700, .4, .11); ruido('highpass', 2500, .03, .11) },
  agua: () => { ruido('lowpass', 500, .18, .3); cada(700, () => sorte(.5, () => nota(500 + Math.random() * 500, .15, 'sine', .05, 1.6))) },
  chuva: () => { ruido('highpass', 1500, .16); ruido('lowpass', 250, .2, .07); cada(5000, () => sorte(.6, () => nota(60, 2, 'sawtooth', .12, .6))) },
  floresta: () => { ruido('bandpass', 900, .06, .1); cada(900, () => sorte(.45, passaro)); cada(400, () => sorte(.5, () => nota(4200, .05, 'square', .012))) },
  passaros: () => { cada(1100, () => sorte(.6, passaro)); melodia(900, [0, 2, 4, -1, 5, 4, 2, -1], 'sine', .8, .06) },
  campo: () => { ruido('bandpass', 500, .1, .09); cada(1300, () => sorte(.4, passaro)); melodia(600, [0, -1, 2, 3, -1, 2, 0, -1], 'triangle', .5, .06) },
  areia: () => { ruido('bandpass', 1200, .1, .07, 2); melodia(850, [4, 3, 2, -1, 1, 0, -1, 2], 'sine', .9, .08) },
  fogo: () => { ruido('lowpass', 300, .2); cada(150, () => sorte(.3, () => nota(900 + Math.random() * 2000, .02, 'square', .03))) },
  murmurio: () => { ruido('bandpass', 320, .25, .9, 2); melodia(520, [0, 4, 2, 4, 1, 5, 3, 5], 'triangle', .4, .05) },
  tambor: () => cada(230, (i) => { const p = i % 8; if (p === 0 || p === 3 || p === 6) nota(95, .25, 'sine', .4, .5); else if (p === 2 || p === 5) nota(190, .12, 'sine', .15, .7) }),
  flauta: () => { ruido('bandpass', 700, .05, .1); melodia(800, [2, 4, 5, -1, 4, 2, 1, -1, 0, 1, 2, -1], 'sine', 1, .13, 2) },
  cordas: () => melodia(420, [0, 2, 3, 5, 3, 2, 1, 4, 6, 4, 1, -1], 'triangle', 1.2, .12),
  violao: () => melodia(300, [0, 3, 5, 3, 1, 4, 6, 4, 2, 5, 7, 5], 'sawtooth', .6, .05, .5),
  piano: () => cada(380, (i) => { nota(ESCALA[[0, 2, 4, 5, 4, 2][i % 6]] * 2, .5, 'triangle', .12); if (i % 3 === 0) nota(ESCALA[[0, 3][(i / 3) % 2]] / 2, .9, 'triangle', .14) }),
  ninar: () => melodia(650, [4, -1, 2, 4, -1, 2, 5, 4, 3, 2, 1, -1, 0, -1], 'sine', 1.1, .13),
  caixinha: () => melodia(330, [4, 5, 7, 5, 4, 2, 3, -1, 2, 3, 5, 3, 2, 0, 1, -1], 'sine', .7, .09, 2),
  sinos: () => cada(1400, (i) => { const f = ESCALA[[0, 4, 2, 5][i % 4]]; nota(f, 2.4, 'sine', .12); nota(f * 2.76, 1.2, 'sine', .03) }),
  circo: () => { melodia(210, [0, 2, 4, 5, 4, 2, 6, 4], 'square', .18, .04, 2); cada(420, (i) => nota(i % 2 ? 165 : 110, .2, 'triangle', .2)) },
}
export function tocar(tipo) {
  silencio()
  if (ctx) (SONS[tipo] || SONS.vento)()
}
export function silencio() { parar.forEach((f) => f()); parar = [] }
export const acerto = (certa) => ctx && (certa ? [0, 2, 4, 7] : [3, 1]).forEach((n, i) => setTimeout(() => nota(ESCALA[n] * 2, .35, 'triangle', .16), i * 110))
