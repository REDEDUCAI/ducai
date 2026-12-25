import { CampoGenitor } from '../components/DadosAluno'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { ANO } from '../lib/diario'

// Nova matrícula (secretaria escolar): cadastro completo do estudante → "Efetivar matrícula" gera o nº de matrícula →
// na mesma tela, escolhe a turma para enturmar. Dados pessoais protegidos pela LGPD (arts. 11 e 14).
const COR = [['branca', 'Branca'], ['preta', 'Preta'], ['parda', 'Parda'], ['amarela', 'Amarela'], ['indigena', 'Indígena'], ['nao_declarada', 'Não declarada']]
const DEF = ['Cegueira', 'Baixa visão', 'Visão monocular', 'Surdez', 'Deficiência auditiva', 'Surdocegueira', 'Deficiência física', 'Deficiência intelectual', 'Deficiência múltipla', 'Transtorno do espectro autista', 'Altas habilidades/superdotação']
const VAZIO = { nome: '', nome_social: '', data_nascimento: '', sexo: '', cor_raca: '', nacionalidade: 'brasileira', pais_origem: '', naturalidade_uf: 'ES', naturalidade_municipio: '',
  cpf: '', nis: '', certidao_nascimento: '', filiacao_1: '', filiacao_2: '', responsavel_nome: '', responsavel_parentesco: '', responsavel_cpf: '',
  telefone_1: '', telefone_2: '', email: '', cep: '', logradouro: '', numero: '', complemento: '', bairro: '', municipio: 'Guarapari', uf: 'ES', zona: 'urbana',
  deficiencia: false, deficiencia_tipos: [], laudo: false, transporte_publico: false, saude: '', observacoes: '', escola_anterior: '' }

