import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { ANO } from '../lib/diario'
import { perguntar } from '../lib/perguntar'

// Situação do diário do trimestre: aberto, desbloqueado, fechado (conferido) ou travado (trimestre encerrado).
// O "Conferido" do pedagogo fecha o diário; pedagogo e administração desbloqueiam para ajustes.
export default function SituacaoDiario({ turma, comp, tri, gestor, secretaria, onTrava }) {
  const [f, setF] = useState(null)
  const [travado, setTravado] = useState(false)
  const [msg, setMsg] = useState('')
  async function ler() {
    if (!tri) return
    const [a, b] = await Promise.all([
      supabase.from('diario_fechamentos').select('*, conferidor:perfis!conferido_por(nome), desbloqueador:perfis!desbloqueado_por(nome)').eq('turma_id', turma).eq('componente_id', comp).eq('ano_letivo', ANO).eq('trimestre', tri).maybeSingle(),
      supabase.rpc('diario_travado', { p_turma: turma, p_comp: comp, p_ano: ANO, p_tri: tri }),
    ])
    setF(a.data); setTravado(!!b.data); onTrava?.(!!b.data)
  }
  useEffect(() => { ler() }, [turma, comp, tri])
  if (!tri) return null
  async function conferir() {
    if (!confirm(`Confirmar que o diário do ${tri}º trimestre foi conferido? Ele será fechado para lançamentos.`)) return
    const { error } = await supabase.rpc('conferir_diario', { p_turma: turma, p_comp: comp, p_ano: ANO, p_tri: tri })
    setMsg(error ? 'Erro: ' + error.message : ''); ler()
  }
  async function desbloquear() {
    const motivo = await perguntar('Motivo do desbloqueio (fica registrado):')
    if (!motivo) return
    const { error } = await supabase.rpc('desbloquear_diario', { p_turma: turma, p_comp: comp, p_ano: ANO, p_tri: tri, p_motivo: motivo })
    setMsg(error ? 'Erro: ' + error.message : ''); ler()
  }
  const quando = (s) => new Date(s).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  const texto = f?.estado === 'conferido' ? <>🔒 <b>Diário fechado</b> · conferido por {f.conferidor?.nome || 'pedagogo'} em {quando(f.conferido_em)}</>
    : f?.estado === 'desbloqueado' ? <>🔓 <b>Desbloqueado para ajustes</b> por {f.desbloqueador?.nome || '—'} em {quando(f.desbloqueado_em)} · motivo: {f.motivo}. Aguardando novo "Conferido".</>
    : travado ? <>🔒 <b>Trimestre encerrado</b>: lançamentos travados, aguardando o "Conferido" do pedagogo.</>
    : <>✏️ <b>Diário aberto</b> para lançamentos · o pedagogo fecha com "Conferido".</>
  return (
    <div className={'situacao-diario ' + (travado ? 'travado' : 'aberto')}>
      <span>{tri}º trimestre: {texto}</span>
      {(gestor || secretaria) && <span className="linha" style={{ margin: 0 }}>
        {gestor && f?.estado !== 'conferido' && <button onClick={conferir}>✓ Conferido</button>}
        {travado && <button className="link" onClick={desbloquear}>Desbloquear para ajustes</button>}
      </span>}
      {msg && <span className="aviso">{msg}</span>}
    </div>
  )
}
