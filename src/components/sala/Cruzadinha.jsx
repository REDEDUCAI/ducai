import { useMemo, useRef, useState } from 'react'
import { gerarCruzadinha, soLetras } from '../../lib/sala'
import { PontoDaVez } from './placar'

export default function Cruzadinha({ atividade, nivel, placar }) {
  const c = useMemo(() => gerarCruzadinha(atividade.palavras), [atividade])
  // No nível fácil, a primeira letra de cada palavra já vem preenchida
  const dadas = useMemo(() => (nivel === 'facil' ? Object.fromEntries(c.palavras.map((p) => [p.casas[0], c.casas[p.casas[0]].letra])) : {}), [c, nivel])
  const [v, setV] = useState(dadas)
  const [sel, definirSel] = useState(c.palavras[0])
  const atual = useRef(sel) // o foco muda dentro do mesmo toque, antes de a tela ser redesenhada
  const setSel = (p) => { atual.current = p; definirSel(p) }
  const [casa, setCasa] = useState(null)
  const [erros, setErros] = useState([])
  const [msg, setMsg] = useState('')
  const [gab, setGab] = useState(false)
  const [dado, setDado] = useState('')
  const refs = useRef({})
  const chaves = Object.keys(c.casas)
  const cheia = (p) => p.casas.every((k) => v[k] === c.casas[k].letra)
  const pronta = chaves.every((k) => v[k] === c.casas[k].letra)
  const ir = (k) => { refs.current[k]?.focus(); refs.current[k]?.select() }
  const escolher = (p) => { setSel(p); ir(p.casas.find((k) => !v[k]) || p.casas[0]) }
  const focar = (k) => { setCasa(k); if (!atual.current?.casas.includes(k)) setSel(c.palavras.find((p) => p.casas.includes(k))) }
  // Tocar de novo na mesma casa troca entre horizontal e vertical
  const tocar = (k) => { if (casa === k) { const o = c.palavras.find((p) => p !== sel && p.casas.includes(k)); if (o) setSel(o) } }
  function digitar(k, texto) {
    const x = soLetras(texto).slice(-1)
    setV({ ...v, [k]: x }); setErros(erros.filter((e) => e !== k)); setMsg('')
    if (x) { const n = sel.casas[sel.casas.indexOf(k) + 1]; if (n) ir(n) }
  }
  function tecla(e, k) {
    const [l, col] = k.split(',').map(Number)
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]
    if (d) { e.preventDefault(); const n = `${l + d[0]},${col + d[1]}`; if (c.casas[n]) ir(n) }
    if (e.key === 'Backspace' && !v[k]) { e.preventDefault(); const n = sel.casas[sel.casas.indexOf(k) - 1]; if (n) { setV({ ...v, [n]: '' }); ir(n) } }
  }
  const revelar = (ks) => { setV({ ...v, ...Object.fromEntries(ks.map((k) => [k, c.casas[k].letra])) }); setErros(erros.filter((k) => !ks.includes(k))); setMsg('') }
  function verificar() {
    const e = chaves.filter((k) => v[k] && v[k] !== c.casas[k].letra), faltam = chaves.filter((k) => !v[k]).length
    setErros(e); setMsg(e.length ? `${e.length} ${e.length === 1 ? 'letra para corrigir' : 'letras para corrigir'} (em vermelho).` : faltam ? `Tudo certo até aqui. ${faltam === 1 ? 'Falta 1 letra' : `Faltam ${faltam} letras`}.` : '')
  }
  // Na impressão sai em branco; com o gabarito marcado, sai preenchida
  const imprimir = (g) => { setGab(g); setTimeout(() => window.print(), 100) }
  const lista = (h) => (
    <div><h3>{h ? 'Horizontais' : 'Verticais'}</h3><ol className="sl-pistas">{c.palavras.filter((p) => p.horizontal === h).sort((a, b) => a.numero - b.numero).map((p) => <li key={p.palavra} value={p.numero}><button className={(p === sel ? 'sel' : '') + (cheia(p) ? ' feita' : '')} onClick={() => escolher(p)}>{p.dicas[0]} <small>({p.letras.length} letras)</small></button></li>)}</ol></div>)
  return (
    <div className="sl-jogo sl-cruz-pag">
      <div className="so-impressao sl-cruz-cab"><h2>{atividade.titulo}{gab && ' · Gabarito'}</h2>{!gab && <p>Nome: _________________________________ Turma: ________ Data: ___/___/_____</p>}</div>
      {pronta && <div className="sl-fim"><b className="ok">🎉 Cruzadinha completa!</b><PontoDaVez placar={placar} dado={dado} aoDar={setDado} /></div>}
      <div className="sl-cruz">
        <div className="sl-grade-rolagem"><div className="sl-grade" style={{ '--c': c.colunas }}>
          {Array.from({ length: c.linhas * c.colunas }, (_, x) => {
            const k = `${Math.floor(x / c.colunas)},${x % c.colunas}`, q = c.casas[k]
            if (!q) return <i key={k} />
            return <span key={k} className={(sel?.casas.includes(k) ? 'na-palavra' : '') + (erros.includes(k) ? ' erro' : '')}>{q.numero && <small>{q.numero}</small>}
              <input ref={(el) => { refs.current[k] = el }} value={v[k] || ''} onChange={(e) => digitar(k, e.target.value)} onFocus={(e) => { focar(k); e.target.select() }} onClick={() => tocar(k)} onKeyDown={(e) => tecla(e, k)} autoComplete="off" autoCapitalize="characters" spellCheck="false" aria-label={`Linha ${+k.split(',')[0] + 1}, coluna ${+k.split(',')[1] + 1}`} />
              <b className="so-impressao">{gab ? q.letra : dadas[k] || ''}</b></span>
          })}
        </div></div>
        <div className="sl-listas">{lista(true)}{lista(false)}</div>
      </div>
      {msg && <p className="sl-msg" role="status">{msg}</p>}
      <div className="linha sl-centro">
        <button onClick={verificar}>✓ Verificar</button>
        <button className="link" disabled={!casa} onClick={() => revelar([casa])}>Revelar letra</button>
        <button className="link" onClick={() => revelar(sel.casas)}>Revelar palavra</button>
        <button className="link" onClick={() => { setV(dadas); setErros([]); setMsg(''); setDado('') }}>Recomeçar</button>
        <button className="link nao-projetar" onClick={() => imprimir(false)}>🖨 Imprimir para os alunos</button>
        <button className="link nao-projetar" onClick={() => imprimir(true)}>🔑 Imprimir o gabarito</button>
      </div>
      {c.fora.length > 0 && <p className="dica nao-projetar">Não {c.fora.length === 1 ? 'coube' : 'couberam'} no diagrama: {c.fora.join(', ')}. Palavras com letras em comum se encaixam melhor.</p>}
    </div>
  )
}
