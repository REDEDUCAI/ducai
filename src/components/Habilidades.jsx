import { useEffect, useMemo, useState } from 'react'
import { carregarBncc } from '../lib/bncc'

// Seletor de habilidades: Currículo do ES (Orientações Curriculares SEDU 2026) + BNCC.
// Por padrão mostra as habilidades do ano e do trimestre; "limitar" restringe às do plano trimestral.
export default function Habilidades({ componente, ano, trimestre, valor, onChange, somenteLeitura, limitar, prioritarias, onPrioritarias, soPeriodo }) {
  const [todas, setTodas] = useState([])
  const [busca, setBusca] = useState('')
  const [verTodas, setVerTodas] = useState(false)
  useEffect(() => { carregarBncc(componente).then(setTodas) }, [componente])

  const lista = useMemo(() => {
    let l = todas.filter((h) => !ano || h.a.includes(ano))
    if (somenteLeitura) return l.filter((h) => valor.includes(h.c))
    const b = busca.trim().toLowerCase()
    if (soPeriodo || (!verTodas && !b)) {
      if (limitar?.length) l = l.filter((h) => limitar.includes(h.c) || valor.includes(h.c))
      else if (trimestre) l = l.filter((h) => h.tri.includes(trimestre) || valor.includes(h.c))
    }
    if (b) l = l.filter((h) => [h.c, h.t, h.o, h.u, h.e, h.d].join(' ').toLowerCase().includes(b))
    return l
  }, [todas, ano, trimestre, busca, limitar, verTodas, somenteLeitura, valor, soPeriodo])

  const grupos = lista.reduce((g, h) => ((g[h.u || 'Outras'] ||= []).push(h), g), {})
  const marca = (c) => {
    const sai = valor.includes(c)
    onChange(sai ? valor.filter((x) => x !== c) : [...valor, c])
    if (sai && prioritarias?.includes(c)) onPrioritarias(prioritarias.filter((x) => x !== c))
  }
  const prio = (e, c) => { e.preventDefault(); onPrioritarias(prioritarias.includes(c) ? prioritarias.filter((x) => x !== c) : [...prioritarias, c]) }
  const filtroTxt = limitar?.length ? 'só as do plano trimestral' : trimestre ? `só as do ${trimestre}º trimestre (Currículo ES)` : ''

  return (
    <div className="habilidades">
      {!somenteLeitura && (
        <div className="linha">
          <input placeholder={soPeriodo ? 'Buscar por código ou palavra (habilidades do período)' : 'Buscar por código ou palavra (procura em todo o ano)'} value={busca} onChange={(e) => setBusca(e.target.value)} />
          <span className="dica">{valor.length} selecionada(s) · {lista.length} na lista</span>
          {filtroTxt && !soPeriodo && <label className="dica"><input type="checkbox" checked={verTodas} onChange={(e) => setVerTodas(e.target.checked)} /> mostrar todas do ano (hoje: {filtroTxt})</label>}
        </div>
      )}
      {Object.entries(grupos).map(([u, hs]) => (
        <details key={u} open={somenteLeitura || !!busca || hs.length <= 12 || hs.some((h) => valor.includes(h.c))}>
          <summary>{u} <span className="dica">({hs.filter((h) => valor.includes(h.c)).length}/{hs.length})</span></summary>
          {hs.map((h) => (
            <label key={h.c} className={'hab' + (valor.includes(h.c) ? ' sel' : '')}>
              {!somenteLeitura && <input type="checkbox" checked={valor.includes(h.c)} onChange={() => marca(h.c)} />}
              <span>
                <b>{h.c}</b> {h.t}
                {prioritarias && valor.includes(h.c) && (somenteLeitura
                  ? prioritarias.includes(h.c) && <span className="prio on">★ Prioritária</span>
                  : <button type="button" className={'prio' + (prioritarias.includes(h.c) ? ' on' : '')} title="Marcar como habilidade prioritária" onClick={(e) => prio(e, h.c)}>{prioritarias.includes(h.c) ? '★ Prioritária' : '☆ Marcar como prioritária'}</button>)}
                <small className="etiquetas">
                  {h.tri.length ? <i>{h.tri.map((n) => n + 'º').join(', ')} tri</i> : <i className="bncc">BNCC · sem trimestre no Currículo ES</i>}
                  {h.o && <> · {h.o}</>}
                </small>
                {(h.e || (h.d && h.d !== 'Não há.')) && (
                  <small className="extra">{h.e && <>Expectativas: {h.e}</>}{h.d && h.d !== 'Não há.' && <> · Descritores: {h.d}</>}</small>
                )}
              </span>
            </label>
          ))}
        </details>
      ))}
      {!lista.length && <p className="dica">Nenhuma habilidade para mostrar.</p>}
      <p className="dica">Fontes: Orientações Curriculares 2026 (SEDU-ES, Currículo do Espírito Santo) e BNCC (MEC, 2018).</p>
    </div>
  )
}
