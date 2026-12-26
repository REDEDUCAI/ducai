import CompartilharNaRede from '../components/Compartilhar'
import { ANO_LETIVO } from '../lib/ano'
import { redeDoContexto, supervisiona } from '../lib/modo'
import { useLiberado } from '../lib/planos'
import SemTurma from '../components/SemTurma'
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { trimestresDaRede, estadosTrimestre, trimestreDoPainel, NOME_ESTADO } from '../lib/turnos'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave, rotulo } from '../lib/opcoes'
import { anoDaTurma, doTrimestre } from '../lib/bncc'
import { rotuloAno } from '../lib/ano'
import Habilidades from '../components/Habilidades'
import Seletor from '../components/Seletor'
import { MAX_AVALIACOES } from '../lib/modelo'
import DocumentoPlano from '../components/DocumentoPlano'
import { baixarWord, baixarPdf, nomeArquivo } from '../lib/exportar'
import Erer from '../components/Erer'
import { doPeriodo } from '../lib/erer'
import Marcar from '../components/Marcar'
import Avaliacoes, { problemasAvaliacoes } from '../components/Avaliacoes'
import { Link } from 'react-router-dom'
import { carregarBncc } from '../lib/bncc'
import { RECURSOS_TEC, METODOLOGIAS } from '../lib/modelo'

const VAZIO = { erer: [], prioritarias: [], habilidades: [], estrategias: {}, carga_horaria: '', temas_integradores: '', interdisciplinaridade: '', nivelamento: '', recursos_tecnologicos: [], metodologias_ativas: [], avaliacao: '', avaliacoes: [], referencias_professor: '', referencias_estudante: '', observacao_pedagogo: '', status: 'rascunho' }
const CAMPOS = ['erer', 'projeto', 'prioritarias', 'habilidades', 'estrategias', 'carga_horaria', 'temas_integradores', 'interdisciplinaridade', 'nivelamento', 'recursos_tecnologicos', 'metodologias_ativas', 'avaliacao', 'avaliacoes', 'referencias_professor', 'referencias_estudante']
const fmt = (d) => d.split('-').reverse().join('/')

const quando = (d) => d && new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')
export function Situacao({ p }) {
  const txt = {
    rascunho: <>Rascunho · salvo em {quando(p.atualizado_em)}</>,
    enviado: <>Enviado ao pedagogo em {quando(p.enviado_em || p.atualizado_em)} · aguardando aprovação</>,
    devolvido: <>Devolvido para ajustes em {quando(p.devolvido_em)}</>,
    aprovado: <>Aprovado em {quando(p.aprovado_em)}{p.aprovador?.nome && <> por {p.aprovador.nome}</>}</>,
  }[p.status]
  return <p className={'situacao s-' + p.status}>{txt}</p>
}

function Agenda({ c }) {
  const d = (x) => (x ? fmt(x) : null)
  const ext = (k, n) => (c[k]?.na ? `${n}: não se aplica` : c[k]?.data ? `${n}: ${fmt(c[k].data)}` : null)
  const itens = [c.conselho && `Conselho de classe: ${d(c.conselho)}`, (c.recuperacao_inicio || c.recuperacao_fim) && `Recuperação trimestral: ${d(c.recuperacao_inicio) || '?'} a ${d(c.recuperacao_fim) || '?'}`,
    (c.diagnostica_inicio || c.diagnostica_fim) && `Diagnóstica da escola: ${d(c.diagnostica_inicio) || '?'} a ${d(c.diagnostica_fim) || '?'}`,
    ext('paebes', 'PAEBES'), ext('saev', 'SAEV'), ext('saeb', 'SAEB'), (c.temas?.length || c.tema) && `Temas integradores comuns: ${(c.temas || [c.tema]).join('; ')}`].filter(Boolean)
  return itens.length ? <ul className="agenda-tri">{itens.map((i) => <li key={i}>{i}</li>)}</ul> : null
}

