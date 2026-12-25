import CompartilharNaRede from '../components/Compartilhar'
import { ANO_LETIVO, rotuloAno } from '../lib/ano'
import SemTurma from '../components/SemTurma'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { trimestresDaRede } from '../lib/turnos'
import { redeDoContexto, modoDe } from '../lib/modo'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave, rotulo } from '../lib/opcoes'
import { anoDaTurma, carregarBncc } from '../lib/bncc'
import { METODOLOGIAS } from '../lib/modelo'
import Habilidades from '../components/Habilidades'
import Seletor from '../components/Seletor'
import Aplicacao from '../components/Aplicacao'
import { QuadroDestaques, destaquesValidos, destaquesDasAulas } from '../lib/destaques'
import Erer from '../components/Erer'
import QuadroSemana, { linhasDoQuadro } from '../components/QuadroSemana'
import BlocoNivelamento from '../components/BlocoNivelamento'
import { StatusSalvo } from '../lib/autosalvar'
import { perguntar } from '../lib/perguntar'

const VAZIO = { erer: [], nivelamento: [], quadro: [], aulas: [], destaques: [], habilidades: [], conteudos: '', atividades: '', recursos: '', avaliacao: '', aulas_previstas: '', observacao_pedagogo: '', status: 'rascunho' }
// O que o professor preenche: só isto dispara o salvamento automático
const CAMPOS = ['erer', 'nivelamento', 'quadro', 'aulas', 'destaques', 'habilidades', 'conteudos', 'atividades', 'recursos', 'avaliacao', 'aulas_previstas']
const snap = (p) => JSON.stringify(CAMPOS.map((k) => p?.[k] ?? null))
const iso = (d) => d.toISOString().slice(0, 10)
const segunda = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d) }
const fmt = (s) => s.split('-').reverse().join('/')
const sexta = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + 4); return iso(d) }

