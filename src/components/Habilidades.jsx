import { useEffect, useMemo, useState } from 'react'
import { carregarBncc } from '../lib/bncc'

// Seletor de habilidades BNCC. "limitar" restringe às habilidades informadas (ex.: as do plano trimestral).
export default function Habilidades({ componente, ano, valor, onChange, somenteLeitura, limitar }) {
  const [todas, setTodas] = useState([])
  const [busca, setBusca] = useState('')
  const [verTodas, setVerTodas] = useState(false)
  useEffect(() => { carregarBncc(componente).then(setTodas) }, [componente])

  const lista = useMemo(() => {
    let l = todas.filter((h) => !ano || h.a.includes(ano))
    if (limitar?.length && !verTodas) l = l.filter((h) => limitar.includes(h.c))
    if (somenteLeitura) l = l.filter((h) => valor.includes(h.c))
    const b = busca.trim().toLowerCase()
    if (b) l = l.filter((h) => (h.c + ' ' + h.t + ' ' + h.o + ' ' + h.u).toLowerCase().includes(b))
    return l
  }, [todas, ano, busca, limitar, verTodas, somenteLeitura, valor])

  const grupos = lista.reduce((g, h) => ((g[h.u || 'Outras'] ||= []).push(h), g), {})
  const marca = (c) => onChange(valor.includes(c) ? valor.filter((x) => x !== c) : [...valor, c])

  return (
    <div className="habilidades">
      {!somenteLeitura && (
        <div className="linha">
          <input placeholder="Buscar por código, palavra ou objeto de conhecimento" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <span className="dica">{valor.length} selecionada(s)</span>
          {limitar?.length > 0 && <label className="dica"><input type="checkbox" checked={verTodas} onChange={(e) => setVerTodas(e.target.checked)} /> mostrar também habilidades fora do plano trimestral</label>}
        </div>
      )}
      {Object.entries(grupos).map(([u, hs]) => (
        <details key={u} open={somenteLeitura || !!busca || hs.some((h) => valor.includes(h.c))}>
          <summary>{u} <span className="dica">({hs.filter((h) => valor.includes(h.c)).length}/{hs.length})</span></summary>
          {hs.map((h) => (
            <label key={h.c} className={'hab' + (valor.includes(h.c) ? ' sel' : '')}>
              {!somenteLeitura && <input type="checkbox" checked={valor.includes(h.c)} onChange={() => marca(h.c)} />}
              <span><b>{h.c}</b> {h.t}{h.o && <small> · {h.o}</small>}</span>
            </label>
          ))}
        </details>
      ))}
      {!lista.length && <p className="dica">Nenhuma habilidade para mostrar.</p>}
      <p className="dica">Fonte: BNCC (MEC, 2018).</p>
    </div>
  )
}
