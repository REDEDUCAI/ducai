import { REGRAS } from '../lib/modelo'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave } from '../lib/opcoes'
import { trimestresDaTurma } from '../lib/turnos'
import AssinaturaDiario from '../components/AssinaturaDiario'
import Seletor from '../components/Seletor'
import SituacaoDiario from '../components/SituacaoDiario'
import GradeFrequencia from '../components/GradeFrequencia'
import { useAutoSalvar, StatusSalvo } from '../lib/autosalvar'
import { useAlunos, useHojeTurma, fmtData, hoje, TIPOS_ATESTADO, calcularFrequencia, ANO, situacaoAluno, matriculaTardia, foraDaTurma } from '../lib/diario'
import NomeAluno from '../components/NomeAluno'
import { AvisoDiario, SemAlunos } from '../components/DiarioAutonomo'
import SemTurma from '../components/SemTurma'
import { modoDe } from '../lib/modo'

// Diário de classe: chamada por aula, atestados e resumo de frequência (Regimento Comum, art. 137; LDB arts. 12, VIII, e 24, VI)
export default function Frequencia() {
  const { perfil } = useSessao()
  const { opcoes, gestor } = useOpcoes(perfil)
  const [sel, setSel] = useState('')
  const celular = window.matchMedia('(max-width: 600px)').matches
  const [aba, setAba] = useState(celular ? 'dia' : 'chamada')
  const [trimestres, setTrimestres] = useState([])
  const [atestados, setAtestados] = useState([])
  const atual = opcoes?.find((o) => chave(o) === sel)
  const turma = atual?.turma.id
  const autonomo = modoDe(perfil) === 'autonomo', propria = !!atual?.turma.dono_id
  const chamada = useAlunos(turma, true)
  const alunos = chamada.filter((a) => a.ativo)
  const dia = useHojeTurma(turma)

  useEffect(() => { trimestresDaTurma(perfil, atual?.turma).then(({ data }) => setTrimestres(data || [])) }, [turma])
  const lerAtestados = () => turma && supabase.from('atestados').select('*').eq('turma_id', turma).order('inicio', { ascending: false }).then(({ data }) => setAtestados(data || []))
  useEffect(() => { lerAtestados() }, [turma])

  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return autonomo ? <SemTurma /> : <p>Você ainda não está vinculado a nenhuma turma.</p>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Frequência</h2>
        {autonomo && <AvisoDiario />}
        <Seletor opcoes={opcoes} onChange={setSel} />
      </div>
      {atual && <>
        <div className="abas">
          {[...(celular ? [['dia', 'Chamada do dia'], ['chamada', 'Mês em grade']] : [['chamada', 'Chamada'], ['dia', 'Ajustar um dia']]), ...(propria ? [] : [['atestados', 'Atestados']]), ['resumo', 'Resumo da frequência']].map(([k, v]) => <button key={k} className={aba === k ? '' : 'link'} onClick={() => setAba(k)}>{v}</button>)}
        </div>
        {dia.teste && gestor && <DataSimulada turma={turma} dia={dia} />}
        {dia.simulada && !gestor && <p className="dica">Turma de teste com a data simulada em {fmtData(dia.simulada)}.</p>}
        {!chamada.length && <SemAlunos turma={atual.turma} />}
        {aba === 'resumo' && !propria && (() => { const h = dia.hoje; const t = trimestres.find((x) => h >= x.inicio && h <= x.fim) || [...trimestres].reverse().find((x) => x.fim < h); return t ? <AssinaturaDiario turma={turma} comp={atual.comp.id} tri={t.numero} professor={!gestor || perfil.papel_real === 'professor'} /> : null })()}
        {aba === 'chamada' && dia.pronto && <GradeFrequencia key={sel + dia.hoje} h={dia.hoje} atual={atual} alunos={chamada} atestados={atestados} trimestres={trimestres} gestor={gestor} />}
        {aba === 'dia' && dia.pronto && <Chamada key={sel + dia.hoje} h={dia.hoje} atual={atual} alunos={chamada} atestados={atestados} trimestres={trimestres} gestor={gestor} />}
        {aba === 'atestados' && !propria && <Atestados turma={turma} alunos={alunos} lista={atestados} recarregar={lerAtestados} perfil={perfil} />}
        {aba === 'resumo' && <Resumo atual={atual} alunos={alunos} atestados={atestados} trimestres={trimestres} />}
      </>}
    </section>
  )
}

