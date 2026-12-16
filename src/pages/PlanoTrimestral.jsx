import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave, rotulo } from '../lib/opcoes'
import { anoDaTurma } from '../lib/bncc'
import Habilidades from '../components/Habilidades'
import Marcar from '../components/Marcar'
import Avaliacoes, { problemasAvaliacoes } from '../components/Avaliacoes'
import { Link } from 'react-router-dom'
import { carregarBncc } from '../lib/bncc'
import { RECURSOS_TEC, METODOLOGIAS } from '../lib/modelo'

const VAZIO = { habilidades: [], estrategias: {}, carga_horaria: '', temas_integradores: '', interdisciplinaridade: '', nivelamento: '', recursos_tecnologicos: [], metodologias_ativas: [], avaliacao: '', avaliacoes: [], referencias_professor: '', referencias_estudante: '', observacao_pedagogo: '', status: 'rascunho' }
const CAMPOS = ['habilidades', 'estrategias', 'carga_horaria', 'temas_integradores', 'interdisciplinaridade', 'nivelamento', 'recursos_tecnologicos', 'metodologias_ativas', 'avaliacao', 'avaliacoes', 'referencias_professor', 'referencias_estudante']
const fmt = (d) => d.split('-').reverse().join('/')

export default function PlanoTrimestral() {
  const { perfil } = useSessao()
  const { gestor, opcoes } = useOpcoes(perfil)
  const [sel, setSel] = useState('')
  const [tri, setTri] = useState(1)
  const [trimestres, setTrimestres] = useState([])
  const [plano, setPlano] = useState(null)
  const [msg, setMsg] = useState('')
  const [bncc, setBncc] = useState([])
  const atual = opcoes?.find((o) => chave(o) === sel)

  useEffect(() => { supabase.from('trimestres').select('*').eq('ano_letivo', 2027).order('numero').then(({ data }) => setTrimestres(data || [])) }, [])
  useEffect(() => { if (atual) carregarBncc(atual.comp.codigo).then(setBncc) }, [sel])
  useEffect(() => {
    if (!atual) return setPlano(null)
    setMsg('')
    supabase.from('planos_trimestrais').select('*').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id).eq('ano_letivo', 2027).eq('trimestre', tri).maybeSingle()
      .then(({ data }) => setPlano(data || { ...VAZIO, novo: true }))
  }, [sel, tri])

  const admin = perfil.papel === 'admin'
  const podeEditar = plano && (admin || (!gestor && (plano.novo || plano.professor_id === perfil.id)))
  const campo = (k, titulo, dica) => (
    <label className="campo">{titulo}
      <textarea rows={3} placeholder={dica} value={plano[k] || ''} disabled={!podeEditar} onChange={(e) => setPlano({ ...plano, [k]: e.target.value })} />
    </label>
  )

  async function salvar(status) {
    if (status === 'enviado') {
      const p = problemasAvaliacoes(plano.avaliacoes || [], tri, t)
      if (p.length) return setMsg('Antes de enviar: ' + p.join(' '))
    }
    const dados = { ...Object.fromEntries(CAMPOS.map((k) => [k, plano[k]])), status, atualizado_em: new Date().toISOString() }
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
          {gestor && !admin && plano.novo && <p className="aviso">O professor ainda não registrou este plano.</p>}
          {!plano.novo && <p className="dica">Situação: <b>{plano.status === 'enviado' ? 'Enviado' : 'Rascunho'}</b> · atualizado em {new Date(plano.atualizado_em).toLocaleString('pt-BR')}</p>}
          {!(gestor && !admin && plano.novo) && (
            <>
              <h3>Habilidades: Currículo do ES e BNCC ({anoDaTurma(atual.turma)}º ano · {atual.comp.nome})</h3>
              <Habilidades componente={atual.comp.codigo} ano={anoDaTurma(atual.turma)} trimestre={tri} valor={plano.habilidades}
                somenteLeitura={!podeEditar} onChange={(v) => setPlano({ ...plano, habilidades: v })} />
              <label className="campo curto">Carga horária trimestral
                <input value={plano.carga_horaria || ''} disabled={!podeEditar} placeholder="Ex.: 60 aulas" onChange={(e) => setPlano({ ...plano, carga_horaria: e.target.value })} />
              </label>
              {plano.habilidades.length > 0 && (
                <>
                  <h3>Sistematização das aprendizagens: estratégias por habilidade</h3>
                  <table className="sistem">
                    <thead><tr><th>Unidade temática / Campo</th><th>Objeto de conhecimento</th><th>Habilidade</th><th>Estratégias, metodologias e materiais</th></tr></thead>
                    <tbody>
                      {bncc.filter((h) => plano.habilidades.includes(h.c) && h.a.includes(anoDaTurma(atual.turma))).map((h) => (
                        <tr key={h.c}>
                          <td>{h.u}</td><td>{h.o}</td><td><b>{h.c}</b> {h.t}</td>
                          <td><textarea rows={3} disabled={!podeEditar} value={plano.estrategias?.[h.c] || ''}
                            onChange={(e) => setPlano({ ...plano, estrategias: { ...plano.estrategias, [h.c]: e.target.value } })} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
              <div className="duas">
                {campo('temas_integradores', 'Temas integradores do trimestre', 'Ex.: Educação em Direitos Humanos')}
                {campo('interdisciplinaridade', 'Interdisciplinaridade', 'Habilidades correlacionadas com outros componentes')}
                {campo('nivelamento', 'Nivelamento', 'Ações de nivelamento e recomposição')}
              </div>
              <h3>Propostas de avaliação</h3>
              <Avaliacoes lista={plano.avaliacoes || []} trimestre={tri} periodo={t} disabled={!podeEditar} onChange={(v) => setPlano({ ...plano, avaliacoes: v })} />
              {campo('avaliacao', 'Observações sobre a avaliação (opcional)', 'Critérios, recuperação paralela etc.')}
              <h3>Competências digitais e metodologias inovadoras</h3>
              <div className="duas">
                <div><p className="dica">Recursos tecnológicos utilizados</p><Marcar itens={RECURSOS_TEC} valor={plano.recursos_tecnologicos || []} disabled={!podeEditar} onChange={(v) => setPlano({ ...plano, recursos_tecnologicos: v })} /></div>
                <div><p className="dica">Metodologias ativas aplicadas</p><Marcar itens={METODOLOGIAS} rotuloOutro="Outra" valor={plano.metodologias_ativas || []} disabled={!podeEditar} onChange={(v) => setPlano({ ...plano, metodologias_ativas: v })} /></div>
              </div>
              <div className="duas">
                {campo('referencias_professor', 'Referências do professor', 'Livros, sites, materiais')}
                {campo('referencias_estudante', 'Referências do estudante', 'Livro didático, materiais')}
              </div>
              {podeEditar && (
                <div className="linha">
                  <button className="link" onClick={() => salvar('rascunho')}>Salvar rascunho</button>
                  <button onClick={() => salvar('enviado')} disabled={!plano.habilidades.length}>Enviar ao pedagogo</button>
                </div>
              )}
              {!plano.novo && <p><Link to={`/plano-de-ensino/${plano.id}`} target="_blank">📄 Gerar Plano de Ensino em PDF</Link> <span className="dica">(salve antes de gerar)</span></p>}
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
