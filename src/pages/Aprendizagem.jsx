import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { modoDe } from '../lib/modo'
import { confirmar } from '../lib/perguntar'
import { useOpcoes, chave } from '../lib/opcoes'
import { ANO_LETIVO } from '../lib/ano'
import { carregarBncc, anoDaTurma } from '../lib/bncc'
import { trimestresDaTurma } from '../lib/turnos'
import { triDaData } from '../lib/habSituacao'
import { useAutoSalvar, StatusSalvo } from '../lib/autosalvar'
import { nomeArquivo } from '../lib/documentos'
import { pontoQuestao, dificuldadeTurma, calcularMapa, codigosDe, rascunho, faltaParaEfetivar, verificarCoerencia, novasDepois, resumo, dataBr, SITUACAO, NIVEIS, TIPOS_EVIDENCIA, STATUS_INTERV } from '../lib/aprendizagem'
import { registrosDaExpedicao, registrosDaFeira } from '../lib/aprendizagemJogos'
import Seletor from '../components/Seletor'
import SemTurma from '../components/SemTurma'
import { SoPlano } from '../lib/planos'
import EvidenciaRapida from '../components/EvidenciaRapida'

// Mapa da aprendizagem, cobertura, evidências, recomposição e coerência em uma tela só (pedido do usuário, 22/12/2026).
// Mapa e cobertura são calculados dos planos, do diário e das provas: o professor não preenche nada de novo.
const ABAS = [['mapa', 'Mapa da turma'], ['cobertura', 'Cobertura curricular'], ['evidencias', 'Evidências'], ['recomposicao', 'Recomposição'], ['coerencia', 'Coerência'], ['graficos', '📊 Gráficos']]
const hoje = () => new Date().toLocaleDateString('sv-SE')
const DIMENSOES = [['planejada', 'Planejada', 'Aparece no plano trimestral ou semanal.'], ['trabalhada', 'Trabalhada', 'A aula aconteceu: está no diário ou o plano foi confirmado.'],
  ['avaliada', 'Avaliada', 'Caiu em prova já corrigida.'], ['evidenciada', 'Evidenciada', 'Tem evidência registrada por você.']]
const regsDe = (l, k) => (k === 'evidenciada' ? l.evidencias : l[k])