// Só para turma de TESTE: usa a chamada como se hoje fosse a data escolhida (o banco recusa em turma comum)
function DataSimulada({ turma, dia }) {
  const [msg, setMsg] = useState('')
  const mudar = async (v) => { const { error } = await supabase.from('turmas').update({ data_simulada: v || null }).eq('id', turma); setMsg(error ? 'Erro: ' + error.message : ''); dia.recarregar() }
  return (
    <div className="cartao">
      <label className="campo">🧪 Data simulada (só nesta turma de teste)<input type="date" value={dia.simulada || ''} onChange={(e) => mudar(e.target.value)} /></label>
      {dia.simulada && <button className="link" onClick={() => mudar(null)}>Voltar à data de hoje</button>}
      <p className="dica">Permite testar a chamada e o fechamento do diário antes do início das aulas. Não vale para turmas reais.</p>
      {msg && <p className="aviso">{msg}</p>}
    </div>
  )
}

function Chamada({ h, atual, alunos, atestados, trimestres, gestor }) {
  const { perfil } = useSessao()
  const [travado, setTravado] = useState(false)
  const [data, setData] = useState(h)
  const [aula, setAula] = useState(null)
  const [faltas, setFaltas] = useState({})
  const [lista, setLista] = useState([])
  const [msg, setMsg] = useState('')
  const t = atual.turma.id, c = atual.comp.id, propria = !!atual.turma.dono_id
  const tri = trimestres.find((x) => data >= x.inicio && data <= x.fim)
  const presentesNoDia = alunos.filter((a) => !foraDaTurma(a, data))

  const lerLista = () => supabase.from('diario_aulas').select('id,data,aulas,conteudo,diario_faltas(faltas)').eq('turma_id', t).eq('componente_id', c).order('data', { ascending: false }).then(({ data: d }) => setLista(d || []))
  useEffect(() => { lerLista() }, [t, c])
  useEffect(() => {
    setMsg('')
    supabase.from('diario_aulas').select('*, diario_faltas(aluno_id,faltas)').eq('turma_id', t).eq('componente_id', c).eq('data', data).maybeSingle().then(({ data: a }) => {
      setAula(a ? { ...a, novo: false } : { aulas: 1, data, novo: true })
      setFaltas(Object.fromEntries((a?.diario_faltas || []).map((f) => [f.aluno_id, f.faltas])))
    })
  }, [t, c, data])

  const comAtestado = (id) => atestados.find((x) => x.aluno_id === id && data >= x.inicio && data <= x.fim)
  // Salvamento automático: cada marcação de falta é gravada logo em seguida (sem botão "Salvar")
  async function salvar() {
    const r = await supabase.from('diario_aulas').upsert({ turma_id: t, componente_id: c, data, aulas: aula.aulas, atualizado_em: new Date().toISOString() }, { onConflict: 'turma_id,componente_id,data' }).select().single()
    if (r.error) return r.error.message
    const d = await supabase.from('diario_faltas').delete().eq('aula_id', r.data.id)
    if (d.error) return d.error.message
    const linhas = Object.entries(faltas).map(([aluno_id, f]) => ({ aula_id: r.data.id, aluno_id, faltas: f }))
    if (linhas.length) { const i = await supabase.from('diario_faltas').insert(linhas); if (i.error) return i.error.message }
    setAula((x) => (x && x.data === r.data.data ? { ...x, id: r.data.id, novo: false } : x)); lerLista()
  }
  const auto = useAutoSalvar(salvar, 700)
  const alternar = (id) => { setFaltas((f) => { const n = { ...f }; if (n[id]) delete n[id]; else n[id] = aula.aulas; return n }); auto.agendar() }
  const mudarAulas = (q) => { setAula({ ...aula, aulas: q }); setFaltas((f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Math.min(v, q)]))); auto.agendar() }
  const mudarData = (v) => { auto.agora(); setData(v) }
  async function apagar() {
    if (!confirm(`Apagar a chamada de ${fmtData(data)}?`)) return
    const { error } = await supabase.from('diario_aulas').delete().eq('id', aula.id)
    if (error) return setMsg('Erro: ' + error.message)
    setAula({ aulas: 1, data, novo: true }); setFaltas({}); setMsg('Chamada apagada.'); lerLista()
  }

  if (!aula) return <p>Carregando...</p>
  return (
    <>
      <div className="linha">
        <label className="campo">Data<input type="date" value={data} max={h} onChange={(e) => e.target.value && mudarData(e.target.value > h ? h : e.target.value)} /></label>
        <label className="campo">Aulas no dia
          <select value={aula.aulas} disabled={travado} onChange={(e) => mudarAulas(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select>
        </label>
        <span className="dica">{tri ? `${tri.numero}º trimestre` : propria ? '' : '⚠️ Data fora dos trimestres do calendário'}{!aula.novo && ' · chamada já registrada'}</span>
      </div>
      {!propria && <SituacaoDiario turma={t} comp={c} tri={tri?.numero} gestor={gestor} secretaria={perfil?.secretaria} onTrava={setTravado} />}
      <p className="dica">Toque no aluno para marcar falta. Todos começam presentes. Cada marcação é salva automaticamente. O conteúdo e as observações da aula ficam em Diário › Conteúdos.</p>
      <div className="rolagem"><table className="chamada">
        <thead><tr><th>Nº</th><th>Aluno</th><th>Situação</th></tr></thead>
        <tbody>{alunos.map((a) => {
          const f = faltas[a.id], at = comAtestado(a.id), fora = foraDaTurma(a, data)
          return (
            <tr key={a.id} className={a.situacao ? 'saiu' : f ? 'falta' : ''}>
              <td>{a.numero}</td>
              <td><NomeAluno id={a.id} nome={a.nome} />{at && <small className="selo" title={TIPOS_ATESTADO[at.tipo]}> 📄 atestado</small>}{a.situacao && <small> · {situacaoAluno(a)}</small>}{matriculaTardia(a) && !a.situacao && <small> · {matriculaTardia(a)}</small>}</td>
              <td>
                {fora ? <span>{a.situacao_em && data >= a.situacao_em ? situacaoAluno(a) : matriculaTardia(a)}</span> : <><button className={f ? 'btn-falta' : 'btn-presente'} disabled={travado} onClick={() => alternar(a.id)}>{f ? 'Faltou' : 'Presente'}</button>
                {f && aula.aulas > 1 && <select value={f} onChange={(e) => { setFaltas({ ...faltas, [a.id]: Number(e.target.value) }); auto.agendar() }} title="Quantas aulas faltou">
                  {Array.from({ length: aula.aulas }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} de {aula.aulas}</option>)}
                </select>}</>}
              </td>
            </tr>
          )
        })}</tbody>
      </table></div>
      <div className="linha">
        {aula.novo && !Object.keys(faltas).length && auto.estado !== 'salvando' && <button disabled={!presentesNoDia.length || travado} onClick={auto.agendar}>✓ Registrar chamada (todos presentes)</button>}
        <StatusSalvo estado={auto.estado} erro={auto.erro} />
        {!aula.novo && !travado && <button className="link" onClick={apagar}>Apagar esta chamada</button>}
        <span>{Object.keys(faltas).length} falta(s) · {presentesNoDia.filter((a) => !faltas[a.id]).length} presente(s)</span>
      </div>
      {msg && <p className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</p>}
      <h3>Aulas registradas</h3>
      {!lista.length ? <p className="dica">Nenhuma aula registrada ainda.</p> : <div className="rolagem"><table className="em-cartoes">
        <thead><tr><th>Data</th><th>Aulas</th><th>Faltas</th><th>Conteúdo</th></tr></thead>
        <tbody>{lista.map((l) => <tr key={l.id} className="clicavel" onClick={() => mudarData(l.data)}><td>{fmtData(l.data)}</td><td>{l.aulas}</td><td>{l.diario_faltas.reduce((s, f) => s + f.faltas, 0)}</td><td>{l.conteudo}</td></tr>)}</tbody>
      </table></div>}
    </>
  )
}

