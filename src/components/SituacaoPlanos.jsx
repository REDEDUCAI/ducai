import { ANO_LETIVO, colunaComps } from '../lib/ano'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { temErer } from '../lib/erer'
import { trimestresDaRede, trimestreAtual } from '../lib/turnos'

const ROT = { rascunho: 'Rascunho', enviado: 'Enviado', aprovado: 'Aprovado', devolvido: 'Devolvido', falta: 'Sem plano' }

// Quadro turma x componente com a situação do plano trimestral em cores
export default function SituacaoPlanos({ perfil, gestor }) {
  const [d, setD] = useState(null)
  const [tri, setTri] = useState(null)
  const [visiveis, setVisiveis] = useState([1, 2, 3])
  useEffect(() => {
    trimestresDaRede(perfil).then(({ data }) => {
      // Trimestre já encerrado no calendário some da Início: ficam o atual e os futuros
      const h = new Date().toLocaleDateString('sv-SE'), at = trimestreAtual(data || [])?.numero || 1
      const v = (data || []).filter((x) => !(x.fim < h) || x.numero === at).map((x) => x.numero)
      setVisiveis(v.length ? v : [at]); setTri(at)
    })
  }, [])
  useEffect(() => {
    if (!tri) return
    Promise.all([
      gestor ? supabase.from('turmas').select('id,nome').is('dono_id', null).eq('ano_letivo', ANO_LETIVO).order('nome') : supabase.from('vinculos').select('turmas(id,nome),componentes(id,nome)').eq('professor_id', perfil.id),
      gestor ? supabase.from('componentes').select('id,nome').eq(colunaComps(), true).order('nome') : { data: null },
      supabase.from('planos_trimestrais').select('turmas_ids,turma_id,componente_id,status,erer').eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri),
    ]).then(([t, c, p]) => {
      let turmas, comps, pares
      if (gestor) { turmas = t.data || []; comps = c.data || []; pares = null }
      else {
        const v = t.data || []
        turmas = [...new Map(v.map((x) => [x.turmas.id, x.turmas])).values()].sort((a, b) => a.nome.localeCompare(b.nome))
        comps = [...new Map(v.map((x) => [x.componentes.id, x.componentes])).values()].sort((a, b) => a.nome.localeCompare(b.nome))
        pares = new Set(v.map((x) => x.turmas.id + x.componentes.id))
      }
      const st = {}, er = {}
      ;(p.data || []).forEach((x) => (x.turmas_ids?.length ? x.turmas_ids : [x.turma_id]).forEach((tid) => { st[tid + x.componente_id] = x.status; er[tid + x.componente_id] = temErer(x) }))
      setD({ turmas, comps, pares, st, er })
    })
  }, [tri])
  if (!d) return null
  if (!d.turmas.length) return <p className="dica">Nenhuma turma para mostrar.</p>
  const n = Object.keys(ROT).reduce((o, k) => ({ ...o, [k]: 0 }), {})
  d.turmas.forEach((t) => d.comps.forEach((c) => { if (!d.pares || d.pares.has(t.id + c.id)) n[d.st[t.id + c.id] || 'falta']++ }))
  return (
    <div className="cartao">
      <div className="linha entre">
        <h3>Situação dos planos · {tri}º trimestre</h3>
        <div className="abas">{visiveis.map((x) => <button key={x} className={tri === x ? '' : 'link'} onClick={() => setTri(x)}>{x}º</button>)}</div>
      </div>
      <div className="legenda">{Object.entries(ROT).map(([k, r]) => <span key={k} className={'st st-' + k}>{r}: {n[k]}</span>)}<small className="dica">ERER = plano com proposta de Educação para as Relações Étnico-Raciais</small></div>
      <div className="rolagem">
        <table className="situacao-tab">
          <thead><tr><th>Turma</th>{d.comps.map((c) => <th key={c.id}>{c.nome}</th>)}</tr></thead>
          <tbody>{d.turmas.map((t) => (
            <tr key={t.id}><td><b>{t.nome}</b></td>{d.comps.map((c) => {
              if (d.pares && !d.pares.has(t.id + c.id)) return <td key={c.id} />
              const s = d.st[t.id + c.id] || 'falta'
              return <td key={c.id}><span className={'st st-' + s}>{ROT[s]}</span>{d.er[t.id + c.id] && <small className="erer-selo" title="Plano com proposta de ERER">ERER</small>}</td>
            })}</tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  )
}
