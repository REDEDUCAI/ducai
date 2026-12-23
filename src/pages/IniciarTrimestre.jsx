import { NOME_ERER } from '../lib/erer'
import { ANO_LETIVO } from '../lib/ano'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import Avaliacoes, { somaPontos } from '../components/Avaliacoes'
import { PONTOS_TRIMESTRE } from '../lib/modelo'
import { TURNOS, trimestresDaRede, estadosTrimestre, NOME_ESTADO } from '../lib/turnos'
import { useSearchParams } from 'react-router-dom'

const fmt = (d) => d.split('-').reverse().join('/')
const quando = (d) => d && new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')
const VAZIA = { avaliacoes: [], projeto: {}, prazo_entrega: '', orientacoes: '', calendario: {}, habilidades_prioritarias: {}, iniciado: false }
const EXTERNAS = [['paebes', 'PAEBES'], ['saev', 'SAEV'], ['saeb', 'SAEB']]

const PROJ = [['nome', 'Nome do projeto'], ['descricao', 'Descrição'], ['objetivos', 'Objetivos'], ['metodologia', 'Metodologia']]

// O pedagogo abre o trimestre: avaliações da escola (fixas no plano), projeto interdisciplinar e orientações.
export default function IniciarTrimestre() {
  const { perfil } = useSessao()
  const [escolas, setEscolas] = useState([])
  const [escola, setEscola] = useState(perfil.escola_id || '')
  const [q] = useSearchParams()
  const [tri, setTri] = useState(Number(q.get('tri')) || 1)
  const [turno, setTurno] = useState(q.get('turno') || perfil.turnos?.[0] || 'Matutino')
  const [periodos, setPeriodos] = useState([])
  const [ab, setAb] = useState(null)
  const [msg, setMsg] = useState('')
  const [estados, setEstados] = useState([])
  const [hist, setHist] = useState([])
  const [motivo, setMotivo] = useState('')
  const [confirmaFechar, setConfirmaFechar] = useState(false)

  useEffect(() => {
    trimestresDaRede(perfil).then(({ data }) => setPeriodos(data || []))
    supabase.from('escolas').select('id,nome').eq('modo', 'institucional').order('nome').then(({ data }) => { setEscolas(data || []); if (!escola && data?.length) setEscola(data[0].id) })
  }, [])
  useEffect(() => {
    if (!escola) return
    setMsg('')
    supabase.from('aberturas_trimestre').select('*, quem:perfis!iniciado_por(nome)').eq('escola_id', escola).eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri).eq('turno', turno).maybeSingle()
      .then(({ data }) => setAb(data || { ...VAZIA }))
    estadosTrimestre(escola, turno).then(({ data }) => setEstados(data || []))
  }, [escola, tri, turno])
  useEffect(() => {
    if (!ab?.id) return setHist([])
    supabase.from('trimestre_historico').select('*, quem:perfis!por(nome)').eq('abertura_id', ab.id).order('em').then(({ data }) => setHist(data || []))
  }, [ab?.id, ab?.iniciado, estados])
  const t = periodos.find((p) => p.numero === tri)
  const est = estados.find((e) => e.numero === tri)
  const estado = est?.estado || 'aguardando'
  const hojeBr = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
  const antesDoInicio = t && hojeBr < t.inicio
  const recarregarEstado = () => estadosTrimestre(escola, turno).then(({ data }) => setEstados(data || []))
  async function fechar() {
    const { error } = await supabase.rpc('fechar_trimestre', { p_abertura: ab.id })
    setConfirmaFechar(false)
    setMsg(error ? 'Erro: ' + error.message : `${tri}º trimestre fechado. Os planos ficam só para consulta e impressão.`); recarregarEstado()
  }
  async function reabrir() {
    if (!motivo.trim()) return setMsg('Escreva o motivo da reabertura. Ele fica registrado no histórico.')
    const { error } = await supabase.rpc('reabrir_trimestre', { p_abertura: ab.id, p_motivo: motivo })
    setMsg(error ? 'Erro: ' + error.message : `${tri}º trimestre reaberto. O motivo ficou no histórico.`); if (!error) setMotivo(''); recarregarEstado()
  }

  const total = PONTOS_TRIMESTRE[tri]
  const proj = (k, v) => setAb({ ...ab, projeto: { ...ab.projeto, [k]: v } })
  const cal = ab?.calendario || {}
  const setCal = (k, v) => setAb({ ...ab, calendario: { ...cal, [k]: v } })
  const dataCampo = (k, titulo) => (
    <label className="campo curto">{titulo}<input type="date" value={cal[k] || ''} min={t?.inicio} max={t?.fim} onChange={(e) => setCal(k, e.target.value)} /></label>
  )
  const temas = cal.temas || (cal.tema ? [cal.tema] : [])
  const setTemas = (v) => setAb({ ...ab, calendario: { ...cal, temas: v, tema: undefined } })

  function problemas(iniciar) {
    const p = []
    const l = ab.avaliacoes.filter((a) => a.tipo)
    if (somaPontos(l) > total) p.push(`As avaliações da escola passam de ${total} pontos.`)
    if (iniciar) EXTERNAS.forEach(([k, n]) => { if (!cal[k]?.na && !cal[k]?.data) p.push(`${n}: informe a data ou marque "Não se aplica".`) })
    l.forEach((a, i) => { if (!a.nome?.trim() || !(Number(a.pontos) > 0) || !a.data) p.push(`Linha ${i + 1}: preencha nome, pontos e data.`) })
    return p
  }
  async function salvar(iniciar) {
    const p = problemas(iniciar)
    if (p.length) return setMsg(p.join(' '))
    const agora = new Date().toISOString()
    const dados = {
      escola_id: escola, ano_letivo: ANO_LETIVO, trimestre: tri, turno,
      avaliacoes: ab.avaliacoes.filter((a) => a.tipo).map(({ fixa, ...a }) => a), projeto: ab.projeto,
      prazo_entrega: ab.prazo_entrega || null, orientacoes: ab.orientacoes, calendario: { ...cal, temas: temas.map((x) => x.trim()).filter(Boolean), tema: undefined }, atualizado_em: agora,
      ...(iniciar ? { iniciado: true, iniciado_em: agora, iniciado_por: perfil.id } : {}),
    }
    const r = await supabase.from('aberturas_trimestre').upsert(dados, { onConflict: 'escola_id,ano_letivo,trimestre,turno' }).select('*, quem:perfis!iniciado_por(nome)').single()
    if (r.error) return setMsg('Erro: ' + r.error.message)
    setAb(r.data); if (iniciar) recarregarEstado(); setMsg(iniciar ? `${tri}º trimestre aberto para o turno ${turno}. Os professores das turmas deste turno já podem montar os planos.` : 'Alterações salvas.')
  }

  if (!ab) return <p>Carregando...</p>
  return (
    <section className="abertura">
      <div className="topo-pagina">
        <h2>Abrir trimestre {ANO_LETIVO} · turno {turno}</h2>
        <p className="dica">A abertura vale para todas as turmas do turno {turno} da escola.</p>
        <div className="linha">
          {escolas.length > 1 && <select value={escola} onChange={(e) => setEscola(e.target.value)}>{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select>}
          <select value={turno} onChange={(e) => setTurno(e.target.value)} title="Turno">{TURNOS.map((x) => <option key={x}>{x}</option>)}</select>
          <div className="abas">{[1, 2, 3].map((n) => <button key={n} className={tri === n ? '' : 'link'} onClick={() => setTri(n)}>{n}º trimestre</button>)}</div>
        </div>
      </div>
      {t && <p className="dica">Período: {fmt(t.inicio)} a {fmt(t.fim)} (Calendário Escolar {ANO_LETIVO}). Total do trimestre: {total} pontos.</p>}
      <div className="ciclo">{['aguardando', 'aberto', 'encerramento', 'fechado'].map((k, i) => <span key={k} className={estado === k ? 'atual ' + k : ''}>{i + 1}. {NOME_ESTADO[k]}</span>)}</div>
      <p className="dica">
        {estado === 'aguardando' && (antesDoInicio ? `A abertura fica disponível a partir de ${fmt(t.inicio)}, data de início no calendário da rede.` : `Trimestre aguardando abertura: os professores do turno ${turno} ainda não conseguem registrar planos.`)}
        {estado === 'aberto' && <>Aberto em {quando(ab.iniciado_em)}{ab.quem?.nome && <> por {ab.quem.nome}</>}. Planos liberados para os professores.</>}
        {estado === 'encerramento' && `Em encerramento até ${fmt(est.limite)}: conselho de classe, recuperação e ajustes. Só o pedagogo edita os planos.`}
        {estado === 'fechado' && 'Fechado: os planos ficam só para consulta e impressão. Só o pedagogo pode reabrir, registrando o motivo.'}
      </p>
      {ab.id && ['aberto', 'encerramento'].includes(estado) && (
        <p>{confirmaFechar
          ? <><b>Fechar o {tri}º trimestre agora?</b> <button className="fechar" onClick={fechar}>Sim, fechar</button> <button className="link" onClick={() => setConfirmaFechar(false)}>Cancelar</button></>
          : <button className="link" onClick={() => setConfirmaFechar(true)}>■ Fechar trimestre agora</button>}</p>
      )}
      {ab.id && estado === 'fechado' && (
        <div className="bloco b-cinza">
          <h3>↺ Reabrir trimestre</h3>
          <label className="campo">Motivo (fica no histórico)<textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ex.: correção de notas após o conselho de classe" /></label>
          <button onClick={reabrir}>Reabrir {tri}º trimestre</button>
        </div>
      )}
      {hist.length > 0 && <div className="cartao"><b>Histórico do trimestre</b>{hist.map((h) => <div key={h.id}>{quando(h.em)} · {{ aberto: 'Aberto', fechado: 'Fechado', reaberto: 'Reaberto' }[h.acao]}{h.quem?.nome && <> por {h.quem.nome}</>}{h.motivo && <> · motivo: {h.motivo}</>}</div>)}</div>}

      <div className="bloco b-azul">
        <h3>📝 Avaliações da escola</h3>
        <p className="dica">Entram fixas no plano de todos os professores (ex.: projeto trimestral, avaliação externa, diagnóstica). O professor completa as demais até {total} pontos.</p>
        <Avaliacoes lista={ab.avaliacoes} trimestre={tri} periodo={t} onChange={(v) => setAb({ ...ab, avaliacoes: v })} />
      </div>

      <div className="bloco b-verde">
        <h3>🤝 Projeto interdisciplinar do trimestre</h3>
        {/* Nome sozinho na 1ª linha; Descrição, Objetivos e Metodologia lado a lado na 2ª (pedido do usuário, 21/12/2026) */}
        <label className="campo">Nome do projeto<input value={ab.projeto.nome || ''} onChange={(e) => proj('nome', e.target.value)} /></label>
        <div className="proj-tres">
          {PROJ.filter(([k]) => k !== 'nome').map(([k, titulo]) => (
            <label key={k} className="campo">{titulo}<textarea rows={4} value={ab.projeto[k] || ''} onChange={(e) => proj(k, e.target.value)} /></label>
          ))}
        </div>
      </div>

      <div className="bloco b-lilas">
        <h3>🌱 Temas integradores comuns do trimestre</h3>
        <p className="dica">Apoiam o projeto interdisciplinar e entram nos planos de todos os professores.</p>
        {!temas.includes(NOME_ERER) && <button type="button" onClick={() => setTemas([...temas, NOME_ERER])}>+ Incluir ERER</button>}
        {[...temas, ''].map((x, i) => (
          <div key={i} className="linha">
            <input className="largo" value={x} placeholder={i === temas.length ? '+ Adicionar tema (ex.: Educação ambiental)' : ''}
              onChange={(e) => { const v = [...temas]; v[i] = e.target.value; setTemas(v) }} />
            {i < temas.length && <button className="link" onClick={() => setTemas(temas.filter((_, j) => j !== i))}>Remover</button>}
          </div>
        ))}
      </div>

      <div className="blocos-datas">
        <div className="bloco b-laranja">
          <h3>👥 Conselho de classe</h3>
          {dataCampo('conselho', 'Data')}
        </div>
        <div className="bloco b-vermelho">
          <h3>🔁 Recuperação trimestral</h3>
          <div className="linha">{dataCampo('recuperacao_inicio', 'Início')}{dataCampo('recuperacao_fim', 'Fim')}</div>
        </div>
        <div className="bloco b-amarelo">
          <h3>🔎 Diagnóstica da escola</h3>
          <div className="linha">{dataCampo('diagnostica_inicio', 'Início')}{dataCampo('diagnostica_fim', 'Fim')}</div>
        </div>
        {EXTERNAS.map(([k, n]) => (
          <div key={k} className="bloco b-cinza">
            <h3>📊 {n}</h3>
            <label className="campo curto">Data<input type="date" value={cal[k]?.data || ''} disabled={cal[k]?.na} onChange={(e) => setCal(k, { data: e.target.value })} /></label>
            <label className="caixa"><input type="checkbox" checked={!!cal[k]?.na} onChange={(e) => setCal(k, e.target.checked ? { na: true } : {})} /> Não se aplica neste trimestre</label>
          </div>
        ))}
      </div>

      <div className="bloco b-azul-claro">
        <h3>📌 Orientações aos professores</h3>
        <div className="duas">
          <label className="campo curto">Prazo para enviar o plano trimestral
            <input type="date" value={ab.prazo_entrega || ''} onChange={(e) => setAb({ ...ab, prazo_entrega: e.target.value })} />
          </label>
          <label className="campo">Orientações gerais
            <textarea rows={3} value={ab.orientacoes || ''} placeholder="Ex.: foco em leitura e interpretação; recuperação paralela ao longo do trimestre" onChange={(e) => setAb({ ...ab, orientacoes: e.target.value })} />
          </label>
        </div>
      </div>

      <div className="linha">
        <button className="link" onClick={() => salvar(false)}>Salvar</button>
        {!ab.iniciado && <button className="abrir" disabled={antesDoInicio && perfil.papel !== 'admin'} onClick={() => salvar(true)}>▶ ABRIR {tri}º TRIMESTRE ({turno})</button>}
        {!ab.iniciado && antesDoInicio && perfil.papel === 'admin' && <span className="dica">Como administrador, você pode abrir antes da data para configurar e testar.</span>}
      </div>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
