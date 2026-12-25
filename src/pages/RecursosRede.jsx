import { REGRAS, REGRAS_PADRAO } from '../lib/modelo'
import { Link } from 'react-router-dom'
import { usePendencias } from '../lib/pendencias'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAutoSalvar, StatusSalvo } from '../lib/autosalvar'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import SemTurma from '../components/SemTurma'
import { useOpcoes } from '../lib/opcoes'
import { ANO_LETIVO, colunaComps } from '../lib/ano'
import { carregarBncc, anoDaTurma } from '../lib/bncc'
import { redeDoContexto, supervisiona } from '../lib/modo'
import { trimestresDaRede } from '../lib/turnos'
import { SITUACOES, situacaoHabilidades, habilidadesTrabalhadas, triDaData } from '../lib/habSituacao'
import { useRedes, EscolheRede } from './AdminRede'
import { pendenciasProfessor } from '../lib/pendProf'
import NomeAluno from '../components/NomeAluno'
import { pertoDoLimite, textoDoUso } from '../lib/espaco'

// Recursos de rede (pedido do usuário, 18/12/2026)
const Msg = ({ m }) => (m ? <p className={m.startsWith('Erro') ? 'aviso' : 'ok'}>{m}</p> : null)
const hoje = () => new Date().toLocaleDateString('sv-SE')
const ETAPAS = { 1: '1º trimestre', 2: '2º trimestre', 3: '3º trimestre', 4: 'Final' }

function useTurmas() {
  const { perfil } = useSessao()
  const { opcoes, gestor } = useOpcoes(perfil)
  const turmas = useMemo(() => [...new Map((opcoes || []).map((o) => [o.turma.id, o.turma])).values()].sort((a, b) => a.nome.localeCompare(b.nome)), [opcoes])
  return { perfil, opcoes, gestor, turmas }
}
function EscolheTurma({ turmas, turma, setTurma }) {
  const { perfil } = useSessao()
  // abre primeiro a turma que o pedagogo supervisiona
  useEffect(() => { if (!turma && turmas.length) setTurma((turmas.find((t) => t.pedagogo_id === perfil.id) || turmas[0]).id) }, [turmas.length])
  return <label className="campo">Turma<select value={turma} onChange={(e) => setTurma(e.target.value)}>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
}
function useAlunosTurma(turma) {
  const [alunos, setAlunos] = useState([])
  useEffect(() => { if (turma) supabase.from('alunos').select('id,numero,nome').eq('turma_id', turma).eq('ativo', true).order('numero').then(({ data }) => setAlunos(data || [])) }, [turma])
  return alunos
}

// ===== 2) Habilidades não trabalhadas =====
// Todas as habilidades do ano (currículo) menos as já trabalhadas nos planos semanais: atrasadas, do período e futuras.
export function HabilidadesPendentes() {
  const { opcoes, perfil } = useTurmas()
  const [sel, setSel] = useState('')
  const [tris, setTris] = useState([])
  const [tri, setTri] = useState(null)
  const [res, setRes] = useState(null)
  useEffect(() => { trimestresDaRede(perfil).then(({ data }) => { setTris(data || []); setTri(triDaData(data, hoje())) }) }, [])
  useEffect(() => { if (sel === '' && opcoes?.length) setSel(0) }, [opcoes])
  const o = opcoes?.[sel]
  useEffect(() => {
    if (!o || !tri) return
    setRes(null)
    const inicio = tris.map((t) => t.inicio).sort()[0]
    const amanha = (() => { const d = new Date(hoje() + 'T12:00:00'); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10) })()
    Promise.all([carregarBncc(o.comp.codigo), habilidadesTrabalhadas(o.turma.id, o.comp.id, inicio, amanha)])
      .then(([cur, trab]) => setRes(situacaoHabilidades(cur, anoDaTurma(o.turma), tri, trab)))
  }, [sel, tri, tris.length, opcoes])
  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return <section><h2>Habilidades não trabalhadas</h2><SemTurma /></section>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Habilidades não trabalhadas</h2>
        <p className="dica">Parte de todas as habilidades do ano no Currículo do ES (e BNCC) e retira as que já apareceram nos planos semanais, inclusive no bloco de nivelamento. Mostra o que ficou para trás, o que é do período e ainda falta, e o que ainda não chegou.</p>
        <div className="linha">
          <label className="campo">Turma e componente<select value={sel} onChange={(e) => setSel(+e.target.value)}>{opcoes.map((x, i) => <option key={i} value={i}>{x.turma.nome} · {x.comp.nome}</option>)}</select></label>
          <label className="campo">Período de referência<select value={tri || 1} onChange={(e) => setTri(+e.target.value)}>{[1, 2, 3].map((t) => <option key={t} value={t}>{t}º trimestre</option>)}</select></label>
        </div>
        {res && <p className="linha">{SITUACOES.map((x) => <span key={x.id} className="chip" style={{ borderColor: x.cor, color: x.cor }}>{x.nome}: <b>{res.filter((h) => h.s === x.id).length}</b></span>)}</p>}
      </div>
      {!res ? <p>Carregando...</p> : <>
        {SITUACOES.map((x) => { const l = res.filter((h) => h.s === x.id); return (
          <details key={x.id} open={x.id === 'atrasada' || x.id === 'periodo'}>
            <summary style={{ color: x.cor }}><b>{x.nome}</b> ({l.length})</summary>
            {l.length ? <div className="hab-blocos">{l.map((h) => <div key={h.c} className="hab-bloco" style={{ borderLeftColor: x.cor }}><b style={{ color: x.cor }}>{h.c}</b><p>{h.t}</p><small className="dica">{h.u}{h.tri?.length ? ` · ${h.tri.map((n) => n + 'º').join(', ')} trimestre` : ''}</small></div>)}</div> : <p className="dica">Nenhuma.</p>}
          </details>) })}
      </>}
    </section>
  )
}