export default function Matricula() {
  const { perfil } = useSessao()
  const admin = perfil.papel === 'admin' && !perfil.papel_real
  const [escolas, setEscolas] = useState([])
  const [escola, setEscola] = useState('')
  const [f, setF] = useState(VAZIO)
  const [msg, setMsg] = useState('')
  const [feito, setFeito] = useState(null)
  const [semTurma, setSemTurma] = useState([])
  useEffect(() => {
    let q = supabase.from('escolas').select('id,nome').eq('modo', 'institucional').order('nome')
    if (!admin) q = q.in('id', perfil.secretariaEscolas?.length ? perfil.secretariaEscolas : [perfil.escola_id || '00000000-0000-0000-0000-000000000000'])
    q.then(({ data }) => { setEscolas(data || []); if (data?.length) setEscola(data[0].id) })
  }, [])
  const lerSemTurma = async () => {
    if (!escola) return
    const { data } = await supabase.from('estudantes').select('id,matricula,nome,alunos(id,ativo,turmas!alunos_turma_id_fkey(ano_letivo))').eq('escola_id', escola).order('criado_em', { ascending: false }).limit(200)
    setSemTurma((data || []).filter((e) => !e.alunos.some((a) => a.turmas?.ano_letivo === ANO)))
  }
  useEffect(() => { lerSemTurma() }, [escola])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const C = ({ k, r, t = 'text', l, ...p }) => <label className="campo">{l}{r && ' *'}<input type={t} value={f[k]} onChange={set(k)} required={r} {...p} /></label>

  async function efetivar(e) {
    e.preventDefault()
    if (f.nome.trim().split(/\s+/).length < 2) return setMsg('Erro: informe o nome completo do estudante.')
    if (f.cpf && f.cpf.replace(/\D/g, '').length !== 11) return setMsg('Erro: o CPF do estudante precisa ter 11 dígitos.')
    if (f.deficiencia && !f.deficiencia_tipos.length) return setMsg('Erro: marque o tipo de deficiência, TEA ou altas habilidades.')
    const dados = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? (v.trim() || null) : v]))
    if (!dados.deficiencia) { dados.deficiencia_tipos = null; dados.laudo = null }
    setMsg('Efetivando...')
    const { data, error } = await supabase.from('estudantes').insert({ ...dados, escola_id: escola }).select('id,matricula,nome').single()
    if (error) return setMsg('Erro: ' + error.message)
    setMsg(''); setF(VAZIO); setFeito(data); lerSemTurma()
  }

  if (!escolas.length) return <p className="aviso">A matrícula é feita pela secretaria escolar (cargo de secretaria em Estrutura da escola).</p>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Nova matrícula</h2>
        {escolas.length > 1 && <label className="campo">Escola<select value={escola} onChange={(e) => setEscola(e.target.value)}>{escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}
      </div>
      <form onSubmit={efetivar}>
        <fieldset className="cartao"><legend>Identificação</legend><div className="linha">
          {C({ k: 'nome', r: true, l: 'Nome completo', style: { minWidth: 280 } })}{C({ k: 'nome_social', l: 'Nome social' })}
          {C({ k: 'data_nascimento', r: true, t: 'date', l: 'Data de nascimento', max: new Date().toISOString().slice(0, 10) })}
          <label className="campo">Sexo<select value={f.sexo} onChange={set('sexo')}><option value="">—</option><option value="feminino">Feminino</option><option value="masculino">Masculino</option></select></label>
          <label className="campo">Cor/raça<select value={f.cor_raca} onChange={set('cor_raca')}><option value="">—</option>{COR.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
          <label className="campo">Nacionalidade<select value={f.nacionalidade} onChange={set('nacionalidade')}><option value="brasileira">Brasileira</option><option value="brasileira_naturalizada">Brasileira naturalizada</option><option value="estrangeira">Estrangeira</option></select></label>
          {f.nacionalidade !== 'brasileira' && C({ k: 'pais_origem', l: 'País de origem' })}
          {C({ k: 'naturalidade_municipio', l: 'Naturalidade (município)' })}{C({ k: 'naturalidade_uf', l: 'UF', maxLength: 2, style: { width: 50 } })}
        </div></fieldset>
        <fieldset className="cartao"><legend>Documentos</legend><div className="linha">
          {C({ k: 'cpf', l: 'CPF', inputMode: 'numeric' })}{C({ k: 'nis', l: 'NIS', inputMode: 'numeric' })}{C({ k: 'certidao_nascimento', l: 'Certidão de nascimento (matrícula)', style: { minWidth: 260 } })}
        </div></fieldset>
        <fieldset className="cartao"><legend>Filiação e responsável</legend><div className="linha">
          <CampoGenitor rotulo="Nome completo da mãe" valor={f.filiacao_1} mudar={(v) => setF({ ...f, filiacao_1: v })} />
          <CampoGenitor rotulo="Nome completo do pai" valor={f.filiacao_2} mudar={(v) => setF({ ...f, filiacao_2: v })} />
          {C({ k: 'responsavel_nome', r: true, l: 'Responsável legal', style: { minWidth: 240 } })}{C({ k: 'responsavel_parentesco', r: true, l: 'Parentesco' })}{C({ k: 'responsavel_cpf', l: 'CPF do responsável', inputMode: 'numeric' })}
        </div></fieldset>
        <fieldset className="cartao"><legend>Contato e endereço</legend><div className="linha">
          {C({ k: 'telefone_1', r: true, t: 'tel', l: 'Telefone' })}{C({ k: 'telefone_2', t: 'tel', l: 'Telefone 2' })}{C({ k: 'email', t: 'email', l: 'E-mail' })}
          {C({ k: 'cep', l: 'CEP', inputMode: 'numeric' })}{C({ k: 'logradouro', l: 'Logradouro', style: { minWidth: 240 } })}{C({ k: 'numero', l: 'Nº', style: { width: 70 } })}{C({ k: 'complemento', l: 'Complemento' })}
          {C({ k: 'bairro', l: 'Bairro' })}{C({ k: 'municipio', l: 'Município' })}{C({ k: 'uf', l: 'UF', maxLength: 2, style: { width: 50 } })}
          <label className="campo">Zona<select value={f.zona} onChange={set('zona')}><option value="urbana">Urbana</option><option value="rural">Rural</option></select></label>
        </div></fieldset>
        <fieldset className="cartao"><legend>Atendimento e saúde</legend>
          <label><input type="checkbox" checked={f.deficiencia} onChange={set('deficiencia')} /> Estudante com deficiência, transtorno do espectro autista ou altas habilidades/superdotação</label>
          {f.deficiencia && <div className="linha">{DEF.map((d) => <label key={d}><input type="checkbox" checked={f.deficiencia_tipos.includes(d)} onChange={(e) => setF({ ...f, deficiencia_tipos: e.target.checked ? [...f.deficiencia_tipos, d] : f.deficiencia_tipos.filter((x) => x !== d) })} /> {d}</label>)}
            <label><input type="checkbox" checked={f.laudo} onChange={set('laudo')} /> Possui laudo</label></div>}
          <label><input type="checkbox" checked={f.transporte_publico} onChange={set('transporte_publico')} /> Utiliza transporte escolar público</label>
          <div className="linha">{C({ k: 'saude', l: 'Saúde (alergias, medicação, restrições)', style: { minWidth: 320 } })}</div>
        </fieldset>
        <fieldset className="cartao"><legend>Origem e observações</legend><div className="linha">
          {C({ k: 'escola_anterior', l: 'Escola anterior', style: { minWidth: 280 } })}{C({ k: 'observacoes', l: 'Observações', style: { minWidth: 320 } })}
        </div></fieldset>
        <p className="dica">* Campos obrigatórios. Os dados do estudante são protegidos pela LGPD e só aparecem para a secretaria, a direção e o pedagógico da escola.</p>
        <div className="linha"><button>✓ Efetivar matrícula</button>{msg && <span className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</span>}</div>
      </form>
      {semTurma.length > 0 && <div className="cartao"><b>Matriculados sem turma em {ANO}</b>
        <table><tbody>{semTurma.map((e) => <tr key={e.id}><td>{e.matricula}</td><td>{e.nome}</td><td><button className="link" onClick={() => setFeito(e)}>Enturmar</button></td></tr>)}</tbody></table></div>}
      {feito && <Enturmar est={feito} escola={escola} onFim={() => { setFeito(null); lerSemTurma() }} />}
    </section>
  )
}

