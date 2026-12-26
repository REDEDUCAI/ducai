import { useEffect, useState } from 'react'
import { NIVEIS, CORES, embaralhar, letrasDe, palavrasValidas } from '../../lib/sala'
import Letreiro, { ALFABETO, Dicas } from './Letreiro'
import { PontoDaVez } from './placar'

// Forca com balões: cada erro estoura um balão
export default function Forca({ atividade, nivel, placar }) {
  const [lista] = useState(() => embaralhar(palavrasValidas(atividade.palavras)))
  const max = NIVEIS[nivel].erros
  const [i, setI] = useState(0)
  const [usadas, setUsadas] = useState([])
  const [dicas, setDicas] = useState(NIVEIS[nivel].dicas)
  const [mostrar, setMostrar] = useState(false)
  const [dado, setDado] = useState('')
  const p = lista[i], letras = letrasDe(p.palavra)
  const erros = usadas.filter((x) => !letras.includes(x)).length
  const ganhou = letras.every((x) => usadas.includes(x)), perdeu = erros >= max, fim = ganhou || perdeu || mostrar
  const usar = (x) => { if (!fim && !usadas.includes(x)) setUsadas([...usadas, x]) }
  const abrir = (k) => { setI(k); setUsadas([]); setDicas(NIVEIS[nivel].dicas); setMostrar(false); setDado('') }
  useEffect(() => {
    const f = (e) => { if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const x = e.key.toUpperCase(); if (/^[A-Z]$/.test(x)) usar(x) }
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f)
  })
  return (
    <div className="sl-jogo">
      <div className="sl-baloes" aria-label={`${max - erros} de ${max} balões`}>{Array.from({ length: max }, (_, k) => (
        <svg key={k} viewBox="0 0 40 62" className={k < erros ? 'estourou' : ''}><path d="M20 44 Q16 53 21 61" stroke="#718096" fill="none" strokeWidth="1.5" /><ellipse cx="20" cy="22" rx="16" ry="20" fill={CORES[k % CORES.length]} /><path d="M16 46 L20 41 L24 46 Z" fill={CORES[k % CORES.length]} /></svg>))}</div>
      <Letreiro palavra={p.palavra} reveladas={fim ? letras : usadas} />
      <Dicas dicas={p.dicas} n={dicas} />
      {fim ? <div className="sl-fim"><b className={ganhou ? 'ok' : ''}>{ganhou ? '🎉 Acertou!' : perdeu ? 'Os balões acabaram. A palavra era esta.' : 'A palavra era esta.'}</b>
        {ganhou && <PontoDaVez placar={placar} dado={dado} aoDar={setDado} />}
        {i + 1 < lista.length ? <button className="sl-grande" onClick={() => { abrir(i + 1); placar.proxima() }}>Próxima palavra ›</button> : <button className="sl-grande" onClick={() => abrir(0)}>Jogar de novo</button>}
      </div> : <>
        <div className="sl-teclado">{ALFABETO.map((x) => <button key={x} disabled={usadas.includes(x)} className={usadas.includes(x) ? (letras.includes(x) ? 'certa' : 'errada') : ''} onClick={() => usar(x)}>{x}</button>)}</div>
        <div className="linha sl-centro">
          {dicas < p.dicas.length && <button className="link" onClick={() => setDicas(dicas + 1)}>💡 Mais uma dica</button>}
          <button className="link" onClick={() => setMostrar(true)}>Mostrar a palavra</button>
        </div></>}
      <p className="dica sl-centro-t">Palavra {i + 1} de {lista.length}</p>
    </div>
  )
}