export default function Aprendizagem() {
  const { perfil } = useSessao()
  // A tela é a mesma na rede e na Conta Pessoal; na rede há também o envio do plano de recomposição ao pedagogo
  const rede = modoDe(perfil) !== 'autonomo'
  const { opcoes } = useOpcoes(perfil)
  const [qs, setQs] = useSearchParams()
  const [inicial] = useState({ turma: qs.get('turma'), comp: qs.get('comp') })
  const [sel, setSel] = useState('')
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  const [tri, setTri] = useState(null)
  const [todas, setTodas] = useState(false)
  const [detalhe, setDetalhe] = useState(null) // { hab } ou { aluno }
  const [evid, setEvid] = useState(null)
  const [bloqueado, setBloqueado] = useState(false)
  const abriu = useRef(false)
  const novo = useRef(null) // plano recém-criado: a tela desce até ele
  const atual = opcoes?.find((o) => chave(o) === sel)
  const aba = ABAS.some(([k]) => k === qs.get('aba')) ? qs.get('aba') : 'mapa'
  const irPara = (k) => { const n = new URLSearchParams(qs); n.set('aba', k); n.delete('registrar'); setQs(n, { replace: true }) }

  // Plano da conta: enquanto a cobrança estiver desligada, o banco responde "sem limite"
  useEffect(() => { supabase.rpc('limite_plano', { p_recurso: 'mapa_aprendizagem' }).then(({ data, error }) => setBloqueado(!error && data === 0)) }, [])

  async function carregar() {
    if (!atual) return
    const t = atual.turma.id, c = atual.comp.id
    const doPar = (tab, campos) => supabase.from(tab).select(campos).eq('turma_id', t).eq('componente_id', c)
    const [cur, tr, pt, ps, di, pr, ev, iv, dc, al, ex, fe] = await Promise.all([
      carregarBncc(atual.comp.codigo), trimestresDaTurma(perfil, atual.turma),
      supabase.from('planos_trimestrais').select('id,trimestre,habilidades').contains('turmas_ids', [t]).eq('componente_id', c).eq('ano_letivo', ANO_LETIVO),
      doPar('planos_semanais', 'id,semana_inicio,habilidades,nivelamento,aulas,quadro,cumprido_em,atividades,avaliacao,professor_id').order('semana_inicio'),
      doPar('diario_aulas', 'data,conteudo'),
      doPar('provas', 'id,titulo,tipo,data,questoes,provas_alunos(aluno_id,ordem,respostas,corrigido_em)'),
      doPar('evidencias', '*').is('excluida_em', null).order('data', { ascending: false }),
      doPar('intervencoes', '*').is('excluida_em', null).order('criado_em', { ascending: false }),
      doPar('coerencia_decisoes', 'chave,decisao'),
      supabase.from('alunos').select('id,numero,nome').eq('turma_id', t).eq('ativo', true).order('numero', { nullsFirst: false }).order('nome'),
      supabase.from('expedicao_sessoes').select('*,expedicao_participantes(aluno_id,missoes,extras,visto_em,entrou_em)').eq('turma_id', t),
      supabase.from('feira_sessoes').select('*,feira_participantes(aluno_id,feitas,retomada,visto_em,entrou_em)').eq('turma_id', t),
    ])
    const falha = [tr, pt, ps, di, pr, ev, iv, dc, al].find((r) => r.error)
    if (falha) return setErro('Não foi possível carregar o mapa: ' + falha.error.message)
    const idsQ = [...new Set(pr.data.flatMap((p) => p.questoes))], idsP = ps.data.map((p) => p.id)
    const lotes = []; for (let i = 0; i < idsQ.length; i += 100) lotes.push(idsQ.slice(i, i + 100))
    const [qq, ap] = await Promise.all([
      Promise.all(lotes.map((l) => supabase.from('questoes').select('*').in('id', l))),
      idsP.length ? supabase.from('aplicacoes').select('plano_semanal_id,situacao').in('plano_semanal_id', idsP) : { data: [] },
    ])
    const sit = Object.fromEntries((ap.data || []).map((a) => [a.plano_semanal_id, a.situacao]))
    setErro('')
    setD({ sel, curriculo: cur, ano: anoDaTurma(atual.turma), hoje: hoje(), tris: tr.data, trimestrais: pt.data, semanais: ps.data.map((p) => ({ ...p, aplicacao: sit[p.id] })), diario: di.data, provas: pr.data,
      questoes: qq.flatMap((r) => r.data || []), evidencias: ev.data, intervencoes: iv.data, decisoes: dc.data, alunos: al.data, jogos: [...registrosDaExpedicao(ex.data || []), ...registrosDaFeira(fe.data || [])] })
  }
  useEffect(() => { setD(null); setDetalhe(null); setTri(null); carregar() }, [sel])
  useEffect(() => { if (d && tri === null) setTri(d.tris.length ? triDaData(d.tris, d.hoje) : 0) }, [d])

  const linhas = useMemo(() => (d ? calcularMapa(d) : []), [d])
  const avisos = useMemo(() => (d ? verificarCoerencia({ ...d, linhas }) : []), [d, linhas])
  const abertos = avisos.filter((a) => !d.decisoes.some((x) => x.chave === a.chave))
  // Link "registrar evidência" de outras telas: abre direto o registro
  useEffect(() => { if (d && qs.get('registrar') && !abriu.current) { abriu.current = true; setEvid({}) } }, [d])

  // Ao imprimir ou salvar em PDF, o nome sugerido do arquivo é o título da página
  const escola = perfil.ativa?.nome || perfil.escolas?.nome || ''
  useEffect(() => {
    if (!atual) return
    const titulo = document.title
    const antes = () => { document.title = nomeArquivo(['Mapa da aprendizagem', atual.turma.nome, escola, dataBr(hoje()).replaceAll('/', '-')].filter(Boolean).join(' - ')) }
    const depois = () => { document.title = titulo }
    addEventListener('beforeprint', antes); addEventListener('afterprint', depois)
    return () => { removeEventListener('beforeprint', antes); removeEventListener('afterprint', depois) }
  }, [atual, escola])

  // Programa Nota 10: só turma de escola/rede (não existe na Conta Pessoal)
  const [nota10, setNota10] = useState(null)
  useEffect(() => {
    setNota10(null)
    const t = atual?.turma
    if (!t || t.dono_id || !t.escola_id || tri === null) return
    let vale = true
    const busca = tri ? supabase.rpc('nota10', { p_escola: t.escola_id, p_ano: ANO_LETIVO, p_tri: tri })
      : supabase.from('nota10_fechamentos').select('resultado').eq('escola_id', t.escola_id).eq('ano', ANO_LETIVO).eq('trimestre', 0).maybeSingle()
    busca.then(({ data }) => {
      const r = tri ? data : data?.resultado, turma = r?.turmas?.find((x) => x.id === t.id), alunos = (r?.alunos || []).filter((a) => a.turma_id === t.id)
      if (vale && (turma?.nota != null || alunos.some((a) => a.nota != null))) setNota10({ turma, alunos })
    })
    return () => { vale = false }
  }, [atual?.turma.id, tri])

  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return <SemTurma />
  if (bloqueado) return <section><h2>Mapa da aprendizagem</h2><p className="aviso">Este recurso faz parte do plano Premium. Seus registros continuam guardados.</p></section>

  const doPeriodo = linhas.filter((l) => !tri || l.tris.includes(tri))
  const visiveis = doPeriodo.filter((l) => todas || l.temRegistro)
  const r = resumo(doPeriodo)
  // Uma ou várias habilidades no mesmo plano
  const abrirInterv = async (hab, alunos) => {
    const habs = [].concat(hab)
    const ls = habs.map((c) => linhas.find((x) => x.h.c === c))
    const dificuldade = [...new Set(ls.flatMap((l) => l?.retomar || []))]
    const { data: criado, error } = await supabase.from('intervencoes').insert({ turma_id: atual.turma.id, componente_id: atual.comp.id, habilidade: habs[0], habilidades: habs,
      titulo: habs.length > 1 ? `Retomada de ${habs.length} habilidades` : `Retomada ${habs[0]}`, alunos: alunos || (ls.every((l) => dificuldadeTurma(l).turma) ? [] : dificuldade), inicio: hoje(),
      motivo: dificuldade.length ? `Dificuldade registrada em ${dificuldade.length} aluno(s) ${habs.length > 1 ? 'nestas habilidades' : 'nesta habilidade'}.` : null }).select('id').single()
    if (error) { setErro('Não foi possível criar o plano de recomposição: ' + error.message); return false }
    novo.current = criado?.id
    setDetalhe(null); await carregar(); irPara('recomposicao'); return true
  }
  const ctx = { d, linhas, visiveis, atual, carregar, setErro, setEvid, setDetalhe, abrirInterv, irPara, avisos, abertos, perfil, rede, novo }

  return (
    <section className="apr">
      <div className="linha apr-topo"><h2>🧭 Mapa da aprendizagem</h2>{d && <button className="verde nao-imprimir" onClick={() => setEvid({})}>＋ Registrar evidência</button>}</div>
      <p className="dica nao-imprimir">O caminho entre o que foi planejado, o que foi trabalhado e o que os alunos mostraram. O mapa se monta sozinho com os seus planos, o diário e as provas corrigidas.</p>
      <div className="cartao filtros nao-imprimir">
        <Seletor opcoes={opcoes} onChange={setSel} inicial={inicial} />
        {d && <label className="campo">Período<select value={tri ?? 0} onChange={(e) => setTri(+e.target.value)}><option value={0}>Ano todo</option>{[1, 2, 3].map((t) => <option key={t} value={t}>{t}º trimestre</option>)}</select></label>}
      </div>
      {erro && <p className="aviso">{erro}</p>}
      {!atual ? <p className="dica">Escolha a disciplina, o ano e a turma.</p> : !d || d.sel !== sel ? !erro && <p>Carregando...</p> : <>
        <div className="so-imprimir apr-timbre">
          <img src="/logo-horizontal.jpg" alt="DUCAI" />
          <h1>Relatório: Mapa da aprendizagem</h1>
          <h2>Relatório completo</h2>
          <p>{escola && <><b>Escola:</b> {escola} · </>}<b>Turma:</b> {atual.turma.nome} · <b>Disciplina:</b> {atual.comp.nome}<br />
            <b>Período:</b> {tri ? `${tri}º trimestre` : 'Ano todo'} · <b>Professor(a):</b> {perfil.nome} · <b>Emitido em:</b> {dataBr(hoje())}</p>
        </div>
        <div className="kpis apr-kpis">{DIMENSOES.map(([k, nome, dica]) => <div key={k} className="cartao" title={dica}><small>{nome}s</small><b>{r[k]} <i>de {r.total}</i></b><div className="barra"><span className="ok" style={{ width: (r.total ? (r[k] / r.total) * 100 : 0) + '%' }} /></div></div>)}</div>
        <Confirmar {...ctx} />
        <div className="abas linha nao-imprimir">{ABAS.map(([k, v]) => { const n = k === 'coerencia' ? abertos.length : k === 'recomposicao' ? d.intervencoes.filter((i) => ['planejada', 'andamento'].includes(i.status) && !rascunho(i)).length : 0
          return <button key={k} className={aba === k ? '' : 'link'} aria-pressed={aba === k} onClick={() => irPara(k)}>{v}{n > 0 && ` (${n})`}</button> })}</div>
        {['mapa', 'cobertura', 'graficos'].includes(aba) && <div className="linha apr-opcoes nao-imprimir"><label className="caixa"><input type="checkbox" checked={todas} onChange={(e) => setTodas(e.target.checked)} /> Mostrar também as {doPeriodo.length - doPeriodo.filter((l) => l.temRegistro).length} habilidades do currículo sem nenhum registro</label><button className="link" onClick={() => window.print()}>🖨 Imprimir</button></div>}
        <div className="nao-imprimir">
        {aba === 'mapa' && <Mapa {...ctx} />}
        {aba === 'graficos' && <Graficos {...ctx} />}
        {aba === 'cobertura' && <SoPlano recurso="cobertura_curricular"><Cobertura {...ctx} /></SoPlano>}
        {aba === 'evidencias' && <SoPlano recurso="evidencias"><Evidencias {...ctx} /></SoPlano>}
        {aba === 'recomposicao' && <SoPlano recurso="recomposicao"><Recomposicao {...ctx} /></SoPlano>}
        {aba === 'coerencia' && <SoPlano recurso="coerencia"><Coerencia {...ctx} /></SoPlano>}
        </div>
        <div className="so-imprimir"><Relatorio {...ctx} nota10={nota10} /></div>
        {detalhe && <Detalhe {...ctx} {...detalhe} />}
        {evid && <EvidenciaRapida turmaId={atual.turma.id} compId={atual.comp.id} linhas={linhas} alunos={d.alunos} inicial={evid} valor={evid.valor} onSalvo={carregar} onFechar={() => setEvid(null)} />}
      </>}
    </section>
  )
}

