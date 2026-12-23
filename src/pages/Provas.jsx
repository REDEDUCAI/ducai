import { useEffect, useMemo, useState } from 'react'
import { minhaQuestao } from '../lib/imagem'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { carregarBncc, anoDaTurma } from '../lib/bncc'
import { escolaDoContexto, modoDe, escolaAtiva } from '../lib/modo'
import { useOpcoes } from '../lib/opcoes'
import { ImgQuestao, AltsQuestao, FORMATOS, TIPOS, LETRAS, MAX_QUESTOES } from '../lib/provas'
import { ANO_LETIVO, ANOS_EF, NIVEIS_MEDIO_EJA, rotuloAno } from '../lib/ano'

// Lista das provas montadas (modelos) e das cópias nas turmas
export function ListaProvas() {
  const { perfil } = useSessao()
  const [modelos, setModelos] = useState(null)
  const [copias, setCopias] = useState([])
  useEffect(() => {
    // Cada modo lista só o que é seu: Conta Pessoal (turmas próprias da escola selecionada) ou rede
    const pessoal = modoDe(perfil) === 'autonomo', escola = escolaAtiva(perfil)
    supabase.from('provas').select('*,turmas(nome,dono_id,escola_id),componentes(nome)').order('criado_em', { ascending: false })
      .then(({ data }) => {
        setModelos((data || []).filter((p) => !p.turma_id && (pessoal ? p.pessoal && p.criado_por === perfil.id : !p.pessoal)))
        setCopias((data || []).filter((p) => p.turma_id && (pessoal ? p.turmas?.dono_id === perfil.id && (!escola || p.turmas.escola_id === escola) : !p.turmas?.dono_id)))
      })
  }, [])
  const [aviso, setAviso] = useState('')
  async function duplicar(p) {
    const { id, criado_em, criado_por, turmas, componentes, ...campos } = p
    const { data, error } = await supabase.from('provas').insert({ ...campos, titulo: p.titulo + ' (cópia)' }).select('*,turmas(nome,dono_id,escola_id),componentes(nome)').single()
    if (error) return setAviso('Erro: ' + error.message)
    setModelos((l) => [data, ...l]); setAviso(`Cópia criada: ${data.titulo}.`)
  }
  async function excluir(p) {
    if (!window.confirm(`Excluir a prova "${p.titulo}"? Não é possível desfazer. As provas já vinculadas às turmas continuam guardadas.`)) return
    const { error } = await supabase.from('provas').delete().eq('id', p.id)
    if (error) return setAviso('Erro: ' + error.message)
    setModelos((l) => l.filter((x) => x.id !== p.id)); setAviso(`Prova "${p.titulo}" excluída.`)
  }
  if (!modelos) return <p>Carregando...</p>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Provas</h2>
        <p className="dica">Monte a prova uma vez com questões do banco e depois vincule uma cópia a uma ou mais turmas. Cada aluno recebe uma prova com a ordem das questões embaralhada, o nome dele e um QR Code para a correção pela câmera.</p>
        <div className="linha"><Link className="botao" to="/provas/nova">+ Nova prova</Link><Link className="botao-criar-questao" to="/questoes?nova=1">✏️ Criar minha questão</Link></div>
      </div>
      <h3>Provas montadas</h3>
      <div className="rolagem"><table className="tab-grade em-cartoes"><thead><tr><th>Título</th><th>Tipo</th><th>Componente</th><th>Ano</th><th>Questões</th><th>Turmas vinculadas</th><th>Ações</th></tr></thead>
        <tbody>{modelos.map((p) => <tr key={p.id}><td><b>{p.titulo}</b>{p.tipo === 'paralela' && <div className="dica">↳ paralela de: {modelos.find((m) => m.id === p.principal_id)?.titulo || 'não indicada'}</div>}{p.tipo === 'avaliacao' && <div className="dica">Paralela: {modelos.filter((m) => m.principal_id === p.id).map((m) => m.titulo).join(', ') || 'nenhuma'}</div>}</td><td>{TIPOS[p.tipo]}{p.trimestre ? ` · ${p.trimestre}º tri` : ''}</td><td>{p.componentes?.nome}</td><td>{p.ano}º</td><td>{p.questoes.length}</td>
          <td>{copias.filter((c) => c.modelo_id === p.id).map((c) => <Link key={c.id} className="selo" to={'/provas/turma/' + c.id}>{c.turmas?.nome}</Link>)}{!copias.some((c) => c.modelo_id === p.id) && <span className="dica">Nenhuma</span>}</td>
          <td><div className="prova-acoes em-linha"><Link to={'/provas/' + p.id}>✏️ Editar</Link><button type="button" onClick={() => duplicar(p)}>📄 Duplicar</button><button type="button" onClick={() => excluir(p)}>🗑 Excluir</button></div></td></tr>)}</tbody></table></div>
      {aviso && <p className="aviso">{aviso}</p>}
      {!modelos.length && <p className="dica">Nenhuma prova montada ainda.</p>}
      <h3>Provas nas turmas</h3>
      <div className="rolagem"><table className="tab-grade em-cartoes"><thead><tr><th>Turma</th><th>Título</th><th>Tipo</th><th>Data</th><th>Ações</th></tr></thead>
        <tbody>{copias.map((p) => <tr key={p.id}><td>{p.turmas?.nome}</td><td><b>{p.titulo}</b>{p.tipo === 'paralela' && <div className="dica">↳ paralela de: {(modelos || []).find((m) => m.id === (modelos || []).find((x) => x.id === p.modelo_id)?.principal_id)?.titulo || '—'}</div>}</td><td>{TIPOS[p.tipo]}</td><td>{p.data ? new Date(p.data + 'T12:00').toLocaleDateString('pt-BR') : ''}</td>
          <td><div className="prova-acoes"><Link to={'/provas/turma/' + p.id}>📂 Abrir</Link><a href={'/provas/imprimir/' + p.id} target="_blank" rel="noreferrer">🖨 Imprimir</a><Link to={'/provas/' + p.id}>✏️ Editar</Link><a href={'/provas/imprimir/' + p.id + '?gabarito=1'} target="_blank" rel="noreferrer">🔑 Ver gabarito</a></div></td></tr>)}</tbody></table></div>
      {!copias.length && <p className="dica">Nenhuma prova vinculada a turmas.</p>}
    </section>
  )
}

