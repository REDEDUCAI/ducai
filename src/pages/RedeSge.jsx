import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes } from '../lib/opcoes'
import { ANO_LETIVO } from '../lib/ano'
import { carregarBncc, anoDaTurma } from '../lib/bncc'
import { escolaDoContexto, redeDoContexto } from '../lib/modo'
import { trimestresDaRede } from '../lib/turnos'
import { useRedes, EscolheRede } from './AdminRede'

// Recursos de rede inspirados no SGE de Guarapari (pedido do usuário, 18/12/2026)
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
  useEffect(() => { if (!turma && turmas.length) setTurma(turmas[0].id) }, [turmas.length])
  return <label className="campo">Turma<select value={turma} onChange={(e) => setTurma(e.target.value)}>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
}
function useAlunosTurma(turma) {
  const [alunos, setAlunos] = useState([])
  useEffect(() => { if (turma) supabase.from('alunos').select('id,numero,nome').eq('turma_id', turma).eq('ativo', true).order('numero').then(({ data }) => setAlunos(data || [])) }, [turma])
  return alunos
}

// ===== 1) Importar alunos colando a planilha do SGE =====
const COLS = { turma: /turma/i, nome: /nome|aluno|estudante/i, matricula: /matr[ií]cula|c[oó]digo/i, nascimento: /nasc/i }
const dataIso = (s) => { const m = String(s || '').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? `${m[3]}-${m[2]}-${m[1]}` : /^\d{4}-\d{2}-\d{2}/.test(s || '') ? s.slice(0, 10) : '' }
export function ImportarAlunos() {
  const { perfil } = useSessao()
  const [texto, setTexto] = useState('')
  const [turmaFixa, setTurmaFixa] = useState('')
  const [msg, setMsg] = useState('')
  const linhas = useMemo(() => {
    const rows = texto.split(/\r?\n/).map((l) => l.split('\t').map((c) => c.trim())).filter((r) => r.some(Boolean))
    if (!rows.length) return []
    const cab = rows[0], idx = {}
    Object.entries(COLS).forEach(([k, re]) => { const i = cab.findIndex((c) => re.test(c)); if (i >= 0) idx[k] = i })
    if (idx.nome === undefined) return null
    return rows.slice(1).map((r) => ({ turma: turmaFixa || r[idx.turma] || '', nome: r[idx.nome] || '', matricula: idx.matricula !== undefined ? r[idx.matricula] : '', nascimento: idx.nascimento !== undefined ? dataIso(r[idx.nascimento]) : '' })).filter((l) => l.nome)
  }, [texto, turmaFixa])
  async function importar() {
    const { data, error } = await supabase.rpc('importar_alunos', { p_escola: escolaDoContexto(perfil), p_ano: ANO_LETIVO, p_linhas: linhas })
    if (error) return setMsg('Erro: ' + error.message)
    setMsg(`${data.incluidos} aluno(s) incluído(s), ${data.atualizados} já existente(s) atualizado(s).` + (data.turmas_nao_encontradas.length ? ` Turmas não encontradas (crie em Escola › Turmas): ${data.turmas_nao_encontradas.join(', ')}.` : ''))
  }
  return (
    <section>
      <h2>Importar alunos do SGE</h2>
      <p className="dica">No SGE, gere o relatório de alunos matriculados por turma em planilha (XLS), selecione as linhas com o cabeçalho, copie (Ctrl+C) e cole abaixo (Ctrl+V). Colunas reconhecidas: Turma, Nome do aluno, Matrícula e Data de nascimento. Se a planilha for de uma só turma, informe o nome da turma. Alunos já cadastrados (mesmo nome na turma) não são duplicados.</p>
      <label className="campo">Turma (só se a planilha não tiver a coluna Turma)<input value={turmaFixa} onChange={(e) => setTurmaFixa(e.target.value)} placeholder="Ex.: 6º A" /></label>
      <textarea rows={10} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Cole aqui as linhas da planilha, com o cabeçalho" style={{ width: '100%' }} />
      {linhas === null && <p className="aviso">Não encontrei a coluna com o nome do aluno no cabeçalho.</p>}
      {linhas?.length > 0 && <>
        <p><b>{linhas.length}</b> aluno(s) lido(s), em {new Set(linhas.map((l) => l.turma)).size} turma(s). {linhas.some((l) => !l.turma) && <span className="aviso">Há linhas sem turma.</span>}</p>
        <div className="tabela-rolagem"><table><thead><tr><th>Turma</th><th>Nome</th><th>Matrícula</th><th>Nascimento</th></tr></thead>
          <tbody>{linhas.slice(0, 8).map((l, i) => <tr key={i}><td>{l.turma}</td><td>{l.nome}</td><td>{l.matricula}</td><td>{l.nascimento.split('-').reverse().join('/')}</td></tr>)}</tbody></table></div>
        {linhas.length > 8 && <small className="dica">Mostrando 8 de {linhas.length}.</small>}
        <button onClick={importar}>Importar {linhas.length} aluno(s)</button>
      </>}
      <Msg m={msg} />
    </section>
  )
}