export default function PlanoSemanal() {
  const { perfil } = useSessao()
  const { gestor, opcoes } = useOpcoes(perfil)
  const [sel, setSel] = useState('')
  const [semana, setSemana] = useState(segunda(iso(new Date())))
  const [trimestres, setTrimestres] = useState([])
  const [semanas, setSemanas] = useState([])
  const [plano, setPlano] = useState(null)
  const [doTrimestre, setDoTrimestre] = useState(null)
  const [msg, setMsg] = useState('')
  const [bncc, setBncc] = useState([])
  const [dadas, setDadas] = useState(null)
  const [hist, setHist] = useState([])
  const [extras, setExtras] = useState([])
  const [anoSel, setAnoSel] = useState(null)
  const [horario, setHorario] = useState([])
  const [eventos, setEventos] = useState([])
  const [origem, setOrigem] = useState('')
  const atual = opcoes?.find((o) => chave(o) === sel)
  // Salvamento automático: fila única (um salvamento por vez) e versão já gravada, para só salvar o que mudou
  const contexto = sel + '|' + semana
  const contextoRef = useRef(contexto)
  contextoRef.current = contexto
  const salvoRef = useRef('')
  const pendente = useRef(null)
  const fila = useRef(Promise.resolve())
  const idsNovos = useRef({})
  const [auto, setAuto] = useState({ estado: '', erro: '' })
  const receber = (p) => { salvoRef.current = snap(p); setPlano({ ...p, contexto }) }
  // Grava já o que estiver pendente e espera a fila terminar
  const gravarPendente = () => { const f = pendente.current; pendente.current = null; if (f) f(); return fila.current }
  const tri = trimestres.find((t) => semana >= segunda(t.inicio) && semana <= t.fim)

  useEffect(() => { trimestresDaRede(perfil).then(({ data }) => { const t = data || []; setTrimestres(t); const h = iso(new Date()); if (t.length && h < t[0].inicio) setSemana(segunda(t[0].inicio)) }); const r = redeDoContexto(perfil); if (r) supabase.from('calendario_eventos').select('inicio,fim,tipo').eq('rede_id', r).in('tipo', ['feriado', 'recesso', 'ferias', 'planejamento', 'conselho', 'recuperacao', 'reuniao']).then(({ data }) => setEventos(data || [])) }, [])
  useEffect(() => {
    if (!atual) return
    supabase.from('planos_semanais').select('id,semana_inicio,status,cumprido_em').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id).order('semana_inicio')
      .then(({ data }) => setSemanas(data || []))
  }, [sel, plano?.id, plano?.status, plano?.cumprido_em])
  useEffect(() => {
    const gravado = gravarPendente()
    if (!atual) { setPlano(null); return }
    setMsg(''); setOrigem(''); setAuto({ estado: '', erro: '' })
    let vivo = true
    // Espera o salvamento em andamento antes de ler, para não abrir uma versão antiga
    gravado.then(() => supabase.from('planos_semanais').select('*').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id).eq('semana_inicio', semana).maybeSingle())
      .then(({ data }) => { if (vivo) receber(data || { ...VAZIO, novo: true }) })
    if (tri) supabase.from('planos_trimestrais').select('id,habilidades,status,avaliacoes,erer').contains('turmas_ids', [atual.turma.id]).eq('componente_id', atual.comp.id).eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri.numero).maybeSingle()
      .then(({ data }) => setDoTrimestre(data))
    else setDoTrimestre(null)
    return () => { vivo = false }
  }, [sel, semana, tri?.numero])

  useEffect(() => {
    if (!atual) return
    carregarBncc(atual.comp.codigo).then((b) => setBncc(b || [])); setExtras([]); setAnoSel(anoDaTurma(atual.turma))
    const ids = (opcoes || []).filter((o) => o.comp.id === atual.comp.id).map((o) => o.turma.id)
    supabase.from('horarios').select('turma_id,dia,aula').in('turma_id', ids).eq('componente_id', atual.comp.id).then(({ data }) => setHorario(data || []))
  }, [sel])
  // Aulas da semana a partir do horário da turma: um item por dia, com o número de aulas do componente naquele dia
  const slots = (turmaId) => {
    const dias = {}; horario.filter((h) => h.turma_id === turmaId).forEach((h) => { dias[h.dia] = (dias[h.dia] || 0) + 1 })
    // Dias sem aula pelo calendário da rede (feriado, recesso, férias, planejamento, conselho, recuperação, reunião) e fora do trimestre ficam de fora
    return Object.entries(dias).sort(([a], [b]) => a - b).map(([d, n]) => { const x = new Date(semana + 'T12:00:00'); x.setDate(x.getDate() + Number(d) - 1); return { data: iso(x), n } })
      .filter((x) => !eventos.some((e) => x.data >= e.inicio && x.data <= e.fim) && (!tri || (x.data >= tri.inicio && x.data <= tri.fim)))
  }
  // Aula marcada como Avaliação (puxa do plano de ensino) ou Avaliação paralela: gera destaque na Agenda
  const avsPlano = (doTrimestre?.avaliacoes || []).filter((v) => v.nome || v.tipo)
  const rotAv = (v) => [v.tipo, v.nome].filter(Boolean).join(': ') + (v.pontos ? ` (${v.pontos} pts)` : '') + (v.data ? ` · prevista ${v.data.split('-').reverse().join('/')}` : '')
  const marcarAula = (i, marca, idx) => {
    const a = plano.aulas[i]
    let j = idx !== undefined ? (idx === '' ? null : Number(idx)) : null
    if (marca && idx === undefined) { const k = marca === 'avaliacao' ? avsPlano.findIndex((v) => v.data === a.data) : -1; j = k >= 0 ? k : avsPlano.length === 1 ? 0 : null }
    const v = j !== null ? avsPlano[j] : null
    const texto = marca === 'avaliacao' ? (v ? rotAv(v).replace(/ · prevista.*/, '') : '') : marca ? 'Paralela' + (v ? ' de: ' + (v.nome || v.tipo) : '') : ''
    // marca_nome liga a aula à avaliação do diário (mesmo nome): usada no aviso de paralela não aplicada
    const aulas = plano.aulas.map((x, k) => (k === i ? { ...x, marca: marca || null, marca_idx: j, marca_texto: texto, marca_nome: v ? (v.nome || v.tipo || '').trim() : null, avaliacao: marca ? texto || x.avaliacao : x.avaliacao } : x))
    setPlano({ ...plano, aulas, destaques: destaquesDasAulas(plano.destaques, aulas) })
  }
  const aulasDoHorario = () => slots(atual.turma.id).map((x, i) => ({ habilidades: [], conteudo: '', metodologia: '', avaliacao: '', ...(plano.aulas || [])[i], data: x.data, n: x.n }))
  const puxarHorario = () => {
    if (!slots(atual.turma.id).length) return setMsg('Erro: esta turma ainda não tem horário cadastrado para este componente (Escola › Horário das turmas).')
    setPlano({ ...plano, aulas: aulasDoHorario() })
  }
  // Aulas do horário em plano novo: preenchimento da tela, não conta como alteração do professor (não cria rascunho sozinho)
  useEffect(() => {
    if (!plano?.novo || plano.contexto !== contexto || (plano.aulas || []).length || !atual || !slots(atual.turma.id).length) return
    const novo = { ...plano, aulas: aulasDoHorario() }
    if (snap(plano) === salvoRef.current) salvoRef.current = snap(novo)
    setPlano(novo)
  }, [plano?.novo, plano?.contexto, horario, semana])
  useEffect(() => {
    if (!atual) return
    supabase.from('diario_aulas').select('aulas').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id).gte('data', semana).lte('data', sexta(semana))
      .then(({ data }) => setDadas((data || []).reduce((t, x) => t + x.aulas, 0)))
    if (plano?.id) supabase.from('planos_semanais_historico').select('acao,observacao,em,perfis(nome)').eq('plano_id', plano.id).order('em').then(({ data }) => setHist(data || []))
    else setHist([])
  }, [sel, semana, plano?.id, plano?.atualizado_em])
  const descritor = (c) => { const h = bncc.find((x) => x.c === c); return h?.d && h.d !== 'Não há.' ? h.d : '' }
  const mudaAula = (i, k, v) => setPlano({ ...plano, aulas: plano.aulas.map((a, j) => (j === i ? { ...a, [k]: v } : a)) })
  async function avaliarAula(i, situacao) {
    const motivo = situacao === 'nao_aplicada' ? await perguntar('Motivo de a aula não ter sido dada:') : null
    if (situacao === 'nao_aplicada' && !motivo) return
    await gravarPendente()
    const { error } = await supabase.rpc('avaliar_aula_plano', { p_plano: plano.id, p_idx: i, p_situacao: situacao, p_motivo: motivo })
    if (error) return setMsg('Erro: ' + error.message)
    const { data } = await supabase.from('planos_semanais').select('*').eq('id', plano.id).single()
    receber(data); setMsg(situacao === 'aplicada' ? 'Aula confirmada e lançada no diário (data, aulas e conteúdo). A chamada continua em Diário › Frequência.' : 'Aula registrada como não dada.')
  }
  const mesmas = (opcoes || []).filter((o) => atual && o.comp.id === atual.comp.id && o.turma.id !== atual.turma.id)
  const anos = [...new Set(mesmas.map((o) => anoDaTurma(o.turma)).filter(Boolean))].sort()
  const irmas = mesmas.filter((o) => anoDaTurma(o.turma) === anoSel)
  const admin = perfil.papel === 'admin'
  const livre = perfil.escolas?.modo === 'avulsa' || !!atual?.turma.dono_id
  const liberado = livre || doTrimestre?.status === 'aprovado'
  // Só abre um novo plano semanal depois de confirmado o da semana anterior
  const anterior = plano?.novo ? semanas.filter((s) => s.semana_inicio < semana).pop() : null
  // Uso autônomo: sem diário, frequência ou chamada (sem confirmação de plano cumprido)
  const autonomo = modoDe(perfil) === 'autonomo'
  const bloqueado = !autonomo && !!anterior && !anterior.cumprido_em
  const podeEditar = plano && !bloqueado && (admin || (!gestor && liberado && (plano.novo || plano.professor_id === perfil.id)))
  const hojeIso = iso(new Date())
  const seteDias = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + 7); return iso(d) }
  const podeConfirmar = !autonomo && plano && !plano.novo && !plano.cumprido_em && seteDias(semana) <= hojeIso && (admin || gestor || plano.professor_id === perfil.id)
  async function confirmar() {
    if (!confirm('Confirmar que o plano desta semana foi cumprido? O conteúdo e as observações do quadro vão para o diário nas aulas previstas.')) return
    await gravarPendente()
    const { data: n, error } = await supabase.rpc('confirmar_plano_semanal', { p_plano: plano.id })
    if (error) return setMsg('Erro: ' + error.message)
    const { data } = await supabase.from('planos_semanais').select('*').eq('id', plano.id).single()
    receber(data); setMsg(`Plano confirmado como cumprido. ${n} aula(s) lançada(s) no diário. A chamada continua em Diário › Frequência.`)
  }
  const campo = (k, titulo, dica) => (
    <label className="campo">{titulo}
      <textarea rows={3} placeholder={dica} value={plano[k] || ''} disabled={!podeEditar} onChange={(e) => setPlano({ ...plano, [k]: e.target.value })} />
    </label>
  )

  // Reaproveitar um plano anterior da mesma turma e disciplina: datas vêm do horário desta semana; destaques, avaliações marcadas e confirmações não são copiados
  const anteriores = semanas.filter((s) => s.semana_inicio < semana).reverse().slice(0, 12)
  async function reaproveitar() {
    const id = origem || anteriores[0]?.id
    const cheio = plano.habilidades.length || (plano.quadro || []).some((q) => q.conteudo) || (plano.aulas || []).some((a) => a.conteudo)
    if (cheio && !confirm('Substituir o que já está preenchido nesta semana pelo plano escolhido?')) return
    const { data: a, error } = await supabase.from('planos_semanais').select('*').eq('id', id).single()
    if (error) return setMsg('Erro: ' + error.message)
    // Só entram habilidades previstas no plano deste trimestre
    const cabe = (c) => !doTrimestre?.habilidades?.length || doTrimestre.habilidades.includes(c)
    const habilidades = (a.habilidades || []).filter(cabe)
    const fora = (a.habilidades || []).length - habilidades.length
    const nivelamento = a.nivelamento || []
    const usadas = [...habilidades, ...nivelamento]
    const quadro = (a.quadro || []).filter((q) => usadas.includes(q.c)).map((q) => ({ c: q.c, metodologia: q.metodologia || '', conteudo: q.conteudo || '', observacao: '' }))
    const velhas = a.aulas || []
    const copia = (v) => ({ habilidades: (v?.habilidades || []).filter((c) => usadas.includes(c)), conteudo: v?.conteudo || '', metodologia: v?.metodologia || '', avaliacao: v?.marca ? '' : v?.avaliacao || '' })
    const dias = Math.round((new Date(semana) - new Date(a.semana_inicio)) / 864e5)
    const andar = (d) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + dias); return iso(x) }
    const doHorario = slots(atual.turma.id)
    const aulas = doHorario.length
      ? doHorario.map((x, i) => ({ ...copia(velhas[i] || velhas[velhas.length - 1]), data: x.data, n: x.n }))
      : velhas.filter((v) => v.data).map((v) => ({ ...copia(v), data: andar(v.data), n: v.n }))
    setPlano({ ...plano, habilidades, nivelamento, quadro, aulas, conteudos: a.conteudos || '', atividades: a.atividades || '', recursos: a.recursos || '', avaliacao: a.avaliacao || '', aulas_previstas: a.aulas_previstas ?? '' })
    setMsg(`Plano da semana de ${fmt(a.semana_inicio)} reaproveitado, com as datas desta semana. Confira e ajuste o que mudou.${fora ? ` ${fora} habilidade(s) que não estão no plano deste trimestre ficaram de fora.` : ''}`)
  }

  const ERRO_DESTAQUE = 'informe a data de cada avaliação, trabalho, atividade avaliativa ou recuperação paralela marcada nos destaques.'
  const montar = (status) => ({
    erer: plano.erer || [], nivelamento: plano.nivelamento || [], quadro: linhasDoQuadro([...plano.habilidades, ...(plano.nivelamento || [])], plano.quadro), destaques: destaquesDasAulas(plano.destaques, plano.aulas), aulas: (plano.aulas || []).filter((a) => a.data),
    habilidades: plano.habilidades, conteudos: plano.conteudos, atividades: plano.atividades, recursos: plano.recursos, avaliacao: plano.avaliacao,
    aulas_previstas: (plano.aulas || []).some((a) => a.data) ? plano.aulas.reduce((t, a) => t + (Number(a.n) || 0), 0) : plano.aulas_previstas ? Number(plano.aulas_previstas) : null, plano_trimestral_id: doTrimestre?.id || null, status, atualizado_em: new Date().toISOString(),
  })
  // Grava na fila; devolve a mensagem de erro ou ''. Turma e semana são as do momento da digitação, mesmo que a tela já tenha mudado
  function gravar(status) {
    const dados = montar(status), enviado = snap(plano), novo = plano.novo, id = plano.id
    fila.current = fila.current.then(async () => {
      const existente = novo ? idsNovos.current[contexto] : id
      // Com a internet lenta, a mesma versão pode entrar duas vezes na fila: a segunda não precisa ir ao banco
      if (existente && status === plano.status && contextoRef.current === contexto && salvoRef.current === enviado) return ''
      const r = existente
        ? await supabase.from('planos_semanais').update(dados).eq('id', existente).select().single()
        : await supabase.from('planos_semanais').insert({ ...dados, professor_id: perfil.id, turma_id: atual.turma.id, componente_id: atual.comp.id, semana_inicio: semana }).select().single()
      if (r.error) return r.error.message
      if (novo) idsNovos.current[contexto] = r.data.id
      if (contextoRef.current === contexto) {
        salvoRef.current = enviado
        const { id, professor_id, plano_trimestral_id, status, atualizado_em } = r.data
        // Só os dados do registro: o que foi digitado durante o salvamento continua na tela
        setPlano((p) => (p?.contexto === contexto ? { ...p, id, professor_id, plano_trimestral_id, status, atualizado_em, novo: false } : p))
      }
      return ''
    }).catch((e) => e.message)
    return fila.current
  }
  async function gravarAuto() {
    const mostrar = (estado, erro = '') => contextoRef.current === contexto && setAuto({ estado, erro })
    if (!destaquesValidos(plano.destaques)) return mostrar('erro', ERRO_DESTAQUE)
    mostrar('salvando')
    const erro = await gravar(plano.status)
    if (erro) mostrar('erro', erro); else if (!pendente.current) mostrar('salvo')
  }
  // Salva sozinho logo após a última alteração; ao trocar de turma, de semana ou de página, grava na hora o que faltava
  useEffect(() => {
    if (!plano || !podeEditar || plano.contexto !== contexto) return
    if (snap(plano) === salvoRef.current) { if (pendente.current) { pendente.current = null; setAuto({ estado: '', erro: '' }) } return }
    const f = gravarAuto
    pendente.current = f
    setAuto({ estado: 'pendente', erro: '' })
    const t = setTimeout(() => { if (pendente.current === f) gravarPendente() }, 1500)
    return () => clearTimeout(t)
  }, [plano])
  useEffect(() => () => { gravarPendente() }, [])
  useEffect(() => {
    const aviso = (e) => { if (pendente.current) { gravarPendente(); e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [])

  // Copia o plano para as outras turmas marcadas (substitui o que houver nelas): só por botão, nunca sozinho
  async function copiarParaTurmas(status) {
    const dados = montar(status)
    const limpo = { ...dados, aulas: dados.aulas.map(({ situacao, motivo, avaliado_por, avaliado_em, ...a }) => a), plano_trimestral_id: null }
    const daTurma = (t) => { const sl = slots(t); if (!sl.length) return limpo.aulas; return sl.map((x, i) => ({ ...(limpo.aulas[i] || limpo.aulas[limpo.aulas.length - 1] || {}), data: x.data, n: x.n })) }
    const e = await supabase.from('planos_semanais').upsert(extras.map((t) => { const au = daTurma(t); return { ...limpo, aulas: au, aulas_previstas: au.length ? au.reduce((s, a) => s + (Number(a.n) || 0), 0) : limpo.aulas_previstas, professor_id: perfil.id, turma_id: t, componente_id: atual.comp.id, semana_inicio: semana } }), { onConflict: 'turma_id,componente_id,semana_inicio' })
    return e.error ? ' Erro ao aplicar nas outras turmas: ' + e.error.message : ` Também aplicado em ${extras.length} turma(s).`
  }
  async function salvar(status) {
    if (!destaquesValidos(plano.destaques)) return setMsg('Erro: ' + ERRO_DESTAQUE)
    pendente.current = null
    const erro = await gravar(status)
    if (erro) return setMsg('Erro: ' + erro)
    setAuto({ estado: 'salvo', erro: '' })
    const rep = extras.length ? await copiarParaTurmas(status) : ''
    setMsg((status === 'enviado' && plano.status !== 'enviado' ? 'Plano da semana enviado ao pedagogo.' : 'Plano salvo.') + rep)
  }
  async function salvarObs() {
    const { error } = await supabase.from('planos_semanais').update({ observacao_pedagogo: plano.observacao_pedagogo }).eq('id', plano.id)
    setMsg(error ? 'Erro: ' + error.message : 'Observação registrada.')
  }

  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return <SemTurma />

  return (
    <section>
      <h2>Plano semanal</h2>
      <div className="cartao filtros">
        <Seletor opcoes={opcoes} onChange={setSel} />
        <label className="campo">Semana de<input type="date" value={semana} onChange={(e) => e.target.value && setSemana(segunda(e.target.value))} /></label>
        <span className={'pilula ' + (tri ? 'ok' : 'fora')}>{fmt(semana)} a {fmt(sexta(semana))} · {tri ? `${tri.numero}º trimestre` : `fora do período letivo de ${ANO_LETIVO}`}</span>
      </div>

      {atual && semanas.length > 0 && (
        <div className="semanas">
          {semanas.map((s) => (
            <button key={s.id} className={s.semana_inicio === semana ? '' : 'link'} onClick={() => setSemana(s.semana_inicio)}>
              {fmt(s.semana_inicio).slice(0, 5)} {s.status === 'enviado' ? '✓' : '…'}
            </button>
          ))}
        </div>
      )}

      {atual && plano && (
        <>
          {bloqueado && <p className="aviso">🔒 Para abrir o plano desta semana, confirme antes que o plano da semana de {fmt(anterior.semana_inicio)} foi cumprido. <button className="link" onClick={() => setSemana(anterior.semana_inicio)}>Ir para a semana de {fmt(anterior.semana_inicio)}</button></p>}
          {!autonomo && plano.cumprido_em && <p className="ok">✓ Plano cumprido · confirmado em {new Date(plano.cumprido_em).toLocaleDateString('pt-BR')}. O conteúdo foi para o diário.</p>}
          {podeConfirmar && <p><button className="verde" onClick={confirmar}>✓ Confirmar que o plano foi cumprido (preenche o diário)</button></p>}
          {gestor && !admin && plano.novo && <p className="aviso">O professor ainda não registrou o plano desta semana.</p>}
          {!plano.novo && <p className="dica">Situação: <b>{plano.status === 'enviado' ? 'Enviado' : 'Rascunho'}</b> · atualizado em {new Date(plano.atualizado_em).toLocaleString('pt-BR')}</p>}
          {!(gestor && !admin && plano.novo) && (
            <>
              {podeEditar && anteriores.length > 0 && (
                <div className="cartao linha reaproveitar">
                  <label className="campo">Reaproveitar o plano de<select value={origem || anteriores[0].id} onChange={(e) => setOrigem(e.target.value)}>{anteriores.map((s) => <option key={s.id} value={s.id}>{fmt(s.semana_inicio)} a {fmt(sexta(s.semana_inicio))}</option>)}</select></label>
                  <button onClick={reaproveitar}>⧉ Usar nesta semana</button>
                </div>
              )}
              {msg && <p className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</p>}
              <h3>Habilidades da semana</h3>
              {!liberado && !gestor && <p className="aviso">O plano semanal fica liberado depois que o pedagogo aprovar o plano trimestral deste trimestre{doTrimestre ? '' : ' (ainda não criado)'}.</p>}
              <Habilidades componente={atual.comp.codigo} ano={anoDaTurma(atual.turma)} trimestre={tri?.numero} valor={plano.habilidades} limitar={doTrimestre?.habilidades} soPeriodo
                somenteLeitura={!podeEditar} onChange={(v) => setPlano({ ...plano, habilidades: v })} />
              <h3>Bloco de nivelamento</h3>
              <p className="dica">Para o planejamento abrem só as habilidades do período. Aqui você pode puxar uma habilidade que ficou para trás ou uma já trabalhada que a turma precisa de mais tempo para aprender. Ela entra no quadro da semana e passa a contar como trabalhada.</p>
              <BlocoNivelamento componente={atual.comp.codigo} compId={atual.comp.id} turmaId={atual.turma.id} ano={anoDaTurma(atual.turma)} tri={tri?.numero} inicioAno={trimestres.map((t) => t.inicio).sort()[0]} semana={semana}
                valor={plano.nivelamento || []} somenteLeitura={!podeEditar} onChange={(v) => setPlano({ ...plano, nivelamento: v })} />
              <h3>Quadro da semana</h3>
              <p className="dica">O código, o eixo temático e o texto da habilidade vêm do currículo. Escolha a metodologia e, se quiser, já registre o conteúdo; ele também pode ser completado depois em Diário › Conteúdos.</p>
              <QuadroSemana avaliacoes={avsPlano.map((v) => rotAv(v).replace(/ · prevista.*/, ''))} niv={plano.nivelamento || []} semDiario={autonomo} componente={atual.comp.codigo} codigos={[...plano.habilidades, ...(plano.nivelamento || [])]} quadro={plano.quadro} editar={podeEditar} onChange={(v) => setPlano({ ...plano, quadro: v })} />
              <QuadroDestaques valor={plano.destaques || []} semana={semana} fimSemana={sexta(semana)} somenteLeitura={!podeEditar} onChange={(v) => setPlano({ ...plano, destaques: v })} />
              <h3>Previsão por aula</h3>
              <p className="dica">Registre o dia, o número de aulas e o que será feito em cada aula.{!autonomo && ' Depois que a aula acontecer, o pedagogo confirma e ela vai para o diário como conteúdo, sem precisar digitar de novo.'}</p>
              {(plano.aulas || []).map((a, i) => {
                const travada = !!a.situacao
                const ed = podeEditar && !travada
                return (
                  <div key={i} className={'cartao aula-prevista' + (a.situacao === 'aplicada' ? ' b-verde' : '')}>
                    <div className="linha">
                      <label className="campo">Dia<input type="date" min={semana} max={sexta(semana)} value={a.data || ''} disabled={!ed} onChange={(e) => mudaAula(i, 'data', e.target.value)} /></label>
                      <label className="campo">Nº de aulas<input type="number" min="1" max="6" value={a.n || 1} disabled={!ed} onChange={(e) => mudaAula(i, 'n', Number(e.target.value))} /></label>
                      <label className="campo">Metodologia<select value={a.metodologia || ''} disabled={!ed} onChange={(e) => mudaAula(i, 'metodologia', e.target.value)}><option value=""></option>{METODOLOGIAS.map((m) => <option key={m}>{m}</option>)}</select></label>
                      {ed && <button className="link" onClick={() => setPlano({ ...plano, aulas: plano.aulas.filter((_, j) => j !== i) })}>Remover</button>}
                    </div>
                    {plano.habilidades.length > 0 && <div className="linha">{plano.habilidades.map((c) => (
                      <label key={c} title={descritor(c) ? 'Descritor: ' + descritor(c) : ''}><input type="checkbox" disabled={!ed} checked={(a.habilidades || []).includes(c)} onChange={() => mudaAula(i, 'habilidades', (a.habilidades || []).includes(c) ? a.habilidades.filter((x) => x !== c) : [...(a.habilidades || []), c])} /> {c}</label>))}</div>}
                    {(a.habilidades || []).some(descritor) && <small className="dica">Descritores: {[...new Set((a.habilidades || []).map(descritor).filter(Boolean))].join(' · ')}</small>}
                    <label className="campo">Conteúdo da aula<input value={a.conteudo || ''} disabled={!ed} onChange={(e) => mudaAula(i, 'conteudo', e.target.value)} /></label>
                    <div className="linha">
                      {[['avaliacao', '📝 Avaliação'], ['recuperacao_paralela', '🎯 Avaliação paralela']].map(([t, r]) => (
                        <button key={t} type="button" disabled={!ed} className={a.marca === t ? 'chip ativo' : 'chip'} style={a.marca === t ? { background: '#cf222e', borderColor: '#cf222e' } : { borderColor: '#cf222e', color: '#cf222e' }} onClick={() => marcarAula(i, a.marca === t ? null : t)}>{r}</button>))}
                      {a.marca && <label className="campo" style={{ flex: 1 }}>{a.marca === 'avaliacao' ? 'Avaliação do plano de ensino' : 'Paralela de qual avaliação'}<select value={a.marca_idx ?? ''} disabled={!ed} onChange={(e) => marcarAula(i, a.marca, e.target.value)}><option value="">(escolha)</option>{avsPlano.map((v, j) => <option key={j} value={j}>{rotAv(v)}</option>)}</select></label>}
                      {a.marca && <small className="dica">Vai para a Agenda da turma.</small>}
                    </div>
                    <label className="campo">Avaliação / verificação<input value={a.avaliacao || ''} disabled={!ed} onChange={(e) => mudaAula(i, 'avaliacao', e.target.value)} /></label>
                    {a.situacao && <p className="dica">{a.situacao === 'aplicada' ? '✓ Aula dada, lançada no diário' : `✗ Aula não dada${a.motivo ? ': ' + a.motivo : ''}`}{a.avaliado_em ? ` · confirmada em ${new Date(a.avaliado_em).toLocaleDateString('pt-BR')}` : ''}</p>}
                    {gestor && !plano.novo && !a.situacao && a.data && a.data <= iso(new Date()) && (
                      <div className="linha"><button onClick={() => avaliarAula(i, 'aplicada')}>✓ Aula dada (vai para o diário)</button><button className="link" onClick={() => avaliarAula(i, 'nao_aplicada')}>Não foi dada</button></div>
                    )}
                  </div>
                )
              })}
              {podeEditar && <div className="linha"><button className="link" onClick={puxarHorario}>⇩ Puxar aulas do horário</button><button className="link" onClick={() => setPlano({ ...plano, aulas: [...(plano.aulas || []), { data: '', n: 1, habilidades: [], conteudo: '', metodologia: '', avaliacao: '' }] })}>+ Adicionar aula</button></div>}
              <p className="dica">Aulas planejadas: <b>{(plano.aulas || []).some((a) => a.data) ? plano.aulas.reduce((t, a) => t + (Number(a.n) || 0), 0) : plano.aulas_previstas || 0}</b>{!autonomo && <> · aulas dadas (registradas no diário nesta semana): <b>{dadas ?? '…'}</b></>}</p>
              <div className="duas">
                {campo('conteudos', 'Conteúdos / objetos de conhecimento', 'O que será trabalhado')}
                {campo('atividades', 'Atividades e estratégias', 'Aula a aula, se quiser')}
                {campo('recursos', 'Recursos', 'Materiais e tecnologias')}
                {campo('avaliacao', 'Avaliação / verificação', 'Como saberá se aprenderam')}
                <label className="campo">Aulas previstas na semana
                  <input type="number" min="0" max="20" value={plano.aulas_previstas ?? ''} disabled={!podeEditar} onChange={(e) => setPlano({ ...plano, aulas_previstas: e.target.value })} />
                </label>
              </div>
              <Erer valor={plano.erer} editar={podeEditar} comp={atual.comp.codigo} ano={anoDaTurma(atual.turma)} tri={tri?.numero} bncc={bncc} gestor={gestor} doPlano={(doTrimestre?.erer || []).filter((x) => x.tema)}
                de={semana} ate={iso(new Date(new Date(semana + 'T12:00:00').getTime() + 6 * 864e5))} uf={atual.turma.escolas?.uf || perfil.escolas?.uf} onChange={(v) => setPlano((p) => ({ ...p, erer: v }))} />
              {podeEditar && !gestor && anos.length > 0 && (
                <fieldset><legend>Este plano vale também para</legend>
                  <div className="linha">
                    <label className="campo">Ano<select value={anoSel || ''} onChange={(e) => setAnoSel(Number(e.target.value))}>{anos.map((a) => <option key={a} value={a}>{rotuloAno(a)}</option>)}</select></label>
                    {irmas.map((o) => <label key={o.turma.id}><input type="checkbox" checked={extras.includes(o.turma.id)} onChange={() => setExtras(extras.includes(o.turma.id) ? extras.filter((x) => x !== o.turma.id) : [...extras, o.turma.id])} /> {o.turma.nome.replace(/^\s*\d+\s*[º°ª.]*\s*(ano)?\s*/i, '') || o.turma.nome}</label>)}
                  </div>
                  <small className="dica">As aulas de cada turma marcada são puxadas do horário dela. Se a turma já tiver plano nesta semana, ele será substituído.</small>
                </fieldset>
              )}
              {podeEditar && <p className="dica">💾 O plano é salvo automaticamente enquanto você preenche.</p>}
              {podeEditar && <StatusSalvo estado={auto.estado} erro={auto.erro} />}
              {podeEditar && (
                <div className="linha">
                  {extras.length > 0 && <button onClick={() => salvar(plano.status)}>Aplicar nas turmas marcadas</button>}
                  {!livre && <button onClick={() => salvar('enviado')} disabled={!plano.habilidades.length}>Enviar ao pedagogo</button>}
                </div>
              )}
              {(gestor || plano.observacao_pedagogo) && !plano.novo && (
                <label className="campo">Observação do pedagogo
                  <textarea rows={2} value={plano.observacao_pedagogo || ''} disabled={!gestor} onChange={(e) => setPlano({ ...plano, observacao_pedagogo: e.target.value })} />
                  {gestor && <button onClick={salvarObs}>Registrar observação</button>}
                </label>
              )}
              {!plano.novo && plano.professor_id === perfil.id && <p><CompartilharNaRede key={plano.id} tipo="semanal" id={plano.id} /></p>}
              {hist.length > 0 && <div className="cartao historico"><b>Histórico da avaliação</b><ul>{hist.map((h, i) => <li key={i}>{new Date(h.em).toLocaleString('pt-BR')} · {h.acao}{h.perfis?.nome ? ` · ${h.perfis.nome}` : ''}{h.observacao ? ` · ${h.observacao}` : ''}</li>)}</ul></div>}
              {!plano.novo && (plano.status === 'enviado' || livre) && semana <= segunda(iso(new Date())) && <Aplicacao planoId={plano.id} professor={plano.professor_id === perfil.id} gestor={gestor} />}
            </>
          )}
        </>
      )}
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
