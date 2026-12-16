import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave, rotulo } from '../lib/opcoes'
import { anoDaTurma } from '../lib/bncc'
import Habilidades from '../components/Habilidades'

const VAZIO = { habilidades: [], conteudos: '', atividades: '', recursos: '', avaliacao: '', aulas_previstas: '', observacao_pedagogo: '', status: 'rascunho' }
const iso = (d) => d.toISOString().slice(0, 10)
const segunda = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d) }
const fmt = (s) => s.split('-').reverse().join('/')
const sexta = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + 4); return iso(d) }

export default function PlanoSemanal() {
  const { perfil } = useSessao()
  const { gestor, opcoes } = useOpcoes(perfil)
  const [sel, setSel] = useState('')
  const [semana, setSemana] = useState(segunda(iso(new Date())))
  const [trimestres, setTrimestres] = useState([])
  const [semanas, setSemanas] = useState([])
  const [plano, setPlano] = useState(null)
  const [doTrimestre, setDoTrimestre] = useState(null)
  const [msg, setMsg] = useState('')
  const atual = opcoes?.find((o) => chave(o) === sel)
  const tri = trimestres.find((t) => semana >= segunda(t.inicio) && semana <= t.fim)

  useEffect(() => { supabase.from('trimestres').select('*').eq('ano_letivo', 2027).order('numero').then(({ data }) => setTrimestres(data || [])) }, [])
  useEffect(() => {
    if (!atual) return
    supabase.from('planos_semanais').select('id,semana_inicio,status').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id).order('semana_inicio')
      .then(({ data }) => setSemanas(data || []))
  }, [sel, plano?.id, plano?.status])
  useEffect(() => {
    if (!atual) return setPlano(null)
    setMsg('')
    const base = supabase.from('planos_semanais').select('*').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id)
    base.eq('semana_inicio', semana).maybeSingle().then(({ data }) => setPlano(data || { ...VAZIO, novo: true }))
    if (tri) supabase.from('planos_trimestrais').select('id,habilidades').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id).eq('ano_letivo', 2027).eq('trimestre', tri.numero).maybeSingle()
      .then(({ data }) => setDoTrimestre(data))
    else setDoTrimestre(null)
  }, [sel, semana, tri?.numero])

  const admin = perfil.papel === 'admin'
  const podeEditar = plano && (admin || (!gestor && (plano.novo || plano.professor_id === perfil.id)))
  const campo = (k, titulo, dica) => (
    <label className="campo">{titulo}
      <textarea rows={3} placeholder={dica} value={plano[k] || ''} disabled={!podeEditar} onChange={(e) => setPlano({ ...plano, [k]: e.target.value })} />
    </label>
  )

  async function salvar(status) {
    const dados = {
      habilidades: plano.habilidades, conteudos: plano.conteudos, atividades: plano.atividades, recursos: plano.recursos, avaliacao: plano.avaliacao,
      aulas_previstas: plano.aulas_previstas ? Number(plano.aulas_previstas) : null, plano_trimestral_id: doTrimestre?.id || null, status, atualizado_em: new Date().toISOString(),
    }
    const r = plano.novo
      ? await supabase.from('planos_semanais').insert({ ...dados, professor_id: perfil.id, turma_id: atual.turma.id, componente_id: atual.comp.id, semana_inicio: semana }).select().single()
      : await supabase.from('planos_semanais').update(dados).eq('id', plano.id).select().single()
    if (r.error) return setMsg('Erro: ' + r.error.message)
    setPlano(r.data); setMsg(status === 'enviado' ? 'Plano da semana enviado ao pedagogo.' : 'Rascunho salvo.')
  }
  async function salvarObs() {
    const { error } = await supabase.from('planos_semanais').update({ observacao_pedagogo: plano.observacao_pedagogo }).eq('id', plano.id)
    setMsg(error ? 'Erro: ' + error.message : 'Observação registrada.')
  }

  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return <p>Você ainda não está vinculado a nenhuma turma. Peça ao pedagogo ou ao administrador para fazer o vínculo em Turmas.</p>

  return (
    <section>
      <h2>Plano semanal</h2>
      <div className="linha">
        <select value={sel} onChange={(e) => setSel(e.target.value)}>
          <option value="">Escolha a turma e o componente</option>
          {opcoes.map((o) => <option key={chave(o)} value={chave(o)}>{rotulo(o)}</option>)}
        </select>
        <label className="dica">Semana de <input type="date" value={semana} onChange={(e) => e.target.value && setSemana(segunda(e.target.value))} /></label>
      </div>
      <p className="dica">Semana de {fmt(semana)} a {fmt(sexta(semana))} · {tri ? `${tri.numero}º trimestre` : 'fora do período letivo de 2027'}</p>

      {atual && semanas.length > 0 && (
        <div className="semanas">
          {semanas.map((s) => (
            <button key={s.id} className={s.semana_inicio === semana ? '' : 'link'} onClick={() => setSemana(s.semana_inicio)}>
              {fmt(s.semana_inicio).slice(0, 5)} {s.status === 'enviado' ? '✓' : '…'}
            </button>
          ))}
        </div>
      )}

      {atual && plano && (
        <>
          {gestor && !admin && plano.novo && <p className="aviso">O professor ainda não registrou o plano desta semana.</p>}
          {!plano.novo && <p className="dica">Situação: <b>{plano.status === 'enviado' ? 'Enviado' : 'Rascunho'}</b> · atualizado em {new Date(plano.atualizado_em).toLocaleString('pt-BR')}</p>}
          {!(gestor && !admin && plano.novo) && (
            <>
              <h3>Habilidades da semana</h3>
              {!doTrimestre && podeEditar && <p className="aviso">Ainda não há plano trimestral para este trimestre; aparecem as habilidades do trimestre no Currículo do ES.</p>}
              <Habilidades componente={atual.comp.codigo} ano={anoDaTurma(atual.turma)} trimestre={tri?.numero} valor={plano.habilidades} limitar={doTrimestre?.habilidades}
                somenteLeitura={!podeEditar} onChange={(v) => setPlano({ ...plano, habilidades: v })} />
              <div className="duas">
                {campo('conteudos', 'Conteúdos / objetos de conhecimento', 'O que será trabalhado')}
                {campo('atividades', 'Atividades e estratégias', 'Aula a aula, se quiser')}
                {campo('recursos', 'Recursos', 'Materiais e tecnologias')}
                {campo('avaliacao', 'Avaliação / verificação', 'Como saberá se aprenderam')}
                <label className="campo">Aulas previstas na semana
                  <input type="number" min="0" max="20" value={plano.aulas_previstas ?? ''} disabled={!podeEditar} onChange={(e) => setPlano({ ...plano, aulas_previstas: e.target.value })} />
                </label>
              </div>
              {podeEditar && (
                <div className="linha">
                  <button className="link" onClick={() => salvar('rascunho')}>Salvar rascunho</button>
                  <button onClick={() => salvar('enviado')} disabled={!plano.habilidades.length}>Enviar ao pedagogo</button>
                </div>
              )}
              {(gestor || plano.observacao_pedagogo) && !plano.novo && (
                <label className="campo">Observação do pedagogo
                  <textarea rows={2} value={plano.observacao_pedagogo || ''} disabled={!gestor} onChange={(e) => setPlano({ ...plano, observacao_pedagogo: e.target.value })} />
                  {gestor && <button onClick={salvarObs}>Registrar observação</button>}
                </label>
              )}
            </>
          )}
        </>
      )}
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