// ===== 2) Habilidades não trabalhadas =====
export function HabilidadesPendentes() {
  const { perfil, opcoes } = useTurmas()
  const [sel, setSel] = useState('')
  const [tri, setTri] = useState(1)
  const [tris, setTris] = useState([])
  const [res, setRes] = useState(null)
  useEffect(() => { trimestresDaRede(perfil).then(({ data }) => { setTris(data || []); const h = hoje(); const t = (data || []).find((x) => h >= x.inicio && h <= x.fim); if (t) setTri(t.numero) }) }, [])
  useEffect(() => { if (!sel && opcoes?.length) setSel(0) }, [opcoes])
  const o = opcoes?.[sel]
  useEffect(() => {
    if (!o) return
    const t = tris.find((x) => x.numero === tri)
    setRes(null)
    Promise.all([
      supabase.from('planos_trimestrais').select('trimestre,habilidades').contains('turmas_ids', [o.turma.id]).eq('componente_id', o.comp.id).eq('ano_letivo', ANO_LETIVO),
      t ? supabase.from('planos_semanais').select('habilidades').eq('turma_id', o.turma.id).eq('componente_id', o.comp.id).gte('semana_inicio', t.inicio).lte('semana_inicio', t.fim) : { data: [] },
      carregarBncc(o.comp.codigo),
    ]).then(([pt, ps, bncc]) => {
      const ano = anoDaTurma(o.turma)
      const doAno = (bncc || []).filter((h) => h.a?.includes(ano))
      const texto = (c) => doAno.find((h) => h.c === c)?.t || (bncc || []).find((h) => h.c === c)?.t || ''
      const planejadas = [...new Set((pt.data || []).filter((p) => p.trimestre === tri).flatMap((p) => p.habilidades))]
      const trabalhadas = new Set((ps.data || []).flatMap((p) => p.habilidades))
      const noAno = new Set((pt.data || []).flatMap((p) => p.habilidades))
      setRes({ planejadas, pendentes: planejadas.filter((c) => !trabalhadas.has(c)).map((c) => ({ c, t: texto(c) })), foraDoAno: doAno.filter((h) => !noAno.has(h.c)) })
    })
  }, [sel, tri, tris.length, opcoes])
  if (!opcoes) return <p>Carregando...</p>
  return (
    <section>
      <h2>Habilidades não trabalhadas</h2>
      <p className="dica">Compara o plano trimestral com os planos semanais: mostra as habilidades planejadas para o trimestre que ainda não apareceram em nenhum plano semanal e as habilidades da BNCC do ano que não estão em nenhum plano trimestral.</p>
      <div className="linha">
        <label className="campo">Turma e componente<select value={sel} onChange={(e) => setSel(+e.target.value)}>{opcoes.map((x, i) => <option key={i} value={i}>{x.turma.nome} · {x.comp.nome}</option>)}</select></label>
        <label className="campo">Trimestre<select value={tri} onChange={(e) => setTri(+e.target.value)}>{[1, 2, 3].map((t) => <option key={t} value={t}>{t}º</option>)}</select></label>
      </div>
      {!res ? <p>Carregando...</p> : <>
        <h3>Planejadas no {tri}º trimestre e ainda não trabalhadas ({res.pendentes.length} de {res.planejadas.length})</h3>
        {!res.planejadas.length ? <p className="dica">Não há plano trimestral deste trimestre.</p> : !res.pendentes.length ? <p className="ok">Todas as habilidades planejadas já aparecem nos planos semanais.</p> :
          <ul>{res.pendentes.map((h) => <li key={h.c}><b>{h.c}</b> {h.t}</li>)}</ul>}
        <h3>Habilidades da BNCC do ano fora de todos os planos trimestrais ({res.foraDoAno.length})</h3>
        {res.foraDoAno.length ? <details><summary>Ver lista</summary><ul>{res.foraDoAno.map((h) => <li key={h.c}><b>{h.c}</b> {h.t}</li>)}</ul></details> : <p className="ok">Todas estão planejadas.</p>}
      </>}
    </section>
  )
}