export default function PlanoTrimestral() {
  const { perfil } = useSessao()
  const { gestor, opcoes } = useOpcoes(perfil)
  const podeCopiar = useLiberado('copiar_plano')
  const [sel, setSel] = useState([])
  const [tri, setTri] = useState(1)
  const [trimestres, setTrimestres] = useState([])
  const [plano, setPlano] = useState(null)
  const [msg, setMsg] = useState('')
  const [bncc, setBncc] = useState([])
  const [previa, setPrevia] = useState(null)
  const [abertura, setAbertura] = useState(undefined)
  const [historico, setHistorico] = useState([])
  const [estados, setEstados] = useState([])
  const salvoRef = useRef('')
  const snap = (p) => JSON.stringify(CAMPOS.map((k) => p?.[k]))
  const escolhidas = (opcoes || []).filter((o) => sel.includes(chave(o)))
  const ids = escolhidas.map((o) => o.turma.id)
  const atual = (plano && !plano.novo && escolhidas.length && opcoes.find((o) => o.turma.id === plano.turma_id && o.comp.id === escolhidas[0].comp.id)) || escolhidas[0]
  const turmasDoPlano = plano?.novo ? ids : [...new Set([...(plano?.turmas_ids || []), ...ids])]
  const nomesTurmas = turmasDoPlano.map((id) => opcoes?.find((o) => o.turma.id === id)?.turma.nome).filter(Boolean).sort().join(', ')

  useEffect(() => { trimestresDaRede(perfil).then(({ data }) => setTrimestres(data || [])) }, [])
  useEffect(() => { if (escolhidas[0]) carregarBncc(escolhidas[0].comp.codigo).then(setBncc) }, [escolhidas[0]?.comp.id])
  useEffect(() => {
    if (!ids.length) return setPlano(null)
    setMsg('')
    supabase.from('planos_trimestrais').select('*, aprovador:perfis!aprovado_por(nome)').overlaps('turmas_ids', ids).eq('componente_id', escolhidas[0].comp.id).eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri).limit(1).maybeSingle()
      .then(({ data }) => { const p = data || { ...VAZIO, novo: true }; salvoRef.current = snap(p); setPlano(p) })
    setAbertura(undefined)
    supabase.from('aberturas_trimestre').select('*').eq('escola_id', escolhidas[0].turma.escola_id).eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri).eq('turno', escolhidas[0].turma.turno || 'Matutino').maybeSingle()
      .then(({ data }) => setAbertura(data))
  }, [sel.join(), tri])
  const escolaTurno = escolhidas[0] ? escolhidas[0].turma.escola_id + '|' + (escolhidas[0].turma.turno || 'Matutino') : ''
  useEffect(() => {
    if (!escolaTurno) return
    const [e, tu] = escolaTurno.split('|')
    estadosTrimestre(e, tu).then(({ data }) => { setEstados(data || []); const p = trimestreDoPainel(data || []); if (p && !estados.length) setTri(p.numero) })
  }, [escolaTurno])
  const propria = !!escolhidas[0]?.turma.dono_id
  // Logo da rede da escola da turma própria, para a prévia do documento
  const [redeTurma, setRedeTurma] = useState(null)
  const redeId = propria ? escolhidas[0].turma.escolas?.rede_id : null
  useEffect(() => { setRedeTurma(null); if (redeId) supabase.from('redes').select('nome,tipo,uf,municipio,logo').eq('id', redeId).maybeSingle().then(({ data }) => setRedeTurma(data)) }, [redeId])
  const avulsa = perfil.escolas?.modo === 'avulsa' || propria
  const estado = avulsa ? 'aberto' : estados.find((e) => e.numero === tri)?.estado
  // Avaliações da escola e projeto interdisciplinar vêm da abertura do trimestre feita pelo pedagogo
  useEffect(() => {
    if (!plano || escolhidas[0]?.turma.dono_id || !abertura?.iniciado || plano._sinc === abertura.atualizado_em) return
    const fixas = (abertura.avaliacoes || []).map((a) => ({ ...a, fixa: true }))
    const temas = abertura.calendario?.temas || (abertura.calendario?.tema ? [abertura.calendario.tema] : [])
    const novos = temas.filter((x) => !(plano.temas_integradores || '').includes(x))
    setPlano({ ...plano, _sinc: abertura.atualizado_em, projeto: abertura.projeto || {}, avaliacoes: [...fixas, ...(plano.avaliacoes || []).filter((a) => !a.fixa)].slice(0, MAX_AVALIACOES),
      temas_integradores: podeEditar && novos.length ? [...novos, plano.temas_integradores].filter(Boolean).join('\n') : plano.temas_integradores })
  }, [plano, abertura])

  const admin = perfil.papel === 'admin'
  const supervisor = admin || (atual && supervisiona(perfil, atual.turma))
  const podeEditar = plano && estado !== 'fechado' && (estado === 'encerramento' ? supervisor || gestor
    : admin || (!gestor && (plano.novo || (plano.professor_id === perfil.id && ['rascunho', 'devolvido'].includes(plano.status)))))
  const campo = (k, titulo, dica) => (
    <label className="campo">{titulo}
      <textarea rows={3} placeholder={dica} value={plano[k] || ''} disabled={!podeEditar} onChange={(e) => setPlano({ ...plano, [k]: e.target.value })} />
    </label>
  )

  function pedirEnvio() {
    const p = problemasAvaliacoes(plano.avaliacoes || [], tri, t)
    if (p.length) return setMsg('Antes de enviar: ' + p.join(' '))
    setPrevia('enviar')
  }
  const documento = () => ({
    ...plano, ano_letivo: ANO_LETIVO, trimestre: tri,
    turmas: { ...atual.turma, escolas: propria ? { ...atual.turma.escolas, redes: redeTurma } : perfil.escolas }, turmas_nomes: nomesTurmas, componentes: atual.comp,
    perfis: { nome: plano.novo || plano.professor_id === perfil.id ? perfil.nome : atual.professor },
  })

  // Salvamento automático do rascunho (4 s depois da última alteração)
  useEffect(() => {
    if (!plano || !podeEditar || !['rascunho', 'devolvido'].includes(plano.status) || (plano.novo && !plano.habilidades.length && !plano.erer?.length)) return
    if (snap(plano) === salvoRef.current) return
    const t = setTimeout(() => salvar(plano.status, true), 4000)
    return () => clearTimeout(t)
  }, [plano])
  useEffect(() => {
    if (!plano?.id) return setHistorico([])
    supabase.from('planos_historico').select('acao,observacao,em,perfis(nome)').eq('plano_id', plano.id).order('em').then(({ data }) => setHistorico(data || []))
  }, [plano?.id, plano?.status])

  // Compartilhar com outra escola: copia o plano para uma turma própria da mesma série e disciplina em outra escola minha
  const [destinos, setDestinos] = useState(null)
  async function abrirCompartilhar() {
    const t = escolhidas[0].turma
    const { data } = await supabase.from('vinculos').select('turmas(id,nome,serie,turno,escola_id,dono_id,escolas(nome))').eq('professor_id', perfil.id).eq('componente_id', escolhidas[0].comp.id)
    setDestinos((data || []).map((x) => x.turmas).filter((x) => x && x.dono_id === perfil.id && anoDaTurma(x) === anoDaTurma(t) && x.escola_id !== t.escola_id))
  }
  async function compartilhar(d) {
    const { error } = await supabase.from('planos_trimestrais').insert({ ...Object.fromEntries(CAMPOS.map((k) => [k, plano[k]])), turmas_ids: [d.id], status: 'rascunho', professor_id: perfil.id, turma_id: d.id, componente_id: escolhidas[0].comp.id, ano_letivo: {ANO_LETIVO}, trimestre: tri })
    setMsg(error ? 'Erro: ' + (/plano|turma/i.test(error.message) ? `a turma ${d.nome} já tem plano neste trimestre.` : error.message) : `Plano copiado para ${d.nome} · ${d.escolas?.nome}. Para editar lá, selecione a escola em TROCAR VÍNCULO.`)
    setDestinos(null)
  }

  async function copiarAnterior() {
    const { data } = await supabase.from('planos_trimestrais').select('*').overlaps('turmas_ids', ids).eq('componente_id', escolhidas[0].comp.id).eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri - 1).limit(1).maybeSingle()
    if (!data) return setMsg(`Não há plano do ${tri - 1}º trimestre para estas turmas.`)
    const COPIA = ['estrategias', 'carga_horaria', 'temas_integradores', 'interdisciplinaridade', 'nivelamento', 'recursos_tecnologicos', 'metodologias_ativas', 'avaliacao', 'referencias_professor', 'referencias_estudante']
    setPlano({ ...plano, ...Object.fromEntries(COPIA.map((k) => [k, data[k]])) })
    setMsg(`Copiado do ${tri - 1}º trimestre: estratégias, carga horária, temas, interdisciplinaridade, nivelamento, recursos, metodologias e referências. Escolha as habilidades e as avaliações deste trimestre.`)
  }

  async function salvar(status, auto) {
    if (!auto) setPrevia(null)
    const enviado = snap(plano)
    const agora = new Date().toISOString()
    const dados = { ...Object.fromEntries(CAMPOS.map((k) => [k, plano[k]])), turmas_ids: turmasDoPlano, status: plano.status === 'aprovado' && admin ? 'aprovado' : status, atualizado_em: agora, ...(status === 'enviado' ? { enviado_em: agora } : {}) }
    const r = plano.novo
      ? await supabase.from('planos_trimestrais').insert({ ...dados, professor_id: perfil.id, turma_id: ids[0], componente_id: atual.comp.id, ano_letivo: ANO_LETIVO, trimestre: tri }).select('*, aprovador:perfis!aprovado_por(nome)').single()
      : await supabase.from('planos_trimestrais').update(dados).eq('id', plano.id).select('*, aprovador:perfis!aprovado_por(nome)').single()
    if (r.error) return setMsg('Erro: ' + r.error.message)
    salvoRef.current = enviado
    const meta = ({ id, professor_id, turma_id, turmas_ids, status, atualizado_em, enviado_em, aprovador }) => ({ id, professor_id, turma_id, turmas_ids, status, atualizado_em, enviado_em, aprovador, novo: false })
    if (auto) return setPlano((p) => ({ ...p, ...meta(r.data) })), setMsg('Rascunho salvo automaticamente às ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + '.')
    setPlano((p) => ({ ...p, ...meta(r.data) })); setMsg(status === 'enviado' ? 'Plano enviado ao pedagogo.' : 'Rascunho salvo.')
  }
  async function decidir(aprovar) {
    if (!aprovar && !plano.observacao_pedagogo?.trim()) return setMsg('Escreva as observações de ajuste antes de devolver.')
    const agora = new Date().toISOString()
    const campos = aprovar
      ? { status: 'aprovado', aprovado_em: agora, aprovado_por: perfil.id, observacao_pedagogo: plano.observacao_pedagogo }
      : { status: 'devolvido', devolvido_em: agora, observacao_pedagogo: plano.observacao_pedagogo }
    const r = await supabase.from('planos_trimestrais').update(campos).eq('id', plano.id).select('*, aprovador:perfis!aprovado_por(nome)').single()
    if (r.error) return setMsg('Erro: ' + r.error.message)
    setPlano(r.data); setMsg(aprovar ? 'Plano aprovado. O professor já pode montar os planos semanais.' : 'Plano devolvido ao professor com as observações.')
  }

  // Carga horária trimestral automática (pedido do usuário, 21/12/2026): dias letivos do trimestre no calendário da rede
  // (sem feriado, recesso, férias, planejamento, conselho, recuperação e reunião) × aulas do componente no horário da turma
  const [carga, setCarga] = useState(null)
  useEffect(() => {
    if (!atual || atual.turma.dono_id) return setCarga(null)
    const t = trimestres.find((x) => x.numero === tri)
    if (!t) return setCarga({ aviso: 'o calendário da rede ainda não tem as datas deste trimestre' })
    const r = redeDoContexto(perfil)
    Promise.all([
      supabase.from('horarios').select('dia').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id),
      r ? supabase.from('calendario_eventos').select('inicio,fim').eq('rede_id', r).in('tipo', ['feriado', 'recesso', 'ferias', 'planejamento', 'conselho', 'recuperacao', 'reuniao']) : { data: [] },
    ]).then(([h, ev]) => {
      const porDia = {}; (h.data || []).forEach((x) => { porDia[x.dia] = (porDia[x.dia] || 0) + 1 })
      if (!Object.keys(porDia).length) return setCarga({ aviso: 'a turma ainda não tem o horário deste componente (Escola › Horários)' })
      let total = 0
      for (let d = new Date(t.inicio + 'T12:00:00'); d <= new Date(t.fim + 'T12:00:00'); d.setDate(d.getDate() + 1)) {
        const iso = d.toLocaleDateString('sv-SE'), dia = d.getDay()
        if (dia === 0 || dia === 6 || (ev.data || []).some((e) => iso >= e.inicio && iso <= e.fim)) continue
        total += porDia[dia] || 0
      }
      setCarga({ total })
    })
  }, [atual?.turma.id, atual?.comp.id, tri, trimestres.length])
  useEffect(() => {
    if (carga?.total === undefined || !plano || !podeEditar) return
    const txt = carga.total + ' aulas'
    if (plano.carga_horaria !== txt) setPlano((p) => ({ ...p, carga_horaria: txt }))
  }, [carga?.total, plano?.id, podeEditar])
  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return <SemTurma />
  const t = trimestres.find((x) => x.numero === tri)

  return (
    <section>
      <div className="topo-pagina">
        <h2>Plano trimestral {ANO_LETIVO}</h2>
        <div className="linha">
          <Seletor opcoes={opcoes} onChange={setSel} multiplo />
          <div className="abas">{[1, 2, 3].map((n) => <button key={n} className={'aba-tri ' + (avulsa ? 'aberto' : estados[n - 1]?.estado || 'aguardando') + (tri === n ? ' sel' : '')} onClick={() => setTri(n)}>{n}º trimestre{!avulsa && estados[n - 1] && <small>{NOME_ESTADO[estados[n - 1].estado]}</small>}</button>)}</div>
        </div>
      </div>
      {t && <p className="dica">Período: {fmt(t.inicio)} a {fmt(t.fim)} (Calendário Escolar {ANO_LETIVO}).</p>}
      <p><Link className="botao" to="/substituicao">📝 Atividades de substituição</Link></p>
      {atual && estado === 'fechado' && <p className="aviso">🔒 O {tri}º trimestre está fechado: este plano fica só para consulta e impressão. Só o pedagogo pode reabrir.</p>}
      {atual && estado === 'encerramento' && <p className="aviso">⏳ O {tri}º trimestre está em encerramento (conselho de classe, recuperação e ajustes): só o pedagogo pode alterar.</p>}

      {atual && plano && !avulsa && abertura !== undefined && !abertura?.iniciado && (
        <p className="aviso">O {tri}º trimestre ainda não foi aberto para o turno {atual.turma.turno || 'Matutino'}. {gestor ? <Link className="botao" to={`/iniciar-trimestre?tri=${tri}&turno=${atual.turma.turno || 'Matutino'}`}>Abrir trimestre</Link> : 'Aguarde a abertura pelo pedagogo para montar o plano.'}</p>
      )}
      {atual && plano && (avulsa || abertura?.iniciado) && (
        <>
          {abertura && (abertura.prazo_entrega || abertura.orientacoes || Object.keys(abertura.calendario || {}).length > 0) && <div className="cartao"><b>Orientações do pedagogo</b>{abertura.prazo_entrega && <div>Prazo para enviar o plano: {fmt(abertura.prazo_entrega)}</div>}{abertura.orientacoes && <div>{abertura.orientacoes}</div>}<Agenda c={abertura.calendario || {}} /></div>}
          <p className="dica">Plano único da série para {turmasDoPlano.length > 1 ? 'as turmas' : 'a turma'}: <b>{nomesTurmas}</b>{plano.novo && turmasDoPlano.length === 1 ? ' (marque mais turmas acima, se este plano valer para elas)' : ''}</p>
          {gestor && !admin && plano.novo && <p className="aviso">O professor ainda não registrou este plano.</p>}
          {!plano.novo && <Situacao p={plano} />}
          {plano.novo && tri > 1 && podeEditar && <p><button className="link" onClick={copiarAnterior}>⧉ Copiar do {tri - 1}º trimestre</button></p>}
          {propria && podeCopiar && !plano.novo && <p><button className="link" onClick={abrirCompartilhar}>⇆ Compartilhar com outra escola</button></p>}
          {destinos && <div className="bloco b-azul"><b>Copiar este plano para:</b>
            {destinos.map((d) => <div key={d.id} className="linha"><span>{d.nome} · {d.escolas?.nome}</span><button className="link" onClick={() => compartilhar(d)}>Copiar</button></div>)}
            {!destinos.length && <p className="dica">Nenhuma turma sua de {escolhidas[0].turma.serie} com esta disciplina em outra escola. Crie a turma em Minhas turmas, na outra escola.</p>}
            <button className="link" onClick={() => setDestinos(null)}>Fechar</button></div>}
          {podeEditar && <p className="dica">💾 O rascunho é salvo automaticamente enquanto você preenche.</p>}
          {!(gestor && !admin && plano.novo) && (
            <>
              <h3>Habilidades: Currículo do ES e BNCC ({rotuloAno(anoDaTurma(atual.turma))} · {atual.comp.nome})</h3>
              <Habilidades componente={atual.comp.codigo} ano={anoDaTurma(atual.turma)} trimestre={tri} valor={plano.habilidades}
                somenteLeitura={!podeEditar} onChange={(v) => setPlano((p) => ({ ...p, habilidades: v }))}
                prioritarias={plano.prioritarias || []} onPrioritarias={(v) => setPlano((p) => ({ ...p, prioritarias: v }))} />
              {(plano.prioritarias || []).length > 0 && (
                <div className="cartao prio-quadro">
                  <h3>★ Habilidades prioritárias</h3>
                  {bncc.filter((h) => plano.prioritarias.includes(h.c) && h.a.includes(anoDaTurma(atual.turma))).map((h) => <div key={h.c}><b>{h.c}</b> {h.t}</div>)}
                </div>
              )}
              <label className="campo curto">Carga horária trimestral
                <input value={plano.carga_horaria || ''} disabled={!podeEditar || carga?.total !== undefined} placeholder="Ex.: 60 aulas" onChange={(e) => setPlano({ ...plano, carga_horaria: e.target.value })} />
                {carga?.total !== undefined && <small className="dica">Calculada sozinha: dias letivos do trimestre no calendário × aulas no horário da turma.</small>}
                {carga?.aviso && <small className="aviso">Cálculo automático indisponível: {carga.aviso}.</small>}
              </label>
              {plano.habilidades.length > 0 && (
                <>
                  <h3>Sistematização das aprendizagens: estratégias por habilidade</h3>
                  <table className="sistem em-cartoes">
                    <thead><tr><th>Unidade temática / Campo</th><th>Objeto de conhecimento</th><th>Habilidade</th><th>Estratégias, metodologias e materiais</th></tr></thead>
                    <tbody>
                      {bncc.filter((h) => plano.habilidades.includes(h.c) && h.a.includes(anoDaTurma(atual.turma))).map((h) => doTrimestre(h, tri)).map((h) => (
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
              <Erer valor={plano.erer} editar={podeEditar} comp={atual.comp.codigo} ano={anoDaTurma(atual.turma)} tri={tri} bncc={bncc} gestor={gestor}
                de={t?.inicio} ate={t?.fim} uf={atual.turma.escolas?.uf || perfil.escolas?.uf}
                onChange={(v) => setPlano((p) => ({ ...p, erer: v }))}
                onIncluir={(x) => {
                  // A habilidade da proposta entra no plano quando o currículo a prevê para este trimestre
                  const novas = doPeriodo(x, bncc, anoDaTurma(atual.turma), tri).filter((c) => !plano.habilidades.includes(c))
                  setPlano((p) => ({ ...p, erer: [...(p.erer || []), x], habilidades: [...p.habilidades, ...novas] }))
                  if (novas.length) setMsg(`Proposta de ERER incluída. ${novas.length > 1 ? 'Habilidades acrescentadas' : 'Habilidade acrescentada'} ao plano: ${novas.join(', ')}.`)
                }} />
              <h3>Propostas de avaliação</h3>
              <Avaliacoes lista={plano.avaliacoes || []} trimestre={tri} periodo={t} disabled={!podeEditar} onChange={(v) => setPlano({ ...plano, avaliacoes: v })} />
              {campo('avaliacao', 'Observações sobre a avaliação (opcional)', 'Critérios, recuperação paralela etc.')}
              <h3>Competências digitais e metodologias inovadoras</h3>
              <div className="duas">
                <div><p className="dica">Recursos tecnológicos utilizados</p><Marcar itens={RECURSOS_TEC} valor={plano.recursos_tecnologicos || []} disabled={!podeEditar} onChange={(v) => setPlano({ ...plano, recursos_tecnologicos: v })} /></div>
                <div><p className="dica">Metodologias ativas aplicadas</p><Marcar itens={METODOLOGIAS} rotuloOutro="Outra" valor={plano.metodologias_ativas || []} disabled={!podeEditar} onChange={(v) => setPlano({ ...plano, metodologias_ativas: v })} /></div>
              </div>
              {!avulsa && abertura?.projeto?.nome && (
                <div className="cartao">
                  <h3>Projeto interdisciplinar (definido pelo pedagogo)</h3>
                  <p><b>Nome do projeto:</b> {abertura.projeto.nome}</p>
                  {abertura.projeto.descricao && <p><b>Descrição:</b> {abertura.projeto.descricao}</p>}
                  {abertura.projeto.objetivos && <p><b>Objetivos:</b> {abertura.projeto.objetivos}</p>}
                  {abertura.projeto.metodologia && <p><b>Metodologia:</b> {abertura.projeto.metodologia}</p>}
                </div>
              )}
              <div className="duas">
                {campo('referencias_professor', 'Referências do professor', 'Livros, sites, materiais')}
                {campo('referencias_estudante', 'Referências do estudante', 'Livro didático, materiais')}
              </div>
              {podeEditar && (
                <div className="linha">
                  <button className="link" onClick={() => salvar('rascunho')}>{plano.status === 'aprovado' ? 'Salvar alterações' : 'Salvar rascunho'}</button>
                  <button className="link" onClick={() => setPrevia('ver')}>👁 Visualizar prévia</button>
                  {plano.status !== 'aprovado' && !avulsa && <button onClick={pedirEnvio} disabled={!plano.habilidades.length}>{plano.status === 'devolvido' ? 'Reenviar ao pedagogo' : 'Enviar ao pedagogo'}</button>}
                </div>
              )}
              {!plano.novo && <p><Link to={`/plano-de-ensino/${plano.id}`} target="_blank">📄 Gerar Plano de Ensino em PDF</Link> <span className="dica">(salve antes de gerar)</span></p>}
              {(gestor || plano.observacao_pedagogo) && !plano.novo && (
                <div className="cartao decisao">
                  <label className="campo">Observações do pedagogo{gestor && ' (obrigatório para devolver)'}
                    <textarea rows={3} value={plano.observacao_pedagogo || ''} disabled={!gestor} onChange={(e) => setPlano({ ...plano, observacao_pedagogo: e.target.value })} />
                  </label>
                  {supervisor && ['enviado', 'devolvido', 'aprovado'].includes(plano.status) && (
                    <div className="linha">
                      {plano.status !== 'aprovado' && <button onClick={() => decidir(true)}>✓ Aprovar plano</button>}
                      {plano.status !== 'devolvido' && <button className="devolver" onClick={() => decidir(false)}>↩ Devolver para ajustes</button>}
                    </div>
                  )}
                  {gestor && plano.status === 'rascunho' && <p className="dica">O professor ainda não enviou este plano para aprovação.</p>}
                  {gestor && !supervisor && plano.status === 'enviado' && <p className="dica">Somente o pedagogo supervisor desta turma pode aprovar ou devolver.</p>}
                  {admin && !atual.turma.pedagogo_id && <p className="aviso">Esta turma ainda não tem pedagogo supervisor. Defina em Turmas.</p>}
                </div>
              )}
            </>
          )}
        </>
      )}
      {historico.length > 0 && (
        <div className="cartao historico">
          <h3>Histórico do plano</h3>
          {historico.map((h, i) => (
            <div key={i}><span className={'st st-' + h.acao}>{{ rascunho: 'Criado', enviado: 'Enviado', aprovado: 'Aprovado', devolvido: 'Devolvido' }[h.acao] || h.acao}</span> {quando(h.em)}{h.perfis?.nome && <> · {h.perfis.nome}</>}{h.observacao && <> · <i>{h.observacao}</i></>}</div>
          ))}
        </div>
      )}
      {msg && <p className="aviso">{msg}</p>}
      {atual && plano?.id && plano.professor_id === perfil.id && <p><CompartilharNaRede key={plano.id} tipo="trimestral" id={plano.id} /></p>}
      {!podeEditar && atual && plano && !plano.novo && <p><button className="link" onClick={() => setPrevia('ver')}>👁 Visualizar prévia</button></p>}
      {previa && (
        <div className="modal">
          <div className="modal-caixa">
            <div className="modal-barra nao-imprimir">
              <b>{previa === 'enviar' ? 'Confira o plano antes de enviar ao pedagogo' : 'Prévia do Plano de Ensino'}</b>
              <button className="link" onClick={baixarPdf}>Baixar em PDF</button>
              <button className="link" onClick={() => baixarWord(nomeArquivo(documento()))}>Baixar em Word</button>
              {previa === 'enviar' && <button onClick={() => salvar('enviado')}>✓ Confirmar envio</button>}
              <button className="link" onClick={() => setPrevia(null)}>{previa === 'enviar' ? 'Voltar e ajustar' : 'Fechar'}</button>
            </div>
            <DocumentoPlano d={documento()} bncc={bncc} />
          </div>
        </div>
      )}
    </section>
  )
}