function Enturmar({ est, escola, onFim }) {
  const [turmas, setTurmas] = useState([])
  const [t, setT] = useState('')
  const [msg, setMsg] = useState('')
  const [ok, setOk] = useState(false)
  useEffect(() => {
    supabase.from('turmas').select('id,nome,serie,turno,liberada').eq('escola_id', escola).is('dono_id', null).eq('ano_letivo', ANO).order('nome').then(({ data }) => setTurmas(data || []))
  }, [])
  async function enturmar() {
    if (!t) return setMsg('Erro: escolha a turma.')
    const { data, error } = await supabase.rpc('enturmar_estudante', { p_estudante: est.id, p_turma: t })
    if (error) return setMsg('Erro: ' + error.message)
    setOk(true); setMsg(`Enturmado(a) no ${turmas.find((x) => x.id === t)?.nome}, nº ${data} da chamada.`)
  }
  return (
    <div className="modal" style={{ display: "flex", alignItems: "flex-start", justifyContent: "center" }} onClick={(e) => e.target === e.currentTarget && onFim()}>
      <div className="cartao" style={{ maxWidth: 440, width: "100%", background: "#fff", marginTop: "10vh" }}>
        <p>✓ Matrícula nº <b>{est.matricula}</b> gerada para <b>{est.nome}</b>.</p>
        {!ok && <>
          <label className="campo">Enturmar em ({ANO})<select value={t} onChange={(e) => setT(e.target.value)}>
            <option value="">Escolha a turma…</option>
            {turmas.map((x) => <option key={x.id} value={x.id}>{x.nome}{x.serie ? ` · ${x.serie}` : ''}{x.turno ? ` · ${x.turno}` : ''}{x.liberada ? '' : ' (em organização)'}</option>)}
          </select></label>
          <p className="dica">Turma liberada: próximo número da chamada. Turma em organização: chamada em ordem alfabética.</p>
        </>}
        {msg && <p className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</p>}
        <div className="linha">{!ok && <button onClick={enturmar}>Enturmar</button>}<button className="link" onClick={onFim}>{ok ? 'Fechar' : 'Enturmar depois'}</button></div>
      </div>
    </div>
  )
}