function Atestados({ turma, alunos, lista, recarregar, perfil }) {
  const vazio = { aluno_id: '', tipo: 'atestado_medico', inicio: hoje(), fim: hoje(), descricao: '' }
  const [f, setF] = useState(vazio)
  const [msg, setMsg] = useState('')
  const nome = Object.fromEntries(alunos.map((a) => [a.id, a.nome]))
  async function salvar() {
    if (!f.aluno_id) return setMsg('Escolha o aluno.')
    if (f.fim < f.inicio) return setMsg('A data final não pode ser antes da inicial.')
    const { error } = await supabase.from('atestados').insert({ ...f, turma_id: turma, descricao: f.descricao || null })
    if (error) return setMsg('Erro: ' + error.message)
    setF(vazio); setMsg('Atestado registrado.'); recarregar()
  }
  async function apagar(id) {
    if (!confirm('Apagar este registro?')) return
    const { error } = await supabase.from('atestados').delete().eq('id', id)
    setMsg(error ? 'Erro: ' + error.message : 'Registro apagado.'); recarregar()
  }
  return (
    <>
      <div className="cartao">
        <h3>Registrar atestado</h3>
        <div className="linha">
          <label className="campo">Aluno<select value={f.aluno_id} onChange={(e) => setF({ ...f, aluno_id: e.target.value })}><option value="">Escolha</option>{alunos.map((a) => <option key={a.id} value={a.id}>{a.numero ? a.numero + ' · ' : ''}{a.nome}</option>)}</select></label>
          <label className="campo">Tipo<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>{Object.entries(TIPOS_ATESTADO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="campo">De<input type="date" value={f.inicio} onChange={(e) => setF({ ...f, inicio: e.target.value })} /></label>
          <label className="campo">Até<input type="date" value={f.fim} onChange={(e) => setF({ ...f, fim: e.target.value })} /></label>
        </div>
        <label className="campo">Observação<input value={f.descricao} placeholder="Ex.: entregue pela mãe na secretaria. Não registre diagnóstico nem CID." onChange={(e) => setF({ ...f, descricao: e.target.value })} /></label>
        <p className="dica">O atestado médico justifica a falta, mas ela continua contando na frequência. Só o regime de exercícios domiciliares (Decreto-Lei 1.044/1969; Lei 6.202/1975, para estudantes gestantes) compensa as faltas do período. O documento original fica na pasta do estudante (Regimento, art. 80).</p>
        <button onClick={salvar}>Registrar</button> {msg && <span className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</span>}
      </div>
      {!lista.length ? <p className="dica">Nenhum atestado registrado nesta turma.</p> : <div className="rolagem"><table className="em-cartoes">
        <thead><tr><th>Aluno</th><th>Tipo</th><th>Período</th><th>Observação</th><th></th></tr></thead>
        <tbody>{lista.map((x) => <tr key={x.id}><td>{nome[x.aluno_id] || '—'}</td><td>{TIPOS_ATESTADO[x.tipo]}</td><td>{fmtData(x.inicio)}{x.fim !== x.inicio && ' a ' + fmtData(x.fim)}</td><td>{x.descricao}</td>
          <td>{(x.registrado_por === perfil.id || perfil.papel !== 'professor') && <button className="link" onClick={() => apagar(x.id)}>Apagar</button>}</td></tr>)}</tbody>
      </table></div>}
    </>
  )
}

function Resumo({ atual, alunos, atestados, trimestres }) {
  const [tri, setTri] = useState(0)
  const [aulas, setAulas] = useState(null)
  const [ini, setIni] = useState([])
  useEffect(() => {
    supabase.from('diario_aulas').select('data,aulas,componente_id,diario_faltas(aluno_id,faltas)').eq('turma_id', atual.turma.id).then(({ data }) => setAulas(data || []))
    supabase.from('notas_iniciais').select('aluno_id,componente_id,trimestre,faltas').eq('turma_id', atual.turma.id).eq('ano_letivo', ANO).then(({ data }) => setIni(data || []))
  }, [atual.turma.id])
  if (!aulas) return <p>Carregando...</p>
  const propria = !!atual.turma.dono_id
  const per = trimestres.find((x) => x.numero === tri)
  const doPeriodo = aulas.filter((a) => !per || (a.data >= per.inicio && a.data <= per.fim))
  const iniP = ini.filter((x) => !tri || x.trimestre === tri)
  const comp = calcularFrequencia(doPeriodo.filter((a) => a.componente_id === atual.comp.id), alunos, atestados, iniP.filter((x) => x.componente_id === atual.comp.id))
  const geral = calcularFrequencia(doPeriodo, alunos, atestados, iniP)
  const cor = (p) => (p === null ? '' : p < REGRAS.freq ? 'st-devolvido' : p < 92.5 ? 'st-enviado' : '')
  return (
    <>
      <div className="abas">{[[0, 'Ano todo'], ...trimestres.map((x) => [x.numero, x.numero + 'º tri'])].map(([n, v]) => <button key={n} className={tri === n ? '' : 'link'} onClick={() => setTri(n)}>{v}</button>)}</div>
      <div className="rolagem"><table>
        <thead><tr><th>Nº</th><th>Aluno</th><th>{atual.comp.nome}: faltas</th><th>{atual.comp.nome}: frequência</th>{!propria && <><th>Todas as disciplinas: faltas</th><th>Frequência geral</th></>}<th>Alerta</th></tr></thead>
        <tbody>{alunos.map((a) => {
          const c = comp[a.id], g = geral[a.id]
          return (
            <tr key={a.id}><td>{a.numero}</td><td><NomeAluno id={a.id} nome={a.nome} /></td>
              <td>{c.faltas}{c.compensadas > 0 && <small> ({c.compensadas} comp.)</small>}</td><td className={cor(c.pct)}>{c.pct === null ? '—' : c.pct + '%'}</td>
              {!propria && <><td>{g.faltas}{g.compensadas > 0 && <small> ({g.compensadas} comp.)</small>}</td><td className={cor(g.pct)}>{g.pct === null ? '—' : String(g.pct).replace('.', ',') + '%'}</td></>}
              <td>{propria ? (c.pct !== null && c.pct < REGRAS.freq ? `Abaixo de ${REGRAS.freq}%` : '') : g.pct !== null && g.pct < REGRAS.freq ? `Abaixo de ${REGRAS.freq}%` : g.pct !== null && g.pct < 92.5 ? 'Notificar Conselho Tutelar' : ''}</td></tr>
          )
        })}</tbody>
      </table></div>
      {propria && <p className="dica">Em vermelho, frequência abaixo de 75%, o mínimo para aprovação sobre o total de horas letivas (LDB, art. 24, VI). O cálculo usa só as suas aulas registradas aqui; se perceber muitas faltas, avise a equipe da escola.</p>}
      {!propria && <p className="dica">Aprovação exige no mínimo 75% de frequência (LDB, art. 24, VI; Regimento, art. 137). A escola deve notificar o Conselho Tutelar quando as faltas passam de 30% do percentual permitido, ou seja, mais de 7,5% das aulas (LDB, art. 12, VIII). O cálculo usa as aulas já registradas na DUCAI.</p>}
    </>
  )
}