// ===== 3) Conselho de classe =====
const DELIB = ['', 'Aprovado', 'Aprovado pelo conselho', 'Recuperação', 'Retido', 'Em acompanhamento']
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
      .then(({ data }) => setC(data || { turma_id: turma, ano_letivo: ANO_LETIVO, etapa, data: hoje(), turno: '', participantes: '', ata: '', alunos: [] }))
  }, [turma, etapa])
  const doAluno = (id) => c.alunos.find((x) => x.aluno_id === id) || {}
  const setAluno = (id, k, v) => setC({ ...c, alunos: [...c.alunos.filter((x) => x.aluno_id !== id), { ...doAluno(id), aluno_id: id, [k]: v }] })
  async function salvar() {
    const { id, registrado_por, ...d } = c
    const { data, error } = await supabase.from('conselhos_classe').upsert({ ...d, atualizado_em: new Date().toISOString() }, { onConflict: 'turma_id,ano_letivo,etapa' }).select().single()
    if (error) return setMsg('Erro: ' + error.message)
    setC(data); setMsg('Conselho de classe salvo.')
  }
  return (
    <section>
      <h2>Conselho de classe</h2>
      <div className="linha nao-imprimir">
        <EscolheTurma turmas={turmas} turma={turma} setTurma={setTurma} />
        <label className="campo">Etapa<select value={etapa} onChange={(e) => setEtapa(+e.target.value)}>{Object.entries(ETAPAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button className="link" onClick={() => window.print()}>🖨️ Imprimir ata</button>
      </div>
      {!c ? <p>Carregando...</p> : <fieldset disabled={!gestor} className="sem-borda">
        <p className="dica">Consulte o <a href="/panorama">Panorama das turmas</a> (notas e faltas) durante a reunião.{!gestor && ' Somente leitura: o registro é feito pelo pedagógico.'}</p>
        <div className="linha">
          <label className="campo">Data<input type="date" value={c.data} onChange={(e) => setC({ ...c, data: e.target.value })} /></label>
          <label className="campo">Turno<select value={c.turno || ''} onChange={(e) => setC({ ...c, turno: e.target.value })}><option></option><option>Matutino</option><option>Vespertino</option><option>Noturno</option></select></label>
        </div>
        <label className="campo">Participantes<input value={c.participantes || ''} onChange={(e) => setC({ ...c, participantes: e.target.value })} /></label>
        <label className="campo">Ata (análise geral da turma, decisões e encaminhamentos)<textarea rows={5} value={c.ata || ''} onChange={(e) => setC({ ...c, ata: e.target.value })} /></label>
        <div className="tabela-rolagem"><table><thead><tr><th>Nº</th><th>Aluno</th><th>Deliberação</th><th>Encaminhamento</th></tr></thead>
          <tbody>{alunos.map((a) => <tr key={a.id}><td>{a.numero}</td><td>{a.nome}</td>
            <td><select value={doAluno(a.id).deliberacao || ''} onChange={(e) => setAluno(a.id, 'deliberacao', e.target.value)}>{DELIB.filter((x) => etapa === 4 || !['Aprovado', 'Aprovado pelo conselho', 'Retido'].includes(x)).map((x) => <option key={x}>{x}</option>)}</select></td>
            <td><input value={doAluno(a.id).encaminhamento || ''} onChange={(e) => setAluno(a.id, 'encaminhamento', e.target.value)} /></td></tr>)}</tbody></table></div>
        {gestor && <button onClick={salvar}>Salvar conselho</button>}
      </fieldset>}
      <Msg m={msg} />
    </section>
  )
}

// ===== 4) Educação especial: laudo (só equipe gestora), PEI e plano do AEE =====
const PEI = [['publico_alvo', 'Público-alvo da educação especial'], ['potencialidades', 'Potencialidades e interesses'], ['necessidades', 'Necessidades e barreiras'], ['objetivos', 'Objetivos para o ano'], ['adaptacoes', 'Adaptações curriculares e de avaliação'], ['recursos', 'Recursos e apoios'], ['plano_aee', 'Plano de trabalho do AEE (sala de recursos)'], ['avaliacao', 'Avaliação e acompanhamento do PEI']]
export function EducacaoEspecial() {
  const { turmas, gestor } = useTurmas()
  const [turma, setTurma] = useState('')
  const alunos = useAlunosTurma(turma)
  const [aluno, setAluno] = useState('')
  const [laudo, setLaudo] = useState(null)
  const [pei, setPei] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { setAluno('') }, [turma])
  useEffect(() => {
    if (!aluno) return
    setMsg('')
    if (gestor) supabase.from('alunos_laudos').select('*').eq('aluno_id', aluno).maybeSingle().then(({ data }) => setLaudo(data || { aluno_id: aluno, descricao: '', data_laudo: null, profissional: '', observacao: '' }))
    supabase.from('alunos_pei').select('*').eq('aluno_id', aluno).eq('ano_letivo', ANO_LETIVO).maybeSingle().then(({ data }) => setPei(data || { aluno_id: aluno, ano_letivo: ANO_LETIVO }))
  }, [aluno])
  async function salvar() {
    const agora = new Date().toISOString()
    if (gestor && laudo?.descricao?.trim()) { const { error } = await supabase.from('alunos_laudos').upsert({ ...laudo, data_laudo: laudo.data_laudo || null, atualizado_em: agora }); if (error) return setMsg('Erro: ' + error.message) }
    const { error } = await supabase.from('alunos_pei').upsert({ ...pei, atualizado_em: agora }, { onConflict: 'aluno_id,ano_letivo' })
    setMsg(error ? 'Erro: ' + error.message : 'Salvo.')
  }
  return (
    <section>
      <h2>Educação especial</h2>
      <p className="dica">Plano Educacional Individualizado (PEI) e plano do AEE, construídos pela equipe e pelos professores da turma (Lei 13.146/2015, Lei Brasileira de Inclusão). O laudo é dado de saúde (LGPD, art. 11): só a equipe gestora vê e registra.</p>
      <div className="linha">
        <EscolheTurma turmas={turmas} turma={turma} setTurma={setTurma} />
        <label className="campo">Aluno<select value={aluno} onChange={(e) => setAluno(e.target.value)}><option value="">Escolha</option>{alunos.map((a) => <option key={a.id} value={a.id}>{a.numero}. {a.nome}</option>)}</select></label>
      </div>
      {aluno && pei && <>
        {gestor && laudo && <fieldset><legend>Laudo (restrito à equipe gestora)</legend>
          <label className="campo">Descrição do laudo<input value={laudo.descricao || ''} onChange={(e) => setLaudo({ ...laudo, descricao: e.target.value })} /></label>
          <div className="linha">
            <label className="campo">Data<input type="date" value={laudo.data_laudo || ''} onChange={(e) => setLaudo({ ...laudo, data_laudo: e.target.value })} /></label>
            <label className="campo">Profissional<input value={laudo.profissional || ''} onChange={(e) => setLaudo({ ...laudo, profissional: e.target.value })} /></label>
          </div>
          <label className="campo">Observação<input value={laudo.observacao || ''} onChange={(e) => setLaudo({ ...laudo, observacao: e.target.value })} /></label>
        </fieldset>}
        <fieldset><legend>PEI {ANO_LETIVO}</legend>
          {PEI.map(([k, t]) => <label key={k} className="campo">{t}<textarea rows={k === 'publico_alvo' ? 1 : 3} value={pei[k] || ''} onChange={(e) => setPei({ ...pei, [k]: e.target.value })} /></label>)}
        </fieldset>
        <button onClick={salvar}>Salvar</button>
      </>}
      <Msg m={msg} />
    </section>
  )
}