const NOVA = { titulo: '', tipo: 'avaliacao', componente_id: '', ano: 6, trimestre: 1, data: '', valor: 10, questoes: [] }

// Montagem da prova: escolhe questões do banco, adapta (cópia ADAPTADA) e vincula às turmas
export default function EditorProva() {
  const { id } = useParams()
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const { perfil } = useSessao()
  const { gestor, opcoes } = useOpcoes(perfil)
  const [p, setP] = useState(null)
  const [comps, setComps] = useState([])
  const [qs, setQs] = useState({})
  const [curr, setCurr] = useState([])
  const [banco, setBanco] = useState([])
  const [hab, setHab] = useState('')
  const [triF, setTriF] = useState('')
  const [adaptar, setAdaptar] = useState(null)
  const [marcadas, setMarcadas] = useState([])
  const [copias, setCopias] = useState([])
  const [avsPlano, setAvsPlano] = useState([])
  const [principais, setPrincipais] = useState([])
  const [msg, setMsg] = useState('')
  const turmaInicial = sp.get('turma')
  const comp = comps.find((c) => c.id === p?.componente_id)

  useEffect(() => { supabase.from('componentes').select('id,codigo,nome,fundamental').order('nome').then(({ data }) => setComps(data || [])) }, [])
  useEffect(() => {
    if (id === 'nova' || !id) {
      if (!opcoes) return
      const ult = localStorage.getItem('ducai-ultima-disciplina')
      const o = (turmaInicial && opcoes.find((x) => x.turma.id === turmaInicial && (!ult || x.comp.id === ult))) || (turmaInicial && opcoes.find((x) => x.turma.id === turmaInicial)) || (ult && opcoes.find((x) => x.comp.id === ult))
      setP({ ...NOVA, componente_id: o?.comp.id || '', ano: anoDaTurma(o?.turma) || 6 })
      if (turmaInicial) setMarcadas([turmaInicial])
      return
    }
    supabase.from('provas').select('*,turmas(nome)').eq('id', id).single().then(async ({ data }) => {
      if (!data) return setMsg('Prova não encontrada.')
      setP({ ...data, data: data.data || '' })
      const r = await supabase.from('questoes').select('*').in('id', data.questoes)
      setQs(Object.fromEntries((r.data || []).map((q) => [q.id, q])))
      supabase.from('provas').select('id,turma_id,turmas(nome)').eq('modelo_id', id).then(({ data: c }) => setCopias(c || []))
    })
  }, [id, opcoes])
  useEffect(() => { if (comp) carregarBncc(comp.codigo).then(setCurr) }, [comp?.codigo])
  useEffect(() => { if (p) setTriF(p.tipo === 'monitoramento' && p.trimestre > 1 ? String(p.trimestre - 1) : p.tipo === 'diagnostica' ? '' : String(p.trimestre || '')) }, [p?.tipo, p?.trimestre])
  const [voltou, setVoltou] = useState(0)
  const [soMinhas, setSoMinhas] = useState(false)
  useEffect(() => { const f = () => setVoltou((n) => n + 1); window.addEventListener('focus', f); return () => window.removeEventListener('focus', f) }, [])
  useEffect(() => {
    if (!p?.componente_id) return
    // Conta Pessoal: entram sem aprovação as questões próprias e as compartilhadas por outros professores
    const banco = supabase.from('questoes').select('*').eq('componente_id', p.componente_id).eq('ano', p.ano).eq('adaptada', false)
    ;(modoDe(perfil) === 'autonomo' ? banco.or(`situacao.eq.aprovada,compartilhada.eq.true,autor_id.eq.${perfil.id}`) : banco.eq('situacao', 'aprovada')).order('habilidade').limit(1000).then(({ data }) => setBanco(data || []))
  }, [p?.componente_id, p?.ano, voltou])

  const habs = useMemo(() => curr.filter((h) => h.a?.includes(p?.ano) && (!triF || !h.tri?.length || h.tri.includes(Number(triF)))), [curr, p?.ano, triF])
  const codHabs = new Set(habs.map((h) => h.c))
  const doFiltro = banco.filter((q) => (hab ? q.habilidade === hab : codHabs.has(q.habilidade) || !triF) && !p.questoes.includes(q.id))
  const minhas = doFiltro.filter((q) => minhaQuestao(q, perfil))
  const lista = soMinhas ? minhas : doFiltro
  const turmasPossiveis = useMemo(() => {
    const vistos = {}
    for (const o of opcoes || []) if (o.comp.id === p?.componente_id && anoDaTurma(o.turma) === p?.ano && !vistos[o.turma.id]) vistos[o.turma.id] = o.turma
    return Object.values(vistos).sort((a, b) => a.nome.localeCompare(b.nome))
  }, [opcoes, p?.componente_id, p?.ano])

  // Avaliações do plano trimestral (mesmo componente, ano e trimestre): a prova leva o nome da avaliação do planejamento
  useEffect(() => {
    if (!p?.componente_id || !p?.trimestre) return setAvsPlano([])
    supabase.from('planos_trimestrais').select('avaliacoes,turmas(serie,nome,turno)').eq('componente_id', p.componente_id).eq('trimestre', p.trimestre).eq('ano_letivo', ANO_LETIVO)
      .then(({ data }) => {
        const m = new Map()
        ;(data || []).filter((x) => anoDaTurma(x.turmas) === p.ano).forEach((x) => (x.avaliacoes || []).filter((a) => a.tipo).forEach((a) => { const nome = a.nome?.trim() || a.tipo; m.set(nome + '|' + (a.pontos || ''), { nome, pontos: a.pontos, data: a.data }) }))
        setAvsPlano([...m.values()])
      })
  }, [p?.componente_id, p?.trimestre, p?.ano])
  const trimestral = p && (p.tipo === 'avaliacao' || p.tipo === 'paralela')
  useEffect(() => {
    if (p?.tipo !== 'paralela' || !p.componente_id) return setPrincipais([])
    supabase.from('provas').select('id,titulo').eq('pessoal', modoDe(perfil) === 'autonomo').is('turma_id', null).eq('tipo', 'avaliacao').eq('componente_id', p.componente_id).eq('ano', p.ano).eq('trimestre', p.trimestre || 0).then(({ data }) => setPrincipais((data || []).filter((x) => x.id !== p.id)))
  }, [p?.tipo, p?.componente_id, p?.ano, p?.trimestre])
  if (!p) return <p>{msg || 'Carregando...'}</p>
  // Na Conta Pessoal valem as mesmas séries e disciplinas do banco de questões; na rede, Médio e EJA só para quem tem turma
  const pessoal = modoDe(perfil) === 'autonomo'
  const anos = [...new Set([...ANOS_EF, ...(pessoal ? NIVEIS_MEDIO_EJA : []), ...(opcoes || []).map((o) => anoDaTurma(o.turma)), p.ano])].filter(Boolean).sort((a, b) => a - b)
  const compsVis = comps.filter((c) => pessoal || c.fundamental || c.id === p.componente_id || (opcoes || []).some((o) => o.comp.id === c.id))
  const set = (c) => setP({ ...p, ...c })
  const somaPesos = Math.round(p.questoes.reduce((s, x) => s + Number(p.pesos?.[x] ?? 1), 0) * 100) / 100
  // Ao ligar o valor por questão, divide o valor atual igualmente (a última recebe a sobra)
  function porQuestao(liga) {
    if (!liga) return set({ pesos: null, valor: p.pesos ? somaPesos || p.valor : p.valor })
    const n = p.questoes.length, cada = Math.floor((Number(p.valor) / n) * 100) / 100
    set({ pesos: Object.fromEntries(p.questoes.map((x, i) => [x, i === n - 1 ? Math.round((Number(p.valor) - cada * (n - 1)) * 100) / 100 : cada])) })
  }
  const incluir = (q) => { if (p.questoes.length >= MAX_QUESTOES) return setMsg(`O cartão-resposta comporta até ${MAX_QUESTOES} questões.`); setQs({ ...qs, [q.id]: q }); set({ questoes: [...p.questoes, q.id] }) }
  const tirar = (qid) => set({ questoes: p.questoes.filter((x) => x !== qid) })
  const mover = (i, d) => { const v = [...p.questoes]; const j = i + d; if (j < 0 || j >= v.length) return; [v[i], v[j]] = [v[j], v[i]]; set({ questoes: v }) }

  async function salvarAdaptada(e) {
    e.preventDefault()
    const o = qs[adaptar.origem]
    const alts = adaptar.alternativas.map((a) => a.trim())
    if (alts.some((a) => !a)) return setMsg('Preencha todas as alternativas.')
    const d = { enunciado: adaptar.enunciado.trim(), alternativas: alts, correta: adaptar.correta }
    let nova
    if (o.adaptada && o.autor_id === perfil.id) { const r = await supabase.from('questoes').update(d).eq('id', o.id).select().single(); if (r.error) return setMsg('Erro: ' + r.error.message); nova = r.data }
    else {
      const r = await supabase.from('questoes').insert({ ...d, componente_id: o.componente_id, ano: o.ano, habilidade: o.habilidade, trimestre: o.trimestre, nivel: o.nivel, fonte: o.fonte, fonte_link: o.fonte_link, descritor: o.descritor, imagem: o.imagem, uso: o.uso, formato: o.formato, linhas: o.linhas, resolucao: o.formato === 'aberta' ? o.resolucao : null, escola_id: modoDe(perfil) === 'autonomo' ? null : escolaDoContexto(perfil), origem_id: o.origem_id || o.id, adaptada: true }).select().single()
      if (r.error) return setMsg('Erro: ' + r.error.message)
      nova = r.data
    }
    setQs({ ...qs, [nova.id]: nova }); set({ questoes: p.questoes.map((x) => (x === o.id ? nova.id : x)), ...(p.pesos ? { pesos: { ...p.pesos, [nova.id]: p.pesos[o.id] ?? 1 } } : {}) }); setAdaptar(null)
    setMsg('Questão adaptada para esta prova. O original do banco não mudou.')
  }

  async function salvar() {
    if (!p.titulo.trim() || !p.componente_id) return setMsg('Preencha o título e o componente.'), null
    if (!p.questoes.length) return setMsg('Inclua pelo menos uma questão.'), null
    if (p.pesos && p.questoes.some((x) => !(Number(p.pesos[x] ?? 1) > 0))) return setMsg('Informe um valor maior que zero em cada questão.'), null
    const pesos = p.pesos ? Object.fromEntries(p.questoes.map((x) => [x, Number(p.pesos[x] ?? 1)])) : null
    const valor = pesos ? somaPesos : Number(p.valor)
    if (!(valor > 0)) return setMsg('Toda prova deve ter pontuação: informe o valor em pontos.'), null
    const d = { principal_id: p.tipo === 'paralela' ? p.principal_id || null : null, novo_metodo: p.tipo === 'paralela' ? p.novo_metodo || null : null, titulo: p.titulo.trim(), tipo: p.tipo, componente_id: p.componente_id, ano: p.ano, trimestre: p.trimestre || null, data: p.data || null, valor, pesos, questoes: p.questoes,
      habilidades: [...new Set(p.questoes.map((x) => qs[x]?.habilidade).filter(Boolean))] }
    const r = p.id ? await supabase.from('provas').update(d).eq('id', p.id).select().single() : await supabase.from('provas').insert({ ...d, escola_id: escolaDoContexto(perfil), pessoal: modoDe(perfil) === 'autonomo' }).select().single()
    if (r.error) return setMsg('Erro: ' + r.error.message), null
    setMsg('Prova salva.'); if (!p.id) { setP({ ...p, id: r.data.id }); nav('/provas/' + r.data.id, { replace: true }) }
    return r.data.id
  }

  async function vincular() {
    const pid = await salvar(); if (!pid) return
    const ts = marcadas.filter((t) => !copias.some((c) => c.turma_id === t))
    if (!ts.length) return setMsg('Marque pelo menos uma turma ainda sem esta prova.')
    const { data, error } = await supabase.rpc('vincular_prova', { p_modelo: pid, p_turmas: ts })
    if (error) return setMsg('Erro: ' + error.message)
    const c = await supabase.from('provas').select('id,turma_id,turmas(nome)').eq('modelo_id', pid); setCopias(c.data || []); setMarcadas([])
    setMsg(`Prova vinculada a ${data} turma(s). Cada aluno já tem a sua prova individual.`)
  }

  const fonteHab = (c) => curr.find((h) => h.c === c)
  return (
    <section>
      <Link className="voltar" to="/provas">‹ Voltar para provas</Link>
      <h2>{p.id ? 'Editar prova' : 'Nova prova'}{p.turmas?.nome ? ` · Turma ${p.turmas.nome}` : ''}</h2>
      {p.turma_id && <p className="dica">Esta é a prova da turma. Ao trocar as questões, a ordem de cada aluno é sorteada de novo (só enquanto nenhum aluno foi corrigido). <a href={'/provas/turma/' + p.id}>Ir para a prova da turma</a></p>}
      <div className="linha form-cpf">
        <label className="campo-rotulo">Tipo<select value={trimestral ? 'avaliacao' : p.tipo} onChange={(e) => { const t = e.target.value; set({ tipo: t, titulo: (t === 'final' || t === 'noa') && !p.titulo.trim() ? TIPOS[t] : p.titulo }) }}>{Object.entries(TIPOS).filter(([k]) => k !== 'paralela').map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {trimestral && avsPlano.length > 0 && <label className="campo-rotulo">Avaliação do planejamento<select value="" onChange={(e) => { const a = avsPlano[Number(e.target.value)]; if (a) set({ titulo: a.nome, valor: a.pontos || p.valor, data: a.data || p.data }) }}><option value="">Escolha para preencher</option>{avsPlano.map((a, i) => <option key={i} value={i}>{a.nome}{a.pontos ? ` · ${a.pontos} pts` : ''}</option>)}</select></label>}
        <label className="campo-rotulo">Nome da avaliação<input value={p.titulo} onChange={(e) => set({ titulo: e.target.value })} placeholder="Como está no planejamento" /></label>
        {trimestral && <label className="campo-rotulo q-paralela"><span>Recuperação</span><span><input type="checkbox" checked={p.tipo === 'paralela'} onChange={(e) => set({ tipo: e.target.checked ? 'paralela' : 'avaliacao' })} /> É a paralela desta avaliação</span></label>}
        <label className="campo-rotulo">Componente<select value={p.componente_id} onChange={(e) => set({ componente_id: e.target.value, questoes: [] })} disabled={p.questoes.length > 0}><option value="">Escolha</option>{compsVis.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
        <label className="campo-rotulo">Ano<select value={p.ano} onChange={(e) => set({ ano: Number(e.target.value), questoes: [] })} disabled={p.questoes.length > 0}>{anos.map((a) => <option key={a} value={a}>{rotuloAno(a)}</option>)}</select></label>
        <label className="campo-rotulo">Trimestre<select value={p.trimestre || ''} onChange={(e) => set({ trimestre: Number(e.target.value) || null })}>{[1, 2, 3].map((t) => <option key={t} value={t}>{t}º</option>)}</select></label>
        <label className="campo-rotulo">Valor (pontos)<input type="number" min="0.5" step="0.5" value={p.pesos ? somaPesos : p.valor} readOnly={!!p.pesos} onChange={(e) => set({ valor: e.target.value })} required /></label>
        <label className="campo-rotulo">Data<input type="date" value={p.data} onChange={(e) => set({ data: e.target.value })} /></label>
      </div>
      {p.tipo === 'paralela' && <div className="linha form-cpf">
        <label className="campo-rotulo">Paralela de qual avaliação<select value={p.principal_id || ''} onChange={(e) => set({ principal_id: e.target.value || null })}><option value="">Escolha a avaliação principal</option>{principais.map((x) => <option key={x.id} value={x.id}>{x.titulo}</option>)}</select></label>
        <label className="campo-rotulo" style={{ flex: 2 }}>Novo método de avaliação (sugerido, opcional)<input value={p.novo_metodo || ''} onChange={(e) => set({ novo_metodo: e.target.value })} placeholder="Se a paralela é aplicada, o método anterior não foi eficaz para a turma: qual será o novo?" /></label>
      </div>}
      {p.tipo === 'monitoramento' && <p className="dica">Monitoramento: confere o conteúdo do trimestre anterior (o banco abaixo já filtra as habilidades do {p.trimestre > 1 ? p.trimestre - 1 + 'º' : 'trimestre anterior'} trimestre).</p>}
      {p.questoes.length > 0 && <p className="dica">Para trocar componente ou ano, retire as questões primeiro.</p>}

      <h3>Questões da prova ({p.questoes.length} de até {MAX_QUESTOES})</h3>
      {p.questoes.length > 0 && <label className="caixa"><input type="checkbox" checked={!!p.pesos} onChange={(e) => porQuestao(e.target.checked)} /> Definir quanto vale cada questão (a soma vira o valor da prova)</label>}
      <ol className="q-lista prova-sel">
        {p.questoes.map((qid, i) => { const q = qs[qid]; if (!q) return null; return (
          <li key={qid} className="cartao q-item">
            <div className="q-cab"><b>{q.habilidade}</b>{q.formato !== 'objetiva' && <span className="selo">{FORMATOS[q.formato]}</span>}{q.adaptada && <span className="selo alerta">ADAPTADA</span>}{q.fonte && <small className="dica">Fonte: {q.fonte}</small>}</div>
            {adaptar?.origem === qid ? (
              <form onSubmit={salvarAdaptada}>
                <label className="campo-rotulo">Enunciado (ajuste à realidade da escola)<textarea rows={4} value={adaptar.enunciado} onChange={(e) => setAdaptar({ ...adaptar, enunciado: e.target.value })} /></label>
                {q.formato === 'vf' && <div className="linha">{adaptar.alternativas.map((a, j) => <label key={a} className="caixa"><input type="radio" checked={adaptar.correta === j} onChange={() => setAdaptar({ ...adaptar, correta: j })} /> {a}</label>)}</div>}
                {q.formato === 'objetiva' && adaptar.alternativas.map((a, j) => <label key={j} className="q-alt"><input type="radio" checked={adaptar.correta === j} onChange={() => setAdaptar({ ...adaptar, correta: j })} /><b>{LETRAS[j]})</b><input value={a} onChange={(e) => { const v = [...adaptar.alternativas]; v[j] = e.target.value; setAdaptar({ ...adaptar, alternativas: v }) }} /></label>)}
                <p className="dica">A cópia leva o selo ADAPTADA e mantém a fonte original. A questão do banco não muda.</p>
                <div className="linha"><button>Salvar adaptação</button><button type="button" className="link" onClick={() => setAdaptar(null)}>Cancelar</button></div>
              </form>
            ) : (<>
              {!/^\/itens\/encceja-20/.test(q.imagem || '') && <p className="q-enun" style={{ whiteSpace: 'pre-line' }}>{q.enunciado}</p>}
              {q.imagem && <ImgQuestao className="q-img" src={q.imagem} />}
              <AltsQuestao q={q} />
              {p.pesos && <label className="campo-rotulo q-vale">Vale (pontos)<input type="number" min="0.01" step="any" value={p.pesos[qid] ?? 1} onChange={(e) => set({ pesos: { ...p.pesos, [qid]: e.target.value } })} /></label>}
              <div className="linha">
                <button className="link" onClick={() => mover(i, -1)}>↑</button><button className="link" onClick={() => mover(i, 1)}>↓</button>
                <button className="link" onClick={() => setAdaptar({ origem: qid, enunciado: q.enunciado, alternativas: [...q.alternativas], correta: q.correta })}>Editar (ADAPTADA)</button>
                <button className="link" onClick={() => tirar(qid)}>Retirar</button>
              </div>
            </>)}
          </li>) })}
      </ol>
      <div className="linha"><button onClick={salvar}>Salvar prova</button>{msg && <span className="aviso">{msg}</span>}</div>

      {p.componente_id && !p.turma_id && <div className="cartao">
        <h3>Vincular a turmas</h3>
        <p className="dica">Cada turma marcada recebe uma cópia desta prova, com uma prova individual para cada aluno ativo. Turmas: {rotuloAno(p.ano)}, em {comp?.nome}{gestor ? '' : ' em que você leciona'}.</p>
        <div className="turmas-marcar">
          {turmasPossiveis.map((t) => { const ja = copias.find((c) => c.turma_id === t.id); return (
            <label key={t.id}>{ja ? <Link to={'/provas/turma/' + ja.id}>✓ {t.nome}</Link> : <><input type="checkbox" checked={marcadas.includes(t.id)} onChange={(e) => setMarcadas(e.target.checked ? [...marcadas, t.id] : marcadas.filter((x) => x !== t.id))} /> {t.nome}</>}</label>) })}
          {!turmasPossiveis.length && <span className="dica">Nenhuma turma ({rotuloAno(p.ano)}) com este componente.</span>}
        </div>
        <div className="linha"><button className="verde" onClick={vincular} disabled={!marcadas.length}>Salvar e vincular às turmas marcadas ({marcadas.length})</button></div>
        {copias.length > 0 && <p className="dica">Mudanças feitas depois na prova montada não alteram as cópias já vinculadas.</p>}
      </div>}

      {p.componente_id && <div className="cartao">
        <h3>Banco de questões · {comp?.nome} · {rotuloAno(p.ano)}</h3>
        <p><a className="botao-criar-questao" href={`/questoes?nova=1&comp=${p.componente_id}&ano=${p.ano}`} target="_blank" rel="noreferrer">✏️ Criar minha questão</a> <span className="dica">Abre em outra aba, sem perder a prova. Ao voltar, a questão aparece na lista.</span></p>
        <div className="linha">
          <select value={triF} onChange={(e) => { setTriF(e.target.value); setHab('') }}><option value="">Todos os trimestres</option>{[1, 2, 3].map((t) => <option key={t} value={t}>Habilidades do {t}º trimestre</option>)}</select>
          <select value={hab} onChange={(e) => setHab(e.target.value)}><option value="">Todas as habilidades</option>{habs.map((h) => <option key={h.c} value={h.c}>{h.c} ({banco.filter((q) => q.habilidade === h.c).length}) · {h.t.slice(0, 80)}…</option>)}</select>
        </div>
        {hab && fonteHab(hab) && <p className="dica"><b>{hab}</b> {fonteHab(hab).t}</p>}
        <div className="abas fontes">
          <button type="button" className={soMinhas ? 'link' : ''} onClick={() => setSoMinhas(false)}>📚 Banco ({doFiltro.length})</button>
          <button type="button" className={soMinhas ? '' : 'link'} onClick={() => setSoMinhas(true)}>✍️ Minhas questões ({minhas.length})</button>
        </div>
        <div className="q-lista">
          {lista.slice(0, 60).map((q) => (
            <div key={q.id} className="cartao q-item">
              <div className="q-cab"><b>{q.habilidade}</b>{q.formato !== 'objetiva' && <span className="selo">{FORMATOS[q.formato]}</span>}{q.fonte && <small className="dica">Fonte: {q.fonte}</small>}{q.situacao !== 'aprovada' && q.autor_id !== perfil.id && <span className="selo alerta">Compartilhada, não revisada</span>}</div>
              {!/^\/itens\/encceja-20/.test(q.imagem || '') && <p className="q-enun" style={{ whiteSpace: 'pre-line' }}>{q.enunciado}</p>}
              {q.imagem && <ImgQuestao className="q-img" src={q.imagem} />}
              <AltsQuestao q={q} />
              <button onClick={() => incluir(q)}>+ Incluir na prova</button>
            </div>
          ))}
          {lista.length > 60 && <p className="dica">Mostrando 60 de {lista.length}. Escolha uma habilidade para filtrar.</p>}
          {!lista.length && <p className="dica">Nenhuma questão disponível para este filtro.</p>}
        </div>
      </div>}
    </section>
  )
}
