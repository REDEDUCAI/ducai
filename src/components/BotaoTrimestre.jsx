import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { estadosTrimestre, trimestreDoPainel } from '../lib/turnos'

const fmt = (d) => d.split('-').reverse().join('/')
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

// Trimestre atual por turno: cinza (aguardando a data), vermelho ABRIR, verde ABERTO, laranja EM ENCERRAMENTO, grafite FECHADO
export default function BotaoTrimestre({ perfil, gestor }) {
  const [itens, setItens] = useState([])
  useEffect(() => {
    const escola = perfil.escola_id
    if (!escola) return
    supabase.from('turmas').select('turno').eq('escola_id', escola).then(async (tu) => {
      const daEscola = [...new Set((tu.data || []).map((x) => x.turno || 'Matutino'))]
      const meus = (perfil.turnos || []).length ? perfil.turnos.filter((x) => daEscola.includes(x)) : daEscola
      const r = await Promise.all(meus.map((turno) => estadosTrimestre(escola, turno).then(({ data }) => ({ turno, e: trimestreDoPainel(data || []) }))))
      setItens(r.filter((x) => x.e))
    })
  }, [perfil.id])
  if (!itens.length) return null
  return (
    <div className="botoes-tri">
      {itens.map(({ turno, e }) => {
        const n = e.numero
        let cls = e.estado, titulo, sub
        if (e.estado === 'aguardando' && hoje() < e.inicio) { cls = 'espera'; titulo = `${n}º TRIMESTRE`; sub = `abre em ${fmt(e.inicio)} · ${turno}` }
        else if (e.estado === 'aguardando') { cls = 'abrir'; titulo = `ABRIR ${n}º TRIMESTRE`; sub = turno }
        else if (e.estado === 'aberto') { titulo = `${n}º TRIMESTRE ABERTO`; sub = `até ${fmt(e.fim)} · ${turno}` }
        else if (e.estado === 'encerramento') { titulo = `${n}º TRIMESTRE EM ENCERRAMENTO`; sub = `até ${fmt(e.limite)} · ${turno}` }
        else { titulo = `${n}º TRIMESTRE FECHADO`; sub = turno }
        const txt = <><b>{titulo}</b><small>{sub}</small></>
        const c = 'botao-tri ' + cls
        return gestor ? <Link key={turno} to={`/iniciar-trimestre?turno=${turno}&tri=${n}`} className={c}>{txt}</Link> : <div key={turno} className={c}>{txt}</div>
      })}
    </div>
  )
}