// Só pergunta quando nem o diário nem o plano mostram se a aula aconteceu
function Confirmar({ d, linhas, carregar, setErro, perfil }) {
  const ids = [...new Set(linhas.flatMap((l) => l.confirmar))]
  const p = d.semanais.find((x) => ids.includes(x.id) && x.professor_id === perfil.id)
  if (!p) return null
  const responder = async (situacao) => { const { error } = await supabase.from('aplicacoes').insert({ plano_semanal_id: p.id, situacao }); if (error) setErro('Não foi possível registrar: ' + error.message); carregar() }
  return (
    <div className="cartao apr-confirma nao-imprimir"><b>O plano da semana de {dataBr(p.semana_inicio)} foi realizado?</b> <small className="dica">{[...p.habilidades, ...(p.nivelamento || [])].join(', ')}</small>
      <div className="linha"><button className="verde" onClick={() => responder('aplicado')}>Sim</button><button className="link" onClick={() => responder('parcial')}>Em parte</button><button className="link" onClick={() => responder('nao_aplicado')}>Não</button>{ids.length > 1 && <span className="dica">Faltam {ids.length} semana(s) para confirmar.</span>}</div></div>
  )
}

const Vazio = () => <p className="dica">Nenhuma habilidade com registro neste período. Faça o <Link to="/plano-trimestral">plano trimestral</Link> ou marque a caixa acima para ver todas as do currículo.</p>
const Sit = ({ s, texto }) => <span className={'sit ' + s} title={SITUACAO[s].nome + ': ' + SITUACAO[s].dica}><i aria-hidden="true">{SITUACAO[s].icone}</i>{texto ? ' ' + SITUACAO[s].nome : <span className="so-leitor">{SITUACAO[s].nome}</span>}</span>

function Legenda() {
  return <details className="cartao apr-legenda"><summary>O que significa cada situação</summary><ul>{Object.entries(SITUACAO).map(([k, v]) => <li key={k}><Sit s={k} texto /> {v.dica}</li>)}</ul>
    <p className="dica">A situação descreve os registros feitos até agora. Ela não é nota nem afirma que o aluno aprendeu ou não aprendeu: quem conclui é o professor. A referência de 60% é a mesma dos resultados das provas.</p></details>
}

const Alerta = ({ l }) => (dificuldadeTurma(l).turma ? <small className="selo alerta">Problema da turma</small> : null)
const resumir = (t, n = 55) => (t && t.length > n ? t.slice(0, t.lastIndexOf(' ', n)) + '…' : t || '')

function Mapa({ d, visiveis, setDetalhe }) {
  if (!visiveis.length) return <Vazio />
  if (!d.alunos.length) return <p className="dica">Esta turma ainda não tem alunos. <Link to="/minhas-turmas">Abrir Minhas turmas</Link></p>
  return <>
    <ul className="apr-chave" aria-label="Legenda">{Object.entries(SITUACAO).map(([k, v]) => <li key={k}><span className={'sit ' + k}>{v.curto}</span> {v.nome}</li>)}</ul>
    <p className="dica nao-imprimir">Toque no nome do aluno para ver o percurso dele, ou no código para ver a habilidade.</p>
    <div className="tabela-rolagem"><table className="apr-mapa em-cartoes"><thead><tr><th>Aluno</th>{visiveis.map((l) => <th key={l.h.c} data-curto={l.h.c}>
      <button title={l.h.t} onClick={() => setDetalhe({ hab: l.h.c })}>{l.h.c}</button><small>{resumir(l.h.t)}</small><em>{l.retomar.length ? `${dificuldadeTurma(l).texto} para retomar` : 'ninguém para retomar'}</em><Alerta l={l} /></th>)}</tr></thead>
      <tbody>{d.alunos.map((a) => <tr key={a.id}><th><button onClick={() => setDetalhe({ aluno: a.id })}>{a.numero ? a.numero + '. ' : ''}{a.nome}</button></th>{visiveis.map((l) => { const s = l.alunos[a.id].situacao; return <td key={l.h.c}><span className={'sit ' + s} title={SITUACAO[s].nome + ': ' + SITUACAO[s].dica}>{SITUACAO[s].curto}</span></td> })}</tr>)}</tbody></table></div>
    <table className="apr-habs em-cartoes"><thead><tr><th>Código</th><th>Habilidade</th><th>Para retomar</th></tr></thead>
      <tbody>{visiveis.map((l) => <tr key={l.h.c}><td><b>{l.h.c}</b></td><td>{l.h.t || '—'}</td><td>{l.retomar.length ? <>{dificuldadeTurma(l).texto} <Alerta l={l} /></> : '—'}</td></tr>)}</tbody></table>
    <Legenda />
  </>
}

function Graficos({ d, visiveis }) {
  if (!visiveis.length) return <Vazio />
  const com = visiveis.map((l) => ({ l, t: dificuldadeTurma(l) })).filter((x) => x.t.com)
  if (!com.length) return <p className="dica">Os gráficos aparecem quando houver prova corrigida ou evidência registrada nas habilidades deste período.</p>
  return <>
    <div className="cartao apr-graf">
      <h3>Alunos com dificuldade por habilidade</h3>
      <p className="dica">Percentual entre os alunos com registro. A linha marca os 50%: daí em diante é problema da turma.</p>
      {[...com].sort((a, b) => b.t.pct - a.t.pct).map(({ l, t }) => <div key={l.h.c} className="graf-linha" title={l.h.t}>
        <b>{l.h.c}</b><div className="graf-barra meta"><span className={t.turma ? 'alto' : 'baixo'} style={{ width: t.pct + '%' }} /></div><small>{t.texto}</small></div>)}
    </div>
    <div className="cartao apr-graf">
      <h3>Situação dos alunos por habilidade</h3>
      <ul className="apr-chave" aria-label="Legenda">{Object.entries(SITUACAO).map(([k, v]) => <li key={k}><i className={'graf-cor ' + k} /> {v.nome}</li>)}</ul>
      {com.map(({ l }) => <div key={l.h.c} className="graf-linha" title={l.h.t}>
        <b>{l.h.c}</b><div className="graf-barra">{Object.keys(SITUACAO).filter((k) => l.contagem[k]).map((k) => <span key={k} className={k} style={{ width: (l.contagem[k] / d.alunos.length) * 100 + '%' }} title={`${SITUACAO[k].nome}: ${l.contagem[k]}`}>{l.contagem[k]}</span>)}</div></div>)}
      <p className="dica">O número em cada faixa é a quantidade de alunos.</p>
    </div>
  </>
}

