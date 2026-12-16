import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave, rotulo } from '../lib/opcoes'
import { anoDaTurma } from '../lib/bncc'
import Habilidades from '../components/Habilidades'

const VAZIO = { habilidades: [], objetivos: '', metodologia: '', recursos: '', avaliacao: '', observacao_pedagogo: '', status: 'rascunho' }
const fmt = (d) => d.split('-').reverse().join('/')

export default function PlanoTrimestral() {
  const { perfil } = useSessao()
  const { gestor, opcoes } = useOpcoes(perfil)
  const [sel, setSel] = useState('')
  const [tri, setTri] = useState(1)
  const [trimestres, setTrimestres] = useState([])
  const [plano, setPlano] = useState(null)
  const [msg, setMsg] = useState('')
  const atual = opcoes?.find((o) => chave(o) === sel)

  useEffect(() => { supabase.from('trimestres').select('*').eq('ano_letivo', 2027).order('numero').then(({ data }) => setTrimestres(data || [])) }, [])
  useEffect(() => {
    if (!atual) return setPlano(null)
    setMsg('')
    supabase.from('planos_trimestrais').select('*').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id).eq('ano_letivo', 2027).eq('trimestre', tri).maybeSingle()
      .then(({ data }) => setPlano(data || { ...VAZIO, novo: true }))
  }, [sel, tri])

  const podeEditar = plano && !gestor && (plano.novo || plano.professor_id === perfil.id)
  const campo = (k, titulo, dica) => (
    <label className="campo">{titulo}
      <textarea rows={3} placeholder={dica} value={plano[k] || ''} disabled={!podeEditar} onChange={(e) => setPlano({ ...plano, [k]: e.target.value })} />
    </label>
  )

  async function salvar(status) {
    const dados = { habilidades: plano.habilidades, objetivos: plano.objetivos, metodologia: plano.metodologia, recursos: plano.recursos, avaliacao: plano.avaliacao, status, atualizado_em: new Date().toISOString() }
    const r = plano.novo
      ? await supabase.from('planos_trimestrais').insert({ ...dados, professor_id: perfil.id, turma_id: atual.turma.id, componente_id: atual.comp.id, ano_letivo: 2027, trimestre: tri }).select().single()
      : await supabase.from('planos_trimestrais').update(dados).eq('id', plano.id).select().single()
    if (r.error) return setMsg('Erro: ' + r.error.message)
    setPlano(r.data); setMsg(status === 'enviado' ? 'Plano enviado ao pedagogo.' : 'Rascunho salvo.')
  }
  async function salvarObs() {
    const { error } = await supabase.from('planos_trimestrais').update({ observacao_pedagogo: plano.observacao_pedagogo }).eq('id', plano.id)
    setMsg(error ? 'Erro: ' + error.message : 'Observação registrada.')
  }

  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return <p>Você ainda não está vinculado a nenhuma turma. Peça ao pedagogo ou ao administrador para fazer o vínculo em Turmas.</p>
  const t = trimestres.find((x) => x.numero === tri)

  return (
    <section>
      <h2>Plano trimestral 2027</h2>
      <div className="linha">
        <select value={sel} onChange={(e) => setSel(e.target.value)}>
          <option value="">Escolha a turma e o componente</option>
          {opcoes.map((o) => <option key={chave(o)} value={chave(o)}>{rotulo(o)}</option>)}
        </select>
        <div className="abas">{[1, 2, 3].map((n) => <button key={n} className={tri === n ? '' : 'link'} onClick={() => setTri(n)}>{n}º trimestre</button>)}</div>
      </div>
      {t && <p className="dica">Período: {fmt(t.inicio)} a {fmt(t.fim)} (Calendário Escolar 2027).</p>}

      {atual && plano && (
        <>
          {gestor && plano.novo && <p className="aviso">O professor ainda não registrou este plano.</p>}
          {!plano.novo && <p className="dica">Situação: <b>{plano.status === 'enviado' ? 'Enviado' : 'Rascunho'}</b> · atualizado em {new Date(plano.atualizado_em).toLocaleString('pt-BR')}</p>}
          {!(gestor && plano.novo) && (
            <>
              <h3>Habilidades da BNCC ({anoDaTurma(atual.turma)}º ano · {atual.comp.nome})</h3>
              <Habilidades componente={atual.comp.codigo} ano={anoDaTurma(atual.turma)} valor={plano.habilidades}
                somenteLeitura={!podeEditar} onChange={(v) => setPlano({ ...plano, habilidades: v })} />
              <div className="duas">
                {campo('objetivos', 'Objetivos de aprendizagem', 'O que os estudantes devem aprender no trimestre')}
                {campo('metodologia', 'Metodologia e estratégias', 'Como as habilidades serão trabalhadas')}
                {campo('recursos', 'Recursos', 'Materiais, livros, tecnologias')}
                {campo('avaliacao', 'Avaliação', 'Instrumentos e critérios (Regimento: 30/30/40 pontos)')}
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