// ===== 5) Acompanhamento da turma e do aluno =====
export function AcompanhamentoTurma() {
  const { perfil, turmas, gestor } = useTurmas()
  const [turma, setTurma] = useState('')
  const alunos = useAlunosTurma(turma)
  const vazio = { aluno_id: '', data: hoje(), objetivo: '', material: '', atividade: '', observacao: '' }
  const [f, setF] = useState(vazio)
  const [lista, setLista] = useState([])
  const [msg, setMsg] = useState('')
  const ler = () => turma && supabase.from('acompanhamentos').select('*,perfis!autor_id(nome)').eq('turma_id', turma).order('data', { ascending: false }).limit(100).then(({ data }) => setLista(data || []))
  useEffect(() => { ler() }, [turma])
  async function salvar() {
    if (f.observacao.trim().length < 3) return setMsg('Erro: escreva a observação.')
    const { error } = await supabase.from('acompanhamentos').insert({ ...f, aluno_id: f.aluno_id || null, turma_id: turma, autor_id: perfil.id })
    if (error) return setMsg('Erro: ' + error.message)
    setF(vazio); setMsg('Registrado.'); ler()
  }
  async function excluir(id) { if (confirm('Excluir este registro?')) { await supabase.from('acompanhamentos').delete().eq('id', id); ler() } }
  const nome = (id) => alunos.find((a) => a.id === id)?.nome || 'Aluno de outra turma'
  return (
    <section>
      <h2>Acompanhamento da turma e do aluno</h2>
      <div className="linha"><EscolheTurma turmas={turmas} turma={turma} setTurma={setTurma} /></div>
      <fieldset><legend>Novo registro</legend>
        <div className="linha">
          <label className="campo">Sobre<select value={f.aluno_id} onChange={(e) => setF({ ...f, aluno_id: e.target.value })}><option value="">A turma toda</option>{alunos.map((a) => <option key={a.id} value={a.id}>{a.numero}. {a.nome}</option>)}</select></label>
          <label className="campo">Data<input type="date" value={f.data} max={hoje()} onChange={(e) => setF({ ...f, data: e.target.value })} /></label>
        </div>
        <label className="campo">Objetivo<input value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })} /></label>
        <label className="campo">Material utilizado<input value={f.material} onChange={(e) => setF({ ...f, material: e.target.value })} /></label>
        <label className="campo">Atividade desenvolvida<input value={f.atividade} onChange={(e) => setF({ ...f, atividade: e.target.value })} /></label>
        <label className="campo">Observação<textarea rows={3} value={f.observacao} onChange={(e) => setF({ ...f, observacao: e.target.value })} /></label>
        <button onClick={salvar}>Registrar</button>
      </fieldset>
      <Msg m={msg} />
      {lista.map((x) => <div key={x.id} className="cartao">
        <b>{x.data.split('-').reverse().join('/')} · {x.aluno_id ? nome(x.aluno_id) : 'Turma toda'}</b> <small className="dica">por {x.perfis?.nome}</small>
        {x.objetivo && <div><b>Objetivo:</b> {x.objetivo}</div>}{x.material && <div><b>Material:</b> {x.material}</div>}{x.atividade && <div><b>Atividade:</b> {x.atividade}</div>}
        <div>{x.observacao}</div>
        {(x.autor_id === perfil.id || gestor) && <button className="link" onClick={() => excluir(x.id)}>Excluir</button>}
      </div>)}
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
  const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 + '%' : '—')
  const tot = (k) => (dados || []).reduce((s, x) => s + x[k], 0)
  return (
    <section>
      <h2>Painel da rede · {ANO_LETIVO}</h2>
      <p className="dica">Distorção idade-série: alunos com 2 anos ou mais acima da idade recomendada (critério do Inep; 1º ano com 6 anos completos até 31/03, Resolução CNE/CEB nº 2/2018), calculada só para quem tem data de nascimento. Nota baixa: ao menos um trimestre completo abaixo de 60% (Regimento, art. 137). Faltosos: frequência geral abaixo de 75% (LDB, art. 24, VI) — prioridade da busca ativa.</p>
      <EscolheRede redes={semedRedes} rede={rede} setRede={setRede} />
      {!dados ? <p>Carregando...</p> : <div className="tabela-rolagem"><table>
        <thead><tr><th>Escola</th><th>Alunos</th><th>Com nascimento</th><th>Distorção idade-série</th><th>Nota baixa</th><th>Faltosos</th></tr></thead>
        <tbody>{dados.map((x) => <tr key={x.escola_id}><td>{x.escola}</td><td>{x.alunos}</td><td>{x.com_nascimento}</td><td>{x.distorcao} ({pct(x.distorcao, x.com_nascimento)})</td><td>{x.nota_baixa} ({pct(x.nota_baixa, x.alunos)})</td><td>{x.faltosos} ({pct(x.faltosos, x.alunos)})</td></tr>)}</tbody>
        {dados.length > 1 && <tfoot><tr><th>Rede</th><th>{tot('alunos')}</th><th>{tot('com_nascimento')}</th><th>{tot('distorcao')} ({pct(tot('distorcao'), tot('com_nascimento'))})</th><th>{tot('nota_baixa')} ({pct(tot('nota_baixa'), tot('alunos'))})</th><th>{tot('faltosos')} ({pct(tot('faltosos'), tot('alunos'))})</th></tr></tfoot>}
      </table></div>}
    </section>
  )
}