// Tudo o que é útil na tela, em um só relatório (só aparece na impressão), respeitando os filtros
function Relatorio(ctx) {
  const { d, visiveis, abertos, nota10 } = ctx
  const br = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR'))
  const cods = new Set(visiveis.map((l) => l.h.c))
  const nomes = (ids) => (ids?.length ? ids.map((id) => d.alunos.find((a) => a.id === id)?.nome || 'Aluno que saiu da turma').join(', ') : 'Turma toda')
  const evid = d.evidencias.filter((e) => cods.has(e.habilidade))
  const planos = d.intervencoes.filter((i) => codigosDe(i).some((c) => cods.has(c)))
  const emAndamento = planos.filter((i) => i.status === 'andamento')
  const concluidas = planos.filter((i) => i.status === 'concluida')
  const rascunhos = planos.filter(rascunho).length
  const revisoes = abertos.filter((a) => a.habilidades.some((c) => cods.has(c)))
  const tabela = (titulos, linhas, vazio) => (linhas.length ? <table className="apr-habs"><thead><tr>{titulos.map((t) => <th key={t}>{t}</th>)}</tr></thead><tbody>{linhas.map((c, n) => <tr key={n}>{c.map((v, k) => <td key={k}>{v || '—'}</td>)}</tr>)}</tbody></table> : <p>{vazio}</p>)
  // Resultados: provas corrigidas que avaliaram as habilidades do filtro
  const idsProva = new Set(visiveis.flatMap((l) => l.avaliada.map((a) => a.prova)))
  const qs = Object.fromEntries(d.questoes.map((q) => [q.id, q]))
  const resultados = d.provas.filter((p) => idsProva.has(p.id)).map((p) => {
    const notas = d.alunos.map((a) => {
      const pa = (p.provas_alunos || []).find((x) => x.aluno_id === a.id && x.corrigido_em)
      if (!pa) return { a }
      const v = (pa.ordem || []).map((o, i) => pontoQuestao(qs[p.questoes[o - 1]], pa.respostas?.[i])).filter((x) => x != null)
      const certo = v.reduce((s, x) => s + x, 0)
      return { a, certo, total: v.length, pct: v.length ? Math.round((certo / v.length) * 100) : null }
    })
    const feitas = notas.filter((n) => n.pct != null)
    return { p, notas, feitas: feitas.length, media: feitas.length ? Math.round(feitas.reduce((s, n) => s + n.pct, 0) / feitas.length) : null,
      habs: visiveis.flatMap((l) => l.avaliada.filter((a) => a.prova === p.id).map((a) => `${l.h.c}: ${a.pct}%`)) }
  })
  return <div className="apr-relatorio">
    <><h3>Mapa da turma</h3><Mapa {...ctx} /><h3>Gráficos</h3><Graficos {...ctx} /><h3>Cobertura curricular</h3><Cobertura {...ctx} /><h3>Evidências</h3>
      {tabela(['Data', 'Habilidade', 'Tipo', 'Nível', 'Registro', 'Alunos'], evid.map((e) => [dataBr(e.data), e.habilidade, TIPOS_EVIDENCIA[e.tipo], NIVEIS[e.nivel], e.texto, nomes(e.alunos)]), 'Nenhuma evidência registrada.')}</>
    <><h3>Resultados das provas</h3>
      {!resultados.length && <p>Nenhuma prova corrigida neste filtro.</p>}
      {resultados.map(({ p, notas, feitas, media, habs }) => <div key={p.id}><h4>{p.titulo}{p.data && ` · ${dataBr(p.data)}`}</h4>
        <p><b>Média de acerto da turma:</b> {media == null ? '—' : `${media}%`} ({feitas} de {d.alunos.length} alunos com prova corrigida)<br /><b>Acerto por habilidade:</b> {habs.join(' · ')}</p>
        {tabela(['Aluno', 'Acertos', '% de acerto'], notas.map((n) => [n.a.nome, n.pct == null ? 'Sem prova corrigida' : `${n.certo.toLocaleString('pt-BR')} de ${n.total}`, n.pct == null ? null : `${n.pct}%`]), 'Turma sem alunos.')}
      </div>)}</>
    {nota10 && <><h3>Programa Nota 10</h3>
      <p><b>Nota da turma:</b> {br(nota10.turma?.nota)} · <b>Aprendizagem:</b> {br(nota10.turma?.aprendizagem)} · <b>Comportamento:</b> {br(nota10.turma?.comportamento)}<br />
        <b>Índice de Evolução</b> (diagnóstica → última prova): {nota10.turma?.evolucao == null ? '—' : `${br(nota10.turma.evolucao)} pontos percentuais · ${nota10.turma.melhoraram}% dos alunos melhoraram`}</p>
      {tabela(['Aluno', 'Nota', 'Aprendizagem', 'Comportamento'], [...nota10.alunos].sort((a, b) => a.nome.localeCompare(b.nome)).map((a) => [a.nome, br(a.nota), br(a.aprendizagem), br(a.comportamento)]), 'Sem alunos.')}</>}
    <h3>Resumo da recomposição</h3>
    <p><b>Em andamento:</b> {emAndamento.length} · <b>Concluídas:</b> {concluidas.length}{rascunhos > 0 && <> · <b>Rascunhos:</b> {rascunhos}</>}</p>
    <h4>Em andamento</h4>
    {tabela(['Plano', 'Habilidades', 'Alunos', 'Objetivo', 'Estratégia', 'Revisão'], emAndamento.map((i) => [i.titulo, codigosDe(i).join(', '), nomes(i.alunos), i.objetivo, i.estrategia, i.revisao && dataBr(i.revisao)]), 'Nenhuma recomposição em andamento.')}
    <h4>Concluídas</h4>
    {!concluidas.length && <p>Nenhuma recomposição concluída.</p>}
    {concluidas.map((i) => { const ls = codigosDe(i).map((c) => ctx.linhas.find((x) => x.h.c === c)).filter(Boolean)
      const parecer = ls.flatMap((l) => l.evidencias).filter((e) => e.intervencao_id === i.id && e.texto.startsWith(PARECER)).at(-1)?.texto.slice(PARECER.length)
      return <div key={i.id} className="apr-concluida"><p><b>{i.titulo}</b> · {codigosDe(i).join(', ')} · {nomes(i.alunos)}{i.concluida_em && ` · concluída em ${dataBr(i.concluida_em)}`}</p>
        <Resultado linhas={antesDepois(ls, i, d.alunos)} parecer={parecer} /></div> })}
    <><h3>Coerência e revisões sugeridas</h3>
      {tabela(['Tipo', 'Aviso', 'Detalhe'], revisoes.map((a) => [NIVEL_AVISO[a.nivel][0], a.titulo, a.texto]), 'Nenhum aviso aberto.')}</>
  </div>
}

