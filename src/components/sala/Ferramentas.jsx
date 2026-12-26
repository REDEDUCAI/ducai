import { useEffect, useState } from 'react'
import { useProjecao } from '../../lib/projecao'

const hms = (s) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].filter((x, i) => i || x).map((x) => String(x).padStart(2, '0')).join(':')

// Bipe curto ao fim do tempo, feito no próprio aparelho
function bipe() {
  try { const c = new AudioContext(), o = c.createOscillator(); o.frequency.value = 880; o.connect(c.destination); o.start(); o.stop(c.currentTime + 0.8); o.onended = () => c.close() } catch { /* sem som */ }
}

// Conta a partir da hora do aparelho, para não atrasar se a aba ficar em segundo plano
function Tempo({ regressivo }) {
  const [min, setMin] = useState(5)
  const [base, setBase] = useState(0) // segundos já contados antes da última pausa
  const [inicio, setInicio] = useState(null)
  const [, setTique] = useState(0)
  useEffect(() => { if (!inicio) return; const t = setInterval(() => setTique((x) => x + 1), 250); return () => clearInterval(t) }, [inicio])
  const passou = base + (inicio ? Math.floor((Date.now() - inicio) / 1000) : 0)
  const valor = regressivo ? Math.max(0, min * 60 - passou) : passou
  useEffect(() => { if (regressivo && inicio && !valor) { setBase(min * 60); setInicio(null); bipe() } }, [valor, inicio])
  const zerar = () => { setBase(0); setInicio(null) }
  return (
    <div className="sl-jogo">
      {regressivo && <label className="campo-rotulo nao-projetar">Minutos<select value={min} onChange={(e) => { setMin(Number(e.target.value)); zerar() }}>{[1, 2, 3, 5, 10, 15, 20, 30, 45, 50].map((x) => <option key={x}>{x}</option>)}</select></label>}
      <p className="sl-relogio" role="timer">{regressivo && !valor ? 'Tempo!' : hms(valor)}</p>
      <div className="linha sl-centro">
        <button className="sl-grande verde" disabled={regressivo && !valor} onClick={() => { if (inicio) { setBase(passou); setInicio(null) } else setInicio(Date.now()) }}>{inicio ? '⏸ Pausar' : '▶ Iniciar'}</button>
        <button className="link" disabled={!passou && !inicio} onClick={zerar}>Zerar</button>
      </div>
    </div>
  )
}
function Relogio() {
  const [h, setH] = useState(new Date())
  useEffect(() => { const t = setInterval(() => setH(new Date()), 1000); return () => clearInterval(t) }, [])
  return <div className="sl-jogo"><p className="sl-relogio">{h.toLocaleTimeString('pt-BR')}</p></div>
}
const LUZES = [['#c0392b', 'Silêncio'], ['#d69e2e', 'Falar baixo'], ['#2e7d4f', 'Conversa liberada']]
function Semaforo() {
  const [i, setI] = useState(2)
  return <div className="sl-jogo"><div className="sl-semaforo">{LUZES.map(([cor, t], k) => <button key={t} aria-pressed={k === i} aria-label={t} style={{ background: cor }} className={k === i ? 'on' : ''} onClick={() => setI(k)} />)}</div><p className="sl-msg" role="status">{LUZES[i][1]}</p></div>
}
function Quadro() {
  const [texto, setTexto] = useState(sessionStorage.getItem('ducai-sala-quadro') || '')
  return <div className="sl-jogo"><textarea className="sl-quadro" rows={8} value={texto} aria-label="Quadro de instruções" placeholder="Escreva as instruções da atividade" onChange={(e) => { setTexto(e.target.value); sessionStorage.setItem('ducai-sala-quadro', e.target.value) }} /></div>
}

export const FERRAMENTAS = {
  relogio: ['🕒', 'Relógio', Relogio], cronometro: ['⏱', 'Cronômetro', () => <Tempo />], temporizador: ['⏳', 'Temporizador', () => <Tempo regressivo />],
  semaforo: ['🚦', 'Semáforo', Semaforo], quadro: ['📝', 'Quadro', Quadro],
}

// Uma ferramenta em tela própria, com o botão de projetar (usada na Sala e na Sala sem internet)
export function Ferramenta({ k, voltar }) {
  const [icone, nome, Tela] = FERRAMENTAS[k]
  const proj = useProjecao()
  return (
    <section ref={proj.ref} className={'sl-tela' + (proj.on ? ' projetando' : '')}>
      {voltar}
      <div className="linha sl-entre sl-topo"><h2>{icone} {nome}</h2><button onClick={proj.alternar}>{proj.on ? '✕ Sair da projeção' : '📺 Projetar'}</button></div>
      <Tela />
    </section>
  )
}