// ===== 7 e 8) Regras da rede: trava do trimestre e distribuição de pontos =====
const TRAVAS = { auto: 'Automático (fecha após o fim do trimestre)', bloqueado: 'Bloqueado pela SEMED', liberado: 'Liberado pela SEMED' }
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
      <h2>Regras da rede · {ANO_LETIVO}</h2>
      <EscolheRede redes={redes} rede={rede} setRede={setRede} />
      <h3>Registro do diário por trimestre</h3>
      <p className="dica">Bloqueado: ninguém lança frequência nem notas no trimestre, em nenhuma escola. Liberado: continua aberto mesmo depois do prazo (o "Conferido" do pedagogo ainda fecha cada diário). Automático: fecha depois do fim do trimestre mais os dias de encerramento da rede.</p>
      <div className="tabela-rolagem"><table><thead><tr><th>Trimestre</th><th>Período</th><th>Situação</th></tr></thead>
        <tbody>{tris.map((t) => <tr key={t.numero}><td>{t.numero}º</td><td>{t.inicio.split('-').reverse().join('/')} a {t.fim.split('-').reverse().join('/')}</td>
          <td><select value={t.trava} onChange={(e) => trava(t.numero, e.target.value)}>{Object.entries(TRAVAS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td></tr>)}</tbody></table></div>
      {!tris.length && <p className="aviso">Trimestres de {ANO_LETIVO} não cadastrados para esta rede.</p>}
      <h3>Distribuição de pontos</h3>
      <p className="dica">Padrão do Regimento Comum de Guarapari (2010, art. 134, §4º): 30, 30 e 40. A soma precisa ser 100. Mude só se a norma da rede mudar.</p>
      <div className="linha">{[0, 1, 2].map((i) => <label key={i} className="campo">{i + 1}º trimestre<input type="number" min={1} max={98} value={pontos[i]} onChange={(e) => setPontos(pontos.map((p, j) => (j === i ? Number(e.target.value) : p)))} /></label>)}
        <button onClick={salvarPontos}>Salvar pontos</button></div>
      <Msg m={msg} />
    </section>
  )
}
