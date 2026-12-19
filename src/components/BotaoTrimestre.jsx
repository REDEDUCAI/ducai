import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { estadosTrimestre, trimestreDoPainel, NOME_ESTADO } from '../lib/turnos'

const fmt = (d) => d.split('-').reverse().join('/')
const hoje = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })

// Trimestre atual por turno: cinza (aguardando a data), vermelho ABRIR, verde ABERTO, laranja EM ENCERRAMENTO, grafite FECHADO
export default function BotaoTrimestre({ perfil, gestor }) {
  const [itens, setItens] = useState([])
  useEffect(() => {
    const escola = perfil.escola_id
    if (!escola) return
    supabase.from('turmas').select('turno').eq('escola_id', escola).is('dono_id', null).then(async (tu) => {
      const daEscola = [...new Set((tu.data || []).map((x) => x.turno || 'Matutino'))]
      const meus = (perfil.turnos || []).length ? perfil.turnos.filter((x) => daEscola.includes(x)) : daEscola
      const r = await Promise.all(meus.map((turno) => estadosTrimestre(escola, turno).then(({ data }) => ({ turno, e: trimestreDoPainel(data || []) }))))
      setItens(r.filter((x) => x.e))
    })
  }, [perfil.id])
  if (!itens.length || perfil.escolas?.modo === 'avulsa') return null
  return (
    <div className="botoes-tri">
      <Link to="/registro" className="tri-registro" title="Registro rápido de conduta"><span>⚡</span><small>REGISTROS</small></Link>
      {(gestor || perfil.secretaria) && <Link to="/busca-ativa" className="tri-registro busca" title="Busca Ativa: alunos com faltas elevadas"><span>🚸</span><small>BUSCA ATIVA</small></Link>}
      <div className="tri-col">
      <div className="tri-botoes">
      {itens.map(({ turno, e }) => {
        const n = e.numero
        let cls = e.estado, titulo, sub
        if (e.estado === 'aguardando' && hoje() < e.inicio) { cls = 'espera'; titulo = `${n}º TRIMESTRE`; sub = `abre em ${fmt(e.inicio)} · ${turno}` }
        else if (e.estado === 'aguardando') { cls = 'abrir'; titulo = `ABRIR ${n}º TRIMESTRE`; sub = turno }
        else if (e.estado === 'aberto') { titulo = `${n}º TRIMESTRE ABERTO`; sub = `até ${fmt(e.fim)} · ${turno}` }
        else if (e.estado === 'encerramento') { titulo = `${n}º TRIMESTRE EM ENCERRAMENTO`; sub = `até ${fmt(e.limite)} · ${turno}` }
        else { titulo = `${n}º TRIMESTRE FECHADO`; sub = turno }
        const txt = <><span className="tri-sit">Situação: {cls === 'espera' ? 'Aguardando a data de início' : cls === 'abrir' ? 'Pronto para abrir' : NOME_ESTADO[e.estado]}</span><b>{titulo}</b><small>{sub}</small></>
        const c = 'botao-tri ' + cls
        // Gestor abre/gerencia o trimestre; professor vai ao seu plano do trimestre
        return <Link key={turno} to={gestor ? `/iniciar-trimestre?turno=${turno}&tri=${n}` : '/plano-trimestral'} className={c} title={gestor ? 'Gerenciar o trimestre' : 'Ver meu plano do trimestre'}>{txt}</Link>
      })}
      </div>
      <div className="legenda-tri">
        <span><i className="espera" />Aguardando a data</span><span><i className="abrir" />Pronto para abrir</span>
        <span><i className="aberto" />Aberto</span><span><i className="encerramento" />Em encerramento</span><span><i className="fechado" />Fechado</span>
      </div>
      </div>
    </div>
  )
}
