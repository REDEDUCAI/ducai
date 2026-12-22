import { QrRanking } from './Ranking'
import SemTurma from '../components/SemTurma'
import { ANO_LETIVO as ANO } from '../lib/ano'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { escolaDoContexto, modoDe } from '../lib/modo'
import { usePendencias } from '../lib/pendencias'
import NomeAluno from '../components/NomeAluno'

const ACOES = [
  // Condutas (lista do usuário, 21/12/2026): os pontos são definidos pelo banco (conduta_pontos), não por quem registra
  ...[['participou', 'Participou da aula', 1], ['entregou', 'Entregou a atividade no prazo', 1], ['ajudou', 'Ajudou um colega', 3], ['material', 'Cuidou do material e do espaço', 2], ['exemplar', 'Atitude exemplar ou liderança', 5]]
    .map(([conduta, nome, p]) => ({ tipo: 'positivo', conduta, pontos: p, rot: `${nome} (+${p})`, cls: 'verde' })),
  ...[['atraso', 'Atraso ou sem material', -2], ['nao_fez', 'Não fez a atividade', -2], ['conversa', 'Conversa ou celular atrapalhando a aula', -3], ['combinados', 'Descumpriu combinados da turma', -4], ['desrespeito', 'Desrespeito a colega ou professor', -5]]
    .map(([conduta, nome, p]) => ({ tipo: 'negativo', conduta, pontos: p, rot: `${nome} (−${-p})`, cls: 'amarelo' })),
  { tipo: 'ocorrencia', gravidade: 'leve', pontos: -5, rot: 'Ocorrência leve (−5)', cls: 'laranja', aluno: true },
  { tipo: 'ocorrencia', gravidade: 'grave', pontos: -8, rot: 'Ocorrência grave (−8)', cls: 'vermelho', aluno: true },
  { tipo: 'ocorrencia', gravidade: 'gravissima', pontos: -10, rot: 'Ocorrência gravíssima (−10)', cls: 'vermelho-escuro', aluno: true },
]
export const GRAV = { leve: 'leve', grave: 'grave', gravissima: 'gravíssima' }
export const DISCRIM = { bullying: 'Bullying', racismo: 'Racismo', discriminacao: 'Discriminação', lgbtfobia: 'Homofobia/LGBTfobia', outra: 'Outra discriminação' }
const ACAO_CONSC = { tipo: 'conscientizacao', pontos: 5, rot: '🌍 Ação de conscientização da turma (+5)', turma: true }
const ACOES_DISC = Object.entries(DISCRIM).map(([k, v]) => ({ tipo: 'discriminacao', categoria: k, pontos: -15, rot: v + ' (−15)', cls: 'roxo', aluno: true }))

export async function minhasTurmas(perfil) {
  const escola = escolaDoContexto(perfil)
  // Modo autônomo: só as turmas próprias (não mistura com a rede)
  if (modoDe(perfil) === 'autonomo') {
    let q = supabase.from('turmas').select('id,nome').eq('dono_id', perfil.id).eq('arquivada', false).eq('ano_letivo', ANO).order('nome')
    if (escola) q = q.eq('escola_id', escola)
    const { data } = await q; return data || []
  }
  const gestor = perfil.papel === 'admin' || perfil.papel === 'pedagogo'
  if (gestor) { const { data } = await supabase.from('turmas').select('id,nome').eq('escola_id', escola).is('dono_id', null).eq('ano_letivo', ANO).order('nome'); return data || [] }
  const { data } = await supabase.from('vinculos').select('turmas(id,nome,escola_id,dono_id,ano_letivo)').eq('professor_id', perfil.id)
  const { data: pad } = await supabase.from('turmas').select('id,nome,escola_id,dono_id').eq('padrinho_id', perfil.id).eq('ano_letivo', ANO)
  const m = {}; for (const t of pad || []) m[t.id] = t
  for (const v of data || []) if (v.turmas && v.turmas.ano_letivo === ANO && !v.turmas.dono_id && (!escola || v.turmas.escola_id === escola)) m[v.turmas.id] = v.turmas
  return Object.values(m).sort((a, b) => a.nome.localeCompare(b.nome))
}