function Cobertura({ visiveis, setDetalhe }) {
  if (!visiveis.length) return <Vazio />
  const grupos = visiveis.reduce((g, l) => ((g[l.h.u || 'Outras'] ||= []).push(l), g), {})
  return <>
    <div className="tabela-rolagem"><table className="apr-cob em-cartoes"><thead><tr><th>Código</th><th>Descrição da habilidade</th>{DIMENSOES.map(([k, n, dica]) => <th key={k} title={dica}>{n}</th>)}</tr></thead>
      {Object.entries(grupos).map(([u, ls]) => <tbody key={u}><tr className="apr-un"><th colSpan={6}>{u}</th></tr>{ls.map((l) => (
        <tr key={l.h.c}><td><b>{l.h.c}</b></td><td>{l.h.t || '—'}</td>{DIMENSOES.map(([k, n]) => { const x = regsDe(l, k); return (
          <td key={k}>{x.length ? <button className="apr-sim" onClick={() => setDetalhe({ hab: l.h.c })} aria-label={`${n}: sim, ${x.length} registro(s). Ver origem`}>✓ <small>{x.length}</small></button> : <span className="apr-nao" title={k === 'trabalhada' && l.confirmar.length ? 'Há semana aguardando a sua confirmação' : `Ainda não ${n.toLowerCase()}`}>{k === 'trabalhada' && l.confirmar.length ? '? confirmar' : '—'}</span>}</td>) })}</tr>))}</tbody>)}</table></div>
    <details className="cartao apr-legenda"><summary>Planejada, trabalhada, avaliada e evidenciada: qual é a diferença</summary><ul>{DIMENSOES.map(([k, n, dica]) => <li key={k}><b>{n}:</b> {dica}</li>)}</ul>
      <p className="dica">Planejar não é o mesmo que ter trabalhado, e avaliar não é o mesmo que ter aprendido. Toque em ✓ para ver de onde veio cada informação.</p></details>
  </>
}

function Detalhe({ d, linhas, hab, aluno, setDetalhe, setEvid, abrirInterv }) {
  const nome = (id) => d.alunos.find((a) => a.id === id)?.nome
  const quem = (ids) => (ids?.length ? ids.map(nome).filter(Boolean).join(', ') || 'Aluno que saiu da turma' : 'Turma toda')
  const fim = () => setDetalhe(null)
  if (aluno) {
    const ls = linhas.filter((l) => l.alunos[aluno]?.registros.length)
    return <Janela titulo={nome(aluno)} fechar={fim} acoes={<button className="verde" onClick={() => { fim(); setEvid({ alunos: [aluno] }) }}>＋ Registrar evidência</button>}>
      {!ls.length && <p className="dica">Ainda não há prova corrigida nem evidência deste aluno neste componente.</p>}
      {ls.map((l) => { const x = l.alunos[aluno], iv = l.abertas.find((i) => !i.alunos.length || i.alunos.includes(aluno)); return (
        <div key={l.h.c} className="hab-bloco"><b>{l.h.c}</b> <Sit s={x.situacao} texto />{iv && <span className="selo ok">Recomposição {STATUS_INTERV[iv.status].toLowerCase()}</span>}<p>{l.h.t}</p>
          <ul className="apr-linha">{x.registros.map((r, i) => <li key={i}><time>{dataBr(r.data)}</time> {r.tipo === 'prova' ? <>{r.texto}: {r.certo.toLocaleString('pt-BR')} de {r.total} {r.total === 1 ? 'questão' : 'questões'} ({r.pct}%)</> : <>{r.texto}{r.nivel && <span className="selo">{NIVEIS[r.nivel]}</span>}</>}</li>)}</ul></div>) })}
    </Janela>
  }
  const l = linhas.find((x) => x.h.c === hab)
  if (!l) return null
  const blocos = [['Planejada', l.planejada], ['Trabalhada', l.trabalhada], ['Avaliada', l.avaliada.map((a) => ({ texto: `${a.texto}, ${dataBr(a.data)}: ${a.pct}% de acerto (${a.alunos} aluno${a.alunos === 1 ? '' : 's'})` }))],
    ['Evidenciada', l.evidencias.map((e) => ({ texto: `${dataBr(e.data)} · ${quem(e.alunos)}: ${e.texto}` }))], ['Recomposição', l.intervencoes.map((i) => ({ texto: `${i.titulo} · ${STATUS_INTERV[i.status]}` }))]]
  return <Janela titulo={l.h.c} fechar={fim} acoes={<><button className="verde" onClick={() => { fim(); setEvid({ habilidade: hab }) }}>＋ Registrar evidência</button><button onClick={() => abrirInterv(hab)}>Criar plano de recomposição</button></>}>
    <p>{l.h.t}</p><p className="dica">{l.h.u}{l.h.tri?.length ? ` · ${l.h.tri.map((n) => n + 'º').join(', ')} trimestre no Currículo do ES` : ' · BNCC'}</p>
    {d.alunos.length > 0 && <p className="linha">{Object.keys(SITUACAO).filter((k) => l.contagem[k]).map((k) => <span key={k}><Sit s={k} texto />: <b>{l.contagem[k]}</b></span>)}</p>}
    {l.retomar.length > 0 && <p><b>Precisam de retomada:</b> {quem(l.retomar)}</p>}
    {dificuldadeTurma(l).turma && <p className="aviso"><b>Problema da turma:</b> {dificuldadeTurma(l).texto} têm dificuldade. Sugestão: retomar com a turma toda.</p>}
    {blocos.map(([t, x]) => <div key={t}><h4>{t}</h4>{x.length ? <ul className="apr-linha">{x.map((o, i) => <li key={i}>{o.texto}</li>)}</ul> : <p className="dica">Nenhum registro.</p>}</div>)}
  </Janela>
}
const Janela = ({ titulo, acoes, fechar, children }) => <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.target === e.currentTarget && fechar()}><div className="modal-caixa apr-janela"><div className="modal-barra"><b>{titulo}</b>{acoes}<button className="link" onClick={fechar}>Fechar</button></div>{children}</div></div>

