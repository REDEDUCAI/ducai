import { useEffect, useState } from 'react'
import { carregarBncc } from '../lib/bncc'
import { situacaoHabilidades, habilidadesTrabalhadas } from '../lib/habSituacao'

// Bloco de nivelamento do plano semanal: o professor puxa uma habilidade que ficou para trás
// ou uma já trabalhada que os alunos precisam rever. Fica fora do filtro do período.
export default function BlocoNivelamento({ componente, compId, turmaId, ano, tri, inicioAno, semana, valor = [], onChange, somenteLeitura }) {
  const [lista, setLista] = useState(null)
  const [busca, setBusca] = useState('')
  useEffect(() => {
    if (!componente || !turmaId) return
    Promise.all([carregarBncc(componente), habilidadesTrabalhadas(turmaId, compId, inicioAno, semana)])
      .then(([cur, trab]) => setLista(situacaoHabilidades(cur, ano, tri || 1, trab).filter((h) => h.s === 'atrasada' || h.s === 'trabalhada' || valor.includes(h.c))))
  }, [componente, turmaId, semana, tri])
  const b = busca.trim().toLowerCase()
  const filtra = (l) => (b ? l.filter((h) => [h.c, h.t, h.u].join(' ').toLowerCase().includes(b)) : l)
  const marca = (c) => onChange(valor.includes(c) ? valor.filter((x) => x !== c) : [...valor, c])
  const item = (h) => (
    <label key={h.c} className={'hab' + (valor.includes(h.c) ? ' sel' : '')}>
      {!somenteLeitura && <input type="checkbox" checked={valor.includes(h.c)} onChange={() => marca(h.c)} />}
      <span><b>{h.c}</b> {h.t} <small className="etiquetas"><i>{h.u}{h.tri?.length ? ` · ${h.tri.map((n) => n + 'º').join(', ')} tri` : ''}</i></small></span>
    </label>)
  if (!lista) return <p className="dica">Carregando...</p>
  if (somenteLeitura) return valor.length ? <div className="habilidades">{lista.filter((h) => valor.includes(h.c)).map(item)}</div> : <p className="dica">Nenhuma habilidade de nivelamento nesta semana.</p>
  const atr = filtra(lista.filter((h) => h.s === 'atrasada')), trab = filtra(lista.filter((h) => h.s === 'trabalhada'))
  return (
    <div className="habilidades">
      <div className="linha"><input placeholder="Buscar por código ou palavra" value={busca} onChange={(e) => setBusca(e.target.value)} /><span className="dica">{valor.length} selecionada(s)</span></div>
      <details open={atr.some((h) => valor.includes(h.c)) || !!b}><summary style={{ color: '#cf222e' }}>Não trabalhadas que ficaram para trás ({atr.length})</summary>{atr.length ? atr.map(item) : <p className="dica">Nenhuma.</p>}</details>
      <details open={trab.some((h) => valor.includes(h.c)) || !!b}><summary style={{ color: '#1a7f37' }}>Já trabalhadas, para rever com a turma ({trab.length})</summary>{trab.length ? trab.map(item) : <p className="dica">Nenhuma ainda.</p>}</details>
    </div>
  )
}
