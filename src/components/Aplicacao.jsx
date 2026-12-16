import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export const SITUACOES_APL = { aplicado: 'Aplicado', parcial: 'Parcialmente aplicado', nao_aplicado: 'Não aplicado' }
export const EVIDENCIAS = ['Diário de classe', 'Caderno dos estudantes', 'Produções/atividades', 'Avaliação', 'Observação de aula']

// Registro da aplicação do plano semanal (professor) e devolutiva formativa (pedagogo)
export default function Aplicacao({ planoId, professor, gestor }) {
  const [a, setA] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    supabase.from('aplicacoes').select('*').eq('plano_semanal_id', planoId).maybeSingle()
      .then(({ data }) => setA(data || { plano_semanal_id: planoId, situacao: '', evidencias: [], novo: true }))
  }, [planoId])
  if (!a) return null
  const muda = (k) => (e) => setA({ ...a, [k]: e.target.value })
  const marca = (ev) => setA({ ...a, evidencias: a.evidencias.includes(ev) ? a.evidencias.filter((x) => x !== ev) : [...a.evidencias, ev] })
  async function salvar() {
    if (!a.situacao) return setMsg('Escolha a situação.')
    if (a.situacao !== 'aplicado' && !a.motivo?.trim()) return setMsg('Informe o motivo do que não foi aplicado.')
    const { novo, registrado_por, registrado_em, devolutiva_por, devolutiva_em, ...d } = a
    d.aulas_dadas = d.aulas_dadas === '' || d.aulas_dadas == null ? null : Number(d.aulas_dadas)
    if (d.situacao === 'aplicado') { d.motivo = null; d.motivo_origem = null }
    const { data, error } = await supabase.from('aplicacoes').upsert(d).select().single()
    if (error) return setMsg('Erro: ' + error.message)
    setA(data); setMsg('Registro salvo.')
  }
  const ed = professor
  return (
    <div className="bloco b-verde aplicacao">
      <h3>✔ Registro da aplicação</h3>
      <p className="dica">Depois da semana, registre o que foi aplicado em sala. O pedagogo acompanha e faz a devolutiva (instrumento formativo, não de fiscalização).</p>
      <div className="abas">{Object.entries(SITUACOES_APL).map(([k, v]) => <button key={k} type="button" className={a.situacao === k ? 'sit-' + k : 'link'} disabled={!ed} onClick={() => setA({ ...a, situacao: k })}>{v}</button>)}</div>
      <div className="duas">
        <label className="campo">Aulas dadas na semana<input type="number" min="0" max="20" value={a.aulas_dadas ?? ''} disabled={!ed} onChange={muda('aulas_dadas')} /></label>
        <fieldset className="opcoes"><legend>Evidências</legend>{EVIDENCIAS.map((ev) => <label key={ev}><input type="checkbox" disabled={!ed} checked={a.evidencias.includes(ev)} onChange={() => marca(ev)} /> {ev}</label>)}</fieldset>
      </div>
      {a.situacao && a.situacao !== 'aplicado' && <div className="duas">
        <label className="campo">O motivo foi
          <select value={a.motivo_origem || ''} disabled={!ed} onChange={muda('motivo_origem')}><option value="">Escolha</option><option value="escola">Da escola (evento, falta de material, ausência coberta…)</option><option value="sala">Da sala de aula (ritmo da turma, conteúdo, outro)</option></select></label>
        <label className="campo">Motivo<textarea rows={2} value={a.motivo || ''} disabled={!ed} onChange={muda('motivo')} /></label>
        <label className="campo">Replanejamento<textarea rows={2} value={a.replanejamento || ''} disabled={!ed} onChange={muda('replanejamento')} placeholder="Quando e como será retomado" /></label>
      </div>}
      <label className="campo">Estudantes com PEI: adaptações aplicadas?<input value={a.pei || ''} disabled={!ed} onChange={muda('pei')} placeholder="Ex.: sim, atividade adaptada; ou não se aplica" /></label>
      {ed && <button onClick={salvar}>Salvar registro</button>}
      {a.registrado_em && <p className="dica">Registrado em {new Date(a.registrado_em).toLocaleString('pt-BR')}</p>}
      {(gestor || a.devolutiva) && !a.novo && <label className="campo">Devolutiva do pedagogo
        <textarea rows={2} value={a.devolutiva || ''} disabled={!gestor} onChange={muda('devolutiva')} />
        {gestor && <button onClick={async () => { const { error } = await supabase.from('aplicacoes').update({ devolutiva: a.devolutiva }).eq('plano_semanal_id', planoId); setMsg(error ? 'Erro: ' + error.message : 'Devolutiva registrada.') }}>Registrar devolutiva</button>}
      </label>}
      {msg && <p className="aviso">{msg}</p>}
    </div>
  )
}
