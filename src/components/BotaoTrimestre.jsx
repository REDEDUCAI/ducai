import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { trimestreAtual } from '../lib/turnos'

// Situação do trimestre por turno: vermelho ABRIR TRIMESTRE / verde TRIMESTRE ABERTO
export default function BotaoTrimestre({ perfil, gestor }) {
  const [itens, setItens] = useState([])
  useEffect(() => {
    const escola = perfil.escola_id
    if (!escola) return
    Promise.all([
      supabase.from('trimestres').select('*').eq('ano_letivo', 2027).order('numero'),
      supabase.from('turmas').select('turno').eq('escola_id', escola),
    ]).then(async ([t, tu]) => {
      const tri = trimestreAtual(t.data || [])
      if (!tri) return
      const daEscola = [...new Set((tu.data || []).map((x) => x.turno || 'Matutino'))]
      const meus = (perfil.turnos || []).length ? perfil.turnos.filter((x) => daEscola.includes(x)) : daEscola
      const { data } = await supabase.from('aberturas_trimestre').select('turno,iniciado').eq('escola_id', escola).eq('ano_letivo', 2027).eq('trimestre', tri.numero)
      setItens(meus.map((turno) => ({ turno, tri: tri.numero, aberto: !!data?.find((a) => a.turno === turno && a.iniciado) })))
    })
  }, [perfil.id])
  if (!itens.length) return null
  return (
    <div className="botoes-tri">
      {itens.map((i) => {
        const txt = <><b>{i.aberto ? 'TRIMESTRE ABERTO' : 'ABRIR TRIMESTRE'}</b><small>{i.tri}º trimestre · {i.turno}</small></>
        const cls = 'botao-tri ' + (i.aberto ? 'aberto' : 'fechado')
        return gestor ? <Link key={i.turno} to={`/iniciar-trimestre?turno=${i.turno}&tri=${i.tri}`} className={cls}>{txt}</Link> : <div key={i.turno} className={cls}>{txt}</div>
      })}
    </div>
  )
}
