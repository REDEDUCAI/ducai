import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { escolaDoContexto, municipioDoContexto, redeDoContexto } from '../lib/modo'
import { iso, soma, segunda, hora, DIAS, PRIORIDADES, SITUACOES, carregarCompromissos, eventosDaRede, noDia } from '../lib/planner'

// Tela inicial: prioridades da semana em três quadros e a agenda da semana
export default function PlannerResumo({ perfil }) {
  const [comps, setComps] = useState(null)
  const [eventos, setEventos] = useState([])
  const de = segunda(new Date(new Date().setHours(0, 0, 0, 0))), ate = soma(de, 6)
  useEffect(() => {
    carregarCompromissos(perfil, escolaDoContexto(perfil), de, ate).then(({ data }) => setComps(data || []))
    eventosDaRede(redeDoContexto(perfil), de, ate, municipioDoContexto(perfil)).then(setEventos)
  }, [])
  if (!comps) return null
  return (
    <div className="cartao pl-resumo">
      <div className="linha entre"><h3>📒 Planner da semana</h3><Link to="/planner" className="btn-secundario">📒 Abrir planner <span aria-hidden="true">→</span></Link></div>
      <div className="pl-prioridades">
        {PRIORIDADES.map((p) => {
          const lista = comps.filter((c) => c.prioridade === p.id && c.situacao !== 'cancelado')
          return (
            <div key={p.id} className={`pl-quadro q-${p.id}`}>
              <h4>{p.nome.toUpperCase()} <span>{lista.filter((c) => c.situacao === 'pendente').length} pendente(s)</span></h4>
              {lista.slice(0, 4).map((c) => <div key={c.id} className="pl-q-item"><span>{c.situacao === 'cumprido' ? '✓ ' : c.situacao === 'nao_cumprido' ? '✗ ' : ''}{c.titulo}</span><small>{DIAS[(new Date(c.inicio).getDay() + 6) % 7]} {c.dia_inteiro ? '' : hora(c.inicio)} · {SITUACOES[c.situacao]}</small></div>)}
              {lista.length > 4 && <small>+ {lista.length - 4}</small>}
              {!lista.length && <small className="dica">Nada nesta semana.</small>}
            </div>
          )
        })}
      </div>
      <div className="pl-agenda-sem">
        {Array.from({ length: 7 }, (_, i) => {
          const d = soma(de, i), dia = iso(d)
          const itens = comps.filter((c) => iso(new Date(c.inicio)) === dia)
          return (
            <div key={dia} className={`pl-ag-dia${dia === iso(new Date()) ? ' hoje' : ''}`}>
              <b>{DIAS[i]} {d.getDate()}</b>
              {noDia(eventos, dia).map((e) => <div key={e.id} className={`pl-ev ev-${e.tipo}`}>🏛 {e.titulo}</div>)}
              {itens.map((c) => <div key={c.id} className={`pl-comp pri-${c.prioridade || 'nd'} sit-${c.situacao}`}><b>{c.dia_inteiro ? '' : hora(c.inicio) + ' '}{c.titulo}</b></div>)}
              {!itens.length && !noDia(eventos, dia).length && <small className="dica">Livre</small>}
            </div>
          )
        })}
      </div>
    </div>
  )
}