// Registro rápido pelo celular: turma › aluno(s) ou turma toda › ação
export function RegistroRapido() {
  const { perfil } = useSessao()
  const autonomo = modoDe(perfil) === 'autonomo'
  const [turmas, setTurmas] = useState([])
  const [turma, setTurma] = useState(null)
  const [alunos, setAlunos] = useState([])
  const [sel, setSel] = useState([])
  const [desc, setDesc] = useState('')
  const [feito, setFeito] = useState(null)
  const [msg, setMsg] = useState('')
  const [etapa, setEtapa] = useState('quem')
  const [varios, setVarios] = useState(false)
  const [busca, setBusca] = useState('')
  useEffect(() => { minhasTurmas(perfil).then((t) => { setTurmas(t); if (t?.length === 1) setTurma(t[0]) }) }, [])
  useEffect(() => { if (turma) supabase.from('alunos').select('id,nome,numero').eq('turma_id', turma.id).eq('ativo', true).order('numero', { nullsFirst: false }).order('nome').then(({ data }) => setAlunos(data || [])); setSel([]); setEtapa('quem'); setBusca('') }, [turma])
  const todaTurma = sel.includes('turma')
  const soAlunos = sel.filter((x) => x !== 'turma')
  // 1 toque: escolhe e já abre a conduta; com "Marcar mais de um", marca vários (alunos e turma juntos) e depois Continuar
  const marcar = (id) => {
    if (!varios) { setSel([id]); setEtapa('conduta'); setMsg(''); return }
    setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id])
  }
  const voltar = () => { setEtapa('quem'); setMsg('') }
  const nomeCurto = (id) => id === 'turma' ? 'Turma toda' : alunos.find((x) => x.id === id)?.nome.split(' ').slice(0, 2).join(' ')
  const filtrados = alunos.filter((a) => !busca.trim() || (a.numero + ' ' + a.nome).toLowerCase().includes(busca.trim().toLowerCase()))

  async function registrar(a) {
    if (!sel.length) return setMsg('Toque no aluno ou em "Turma toda" primeiro.')
    if (a.aluno && !soAlunos.length) return setMsg('Ocorrência é sempre de um aluno. Volte e escolha o(s) aluno(s).')
    if (a.turma && !todaTurma) return setMsg('Ação de conscientização vale para a turma toda. Volte e marque "Turma toda".')
    if (a.turma && desc.trim().length < 10) return setMsg('Descreva a ação de conscientização no campo Motivo (projeto, campanha, roda de conversa...).')
    if (a.categoria && !window.confirm(`Registrar ${DISCRIM[a.categoria]} (−15 do aluno e da turma)? ${autonomo ? 'O registro fica só com você: comunique também a escola.' : 'O pedagogo e a direção serão avisados.'}`)) return
    // ocorrência e discriminação: só os alunos; conscientização: só a turma; demais: turma e alunos marcados
    const alvo = a.aluno ? soAlunos : a.turma ? [null] : sel.map((x) => (x === 'turma' ? null : x))
    const linhas = alvo.map((aluno_id) => ({ turma_id: turma.id, aluno_id, tipo: a.tipo, conduta: a.conduta || null, gravidade: a.gravidade || null, categoria: a.categoria || null, pontos: a.pontos, descricao: desc.trim() || null }))
    const { data, error } = await supabase.from('registros_conduta').insert(linhas).select('id')
    if (error) return setMsg('Erro: ' + error.message)
    const nomes = alvo.map((id) => (id ? alunos.find((x) => x.id === id)?.nome.split(' ')[0] : 'Turma ' + turma.nome)).join(', ')
    setFeito({ ids: data.map((x) => x.id), texto: `${a.rot} · ${nomes}` }); setMsg(''); setSel([]); setDesc(''); setEtapa('quem')
    if (navigator.vibrate) navigator.vibrate(80)
  }
  async function desfazer() { const { error } = await supabase.from('registros_conduta').delete().in('id', feito.ids); setMsg(error ? 'Erro: ' + error.message : 'Registro desfeito.'); setFeito(null) }

  return (
    <section className="registro-rapido">
      <h2>⚡ Registro rápido</h2>
      {!turma ? <>
        <p className="dica">1. Escolha a turma.</p>
        <div className="rr-grade">{turmas.map((t) => <button key={t.id} onClick={() => setTurma(t)}>{t.nome}</button>)}</div>
        {!turmas.length && <SemTurma />}
      </> : <>
        <div className="linha"><button className="link" onClick={() => setTurma(null)}>‹ Trocar turma</button><b>Turma {turma.nome}</b></div>
        {etapa === 'quem' ? <>
          <p className="dica">2. Escolha a turma toda ou o aluno. Para aplicar a mesma conduta a vários (alunos e turma juntos), use "Marcar mais de um".</p>
          <input className="rr-desc" type="search" placeholder="🔍 Buscar aluno pelo nome ou número" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <div className="linha"><button className={varios ? '' : 'link'} onClick={() => { setVarios(!varios); setSel([]) }}>{varios ? '☑ Marcando mais de um' : '☐ Marcar mais de um'}</button>
            {varios && <button disabled={!sel.length} onClick={() => setEtapa('conduta')}>Continuar ({sel.length}) ›</button>}</div>
          <div className="rr-grade alunos">
            {!busca.trim() && <button className={'rr-turma' + (todaTurma ? ' marcado' : '')} onClick={() => marcar('turma')}>👥 Turma toda</button>}
            {filtrados.map((a) => <button key={a.id} className={sel.includes(a.id) ? 'marcado' : ''} onClick={() => marcar(a.id)}>{a.numero ? a.numero + '. ' : ''}{a.nome.split(' ').slice(0, 2).join(' ')}</button>)}
          </div>
          {!filtrados.length && <p className="dica">Nenhum aluno encontrado.</p>}
        </> : <>
          <div className="linha"><button onClick={voltar}>‹ Voltar e escolher outro</button><span>Para: <b>{sel.map(nomeCurto).join(', ')}</b></span></div>
          <p className="dica">3. Toque na ação: o registro é salvo na hora.</p>
          <input className="rr-desc" placeholder="Motivo (opcional; recomendado em ocorrência)" value={desc} onChange={(e) => setDesc(e.target.value)} />
          {[['positivo', 'Condutas positivas'], ['negativo', 'Condutas negativas'], ['ocorrencia', 'Ocorrências (só aluno)']].map(([t, nome]) => <div key={t}><p className="dica"><b>{nome}</b></p>
            <div className="rr-acoes rr-condutas">{ACOES.filter((a) => a.tipo === t).map((a, i) => <button key={i} className={'rr-' + a.cls} onClick={() => registrar(a)}>{a.rot}</button>)}</div></div>)}
          <p className="dica">Os pontos de cada conduta são definidos automaticamente pelo sistema.</p>
          <p className="dica"><b>Combate à discriminação</b> ({autonomo ? 'só aluno' : 'só aluno; avisa pedagogo e direção'}):</p>
          <div className="rr-acoes rr-disc">{ACOES_DISC.map((a, i) => <button key={i} className="rr-roxo" onClick={() => registrar(a)}>{a.rot}</button>)}</div>
          <div className="rr-acoes rr-um"><button className="rr-verde" onClick={() => registrar(ACAO_CONSC)}>{ACAO_CONSC.rot}</button></div>
          <p className="dica">{autonomo ? 'O registro fica só com você: comunique cada caso à escola.' : 'Cada caso de discriminação já é encaminhado à orientação escolar no registro.'} Ações de conscientização (Lei 10.639/2003) somam +5 para a turma, com descrição.</p>
        </>}
        {feito && <p className="aviso">✓ Registrado: {feito.texto} <button className="link" onClick={desfazer}>Desfazer</button></p>}
        {msg && <p className="aviso">{msg}</p>}
        <p className="dica">{autonomo ? 'Os registros ficam só com você; a DUCAI não avisa a escola.' : 'Ocorrências grave, gravíssima e de discriminação avisam o pedagogo.'} Você pode desfazer um registro seu em até 24 horas.</p>
      </>}
    </section>
  )
}