// ===== 3) Conselho de classe =====
const DELIB = ['', 'Aprovado', 'Aprovado pelo conselho', 'Recuperação', 'Encaminhado à NOA', 'Retido', 'Em acompanhamento']
export function Conselho() {
  const { turmas, gestor } = useTurmas()
  const [turma, setTurma] = useState('')
  const [etapa, setEtapa] = useState(1)
  const alunos = useAlunosTurma(turma)
  const [c, setC] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    if (!turma) return
    setMsg('')
    supabase.from('conselhos_classe').select('*').eq('turma_id', turma).eq('ano_letivo', ANO_LETIVO).eq('etapa', etapa).maybeSingle()
      .then(({ data }) => {
        // O turno já vem preenchido com o da turma
        const turno = turmas.find((t) => t.id === turma)?.turno || ''
        setC(data ? { ...data, turno: data.turno || turno } : { turma_id: turma, ano_letivo: ANO_LETIVO, etapa, data: hoje(), turno, participantes: '', ata: '', alunos: [] })
      })
  }, [turma, etapa])
  const pend = useRef(null)
  const auto = useAutoSalvar(async () => {
    const { id, registrado_por, ...d } = pend.current
    const { error } = await supabase.from('conselhos_classe').upsert({ ...d, atualizado_em: new Date().toISOString() }, { onConflict: 'turma_id,ano_letivo,etapa' })
    return error ? error.message : true
  })
  const muda = (novo) => { setC(novo); pend.current = novo; auto.agendar() }
  const doAluno = (id) => c.alunos.find((x) => x.aluno_id === id) || {}
  const setAluno = (id, k, v) => muda({ ...c, alunos: [...c.alunos.filter((x) => x.aluno_id !== id), { ...doAluno(id), aluno_id: id, [k]: v }] })
  return (
    <section>
      <div className="topo-pagina">
        <h2>Conselho de classe</h2>
        <div className="linha nao-imprimir">
          <EscolheTurma turmas={turmas} turma={turma} setTurma={setTurma} />
          <label className="campo">Etapa<select value={etapa} onChange={(e) => setEtapa(+e.target.value)}>{Object.entries(ETAPAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <button className="link" onClick={() => window.print()}>🖨️ Imprimir ata</button>
        </div>
      </div>
      {!c ? <p>Carregando...</p> : <fieldset disabled={!gestor} className="sem-borda">
        <p className="dica">Consulte o <a href="/panorama">Panorama das turmas</a> (notas e faltas) durante a reunião.{!gestor && ' Somente leitura: o registro é feito pelo pedagógico.'}</p>
        <div className="linha">
          <label className="campo">Data<input type="date" value={c.data} onChange={(e) => muda({ ...c, data: e.target.value })} /></label>
          <label className="campo">Turno<select value={c.turno || ''} onChange={(e) => muda({ ...c, turno: e.target.value })}><option></option>{[...new Set(['Matutino', 'Vespertino', 'Noturno', c.turno].filter(Boolean))].map((t) => <option key={t}>{t}</option>)}</select></label>
        </div>
        <label className="campo">Participantes<input value={c.participantes || ''} onChange={(e) => muda({ ...c, participantes: e.target.value })} /></label>
        <label className="campo">Ata (análise geral da turma, decisões e encaminhamentos)<textarea rows={5} value={c.ata || ''} onChange={(e) => muda({ ...c, ata: e.target.value })} /></label>
        <div className="tabela-rolagem"><table><thead><tr><th>Nº</th><th>Aluno</th><th>Deliberação</th><th>Encaminhamento</th></tr></thead>
          <tbody>{alunos.map((a) => <tr key={a.id}><td>{a.numero}</td><td><NomeAluno id={a.id} nome={a.nome} /></td>
            <td><select value={doAluno(a.id).deliberacao || ''} onChange={(e) => setAluno(a.id, 'deliberacao', e.target.value)}>{DELIB.filter((x) => etapa === 4 || !['Aprovado', 'Aprovado pelo conselho', 'Encaminhado à NOA', 'Retido'].includes(x)).map((x) => <option key={x}>{x}</option>)}</select></td>
            <td><input value={doAluno(a.id).encaminhamento || ''} onChange={(e) => setAluno(a.id, 'encaminhamento', e.target.value)} /></td></tr>)}</tbody></table></div>
        {gestor && <StatusSalvo {...auto} />}
      </fieldset>}
      <Msg m={msg} />
    </section>
  )
}

// ===== 5) Registro de intervenções pedagógicas (antes "Acompanhamento da turma e do aluno") =====
export function AcompanhamentoTurma() {
  const { perfil, turmas, gestor } = useTurmas()
  const qs = new URLSearchParams(window.location.search)
  const [turma, setTurma] = useState(qs.get('turma') || '')
  const alunos = useAlunosTurma(turma)
  const vazio = { aluno_id: '', data: hoje(), objetivo: '', material: '', atividade: '', observacao: '' }
  const [f, setF] = useState({ ...vazio, aluno_id: qs.get('aluno') || '' })
  const [lista, setLista] = useState([])
  const [msg, setMsg] = useState('')
  const ler = () => turma && supabase.from('acompanhamentos').select('*,perfis!autor_id(nome)').eq('turma_id', turma).order('data', { ascending: false }).limit(100).then(({ data }) => setLista(data || []))
  useEffect(() => { ler() }, [turma])
  async function salvar() {
    if (f.observacao.trim().length < 3) return setMsg('Escreva a observação: ela é obrigatória.')
    const { error } = await supabase.from('acompanhamentos').insert({ ...f, aluno_id: f.aluno_id || null, turma_id: turma, autor_id: perfil.id })
    if (error) return setMsg('Erro: ' + error.message)
    setF(vazio); setMsg('Registrado.'); ler()
  }
  async function excluir(id) { if (confirm('Excluir este registro?')) { await supabase.from('acompanhamentos').delete().eq('id', id); ler() } }
  const nome = (id) => alunos.find((a) => a.id === id)?.nome || 'Aluno de outra turma'
  return (
    <section>
      <div className="topo-pagina">
        <h2>Registro de intervenções pedagógicas</h2>
        <p className="dica">Use para registrar cada atendimento ou intervenção pedagógica feita com a turma toda ou com um aluno (conversa, orientação, atividade de reforço, mediação de conflito etc.): o objetivo, o material, o que foi feito e o que você observou. Os registros formam o histórico da turma e do aluno e apoiam o conselho de classe, o PEI e a conversa com a família.</p>
        <div className="linha"><EscolheTurma turmas={turmas} turma={turma} setTurma={setTurma} /></div>
      </div>
      <fieldset><legend>Nova intervenção</legend>
        <div className="linha">
          <label className="campo">Com quem<select value={f.aluno_id} onChange={(e) => setF({ ...f, aluno_id: e.target.value })}><option value="">A turma toda</option>{alunos.map((a) => <option key={a.id} value={a.id}>{a.numero}. {a.nome}</option>)}</select></label>
          <label className="campo">Data<input type="date" value={f.data} max={hoje()} onChange={(e) => setF({ ...f, data: e.target.value })} /></label>
        </div>
        <label className="campo">Objetivo<input value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })} /></label>
        <label className="campo">Material utilizado<input value={f.material} onChange={(e) => setF({ ...f, material: e.target.value })} /></label>
        <label className="campo">Atividade desenvolvida<input value={f.atividade} onChange={(e) => setF({ ...f, atividade: e.target.value })} /></label>
        <label className="campo">Observação (obrigatória): o que aconteceu, resultado e encaminhamento<textarea rows={3} value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></label>
        <button onClick={salvar}>Registrar</button>
      </fieldset>
      <Msg m={msg} />
      {turma && <h3>Intervenções registradas nesta turma ({lista.length})</h3>}
      {turma && !lista.length && <p className="dica">Nenhuma intervenção registrada ainda.</p>}
      {lista.length > 0 && <div className="tabela-rolagem"><table className="tab-grade tab-registros em-cartoes"><thead><tr><th>Data</th><th>Aluno</th><th>Objetivo</th><th>Material</th><th>Atividade</th><th>Observação</th><th>Registrado por</th><th>Registrado em</th><th></th></tr></thead>
        <tbody>{lista.map((x) => <tr key={x.id}><td>{x.data.split('-').reverse().join('/')}</td><td>{x.aluno_id ? nome(x.aluno_id) : 'Turma toda'}</td><td>{x.objetivo || '—'}</td><td>{x.material || '—'}</td><td>{x.atividade || '—'}</td><td>{x.observacao || '—'}</td><td>{x.perfis?.nome || '—'}</td>
          <td>{x.criado_em ? new Date(x.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}</td>
          <td>{(x.autor_id === perfil.id || gestor) && <button className="link" onClick={() => excluir(x.id)}>Excluir</button>}</td></tr>)}</tbody></table></div>}
    </section>
  )
}

