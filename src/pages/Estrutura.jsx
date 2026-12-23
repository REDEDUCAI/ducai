import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

const NIVEIS = { gestao: 'Gestão', pedagogico: 'Pedagógico', coordenacao: 'Coordenação', docente: 'Docente', secretaria: 'Secretaria', apoio: 'Apoio', auxiliar: 'Auxiliar' }
const ACESSO = {
  gestao: 'Vê tudo da escola, autoriza a equipe e acompanha os indicadores.',
  pedagogico: 'Planos, turmas, alunos, conselho de classe e relatórios.',
  coordenacao: 'Frequência e pontualidade, ocorrências e reposição de aulas do turno.',
  docente: 'Só as próprias turmas: planos, planner e registros.',
  secretaria: 'Alunos, matrículas, documentos e ata do conselho (sem planos).',
  apoio: 'Módulo próprio do setor (em construção).',
  auxiliar: 'Sem acesso por enquanto (só avisos, quando houver).',
}
const MSG = { sem_cpf: 'A pessoa ainda não informou o CPF.', email_nao_confirmado: 'A pessoa ainda não confirmou o e-mail.' }

// Estrutura administrativa da escola (Regimento Comum de Guarapari): cargos, ocupantes e níveis de acesso
export default function Estrutura() {
  const { perfil } = useSessao()
  const admin = perfil.papel === 'admin'
  const [escolas, setEscolas] = useState([])
  const [escola, setEscola] = useState(perfil.escola_id || '')
  const [cargos, setCargos] = useState([])
  const [pessoas, setPessoas] = useState([])
  const [todos, setTodos] = useState([])
  const [gere, setGere] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!admin) return
    supabase.from('escolas').select('id,nome').eq('demo', false).order('nome').then(({ data }) => setEscolas(data || []))
    supabase.from('perfis').select('id,nome,email').neq('papel', 'pendente').order('nome').then(({ data }) => setTodos(data || []))
  }, [])
  async function carregar() {
    if (!escola) return
    const [c, p, g] = await Promise.all([
      supabase.from('escola_cargos').select('*').eq('escola_id', escola).order('ordem'),
      supabase.rpc('pessoas_da_escola', { p_escola: escola }),
      supabase.rpc('gere_estrutura', { p_escola: escola }),
    ])
    setCargos(c.data || []); setPessoas(p.data || []); setGere(!!g.data)
    if (p.error) setMsg('Erro: ' + p.error.message)
  }
  useEffect(() => { carregar() }, [escola])

  const acao = async (f) => { setMsg(''); const { data, error } = await f(); if (error) setMsg('Erro: ' + error.message); else if (data && data !== 'ok') setMsg(MSG[data] || data); else { setMsg('Estrutura atualizada.'); carregar() } }
  const lotar = (cargo, usuario) => usuario && acao(() => supabase.rpc('lotar', { p_usuario: usuario, p_escola: escola, p_cargo: cargo }))
  const remover = (cargo, usuario) => acao(() => supabase.rpc('remover_lotacao', { p_usuario: usuario, p_escola: escola, p_cargo: cargo }))
  const ativar = (cargo, ativo) => acao(() => supabase.rpc('ativar_cargo', { p_escola: escola, p_codigo: cargo, p_ativo: ativo }))

  const setores = [...new Set(cargos.map((c) => c.setor))]
  const candidatos = admin ? [...pessoas, ...todos.filter((t) => !pessoas.some((p) => p.id === t.id))] : pessoas
  const pendentes = pessoas.filter((p) => p.papel === 'pendente')

  return (
    <section>
      <div className="topo-pagina">
        <h2>Estrutura da escola</h2>
        <p className="dica">Cargos do modelo padrão da rede municipal (Regimento Comum das Escolas de Guarapari). Cada pessoa recebe o nível de acesso do seu cargo. Todos da escola consultam esta estrutura; só a equipe da rede e a secretaria escolar incluem ou retiram pessoas dos cargos.</p>
      </div>
      {admin && <label className="campo-rotulo" style={{ maxWidth: 520 }}>Escola<select value={escola} onChange={(e) => setEscola(e.target.value)}><option value="">Escolha</option>{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>}
      {msg && <p className="aviso">{msg}</p>}
      {escola && !cargos.length && <p className="dica">Esta escola ainda não tem estrutura: o modelo da rede dela (ex.: rede estadual) ainda não foi cadastrado.</p>}

      {pendentes.length > 0 && <div className="cartao">
        <h3>Aguardando autorização ({pendentes.length})</h3>
        <p className="dica">Para autorizar, escolha a pessoa no cargo correspondente abaixo. É preciso CPF informado e e-mail confirmado.</p>
        {pendentes.map((p) => <div key={p.id}>{p.nome || p.email} · pediu: {p.solicitou || '—'} {!p.cpf_ok && <span className="selo alerta">sem CPF</span>} {!p.confirmado && <span className="selo alerta">e-mail não confirmado</span>}</div>)}
      </div>}

      {setores.map((s) => (
        <div key={s} className="cartao est-setor">
          <h3>{s}</h3>
          <table className="em-cartoes est-tab">
            <thead><tr><th>Cargo</th><th>Nível</th><th>Base legal</th><th>O que faz</th><th>Quem ocupa</th></tr></thead>
            <tbody>{cargos.filter((c) => c.setor === s).map((c) => {
              const ocup = pessoas.filter((p) => p.cargos.includes(c.codigo))
              return (
                <tr key={c.codigo} className={c.ativo ? '' : 'inativo'}>
                  <td><b>{c.nome}</b>{gere && <label className="est-ativo"><input type="checkbox" checked={c.ativo} onChange={(e) => ativar(c.codigo, e.target.checked)} /> ativo</label>}</td>
                  <td><span className={'selo nivel-' + c.nivel}>{NIVEIS[c.nivel]}</span> {c.aprova_planos && <span className="selo ok">aprova planos</span>}</td>
                  <td>{c.base_legal}</td>
                  <td>{ACESSO[c.nivel]}</td>
                  <td>
                  <div className="est-ocup">
                    {ocup.map((p) => <span key={p.id} className="selo">{p.nome || p.email}{gere && (c.nivel !== 'gestao' || admin) && <button className="link" title="Remover do cargo" onClick={() => remover(c.codigo, p.id)}>✕</button>}</span>)}
                    {!ocup.length && <span className="dica">Vago</span>}
                    {gere && c.ativo && (c.nivel !== 'gestao' || admin) && (
                      <select value="" onChange={(e) => lotar(c.codigo, e.target.value)}>
                        <option value="">+ Lotar pessoa</option>
                        {candidatos.filter((p) => !(p.cargos || []).includes(c.codigo)).map((p) => <option key={p.id} value={p.id}>{(p.nome || p.email) + (p.papel === 'pendente' ? ' (aguardando autorização)' : '')}</option>)}
                      </select>)}
                  </div>
                  </td>
                </tr>
              )
            })}</tbody>
          </table>
        </div>
      ))}
    </section>
  )
}