// Programa Nota 10: ranking por turma, destaques, fechamento trimestral e anual
export default function Nota10() {
  const { perfil } = useSessao()
  const { recarregar } = usePendencias() || {}
  const autonomo = modoDe(perfil) === 'autonomo' // turmas próprias: sem fechamento, padrinho nem ciência do pedagogo
  const gestor = !autonomo && (perfil.papel === 'admin' || perfil.papel === 'pedagogo')
  const escola = escolaDoContexto(perfil)
  const [tri, setTri] = useState(autonomo ? 0 : 1)
  const [dados, setDados] = useState(null)
  const [fech, setFech] = useState({})
  const [anterior, setAnterior] = useState(null)
  const [turmaSel, setTurmaSel] = useState('')
  const [ocorr, setOcorr] = useState([])
  const [msg, setMsg] = useState('')
  const [pad, setPad] = useState({})
  const [pessoas, setPessoas] = useState([])
  const [devs, setDevs] = useState([])
  const [dev, setDev] = useState({ aluno: '', texto: '' })

  async function carregarPad() {
    const { data } = await supabase.from('turmas').select('id,padrinho_id').eq('escola_id', escola).is('dono_id', null).eq('ano_letivo', ANO)
    setPad(Object.fromEntries((data || []).map((t) => [t.id, t.padrinho_id])))
    const { data: p } = await supabase.from('perfis').select('id,nome').eq('escola_id', escola).in('papel', ['professor', 'pedagogo']).order('nome')
    setPessoas(p || [])
  }
  async function definirPadrinho(turma, id) { const { error } = await supabase.rpc('definir_padrinho', { p_turma: turma, p_padrinho: id || null }); setMsg(error ? 'Erro: ' + error.message : 'Padrinho definido.'); carregarPad() }
  async function carregarDevs(t) { if (!t) return setDevs([]); const { data } = await supabase.from('devolutivas').select('id,texto,criado_em,aluno_id,autor_id,alunos(nome),perfis!autor_id(nome)').eq('turma_id', t).order('criado_em', { ascending: false }).limit(50); setDevs(data || []) }
  async function enviarDev(e) { e.preventDefault(); const { error } = await supabase.from('devolutivas').insert({ turma_id: turmaSel, aluno_id: dev.aluno || null, texto: dev.texto.trim() }); if (error) return setMsg('Erro: ' + error.message); setDev({ aluno: '', texto: '' }); carregarDevs(turmaSel) }
  useEffect(() => { carregarDevs(turmaSel) }, [turmaSel])
  const nomePessoa = (id) => pessoas.find((p) => p.id === id)?.nome

  async function carregarFech() { const { data } = await supabase.from('nota10_fechamentos').select('trimestre,resultado,fechado_em,automatico').eq('escola_id', escola).eq('ano', ANO); setFech(Object.fromEntries((data || []).map((f) => [f.trimestre, f]))) }
  async function carregarOcorr() { if (!gestor) return; const { data } = await supabase.from('registros_conduta').select('id,tipo,gravidade,categoria,encaminhamento,pontos,descricao,data,alunos(nome),turmas(nome,escola_id),perfis!registrado_por(nome)').or('tipo.eq.discriminacao,gravidade.in.(grave,gravissima)').is('ciente_em', null).order('data'); setOcorr((data || []).filter((o) => o.turmas?.escola_id === escola)) }
  // Fechamento automático (pedido do usuário, 21/12/2026): trimestres vencidos fecham sozinhos ao abrir a tela
  useEffect(() => { if (escola && !autonomo) { supabase.rpc('nota10_fechar_auto', { p_escola: escola, p_ano: ANO }).then(() => carregarFech()); carregarOcorr(); carregarPad() } }, [escola])
  useEffect(() => {
    if (!autonomo) return
    let vale = true
    const minhas = (t) => supabase.rpc('nota10_minhas', { p_ano: ANO, p_tri: t, p_escola: escola })
    setDados(null); setAnterior(null)
    minhas(tri).then(({ data, error }) => vale && setDados(error ? { erro: error.message } : data))
    if (tri > 1) minhas(tri - 1).then(({ data }) => vale && setAnterior(data))
    return () => { vale = false }
  }, [tri, escola, autonomo])
  useEffect(() => {
    if (autonomo || !escola) return
    setDados(null); setAnterior(null)
    if (tri === 0) { setDados(fech[0]?.resultado || null); return }
    if (fech[tri]) setDados(fech[tri].resultado); else supabase.rpc('nota10', { p_escola: escola, p_ano: ANO, p_tri: tri }).then(({ data, error }) => setDados(error ? { erro: error.message } : data))
    if (tri > 1) (fech[tri - 1] ? Promise.resolve({ data: fech[tri - 1].resultado }) : supabase.rpc('nota10', { p_escola: escola, p_ano: ANO, p_tri: tri - 1 })).then(({ data }) => setAnterior(data))
  }, [tri, escola, fech])

  async function ciente(o) { const { error } = await supabase.from('registros_conduta').update({ ciente_em: new Date().toISOString(), ciente_por: perfil.id }).eq('id', o.id); if (!error) { carregarOcorr(); recarregar?.() } }

  const alunos = dados?.alunos || []; const turmas = dados?.turmas || []
  const comNota = alunos.filter((a) => a.nota != null)
  const nomeTurma = Object.fromEntries(turmas.map((t) => [t.id, t.nome]))
  const topEscola = comNota[0]
  const topTurmas = turmas.map((t) => ({ t, a: comNota.find((a) => a.turma_id === t.id) })).filter((x) => x.a)
  const turma10 = turmas.find((t) => t.nota != null)
  const evolDiag = turmas.filter((t) => t.evolucao != null).map((t) => ({ ...t, d: +t.evolucao })).sort((a, b) => b.d - a.d || (b.melhoraram || 0) - (a.melhoraram || 0))
  const evolTri = useMemo(() => !anterior ? [] : turmas.filter((t) => t.nota != null).map((t) => { const p = anterior.turmas?.find((x) => x.id === t.id); return p?.nota != null ? { ...t, d: +(t.nota - p.nota).toFixed(1), antes: p.nota } : null }).filter(Boolean).sort((a, b) => b.d - a.d), [anterior, dados])
  const lista = turmaSel ? alunos.filter((a) => a.turma_id === turmaSel) : []
  const fechado = fech[tri]

  if (!escola && !autonomo) return <section><h2>Programa Nota 10</h2><p className="dica">Selecione uma escola em TROCAR VÍNCULO.</p></section>
  return (
    <section className="nota10">
      <h2>🏆 Programa Nota 10 · {ANO}</h2>
      <p className="dica">Nota de cada aluno = 60% aprendizagem (pontos das provas do sistema) + 40% comportamento (começa em 80; positivos somam, negativos e ocorrências descontam; 30 dias sem registro negativo devolvem 50% do que foi perdido). Nota da turma = 60% média de aprendizagem + 40% comportamento da turma (registros da turma e ocorrências dos alunos). Índice de Evolução = média, entre os alunos que fizeram as duas, de (% na última prova do trimestre − % na diagnóstica); empate: maior % de alunos que melhoraram.</p>
      <div className="linha abas">
        {[1, 2, 3].map((t) => <button key={t} className={tri === t ? '' : 'link'} onClick={() => setTri(t)}>{t}º trimestre {fech[t] ? '🔒' : ''}</button>)}
        <button className={tri === 0 ? '' : 'link'} onClick={() => setTri(0)}>{autonomo ? 'Ano todo' : 'Anual'} {fech[0] ? '🔒' : ''}</button>
        <Link className="botao" to="/registro">⚡ Registro rápido</Link>
      </div>
      <div className="linha">
        <span className={'selo ' + (fechado || autonomo ? 'ok' : 'alerta')}>{autonomo ? 'Só você vê este ranking. Ele muda a cada prova corrigida e a cada registro.' : fechado ? `Fechado ${fechado.automatico ? 'automaticamente ' : ''}em ${new Date(fechado.fechado_em).toLocaleString('pt-BR')}` : tri === 0 ? 'Prévia: o anual fecha sozinho depois do 3º trimestre' : 'Prévia: fecha sozinho depois do fim do trimestre (+ dias de encerramento)'}</span>
        {dados && !dados.erro && <button className="link" onClick={() => window.print()}>🖨 Imprimir quadro de destaques</button>}
      </div>
      {autonomo && tri !== 0 && dados?.sem_calendario > 0 && <p className="aviso">A escola de {dados.sem_calendario === 1 ? '1 turma sua' : dados.sem_calendario + ' turmas suas'} não tem calendário de trimestres na DUCAI. Para essas turmas, use "Ano todo".</p>}
      {!autonomo && tri === 0 && <p className="dica">O anual usa os pesos 30/30/40 dos três trimestres fechados (os mesmos do Regimento Comum).</p>}
      {msg && <p className="aviso">{msg}</p>}
      {dados?.erro && <p className="aviso">Erro: {dados.erro}</p>}
      {!dados && (autonomo || tri !== 0) && <p>Calculando...</p>}
      {!autonomo && tri === 0 && !dados && <p className="dica">Feche os três trimestres e depois clique em "Fechar Nota 10 anual".</p>}

      {dados && !dados.erro && <>
        <div className="destaques">
          <div className="cartao dest"><small>🏆 Turma Nota 10</small><b>{turma10 ? turma10.nome : '—'}</b>{turma10 && <span>{turma10.nota} pontos</span>}</div>
          <div className="cartao dest"><small>⭐ Aluno Nota 10 {autonomo ? 'das minhas turmas' : 'da escola'}</small><b>{topEscola ? topEscola.nome : '—'}</b>{topEscola && <span>{nomeTurma[topEscola.turma_id] || ''} · {topEscola.nota} pontos</span>}</div>
          {(autonomo || tri !== 0) && <div className="cartao dest"><small>📈 Turma que mais evoluiu (diagnóstica → última prova)</small><b>{evolDiag[0] ? evolDiag[0].nome : '—'}</b>{evolDiag[0] && <span>{evolDiag[0].d >= 0 ? '+' : ''}{evolDiag[0].d} p.p. · {evolDiag[0].melhoraram}% dos alunos melhoraram</span>}</div>}
          {tri > 1 && <div className="cartao dest"><small>📈 Turma que mais evoluiu desde o {tri - 1}º trimestre</small><b>{evolTri[0] ? evolTri[0].nome : '—'}</b>{evolTri[0] && <span>{evolTri[0].d >= 0 ? '+' : ''}{evolTri[0].d} pontos</span>}</div>}
        </div>

        <h3>⭐ Aluno Nota 10 de cada turma</h3>
        <div className="destaques">{topTurmas.map(({ t, a }) => <div key={t.id} className="cartao dest mini"><small>{t.nome}</small><b>{a.nome}</b><span>{a.nota} pontos</span></div>)}</div>
        {!topTurmas.length && <p className="dica">Ainda não há provas corrigidas neste período.</p>}

        <div className="nao-imprimir">
          <h3>Ranking das turmas</h3>
          <table><thead><tr><th>#</th><th>Turma</th>{!autonomo && <th>Padrinho</th>}<th>Nota</th><th>Aprendizagem</th><th>Comportamento</th><th>Diagnóstica → última</th><th>Índice de Evolução</th>{tri > 1 && <th>Variação desde o {tri - 1}º tri</th>}</tr></thead>
            <tbody>{turmas.map((t, i) => { const ev = evolTri.find((x) => x.id === t.id); return <tr key={t.id}><td>{t.nota != null ? i + 1 : '—'}</td><td><button className="link" onClick={() => setTurmaSel(t.id)}>{t.nome}</button></td>{!autonomo && <td>{gestor ? <select value={pad[t.id] || ''} onChange={(e) => definirPadrinho(t.id, e.target.value)}><option value="">Sem padrinho</option>{pessoas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select> : pad[t.id] ? (pad[t.id] === perfil.id ? 'Você' : nomePessoa(pad[t.id]) || 'Definido') : '—'}</td>}<td><b>{t.nota ?? '—'}</b></td><td>{t.aprendizagem ?? '—'}</td><td>{t.comportamento ?? '—'}</td><td>{t.diagnostica != null && t.ultima != null ? `${t.diagnostica}% → ${t.ultima}%` : '—'}</td><td>{t.evolucao != null ? `${t.evolucao >= 0 ? '+' : ''}${t.evolucao} p.p. (${t.melhoraram}% melhoraram, ${t.comparados} alunos)` : '—'}</td>{tri > 1 && <td>{ev ? `${ev.d >= 0 ? '+' : ''}${ev.d}` : '—'}</td>}</tr> })}</tbody></table>

          <h3>Ranking dentro da turma</h3>
          <select value={turmaSel} onChange={(e) => setTurmaSel(e.target.value)}><option value="">Escolha a turma</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select>
          {turmaSel && <table><thead><tr><th>#</th><th>Aluno</th><th>Nota</th>{autonomo || tri !== 0 ? <><th>Aprendizagem</th><th>Comportamento</th><th>Positivos</th><th>Perdas</th><th>Recuperado</th></> : <><th>1º</th><th>2º</th><th>3º</th></>}</tr></thead>
            <tbody>{lista.map((a, i) => <tr key={a.id}><td>{a.nota != null ? i + 1 : '—'}</td><td><NomeAluno id={a.id} nome={a.nome} /></td><td><b>{a.nota ?? '—'}</b></td>
              {autonomo || tri !== 0 ? <><td>{a.aprendizagem ?? '—'}</td><td>{a.comportamento}</td><td>{a.positivos}</td><td>{a.perdas}</td><td>{a.recuperado}</td></> : [1, 2, 3].map((k) => <td key={k}>{a.por_trimestre?.[k] ?? '—'}</td>)}</tr>)}</tbody></table>}
          {turmaSel && <div className="cartao">
            <h3>💬 {autonomo ? 'Devolutivas' : 'Devolutivas do padrinho e dos professores'} · {nomeTurma[turmaSel]}</h3>
            <p className="dica">{autonomo ? 'Anote elogios, incentivos e combinados com os alunos. Só você vê.' : 'O padrinho acompanha a turma, motiva e dá devolutivas aos alunos. As devolutivas ficam visíveis para quem atua na turma.'}</p>
            <form className="linha" onSubmit={enviarDev}>
              <select value={dev.aluno} onChange={(e) => setDev({ ...dev, aluno: e.target.value })}><option value="">Para a turma toda</option>{lista.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
              <input style={{ flex: 1, minWidth: 220 }} placeholder="Devolutiva (elogio, incentivo, combinado, orientação...)" value={dev.texto} onChange={(e) => setDev({ ...dev, texto: e.target.value })} required />
              <button>Registrar</button>
            </form>
            {devs.map((d) => <p key={d.id} className="dica">{new Date(d.criado_em).toLocaleDateString('pt-BR')} · <b>{d.alunos?.nome || 'Turma toda'}</b>: {d.texto} <small>({d.perfis?.nome || ''})</small></p>)}
            {!devs.length && <p className="dica">Nenhuma devolutiva ainda.</p>}
          </div>}
          <p className="dica">A posição de cada aluno é visível só para {autonomo ? 'você' : 'professores e pedagogos da escola'} (ECA, arts. 17 e 18; LGPD, art. 14). Para divulgar, use o quadro de destaques, que mostra só os destaques positivos.</p>
        </div>
      </>}

      {gestor && <div className="cartao nao-imprimir">
        <h3>Ocorrências graves, gravíssimas e de discriminação para ciência ({ocorr.length})</h3>
        {ocorr.map((o) => <div key={o.id} className="linha"><span className={'selo ' + (o.gravidade === 'grave' ? 'medio' : 'alerta')}>{o.categoria ? DISCRIM[o.categoria] : GRAV[o.gravidade]} ({o.pontos})</span>{new Date(o.data + 'T12:00').toLocaleDateString('pt-BR')} · {o.turmas?.nome} · <b>{o.alunos?.nome}</b> · {o.descricao || 'sem motivo informado'} · por {o.perfis?.nome}{o.encaminhamento ? <small> · {o.encaminhamento}</small> : null}<button className="link" onClick={() => ciente(o)}>✓ Ciente</button></div>)}
        {!ocorr.length && <p className="dica">Nenhuma ocorrência aguardando ciência.</p>}
      </div>}
      {!autonomo && <p className="nao-imprimir"><Link className="botao" to="/agenda">📅 Agenda da turma (imprimir para a sala)</Link></p>}
      {gestor && <p className="nao-imprimir"><Link className="botao" to="/relatorio-ocorrencias">📋 Relatório semanal de ocorrências (orientação escolar)</Link></p>}
      {gestor && escola && <MonitorDiscriminacao escola={escola} />}
      {gestor && escola && <QrRanking escola={escola} />}
    </section>
  )
}

// Monitoramento de Combate à Discriminação (só pedagogo, direção e admin; dados agregados)
function MonitorDiscriminacao({ escola }) {
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  useEffect(() => { supabase.rpc('monitor_discriminacao', { p_escola: escola, p_ano: ANO }).then(({ data, error }) => error ? setErro(error.message) : setD(data)) }, [escola])
  const barras = (obj, rot = (k) => k) => { const e = Object.entries(obj || {}); const max = Math.max(1, ...e.map(([, n]) => n)); return e.length ? e.map(([k, n]) => <div key={k} className="md-barra"><span>{rot(k)}</span><i style={{ width: (n / max) * 100 + '%' }} /><b>{n}</b></div>) : <p className="dica">Sem registros.</p> }
  const tri = d?.por_trimestre || {}
  const tend = [1, 2, 3].map((t) => tri[t] || 0)
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
  return (
    <div className="cartao nao-imprimir monitor-disc">
      <h3>🛡 Monitoramento de Combate à Discriminação ({ANO})</h3>
      <p className="dica">Indicador separado do ranking: o objetivo é ver os casos diminuírem. Cada registro (bullying, racismo, discriminação, LGBTfobia ou outra) vale −15 para o aluno e para a turma. Acesso restrito ao pedagogo e à direção (LGPD, art. 14). O registro não substitui as providências legais (ECA; Lei 13.185/2015; Lei 7.716/1989).</p>
      {erro && <p className="aviso">Erro: {erro}</p>}
      {d && <>
        <p><b>{d.total}</b> caso(s) no ano · <b>{d.encaminhados}</b> encaminhado(s) à orientação escolar · <b>{d.acoes}</b> ação(ões) de conscientização. Tendência por trimestre: {tend.map((n, i) => <span key={i}>{i ? ' → ' : ''}{i + 1}º: <b>{n}</b>{i && n < tend[i - 1] ? ' ▼' : i && n > tend[i - 1] ? ' ▲' : ''}</span>)}</p>
        <div className="md-grade">
          <div><h4>Por tipo</h4>{barras(d.por_tipo, (k) => DISCRIM[k] || k)}</div>
          <div><h4>Por turma</h4>{barras(d.por_turma)}</div>
          <div><h4>Por mês</h4>{barras(d.por_mes, (k) => MES[+k - 1])}</div>
          <div><h4>Ações de conscientização por turma</h4>{barras(d.acoes_por_turma)}</div>
        </div>
      </>}
    </div>
  )
}