// ===== 6) Painel da rede =====
export function PainelRede() {
  const { perfil } = useSessao()
  const semedRedes = useRedes(perfil)
  const redes = semedRedes.length ? semedRedes : [{ id: redeDoContexto(perfil), nome: '' }]
  const [rede, setRede] = useState('')
  const [dados, setDados] = useState(null)
  useEffect(() => { if (!rede && redes[0]?.id) setRede(redes[0].id) }, [redes.length])
  useEffect(() => { if (rede) { setDados(null); supabase.rpc('painel_rede', { p_rede: rede, p_ano: ANO_LETIVO }).then(({ data }) => setDados(data || [])) } }, [rede])
  const [uso, setUso] = useState(null)
  useEffect(() => { if (perfil.papel === 'admin') supabase.rpc('uso_banco').then(({ data }) => setUso(data)) }, [])
  const pct = (a, b) => (b ? (Math.round((a / b) * 1000) / 10).toLocaleString('pt-BR') + '%' : '—')
  const tot = (k) => (dados || []).reduce((s, x) => s + x[k], 0)
  return (
    <section>
      <div className="topo-pagina">
        <h2>Painel da rede · {ANO_LETIVO}</h2>
        <p className="dica">Distorção idade-série: alunos com 2 anos ou mais acima da idade recomendada (critério do Inep; 1º ano com 6 anos completos até 31/03, Resolução CNE/CEB nº 2/2018), calculada só para quem tem data de nascimento. Nota baixa: ao menos um trimestre completo abaixo de 60% (Regimento, art. 137). Faltosos: frequência geral abaixo de 75% (LDB, art. 24, VI) — prioridade da busca ativa.</p>
        <EscolheRede redes={semedRedes} rede={rede} setRede={setRede} />
      </div>
      {!dados ? <p>Carregando...</p> : <div className="tabela-rolagem"><table>
        <thead><tr><th>Escola</th><th>Alunos</th><th>Com nascimento</th><th>Distorção idade-série</th><th>Nota baixa</th><th>Faltosos</th></tr></thead>
        <tbody>{dados.map((x) => <tr key={x.escola_id}><td>{x.escola}</td><td>{x.alunos}</td><td>{x.com_nascimento}</td><td>{x.distorcao} ({pct(x.distorcao, x.com_nascimento)})</td><td>{x.nota_baixa} ({pct(x.nota_baixa, x.alunos)})</td><td>{x.faltosos} ({pct(x.faltosos, x.alunos)})</td></tr>)}</tbody>
        {dados.length > 1 && <tfoot><tr><th>Rede</th><th>{tot('alunos')}</th><th>{tot('com_nascimento')}</th><th>{tot('distorcao')} ({pct(tot('distorcao'), tot('com_nascimento'))})</th><th>{tot('nota_baixa')} ({pct(tot('nota_baixa'), tot('alunos'))})</th><th>{tot('faltosos')} ({pct(tot('faltosos'), tot('alunos'))})</th></tr></tfoot>}
      </table></div>}
      {uso && <p className={pertoDoLimite(uso) ? 'aviso' : 'dica'}>{textoDoUso(uso)} · {uso.alunos} aluno(s) ativo(s) na plataforma.{pertoDoLimite(uso) && ' Perto do limite: planeje a mudança antes de incluir novas escolas.'}</p>}
    </section>
  )
}

