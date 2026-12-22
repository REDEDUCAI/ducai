import { useEffect, useRef, useState } from 'react'
import { CORES } from '../../lib/sala'

// Roleta desenhada na própria tela. escolher() devolve { i, n }: a fatia sorteada e o total de fatias deste giro
// (a lista pode mudar no início do giro, nunca na parada, para a seta continuar em cima do resultado).
export default function Roda({ itens, escolher, aoParar, rotulo = 'Girar', travada }) {
  const [ang, setAng] = useState(0)
  const [girando, setGirando] = useState(false)
  const quadro = useRef(0)
  const parar = useRef(aoParar)
  parar.current = aoParar
  useEffect(() => () => { cancelAnimationFrame(quadro.current); clearTimeout(quadro.fim) }, [])
  const n = itens.length, fatia = 360 / (n || 1)
  function girar() {
    if (girando || travada || !n) return
    const sorteio = escolher()
    if (!sorteio) return
    const i = sorteio.i, larg = 360 / sorteio.n
    const de = ang % 360
    const ate = 360 * 5 - (i + 0.5) * larg + (Math.random() - 0.5) * larg * 0.6
    const t0 = performance.now(), dura = 2800
    let acabou = false
    const fim = () => { if (acabou) return; acabou = true; cancelAnimationFrame(quadro.current); setAng(ate); setGirando(false); parar.current(i) }
    const passo = (t) => { const x = Math.min(1, (t - t0) / dura); setAng(de + (ate - de) * (1 - (1 - x) ** 3)); if (x < 1) quadro.current = requestAnimationFrame(passo); else fim() }
    setGirando(true); quadro.current = requestAnimationFrame(passo)
    quadro.fim = setTimeout(fim, dura + 400) // garante o resultado mesmo se a aba ficar em segundo plano
  }
  const p = (g, r = 100) => [r * Math.sin((g * Math.PI) / 180), -r * Math.cos((g * Math.PI) / 180)].map((x) => x.toFixed(2)).join(' ')
  const corDe = (i) => (n > 1 && i === n - 1 && i % CORES.length === 0 ? CORES[1] : CORES[i % CORES.length])
  const letra = Math.min(8.4, Math.max(4.6, 150 / n))
  return (
    <div className="sl-roda">
      <svg viewBox="-106 -112 212 218" onClick={girar} role="img" aria-label="Roleta">
        <g transform={`rotate(${ang.toFixed(2)})`}>
          {n < 2 ? <circle r="100" fill={CORES[0]} /> : itens.map((_, i) => <path key={i} d={`M0 0 L${p(i * fatia)} A100 100 0 ${fatia > 180 ? 1 : 0} 1 ${p((i + 1) * fatia)} Z`} fill={corDe(i)} stroke="#fff" strokeWidth=".8" />)}
          {itens.map((t, i) => <text key={i} transform={`rotate(${(i + 0.5) * fatia - 90}) translate(94 0)`} fontSize={letra} textAnchor="end" dominantBaseline="central" fill="#fff" fontWeight="700">{t.length > 16 ? t.slice(0, 15) + '…' : t}</text>)}
        </g>
        <circle r="15" fill="#fff" /><path d="M-8 -111 L8 -111 L0 -92 Z" fill="#12306b" stroke="#fff" strokeWidth="1.5" />
      </svg>
      <button className="sl-grande verde" onClick={girar} disabled={girando || travada || !n}>{girando ? 'Girando…' : '🎡 ' + rotulo}</button>
    </div>
  )
}