function Evidencias({ d, linhas, setEvid, carregar, setErro }) {
  const [hab, setHab] = useState('')
  const [al, setAl] = useState('')
  const nome = (id) => d.alunos.find((a) => a.id === id)?.nome || 'Aluno que saiu da turma'
  const l = d.evidencias.filter((e) => (!hab || e.habilidade === hab) && (!al || e.alunos.includes(al)))
  const excluir = async (e) => { if (!confirm('Retirar esta evidência da lista?')) return; const { error } = await supabase.from('evidencias').update({ excluida_em: new Date().toISOString() }).eq('id', e.id); if (error) setErro('Não foi possível excluir: ' + error.message); carregar() }
  const usadas = linhas.filter((x) => x.evidencias.length)
  return <>
    <div className="linha">
      <label className="campo">Habilidade<select value={hab} onChange={(e) => setHab(e.target.value)}><option value="">Todas</option>{usadas.map((x) => <option key={x.h.c}>{x.h.c}</option>)}</select></label>
      <label className="campo">Aluno<select value={al} onChange={(e) => setAl(e.target.value)}><option value="">Todos</option>{d.alunos.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></label>
    </div>
    {!l.length && <p className="dica">Nenhuma evidência registrada. Use o botão “＋ Registrar evidência”: leva poucos segundos e pode ser feito no celular, durante a aula.</p>}
    {l.map((e) => <div key={e.id} className="hab-bloco apr-ev"><div><time>{dataBr(e.data)}</time> <b>{e.habilidade}</b> <span className="selo">{TIPOS_EVIDENCIA[e.tipo]}</span>{e.nivel && <span className={'selo ' + (e.nivel === 'retomar' ? 'alerta' : 'ok')}>{NIVEIS[e.nivel]}</span>}{e.historico.length > 0 && <small className="dica"> corrigida em {dataBr(e.atualizado_em)}</small>}</div>
      <p>{e.texto}</p><small className="dica">{e.alunos.length ? e.alunos.map(nome).join(', ') : 'Turma toda'}</small>
      <div className="linha"><button className="link" onClick={() => setEvid({ valor: e })}>Corrigir</button><button className="link" onClick={() => excluir(e)}>Excluir</button></div></div>)}
  </>
}

const ETAPAS = ['Identificação', 'Planejamento', 'Recomposição', 'Nova evidência', 'Revisão']
function Recomposicao({ d, linhas, ...ctx }) {
  const cobre = (l, id) => l.abertas.some((i) => !i.alunos.length || i.alunos.includes(id))
  const precisam = linhas.map((l) => ({ l, ids: l.retomar.filter((id) => !cobre(l, id)) })).filter((x) => x.ids.length).sort((a, b) => b.ids.length - a.ids.length)
  const [marcadas, setMarcadas] = useState([])
  const [todas, setTodas] = useState(false)
  const [criando, setCriando] = useState(false)
  const ordem = { andamento: 0, planejada: 1, concluida: 2, cancelada: 3 }
  const sugeridas = new Map(precisam.map(({ l, ids }) => [l.h.c, ids.length]))
  const lista = todas || !precisam.length ? [...precisam.map((x) => x.l), ...linhas.filter((l) => !sugeridas.has(l.h.c))] : precisam.map((x) => x.l)
  const todasMarcadas = lista.length > 0 && lista.every((l) => marcadas.includes(l.h.c))
  const marcar = (c) => setMarcadas((m) => (m.includes(c) ? m.filter((x) => x !== c) : [...m, c]))
  const marcarTodas = () => setMarcadas(todasMarcadas ? [] : lista.map((l) => l.h.c))
  const criar = async () => { setCriando(true); if (await ctx.abrirInterv(marcadas)) setMarcadas([]); setCriando(false) }
  const comDescritor = lista.some((l) => l.h.d && l.h.d !== 'Não há.')
  return <>
    <div className="cartao apr-escolha">
      <h3>{precisam.length ? 'Habilidades que podem precisar de retomada' : 'Escolha as habilidades'}</h3>
      <p className="dica">Marque uma ou várias: todas entram no mesmo plano de recomposição. Quando 50% ou mais dos alunos com registro têm dificuldade, a habilidade é marcada como problema da turma e a sugestão é retomar com a turma toda.</p>
      <label className="apr-marcar"><input type="checkbox" checked={todasMarcadas} onChange={marcarTodas} /> Marcar todas</label>
      <div className="tabela-rolagem"><table className="apr-cob em-cartoes"><thead><tr><th>Marcar</th><th>Código</th><th>Descrição da habilidade</th>{comDescritor && <th>Descritor</th>}<th>Alunos a retomar</th></tr></thead>
        <tbody>{lista.map((l) => <tr key={l.h.c} onClick={() => marcar(l.h.c)}>
          <td><input type="checkbox" aria-label={`Marcar ${l.h.c}`} checked={marcadas.includes(l.h.c)} onClick={(e) => e.stopPropagation()} onChange={() => marcar(l.h.c)} /></td>
          <td><b>{l.h.c}</b>{l.intervencoes.some(rascunho) && <small className="selo medio">rascunho</small>}</td><td>{l.h.t || '—'}</td>{comDescritor && <td className="esq">{l.h.d && l.h.d !== 'Não há.' ? l.h.d : '—'}</td>}<td>{sugeridas.get(l.h.c) ? <>{sugeridas.get(l.h.c)} <small>· turma: {dificuldadeTurma(l).pct}% de {dificuldadeTurma(l).com}</small> <Alerta l={l} /></> : '—'}</td></tr>)}</tbody></table></div>
      <div className="linha">
        <button disabled={!marcadas.length || criando} onClick={criar}>＋ Criar plano de recomposição com {marcadas.length} {marcadas.length === 1 ? 'habilidade' : 'habilidades'}</button>
        {precisam.length > 0 && <button className="link" onClick={() => setTodas(!todas)}>{todas ? 'Mostrar só as que precisam de retomada' : 'Mostrar todas as habilidades'}</button>}
      </div>
    </div>
    {!d.intervencoes.length && <p className="dica">Nenhum plano de recomposição criado. A DUCAI sugere, mas só você cria.</p>}
    {[...d.intervencoes].sort((a, b) => ordem[a.status] - ordem[b.status]).map((i) => <Intervencao key={i.id} num={d.intervencoes.length - d.intervencoes.indexOf(i)} i={i} ls={codigosDe(i).map((c) => linhas.find((x) => x.h.c === c) || { h: { c, t: '' }, retomar: [], evidencias: [], avaliada: [] })} d={d} {...ctx} />)}
  </>
}

const PARECER = 'Resultado da recomposição: '
// Antes x depois de cada aluno em cada habilidade, só com o que está registrado (provas e evidências)
function antesDepois(ls, i, alunos) {
  const grupo = i.alunos?.length ? alunos.filter((a) => i.alunos.includes(a.id)) : alunos
  const nome = (r) => (!r ? '—' : r.tipo === 'prova' ? `${r.pct}% na prova` : NIVEIS[r.nivel] || 'Registro sem nível')
  return ls.flatMap((l) => {
    const ligados = new Set(l.evidencias.filter((e) => e.intervencao_id === i.id).map((e) => e.id))
    return grupo.map((a) => {
      const regs = l.alunos?.[a.id]?.registros || []
      const depois = (r) => ligados.has(r.id) || r.data > (i.inicio || (i.criado_em || '').slice(0, 10))
      return { chave: l.h.c + a.id, hab: l.h.c, aluno: a.nome, antes: nome(regs.filter((r) => !depois(r)).at(-1)), depois: nome(regs.filter(depois).at(-1)) }
    }).filter((x) => i.alunos?.length || x.antes !== '—' || x.depois !== '—')
  })
}
function Resultado({ linhas, parecer }) {
  return <>
    {linhas.length > 0 && <div className="tabela-rolagem"><table className="apr-cob em-cartoes"><thead><tr><th>Aluno</th><th>Código</th><th>Antes</th><th>Depois</th></tr></thead>
      <tbody>{linhas.map((x) => <tr key={x.chave}><td>{x.aluno}</td><td><b>{x.hab}</b></td><td>{x.antes}</td><td>{x.depois}</td></tr>)}</tbody></table></div>}
    {parecer && <p><b>Parecer do professor:</b> {parecer}</p>}
  </>
}
const ENVIO = { nao: ['Ainda não enviado ao pedagogo', 'medio'], enviado: ['Enviado ao pedagogo', ''], devolvido: ['Devolvido pelo pedagogo', 'alerta'], aprovado: ['Aprovado pelo pedagogo', 'ok'] }
function Intervencao({ i, num, ls, d, carregar, setEvid, setErro, rede, novo }) {
  const caixa = useRef(null)
  const [v, setV] = useState(i)
  const [aberto, setAberto] = useState(i.status !== 'concluida' && i.status !== 'cancelada')
  const auto = useAutoSalvar(async () => {
    if (v.titulo.trim().length < 3) return 'dê um título com pelo menos 3 letras'
    const { titulo, alunos, motivo, objetivo, estrategia, atividade, recursos, verificacao, status } = v
    const { error } = await supabase.from('intervencoes').update({ titulo, alunos, motivo, objetivo, estrategia, atividade, recursos, verificacao, status, inicio: v.inicio || null, revisao: v.revisao || null, concluida_em: status === 'concluida' ? v.concluida_em || hoje() : null }).eq('id', i.id)
    if (error) return error.message
    carregar(); return true
  })
  // Grava o que está na tela junto com a mudança (efetivar ou enviar)
  const gravar = async (extra, falha) => {
    const { titulo, alunos, motivo, objetivo, estrategia, atividade, recursos, verificacao, status } = v
    const { error } = await supabase.from('intervencoes').update({ titulo, alunos, motivo, objetivo, estrategia, atividade, recursos, verificacao, status, inicio: v.inicio || null, revisao: v.revisao || null, ...extra }).eq('id', i.id)
    if (error) setErro(falha + error.message); else if (extra.status) setV((o) => ({ ...o, status: extra.status }))
    carregar()
  }
  const enviar = () => gravar({ envio: 'enviado' }, 'Não foi possível enviar: ')
  const [editando, setEditando] = useState(false)
  const travado = !rascunho(v) && !editando
  const editar = async () => {
    if (noPedagogo && !(await confirmar('Este plano já foi enviado ao pedagogo. Se você mudar o texto, será preciso enviar de novo. Editar?', 'Editar'))) return
    setEditando(true); setAberto(true)
  }
  // Concluir exige um resultado: registros posteriores ao início ou o parecer do professor
  const [concluindo, setConcluindo] = useState(false)
  const [parecer, setParecer] = useState('')
  const [salvando, setSalvando] = useState(false)
  const resultado = antesDepois(ls, v, d.alunos)
  const temDepois = resultado.some((x) => x.depois !== '—')
  const salvo = ls.flatMap((l) => l.evidencias).filter((e) => e.intervencao_id === i.id && e.texto.startsWith(PARECER)).at(-1)?.texto.slice(PARECER.length)
  const concluir = async () => {
    setSalvando(true)
    const texto = parecer.trim()
    if (texto) {
      const { error } = await supabase.from('evidencias').insert(habs.map((h) => ({ turma_id: i.turma_id, componente_id: i.componente_id, habilidade: h, intervencao_id: i.id, tipo: 'outro', texto: PARECER + texto })))
      if (error) { setSalvando(false); return setErro('Não foi possível registrar o resultado: ' + error.message) }
    }
    await gravar({ status: 'concluida', concluida_em: hoje() }, 'Não foi possível concluir: ')
    setSalvando(false); setConcluindo(false); setParecer('')
  }
  const efetivar = () => gravar({ status: 'andamento' }, 'Não foi possível efetivar: ')
  const falta = faltaParaEfetivar(v)
  useEffect(() => { if (novo.current === i.id) { novo.current = null; setAberto(true); caixa.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) } }, [])
  const muda = (x) => { setV((o) => ({ ...o, ...x })); auto.agendar() }
  const campo = (k, nome, dica) => <label className="campo">{nome}<textarea rows={2} value={v[k] || ''} placeholder={dica} onChange={(e) => muda({ [k]: e.target.value })} onBlur={auto.agora} /></label>
  // Na rede, avisa o efeito sobre o que o pedagogo já recebeu; o histórico dele continua guardado
  const noPedagogo = rede && ['enviado', 'aprovado'].includes(i.envio)
  const excluir = async () => { if (await confirmar(`Excluir este plano de recomposição?${noPedagogo ? ' Ele já foi enviado ao pedagogo e sairá da lista dele; o registro do envio continua guardado.' : ''}`, 'Excluir')) await descartar() }
  const descartar = async () => { const { error } = await supabase.from('intervencoes').update({ excluida_em: new Date().toISOString() }).eq('id', i.id); if (error) setErro('Não foi possível excluir: ' + error.message); carregar() }
  const habs = ls.map((l) => l.h.c)
  const novas = ls.flatMap((l) => novasDepois(l, v).map((n) => (ls.length > 1 ? { ...n, texto: `${l.h.c}: ${n.texto}` } : n))).sort((a, b) => a.data.localeCompare(b.data))
  const passo = v.status === 'concluida' && novas.length ? 5 : novas.length ? 4 : v.status !== 'planejada' ? 3 : v.estrategia || v.atividade ? 2 : 1
  const alterna = (id) => muda({ alunos: v.alunos.includes(id) ? v.alunos.filter((x) => x !== id) : [...v.alunos, id] })
  return (
    <div ref={caixa} className="cartao apr-interv">
      <div className="apr-faixa">Plano de recomposição {num} · {habs.length > 1 ? `${habs.length} habilidades` : habs[0]} · {rascunho(v) ? 'Rascunho' : STATUS_INTERV[v.status]}</div>
      <div className="apr-item"><span><b>{v.titulo}</b> <span className={'selo ' + (v.status === 'cancelada' ? '' : rascunho(v) ? 'medio' : 'ok')}>{rascunho(v) ? 'Rascunho' : STATUS_INTERV[v.status]}</span> <small className="dica">{habs.length > 1 ? `${habs.length} habilidades` : i.habilidade} · {v.alunos.length ? `${v.alunos.length} aluno(s)` : 'turma toda'}{v.revisao ? ` · revisão em ${dataBr(v.revisao)}` : ''}</small></span><button className="link" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>{aberto ? 'Recolher' : 'Abrir'}</button></div>
      {rascunho(v) && <div className="apr-efetivar">
        <button type="button" className="verde" disabled={falta.length > 0} onClick={efetivar}>✓ Efetivar plano</button>
        <span>{falta.length ? <>Para efetivar, preencha abaixo: <b>{falta.join(' e ')}</b>.</> : 'Tudo pronto para efetivar.'} Enquanto for rascunho, a habilidade continua na Coerência.</span>
        <button type="button" className="link" onClick={descartar}>Descartar rascunho</button>
      </div>}
      {rede && <div className="linha"><span className={'selo ' + ENVIO[i.envio || 'nao'][1]}>{ENVIO[i.envio || 'nao'][0]}</span>
        {['nao', 'devolvido', undefined].includes(i.envio) && <button type="button" disabled={rascunho(v)} onClick={enviar}>📨 Enviar ao pedagogo</button>}
        {i.obs_pedagogo && <span className="dica">Observação do pedagogo: {i.obs_pedagogo}</span>}</div>}
      {!rascunho(v) && <div className="linha apr-acoes nao-imprimir">
        {editando ? <button type="button" onClick={() => { auto.agora(); setEditando(false) }}>✓ Terminar edição</button> : <button type="button" onClick={editar}>✎ Editar</button>}
        {v.status !== 'concluida' ? <button type="button" className="verde" onClick={() => { setConcluindo(true); setAberto(true) }}>✓ Concluir recomposição</button> : <button type="button" className="link" onClick={efetivar}>Reabrir</button>}
        <button type="button" className="link apr-excluir" onClick={excluir}>🗑 Excluir</button>
      </div>}
      {concluindo && v.status !== 'concluida' && <div className="apr-resultado">
        <h4>Resultado da recomposição</h4>
        <Resultado linhas={resultado} />
        {!temDepois && <p className="aviso">Ainda não há prova nem evidência depois do início. Escreva o seu parecer para concluir.</p>}
        <label className="campo">Parecer do professor {temDepois ? '(opcional)' : '(obrigatório)'}<textarea rows={3} maxLength={1900} value={parecer} placeholder="O que você observou nos alunos" onChange={(e) => setParecer(e.target.value)} /></label>
        <div className="linha"><button type="button" className="verde" disabled={salvando || (!temDepois && parecer.trim().length < 10)} onClick={concluir}>Confirmar conclusão</button><button type="button" className="link" onClick={() => setConcluindo(false)}>Cancelar</button></div>
      </div>}
      {v.status === 'concluida' && <div className="apr-resultado"><h4>Resultado da recomposição</h4><Resultado linhas={resultado} parecer={salvo} />{!temDepois && !salvo && <p className="dica">Sem registro de resultado.</p>}</div>}
      <ol className="apr-ciclo" aria-label="Etapas do ciclo">{ETAPAS.map((e, k) => <li key={e} className={k < passo ? 'feito' : ''}>{k < passo ? '✓ ' : ''}{e}</li>)}</ol>
      {aberto && <>
        <div className="tabela-rolagem"><table className="apr-cob em-cartoes"><thead><tr><th>Código</th><th>Descrição da habilidade</th><th>Alunos a retomar</th><th>Nova evidência</th></tr></thead>
          <tbody>{ls.map((l) => <tr key={l.h.c}><td><b>{l.h.c}</b></td><td>{l.h.t || '—'}</td><td>{l.retomar.filter((id) => !v.alunos.length || v.alunos.includes(id)).length || '—'}</td>
            <td><button type="button" className="verde" onClick={() => setEvid({ habilidade: l.h.c, alunos: v.alunos, intervencao_id: i.id })}>＋ Registrar</button></td></tr>)}</tbody></table></div>
        <fieldset className="apr-campos" disabled={travado}><div className="duas">
          <label className="campo">Título<input value={v.titulo} maxLength={160} onChange={(e) => muda({ titulo: e.target.value })} /></label>
          <label className="campo">Situação<select value={v.status} onChange={(e) => muda({ status: e.target.value })}>{Object.entries(STATUS_INTERV).filter(([k]) => k !== 'concluida' || v.status === k).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <label className="campo">Início<input type="date" value={v.inicio || ''} onChange={(e) => muda({ inicio: e.target.value })} /></label>
          <label className="campo">Revisar em<input type="date" value={v.revisao || ''} min={v.inicio || undefined} onChange={(e) => muda({ revisao: e.target.value })} /></label>
          {campo('motivo', 'Motivo')}{campo('objetivo', 'Objetivo', 'O que se espera que o grupo consiga fazer')}{campo('estrategia', 'Estratégia', 'Como será a mediação')}{campo('atividade', 'Atividade')}{campo('recursos', 'Recursos')}
          {campo('verificacao', 'Como verificar novamente', 'Ex.: observação, produção, questão curta, prova paralela')}
        </div>
        <details><summary>Grupo temporário ({v.alunos.length ? `${v.alunos.length} aluno(s)` : 'turma toda'})</summary>
          <p className="dica">O grupo vale só para este plano e não aparece como rótulo do aluno.</p>
          <div className="chips-alunos"><button type="button" className={'ch' + (!v.alunos.length ? ' on' : '')} onClick={() => muda({ alunos: [] })}>Turma toda</button>{d.alunos.map((a) => <button type="button" key={a.id} className={'ch' + (v.alunos.includes(a.id) ? ' on' : '')} aria-pressed={v.alunos.includes(a.id)} onClick={() => alterna(a.id)}>{a.nome}</button>)}</div></details></fieldset>
        <h4>Novas evidências depois do início</h4>
        {novas.length ? <><p className="dica">Foram observados novos registros após a recomposição. Isso não prova que ela foi a causa.</p><ul className="apr-linha">{novas.map((n, k) => <li key={k}><time>{dataBr(n.data)}</time> {n.texto}{n.nivel && <span className="selo">{NIVEIS[n.nivel]}</span>}</li>)}</ul></> : <p className="dica">Nenhuma ainda.</p>}
        <div className="linha">{rascunho(v) && <button className="link" onClick={excluir}>Excluir</button>}<StatusSalvo {...auto} /></div>
      </>}
    </div>
  )
}

const NIVEL_AVISO = { divergencia: ['Possível divergência', 'alerta'], revisar: ['Revisão sugerida', 'medio'], info: ['Informação', ''] }
function Coerencia({ atual, avisos, abertos, d, carregar, setErro, setEvid, abrirInterv, irPara }) {
  const [verTodos, setVerTodos] = useState(false)
  const decidir = async (a, decisao) => {
    const base = supabase.from('coerencia_decisoes'), k = { turma_id: atual.turma.id, componente_id: atual.comp.id, chave: a.chave }
    const { error } = decisao ? await base.upsert({ ...k, decisao }, { onConflict: 'turma_id,componente_id,chave' }) : await base.delete().match(k)
    if (error) setErro('Não foi possível registrar: ' + error.message)
    carregar()
  }
  const agir = ({ acao: x }) => (x.evidencia ? setEvid({ habilidade: x.evidencia, intervencao_id: x.intervencao_id }) : x.intervencao ? abrirInterv(x.intervencao) : irPara(x.aba))
  const feitos = avisos.filter((a) => !abertos.includes(a))
  return <>
    <p className="dica">A DUCAI confere, por regras, se plano, aula, avaliação e evidência conversam entre si. São sugestões: nada é alterado sozinho e a decisão é sua.</p>
    {!abertos.length && <p className="ok">✓ Nenhum ponto de revisão em aberto.</p>}
    {abertos.map((a) => { const [nome, cor] = NIVEL_AVISO[a.nivel]; return (
      <div key={a.chave} className={'cartao apr-aviso n-' + a.nivel}><span className={'selo ' + cor}>{nome}</span> <b>{a.titulo}</b><p>{a.texto}</p>
        <details><summary>Por que a DUCAI sugeriu isso?</summary><p>{a.porque}</p></details>
        <div className="linha">{a.acao.para ? <Link className="botao" to={a.acao.para}>{a.acao.rotulo}</Link> : <button onClick={() => agir(a)}>{a.acao.rotulo}</button>}<button className="link" onClick={() => decidir(a, 'resolvido')}>Já resolvi</button><button className="link" onClick={() => decidir(a, 'ignorado')}>Ignorar</button></div></div>) })}
    {feitos.length > 0 && <><button className="link" onClick={() => setVerTodos(!verTodos)}>{verTodos ? 'Esconder' : 'Ver'} {feitos.length} já resolvido(s) ou ignorado(s)</button>
      {verTodos && feitos.map((a) => <div key={a.chave} className="apr-item"><span>{a.titulo} <small className="dica">{d.decisoes.find((x) => x.chave === a.chave)?.decisao}</small></span><button className="link" onClick={() => decidir(a, null)}>Reabrir</button></div>)}</>}
  </>
}