// ===== 7 e 8) Regras da rede: trava do trimestre e distribuição de pontos =====
const TRAVAS = { auto: 'Automático (fecha após o fim do trimestre)', bloqueado: 'Bloqueado pela rede', liberado: 'Liberado pela rede' }
export function RegrasRede() {
  const { perfil } = useSessao()
  const redes = useRedes(perfil)
  const [rede, setRede] = useState('')
  const [tris, setTris] = useState([])
  const [pontos, setPontos] = useState([30, 30, 40])
  const [msg, setMsg] = useState('')
  const ler = () => rede && Promise.all([
    supabase.from('trimestres').select('numero,inicio,fim,trava').eq('rede_id', rede).eq('ano_letivo', ANO_LETIVO).order('numero'),
    supabase.from('redes').select('pontos').eq('id', rede).single(),
  ]).then(([t, r]) => { setTris(t.data || []); if (r.data?.pontos) setPontos(r.data.pontos) })
  useEffect(() => { ler() }, [rede])
  async function trava(n, v) {
    if (!window.confirm(`${n}º trimestre: mudar o registro do diário para "${TRAVAS[v]}"? Vale para todas as escolas da rede.`)) return
    const { error } = await supabase.rpc('definir_trava_trimestre', { p_rede: rede, p_ano: ANO_LETIVO, p_tri: n, p_trava: v })
    setMsg(error ? 'Erro: ' + error.message : `${n}º trimestre: ${TRAVAS[v]}.`); ler()
  }
  async function salvarPontos() {
    if (pontos.reduce((a, b) => a + b, 0) !== 100) return setMsg('Erro: a soma dos três trimestres precisa ser 100 pontos.')
    const { error } = await supabase.rpc('definir_pontos_rede', { p_rede: rede, p_pontos: pontos })
    setMsg(error ? 'Erro: ' + error.message : 'Distribuição de pontos salva. Vale para os diários de todas as escolas da rede.')
  }
  return (
    <section>
      <div className="topo-pagina">
        <h2>Regras da rede · {ANO_LETIVO}</h2>
        <EscolheRede redes={redes} rede={rede} setRede={setRede} />
      </div>
      <h3>Registro do diário por trimestre</h3>
      <p className="dica">Bloqueado: ninguém lança frequência nem notas no trimestre, em nenhuma escola. Liberado: continua aberto mesmo depois do prazo (o "Conferido" do pedagogo ainda fecha cada diário). Automático: fecha depois do fim do trimestre mais os dias de encerramento da rede.</p>
      <div className="tabela-rolagem"><table><thead><tr><th>Trimestre</th><th>Período</th><th>Situação</th></tr></thead>
        <tbody>{tris.map((t) => <tr key={t.numero}><td>{t.numero}º</td><td>{t.inicio.split('-').reverse().join('/')} a {t.fim.split('-').reverse().join('/')}</td>
          <td><select value={t.trava} onChange={(e) => trava(t.numero, e.target.value)}>{Object.entries(TRAVAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td></tr>)}</tbody></table></div>
      {!tris.length && <p className="aviso">Trimestres de {ANO_LETIVO} não cadastrados para esta rede.</p>}
      <RegrasEditaveis key={rede} rede={rede} />
      <h3>Distribuição de pontos</h3>
      <p className="dica">Padrão do Regimento Comum de Guarapari (2010, art. 134, §4º): 30, 30 e 40. A soma precisa ser 100. Mude só se a norma da rede mudar.</p>
      <div className="linha">{[0, 1, 2].map((i) => <label key={i} className="campo">{i + 1}º trimestre<input type="number" min={1} max={98} value={pontos[i]} onChange={(e) => setPontos(pontos.map((p, j) => (j === i ? Number(e.target.value) : p)))} /></label>)}
        <button onClick={salvarPontos}>Salvar pontos</button></div>
      <Msg m={msg} />
    </section>
  )
}

const CAMPOS_REGRA = [['media', 'Média para aprovação (pontos no ano)', 1], ['freq', 'Frequência mínima (%)', 1], ['busca', 'Alerta da Busca Ativa (% de faltas)', 0.5], ['paralela', 'Prazo da paralela (dias)', 1]]
const CONDUTAS = [['participou', 'Participou da aula', 1], ['entregou', 'Entregou no prazo', 1], ['ajudou', 'Ajudou um colega', 3], ['material', 'Cuidou do material', 2], ['exemplar', 'Atitude exemplar', 5],
  ['atraso', 'Atraso ou sem material', -2], ['nao_fez', 'Não fez a atividade', -2], ['conversa', 'Conversa ou celular', -3], ['combinados', 'Descumpriu combinados', -4], ['desrespeito', 'Desrespeito', -5]]
function RegrasEditaveis({ rede }) {
  const [r, setR] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { if (rede) supabase.from('redes').select('regras').eq('id', rede).single().then(({ data }) => setR({ ...REGRAS_PADRAO, ...(data?.regras || {}) })) }, [rede])
  if (!r) return null
  async function salvar(e) {
    e.preventDefault()
    if (!window.confirm('Salvar as regras? Valem para todas as escolas desta rede.')) return
    const { error } = await supabase.rpc('definir_regras_rede', { p_rede: rede, p_regras: r })
    setMsg(error ? 'Erro: ' + error.message : 'Regras salvas. Valem para quem entrar ou recarregar a página a partir de agora.')
  }
  return (
    <form className="cartao" onSubmit={salvar}>
      <h3>Aprovação, faltas, paralela e Nota 10</h3>
      <p className="dica">Padrão: média 60, frequência 75% (LDB, art. 24, VI), Busca Ativa 7,5% e paralela em 15 dias. Mude só se a norma da rede mudar.</p>
      <div className="linha">{CAMPOS_REGRA.map(([k, nome, passo]) => <label key={k} className="campo">{nome}<input type="number" step={passo} min={passo} required value={r[k]} onChange={(e) => setR({ ...r, [k]: Number(e.target.value) })} /></label>)}</div>
      <p className="dica">Pontos das condutas (de 1 a 5). As ocorrências continuam com −5, −8 e −10.</p>
      <div className="linha">{CONDUTAS.map(([k, nome, p]) => <label key={k} className="campo">{nome} ({p > 0 ? '+' : '−'})<input type="number" min={1} max={5} required value={Math.abs(r.conduta?.[k] ?? p)} onChange={(e) => setR({ ...r, conduta: { ...r.conduta, [k]: Math.sign(p) * Number(e.target.value) } })} /></label>)}</div>
      <button>Salvar regras</button>
      <Msg m={msg} />
    </form>
  )
}

// ===== Pendências do professor (faltas, conteúdos, notas, plano e assinatura) =====
// Resumo do pedagogo: quem está com pendência (com lembrete) e alunos em risco, numa só tela
function ResumoSemana({ perfil, itens, turmas }) {
  const { alertas = [], buscaAtiva = 0 } = usePendencias()
  const [msg, setMsg] = useState('')
  const risco = alertas.filter((a) => turmas.has(a.turma_id))
  const baixa = risco.reduce((s, a) => s + a.nota_baixa, 0), faltas = risco.reduce((s, a) => s + a.freq_baixa, 0)
  const conta = (lista, re) => lista.filter((x) => x.p.some((t) => re.test(t))).length || '—'
  const profs = [...new Set(itens.filter(({ o }) => o.professorId).map(({ o }) => o.professorId))]
  async function lembrar(lista) {
    // Um lembrete por turma e componente, no máximo um por dia
    const { error, count } = await supabase.from('lembretes').upsert(lista.map(({ o, p }) => ({ professor_id: o.professorId, turma_id: o.turma.id, componente_id: o.comp.id, texto: p.join('; ').slice(0, 1000) })), { onConflict: 'professor_id,turma_id,componente_id,dia', ignoreDuplicates: true, count: 'exact' })
    setMsg(error ? 'Erro: ' + error.message : count ? 'Lembrete enviado. Ele aparece no sino do professor.' : 'O lembrete de hoje já tinha sido enviado.')
  }
  return (
    <div className="cartao">
      <h3>Por professor</h3>
      {!profs.length ? <p className="ok">Nenhum professor com pendência. 👏</p> : <table className="em-cartoes"><thead><tr><th>Professor</th><th>Planos</th><th>Chamadas e conteúdos</th><th>Notas</th><th></th></tr></thead>
        <tbody>{profs.map((id) => { const lista = itens.filter(({ o }) => o.professorId === id); return (
          <tr key={id}><td><b>{lista[0].o.professor}</b></td><td>{conta(lista, /^Plano/)}</td><td>{conta(lista, /^(Chamada|Conteúdo)/)}</td><td>{conta(lista, /^Notas|avaliação/)}</td><td><button className="link" onClick={() => lembrar(lista)}>⏰ Lembrar</button></td></tr>) })}</tbody></table>}
      <p className="dica">Os números contam turmas e disciplinas com pendência.</p>
      <h3>Alunos em risco</h3>
      <p><Link to="/panorama">{baixa} com nota abaixo de {REGRAS.media}%</Link> · <Link to="/panorama">{faltas} com frequência abaixo de {REGRAS.freq}%</Link> · <Link to="/busca-ativa">{buscaAtiva} para a Busca Ativa</Link></p>
      <p className="dica">Nota e frequência são contadas por aluno e disciplina.</p>
      {msg && <p className="aviso">{msg}</p>}
    </div>
  )
}

export function MinhasPendencias() {
  const { perfil, opcoes } = useTurmas()
  const [r, setR] = useState(null)
  const [todas, setTodas] = useState(false)
  const supervisor = perfil.papel === 'pedagogo'
  // Pedagogo: abre nas turmas que supervisiona e ignora turma sem aluno e disciplina sem professor
  useEffect(() => {
    if (!opcoes) return
    setR(null)
    ;(async () => {
      let lista = opcoes
      if (supervisor || perfil.papel === 'admin') {
        const ids = [...new Set(opcoes.map((o) => o.turma.id))]
        const { data: al } = await supabase.from('alunos').select('turma_id').in('turma_id', ids).eq('ativo', true)
        const comAluno = new Set((al || []).map((a) => a.turma_id))
        lista = opcoes.filter((o) => o.professorId && comAluno.has(o.turma.id) && (!supervisor || todas || supervisiona(perfil, o.turma)))
      }
      const { data } = await trimestresDaRede(perfil)
      setR(await pendenciasProfessor(lista, data || []))
    })()
  }, [opcoes, todas])
  const gestor = supervisor || perfil.papel === 'admin'
  if (!r) return <p>Carregando...</p>
  return (
    <section>
      <div className="topo-pagina">
        <h2>{gestor ? 'Resumo da semana' : 'Minhas pendências'}{r.tri ? ` · ${r.tri.numero}º trimestre` : ''}</h2>
        <p className="dica">Por turma e componente: plano trimestral, chamadas e conteúdos não registrados nas aulas previstas no plano semanal, notas faltando, avaliações do trimestre, plano da semana e assinatura do diário.</p>
      </div>
      {supervisor && !perfil.nivelRede && <div className="linha"><label className="campo">Turmas<select value={todas ? '1' : ''} onChange={(e) => setTodas(!!e.target.value)}><option value="">Que eu supervisiono</option><option value="1">Todas da escola</option></select></label></div>}
      {gestor && <ResumoSemana perfil={perfil} itens={r.itens} turmas={new Set(opcoes.filter((o) => todas || !supervisor || supervisiona(perfil, o.turma)).map((o) => o.turma.id))} />}
      {!r.itens.length ? <p className="ok">Nenhuma pendência. 👏</p> : [...new Map(r.itens.map(({ o }) => [o.turma.id, o.turma.nome]))].map(([id, nome]) => (
        <div key={id} className="cartao">
          <h3>Turma {nome}</h3>
          <table className="em-cartoes pend-tab">
            <thead><tr><th>Disciplina</th><th>Pendências</th><th>Atalhos</th></tr></thead>
            <tbody>{r.itens.filter(({ o }) => o.turma.id === id).map(({ o, p }) => (
              <tr key={o.comp.id}>
                <td><b>{o.comp.nome}</b>{o.professor && <small className="dica"> · {o.professor}</small>}</td>
                <td>{p.map((x) => <div key={x}>{x}</div>)}</td>
                <td><div className="pend-atalhos"><a className="botao link" href="/frequencia">Frequência</a><a className="botao link" href="/notas">Notas</a><a className="botao link" href="/plano-trimestral">Plano trimestral</a><a className="botao link" href="/plano-semanal">Plano semanal</a></div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ))}
    </section>
  )
}


// ===== Horário das turmas (planner): 4 aulas de 60 minutos, segunda a sexta, dois grupos de intervalo =====
const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta']
const GRUPOS_PADRAO = [
  { nome: 'Intervalo 1', intervalo: '09:00 às 09:20', aulas: ['07:00 às 08:00', '08:00 às 09:00', '09:20 às 10:20', '10:20 às 11:20'] },
  { nome: 'Intervalo 2', intervalo: '09:30 às 09:50', aulas: ['07:00 às 08:00', '08:00 às 09:00', '09:00 às 09:30 e 09:50 às 10:20', '10:20 às 11:20'] },
]
const titulo = (n) => (n || '').toLowerCase().split(' ').map((p) => (['da', 'de', 'do', 'das', 'dos', 'e'].includes(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(' ')
export function HorarioTurmas() {
  const { perfil, turmas } = useTurmas()
  const [turma, setTurma] = useState('')
  const [t, setT] = useState(null)
  useEffect(() => { if (!turma && turmas.length === 1) setTurma(turmas[0].id) }, [turmas.length])
  const [comps, setComps] = useState([])
  const [profs, setProfs] = useState({})
  const [grade, setGrade] = useState({})
  const [grupos, setGrupos] = useState(GRUPOS_PADRAO)
  const [edita, setEdita] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { supabase.from('componentes').select('id,codigo,nome').eq(colunaComps(), true).order('nome').then(({ data }) => setComps(data || [])) }, [])
  useEffect(() => {
    if (!turma) return
    setMsg(''); setEdita(null)
    supabase.from('turmas').select('id,nome,escola_id,pedagogo_id,intervalo').eq('id', turma).single().then(({ data }) => {
      setT(data)
      if (data) supabase.from('horario_config').select('grupos').eq('escola_id', data.escola_id).maybeSingle().then(({ data: c }) => setGrupos(c?.grupos || GRUPOS_PADRAO))
    })
    supabase.from('vinculos').select('componente_id,perfis(nome)').eq('turma_id', turma).then(({ data }) => setProfs(Object.fromEntries((data || []).map((v) => [v.componente_id, v.perfis?.nome]))))
    supabase.from('horarios').select('dia,aula,componente_id').eq('turma_id', turma).then(({ data }) => { const g = {}; (data || []).forEach((h) => { g[h.dia + '-' + h.aula] = h.componente_id }); setGrade(g) })
  }, [turma])
  const pode = t && (perfil.papel === 'admin' && !perfil.papel_real || supervisiona(perfil, t) || (perfil.secretariaEscolas || []).includes(t.escola_id))
  const grupo = grupos[(t?.intervalo || 1) - 1] || grupos[0]
  async function escolher(dia, aula, comp) {
    setEdita(null)
    const r = comp ? await supabase.from('horarios').upsert({ turma_id: turma, dia, aula, componente_id: comp, atualizado_em: new Date().toISOString() })
      : await supabase.from('horarios').delete().eq('turma_id', turma).eq('dia', dia).eq('aula', aula)
    if (r.error) return setMsg('Erro: ' + r.error.message)
    setGrade({ ...grade, [dia + '-' + aula]: comp }); setMsg('')
  }
  async function mudarIntervalo(g) {
    const { error } = await supabase.rpc('definir_intervalo_turma', { p_turma: turma, p_grupo: g })
    if (error) return setMsg('Erro: ' + error.message)
    setT({ ...t, intervalo: g })
  }
  async function salvarHorarios() {
    const { error } = await supabase.from('horario_config').upsert({ escola_id: t.escola_id, grupos, atualizado_em: new Date().toISOString() })
    setMsg(error ? 'Erro: ' + error.message : 'Horários da escola salvos.')
  }
  const comp = (id) => comps.find((c) => c.id === id)
  const total = (c) => Object.values(grade).filter((x) => x === c).length
  return (
    <section>
      <div className="topo-pagina">
        <h2>Horários</h2>
        <div className="linha nao-imprimir">
          <label className="campo">Turma<select value={turma} onChange={(e) => setTurma(e.target.value)}><option value="">Escolha a turma</option>{turmas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>
          {t && <label className="campo">Intervalo da turma<select value={t.intervalo || 1} disabled={!pode} onChange={(e) => mudarIntervalo(Number(e.target.value))}>{grupos.map((g, i) => <option key={i} value={i + 1}>{g.nome} ({g.intervalo})</option>)}</select></label>}
          {t && <button className="link" onClick={() => window.print()}>🖨️ Imprimir</button>}
        </div>
      </div>
      {!turma ? <p className="dica">Escolha a turma para ver ou montar o horário. Só a secretaria escolar e o pedagogo supervisor da turma montam o horário; os demais só consultam. Feriados e dias sem aula seguem o calendário da rede.</p> : t && <>
        <h3 className="so-imprimir">Horário · {t.nome}</h3>
        <div className="horario-rolagem"><div className="horario-grade">
          <div className="hg-cab">Horário</div>{DIAS.map((d) => <div key={d} className="hg-cab">{d}</div>)}
          {[1, 2, 3, 4].map((a) => [
            a === 3 && <div key={'i' + a} className="hg-intervalo">Intervalo · {grupo.intervalo}</div>,
            <div key={'h' + a} className="hg-hora"><b>{a}ª aula</b><small>{grupo.aulas[a - 1]}</small></div>,
            ...DIAS.map((_, j) => {
              const k = (j + 1) + '-' + a, c = comp(grade[k])
              return (
                <div key={k} className={'hg-cel' + (c ? ' cheio' : '') + (pode ? ' clicavel' : '')} onClick={() => pode && setEdita(k)}>
                  {edita === k ? <select autoFocus value={grade[k] || ''} onChange={(e) => escolher(j + 1, a, e.target.value)} onBlur={() => setEdita(null)}><option value="">— vazio —</option>{comps.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
                    : c ? <><b>{c.nome.toUpperCase()}</b><small>{profs[c.id] ? titulo(profs[c.id]) : 'sem professor vinculado'}</small></> : <small className="dica">{pode ? 'clique para escolher' : '—'}</small>}
                </div>
              )
            }),
          ])}
        </div></div>
        <p className="dica">Aulas por semana: {comps.filter((c) => total(c.id)).map((c) => `${c.nome} ${total(c.id)}`).join(' · ') || 'nenhuma'}</p>
        {pode && <details className="nao-imprimir"><summary>Ajustar os horários das aulas e dos intervalos da escola</summary>
          {grupos.map((g, i) => <div key={i} className="linha">
            <label className="campo">{g.nome}<input value={g.intervalo} onChange={(e) => setGrupos(grupos.map((x, j) => (j === i ? { ...x, intervalo: e.target.value } : x)))} /></label>
            {g.aulas.map((h, k) => <label key={k} className="campo">{k + 1}ª aula<input value={h} onChange={(e) => setGrupos(grupos.map((x, j) => (j === i ? { ...x, aulas: x.aulas.map((y, z) => (z === k ? e.target.value : y)) } : x)))} /></label>)}
          </div>)}
          <button onClick={salvarHorarios}>Salvar horários da escola</button>
        </details>}
      </>}
      <Msg m={msg} />
    </section>
  )
}
