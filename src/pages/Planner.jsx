import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { datasErer } from '../lib/erer'
import { useSessao } from '../lib/sessao'
import { useLiberado } from '../lib/planos'
import { linkCompromisso } from '../lib/agendaGoogle'
import GoogleAgenda from '../components/GoogleAgenda'
import { escolaDoContexto, municipioDoContexto, redeDoContexto } from '../lib/modo'
import {
  iso, deIso, soma, segunda, inicioMes, fimMes, hora, DIAS, MESES, PRIORIDADES, SITUACOES, TIPOS_EVENTO,
  periodo, carregarCompromissos, carregarNotas, eventosDaRede, noDia, encerradoSemInfo,
} from '../lib/planner'

const H0 = 7, H1 = 22.5, ALT = 32 // faixa 07h00–22h30 (decisão do usuário, 16/12/2026)
const hDec = (t) => { const d = new Date(t); return d.getHours() + d.getMinutes() / 60 }
const CORES_DIA = ['lilas', 'azul', 'agua', 'amarelo', 'coral', 'rosa', 'cinza']
const NOME_PRI = { alta: 'Alta', media: 'Média', baixa: 'Baixa' }

export default function Planner() {
  const { perfil } = useSessao()
  const escola = escolaDoContexto(perfil)
  const rede = redeDoContexto(perfil)
  const [vista, setVista] = useState('semana')
  const [ref, setRef] = useState(new Date(new Date().setHours(0, 0, 0, 0)))
  const [comps, setComps] = useState([])
  const [notas, setNotas] = useState([])
  const [eventos, setEventos] = useState([])
  const [filtro, setFiltro] = useState('todos')
  const [editor, setEditor] = useState(null)
  const [nota, setNota] = useState(null)
  const [relatorio, setRelatorio] = useState(null)
  const [imprimir, setImprimir] = useState(null)
  const [cumprir, setCumprir] = useState(null)
  const [agenda, setAgenda] = useState(undefined) // endereço do Google Agenda: indefinido = carregando; nulo = desligado
  const [verAgenda, setVerAgenda] = useState(false)
  const comAgenda = useLiberado('google_agenda') && perfil.papel !== 'pendente'
  const [msg, setMsg] = useState('')
  const [de, ate] = periodo(vista, ref)

  async function carregar() {
    const [c, n, e] = await Promise.all([carregarCompromissos(perfil, escola, de, ate), carregarNotas(perfil, escola, de, ate), eventosDaRede(rede, de, ate, municipioDoContexto(perfil))])
    setComps(c.data || []); setNotas(n.data || []); 
    // Datas de ERER somadas ao calendário; o 20/11 não se repete quando a rede já o publicou
    const er = datasErer(iso(de), iso(ate), perfil.ativa?.uf || perfil.escolas?.uf).filter((d) => !e.some((x) => x.inicio === d.inicio && /consci[êe]ncia negra|povos ind[íi]genas|igualdade racial/i.test(x.titulo)))
    setEventos([...e, ...er.map((d) => ({ ...d, id: 'erer' + d.inicio + d.fim, tipo: 'erer' }))])
  }
  useEffect(() => { carregar() }, [vista, iso(ref)])
  const carregarAgenda = () => supabase.from('agenda_links').select('codigo, lido_em').maybeSingle().then(({ data, error }) => setAgenda(error ? undefined : data))
  useEffect(() => { if (comAgenda) carregarAgenda() }, [comAgenda])

  const mover = (n) => setRef(vista === 'dia' ? soma(ref, n) : vista === 'semana' ? soma(ref, 7 * n) : new Date(ref.getFullYear(), ref.getMonth() + n, 1))
  const titulo = vista === 'dia' ? `${DIAS[(ref.getDay() + 6) % 7]}, ${ref.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}`
    : vista === 'semana' ? `Semana de ${de.toLocaleDateString('pt-BR')} a ${ate.toLocaleDateString('pt-BR')}` : `${MESES[ref.getMonth()][0].toUpperCase() + MESES[ref.getMonth()].slice(1)} de ${ref.getFullYear()}`
  const novo = (dia, h) => setEditor({ titulo: '', descricao: '', data: iso(dia || ref), hi: `${String(h ?? 8).padStart(2, '0')}:00`, hf: `${String((h ?? 8) + 1).padStart(2, '0')}:00`, dia_inteiro: false, prioridade: 'media', situacao: 'pendente', situacao_obs: '' })
  const abrir = (c) => setEditor({ ...c, data: iso(new Date(c.inicio)), hi: hora(c.inicio), hf: hora(c.fim) })

  async function situacao(c, s) {
    const { error } = await supabase.from('compromissos').update({ situacao: s }).eq('id', c.id)
    if (error) setMsg('Erro: ' + error.message); else carregar()
  }
  const cartao = (c, compacto) => (
    <div key={c.id} className={`pl-comp pri-${c.prioridade || 'nd'} sit-${c.situacao}`} onClick={(e) => { e.stopPropagation(); abrir(c) }}
      title={encerradoSemInfo(c) ? 'Horário encerrado — cumprimento ainda não informado.' : SITUACOES[c.situacao]}>
      <span className="pl-sit" aria-label={c.situacao === 'cumprido' ? 'Compromisso cumprido' : c.situacao === 'nao_cumprido' ? 'Compromisso não cumprido' : SITUACOES[c.situacao]}>
        {c.situacao === 'cumprido' ? '✓' : c.situacao === 'nao_cumprido' ? '✗' : ''}</span>
      <b>{c.dia_inteiro ? '' : hora(c.inicio) + ' '}{c.titulo}</b>
      {!compacto && c.situacao_obs && <small className="pl-obs">📝 {c.situacao_obs}</small>}
      {!compacto && <small>{NOME_PRI[c.prioridade] || 'Prioridade não definida'}{encerradoSemInfo(c) ? ' · horário encerrado, cumprimento não informado' : ''}</small>}
      {!compacto && c.situacao === 'pendente' && <span className="pl-acoes">
        <button title="Marcar como cumprido (com observação opcional)" onClick={(e) => { e.stopPropagation(); setCumprir({ c, obs: c.situacao_obs || '' }) }}>✓</button>
        <button title="Marcar como não cumprido" onClick={(e) => { e.stopPropagation(); situacao(c, 'nao_cumprido') }}>✗</button></span>}
    </div>
  )
  const evRede = (e) => <div key={e.id + 'r'} className={`pl-ev ev-${e.tipo}`} title={e.tipo === 'erer' ? `${e.titulo} (${e.base})` : TIPOS_EVENTO[e.tipo]}>{e.tipo === 'erer' ? '✊🏾' : '🏛'} {e.titulo}</div>

  // Um dia com a agenda horária
  function colunaDia(d, i) {
    const dia = iso(d)
    const doDia = comps.filter((c) => iso(new Date(c.inicio)) === dia)
    const naFaixa = doDia.filter((c) => !c.dia_inteiro && hDec(c.inicio) >= H0 && hDec(c.inicio) < H1)
    const fora = doDia.filter((c) => !c.dia_inteiro && !naFaixa.includes(c))
    const nn = notas.filter((n) => n.data === dia)
    return (
      <div key={dia} className={`pl-dia cor-${CORES_DIA[i % 7]}${dia === iso(new Date()) ? ' hoje' : ''}`}>
        <div className="pl-dia-cab" onClick={() => { setRef(d); setVista('dia') }}>
          <b>{DIAS[(d.getDay() + 6) % 7]} {d.getDate()}</b>{nn.length > 0 && <span className="pl-nota-ico" title={`${nn.length} nota(s)`}>📝{nn.length}</span>}
        </div>
        <div className="pl-inteiro">{noDia(eventos, dia).map(evRede)}{doDia.filter((c) => c.dia_inteiro).map((c) => cartao(c, true))}</div>
        {fora.length > 0 && <div className="pl-fora" onClick={() => abrir(fora[0])}>Compromissos fora da faixa exibida ({fora.length})</div>}
        <div className="pl-grade" style={{ height: (H1 - H0) * ALT }}>
          {Array.from({ length: Math.ceil(H1 - H0) }, (_, h) => <div key={h} className="pl-hora" style={{ top: h * ALT, height: Math.min(ALT, (H1 - H0 - h) * ALT) }} onClick={() => novo(d, H0 + h)}>{i === 0 || vista === 'dia' ? `${String(H0 + h).padStart(2, '0')}h` : ''}</div>)}
          {naFaixa.map((c, k) => {
            const ini = new Date(c.inicio), fim = new Date(c.fim)
            const top = ((ini.getHours() + ini.getMinutes() / 60) - H0) * ALT
            const alt = Math.max(ALT * 0.7, Math.min((H1 - H0) * ALT - top, ((fim - ini) / 3600000) * ALT))
            const sim = naFaixa.filter((o) => new Date(o.inicio) < fim && new Date(o.fim) > ini)
            const pos = sim.indexOf(c), larg = 100 / sim.length
            return <div key={c.id} className="pl-pos" style={{ top, height: alt, left: `${pos * larg}%`, width: `${larg}%` }}>{cartao(c, vista !== 'dia' && sim.length > 1)}</div>
          })}
        </div>
        {vista === 'dia' && <div className="pl-notas">{nn.map((n) => (
          <div key={n.id} className="pl-nota" onClick={() => setNota(n)}><b>📝 {n.titulo || 'Nota'}</b><p>{n.conteudo}</p></div>))}</div>}
      </div>
    )
  }

  function vistaMes() {
    const ini = segunda(inicioMes(ref)), dias = []
    for (let d = ini; d <= fimMes(ref) || dias.length % 7; d = soma(d, 1)) dias.push(d)
    return (
      <div className="pl-mes">
        {DIAS.map((d) => <div key={d} className="pl-mes-cab">{d}</div>)}
        {dias.map((d, i) => {
          const dia = iso(d), doDia = comps.filter((c) => iso(new Date(c.inicio)) === dia), nn = notas.filter((n) => n.data === dia)
          const itens = [...noDia(eventos, dia).map(evRede), ...doDia.map((c) => cartao(c, true))]
          return (
            <div key={dia} className={`pl-mes-dia cor-${CORES_DIA[i % 7]}${d.getMonth() !== ref.getMonth() ? ' fora' : ''}${dia === iso(new Date()) ? ' hoje' : ''}`} onClick={() => { setRef(d); setVista('dia') }}>
              <b>{d.getDate()}</b>{nn.length > 0 && <span className="pl-nota-ico">📝{nn.length}</span>}
              {itens.slice(0, 3)}{itens.length > 3 && <small>+ {itens.length - 3} compromissos</small>}
            </div>
          )
        })}
      </div>
    )
  }

  const vis = comps.filter((c) => filtro === 'todos' || c.situacao === filtro)
  const tipoObs = vista === 'mes' ? 'mes' : 'semana'
  const inicioObs = iso(tipoObs === 'mes' ? inicioMes(ref) : segunda(ref))
  return (
    <section className="planner">
      <div className="pl-topo">
        <h2>📒 Planner DUCAI</h2>
        <span className="dica">{perfil.ativa?.nome || perfil.escolas?.nome || 'Conta Pessoal'}</span>
        <div className="pl-nav">
          <button onClick={() => mover(-1)}>‹ Anterior</button>
          <button onClick={() => setRef(new Date(new Date().setHours(0, 0, 0, 0)))}>Hoje</button>
          <button onClick={() => mover(1)}>Próximo ›</button>
          <div className="pl-vistas">{['dia', 'semana', 'mes'].map((v) => <button key={v} className={vista === v ? 'ativo' : ''} onClick={() => setVista(v)}>{{ dia: 'Dia', semana: 'Semana', mes: 'Mês' }[v]}</button>)}</div>
        </div>
        <div className="pl-nav">
          <button className="verde" onClick={() => novo(vista === 'dia' ? ref : null)}>+ Novo compromisso</button>
          <button onClick={() => setNota({ data: iso(ref), titulo: '', conteudo: '' })}>Inserir nota</button>
          <button onClick={() => setImprimir({ tipo: 'semana', dia: iso(ref), semana: iso(segunda(ref)), de: iso(de), ate: iso(ate), mes: ref.getMonth(), ano: ref.getFullYear() })}>🖨 Imprimir planner</button>
          <button onClick={() => setRelatorio({ mes: ref.getMonth(), ano: ref.getFullYear(), titulo: 'Relatório do Planner', pris: ['alta', 'media', 'baixa', 'nd'], sits: Object.keys(SITUACOES), detalhes: true, obs: true, notas: true, comentario: '' })}>Gerar relatório</button>
          {comAgenda && agenda !== undefined && <button onClick={() => setVerAgenda(true)}>📅 Google Agenda{agenda ? ' ✓' : ''}</button>}
        </div>
      </div>
      <h3 className="pl-titulo">{titulo}</h3>

      <div className="pl-prioridades">
        <div className="pl-filtro">{[['todos', 'Todos'], ['pendente', 'Pendentes'], ['cumprido', 'Cumpridos'], ['nao_cumprido', 'Não cumpridos']].map(([k, n]) => <button key={k} className={filtro === k ? 'ativo' : ''} onClick={() => setFiltro(k)}>{n}</button>)}</div>
        {PRIORIDADES.map((p) => (
          <div key={p.id} className={`pl-quadro q-${p.id}`}>
            <h4>{p.nome.toUpperCase()} PRIORIDADE</h4>
            {vis.filter((c) => c.prioridade === p.id).map((c) => <div key={c.id} className="pl-q-item" onClick={() => abrir(c)}>
              <span>{c.situacao === 'cumprido' ? '✓ ' : c.situacao === 'nao_cumprido' ? '✗ ' : ''}{c.titulo}</span><small>{new Date(c.inicio).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} {c.dia_inteiro ? '' : hora(c.inicio)} · {SITUACOES[c.situacao]}</small></div>)}
            {!vis.some((c) => c.prioridade === p.id) && <small className="dica">Nada neste período.</small>}
          </div>
        ))}
        {vis.some((c) => !c.prioridade) && <div className="pl-quadro q-nd"><h4>PRIORIDADE NÃO DEFINIDA</h4>{vis.filter((c) => !c.prioridade).map((c) => <div key={c.id} className="pl-q-item" onClick={() => abrir(c)}><span>{c.titulo}</span><small>Definir prioridade</small></div>)}</div>}
      </div>

      {vista === 'mes' ? vistaMes() : <div className={`pl-semana ${vista}`}>{(vista === 'dia' ? [ref] : Array.from({ length: 7 }, (_, i) => soma(de, i))).map((d, i) => colunaDia(d, vista === 'dia' ? (ref.getDay() + 6) % 7 : i))}</div>}
      {!rede ? <p className="dica">Escolha uma escola de trabalho (TROCAR VÍNCULO) para ver o calendário oficial da rede.</p>
        : !eventos.some((e) => e.tipo !== 'erer') && <p className="dica">🏛 Datas do calendário oficial da rede aparecem aqui quando a administração publica o calendário do ano.</p>}

      <Observacao key={tipoObs + inicioObs + escola} perfil={perfil} escola={escola} tipo={tipoObs} inicio={inicioObs} />
      {msg && <p className="aviso">{msg}</p>}
      {verAgenda && <GoogleAgenda agenda={agenda} recarregar={carregarAgenda} fechar={() => setVerAgenda(false)} />}
      {editor && <Editor avulso={comAgenda && agenda === null} c={editor} escola={escola} fechar={(ok) => { setEditor(null); if (ok) carregar() }} />}
      {nota && <Nota n={nota} escola={escola} fechar={(ok) => { setNota(null); if (ok) carregar() }} />}
      {imprimir && <Imprimir cfg={imprimir} setCfg={setImprimir} perfil={perfil} escola={escola} rede={rede} />}
      {cumprir && <div className="modal" onClick={(e) => e.target === e.currentTarget && setCumprir(null)}>
        <form className="modal-caixa janela-escola" onSubmit={async (e) => {
          e.preventDefault()
          const { error } = await supabase.from('compromissos').update({ situacao: 'cumprido', situacao_obs: cumprir.obs.trim() || null }).eq('id', cumprir.c.id)
          if (error) return setMsg('Erro: ' + error.message)
          setCumprir(null); carregar()
        }}>
          <h3>✓ Compromisso cumprido</h3>
          <p><b>{cumprir.c.titulo}</b> · {new Date(cumprir.c.inicio).toLocaleDateString('pt-BR')}{cumprir.c.dia_inteiro ? '' : ' · ' + hora(cumprir.c.inicio)}</p>
          <textarea rows={3} autoFocus placeholder="Observação: o que foi relevante (opcional)" value={cumprir.obs} onChange={(e) => setCumprir({ ...cumprir, obs: e.target.value })} />
          <div className="linha"><button>Marcar como cumprido</button><button type="button" className="link" onClick={() => setCumprir(null)}>Cancelar</button></div>
        </form>
      </div>}
      {relatorio && <Relatorio cfg={relatorio} setCfg={setRelatorio} perfil={perfil} escola={escola} />}
    </section>
  )
}

function Editor({ c, escola, avulso, fechar }) {
  const [f, setF] = useState(c)
  const [msg, setMsg] = useState('')
  const m = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  async function salvar(e) {
    e.preventDefault()
    const inicio = new Date(`${f.data}T${f.dia_inteiro ? '00:00' : f.hi}`), fim = new Date(`${f.data}T${f.dia_inteiro ? '23:59' : f.hf}`)
    if (fim < inicio) return setMsg('O horário final deve ser depois do inicial.')
    const dados = { titulo: f.titulo.trim(), descricao: f.descricao || null, inicio: inicio.toISOString(), fim: fim.toISOString(), dia_inteiro: f.dia_inteiro, prioridade: f.prioridade || null, situacao: f.situacao, situacao_obs: f.situacao_obs || null }
    const r = f.id ? await supabase.from('compromissos').update(dados).eq('id', f.id) : await supabase.from('compromissos').insert({ ...dados, escola_id: escola })
    if (r.error) return setMsg('Erro: ' + r.error.message)
    fechar(true)
  }
  async function excluir() {
    const { error } = await supabase.from('compromissos').delete().eq('id', f.id)
    if (error) setMsg('Erro: ' + error.message); else fechar(true)
  }
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <form className="modal-caixa janela-escola" onSubmit={salvar}>
        <h3>{f.id ? 'Compromisso' : 'Novo compromisso'}</h3>
        <input placeholder="Título" value={f.titulo} onChange={m('titulo')} required />
        <div className="linha">
          <label className="campo-rotulo">Data<input type="date" value={f.data} onChange={m('data')} required /></label>
          {!f.dia_inteiro && <><label className="campo-rotulo">Início<input type="time" value={f.hi} onChange={m('hi')} required /></label>
            <label className="campo-rotulo">Fim<input type="time" value={f.hf} onChange={m('hf')} required /></label></>}
        </div>
        <label className="caixa caixa-linha"><input type="checkbox" checked={f.dia_inteiro} onChange={m('dia_inteiro')} /> Dia inteiro</label>
        <label className="campo-rotulo">Prioridade
          <select value={f.prioridade || ''} onChange={m('prioridade')}>{!f.prioridade && <option value="">Prioridade não definida</option>}<option value="alta">Alta</option><option value="media">Média</option><option value="baixa">Baixa</option></select></label>
        <textarea placeholder="Descrição (opcional)" rows={2} value={f.descricao || ''} onChange={m('descricao')} />
        {f.id && <>
          <label className="campo-rotulo">Situação
            <select value={f.situacao} onChange={m('situacao')}>{Object.entries(SITUACOES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <input placeholder="Observação sobre a situação (opcional)" value={f.situacao_obs || ''} onChange={m('situacao_obs')} />
          {f.situacao_em && <small className="dica">Situação registrada em {new Date(f.situacao_em).toLocaleString('pt-BR')}.</small>}
          {encerradoSemInfo(f) && <small className="dica">Horário encerrado — cumprimento ainda não informado.</small>}
          {avulso && c.situacao !== 'cancelado' && <a href={linkCompromisso(c)} target="_blank" rel="noreferrer">📅 Adicionar ao Google Agenda</a>}
        </>}
        {msg && <p className="aviso">{msg}</p>}
        <div className="linha"><button>Salvar</button>{f.id && <button type="button" className="link" onClick={excluir}>Excluir</button>}<button type="button" className="link" onClick={() => fechar()}>Cancelar</button></div>
      </form>
    </div>
  )
}

function Nota({ n, escola, fechar }) {
  const [f, setF] = useState(n)
  const [msg, setMsg] = useState('')
  async function salvar(e) {
    e.preventDefault()
    const dados = { data: f.data, titulo: f.titulo || null, conteudo: f.conteudo, atualizado_em: new Date().toISOString() }
    const r = f.id ? await supabase.from('notas_dia').update(dados).eq('id', f.id) : await supabase.from('notas_dia').insert({ ...dados, escola_id: escola })
    if (r.error) setMsg('Erro: ' + r.error.message); else fechar(true)
  }
  async function excluir() { const { error } = await supabase.from('notas_dia').delete().eq('id', f.id); if (error) setMsg('Erro: ' + error.message); else fechar(true) }
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <form className="modal-caixa janela-escola" onSubmit={salvar}>
        <h3>📝 Nota do dia</h3>
        <div className="linha">
          <label className="campo-rotulo" style={{ flex: '0 1 170px' }}>Data<input type="date" value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} required /></label>
          <label className="campo-rotulo">Título (opcional)<input placeholder="Ex.: Reunião com a família" value={f.titulo || ''} onChange={(e) => setF({ ...f, titulo: e.target.value })} /></label>
        </div>
        <textarea placeholder="Escreva a nota" rows={4} value={f.conteudo} onChange={(e) => setF({ ...f, conteudo: e.target.value })} required />
        <small className="dica">A nota é um registro do dia: não é compromisso e não conta como cumprido ou não cumprido.</small>
        {msg && <p className="aviso">{msg}</p>}
        <div className="linha"><button>Salvar nota</button>{f.id && <button type="button" className="link" onClick={excluir}>Excluir</button>}<button type="button" className="link" onClick={() => fechar()}>Cancelar</button></div>
      </form>
    </div>
  )
}

// Observações gerais da semana ou do mês, com salvamento automático
function Observacao({ perfil, escola, tipo, inicio }) {
  const [txt, setTxt] = useState('')
  const [id, setId] = useState(null)
  const [st, setSt] = useState('')
  const pronto = useRef(false)
  useEffect(() => {
    let q = supabase.from('observacoes_periodo').select('id,texto').eq('perfil_id', perfil.id).eq('tipo', tipo).eq('inicio', inicio)
    q = escola ? q.eq('escola_id', escola) : q.is('escola_id', null)
    q.maybeSingle().then(({ data }) => { setTxt(data?.texto || ''); setId(data?.id || null); pronto.current = true })
  }, [])
  useEffect(() => {
    if (!pronto.current) return
    setSt('Salvando...')
    const h = setTimeout(async () => {
      const r = id ? await supabase.from('observacoes_periodo').update({ texto: txt, atualizado_em: new Date().toISOString() }).eq('id', id)
        : await supabase.from('observacoes_periodo').insert({ tipo, inicio, texto: txt, escola_id: escola }).select('id').single()
      if (r.error) return setSt('Não foi possível salvar — tentar novamente.')
      if (!id && r.data) setId(r.data.id)
      setSt('Salvo.')
    }, 1200)
    return () => clearTimeout(h)
  }, [txt])
  return (
    <div className="bloco b-azul pl-obs">
      <h3>Observações gerais {tipo === 'mes' ? 'do mês' : 'da semana'} <small className="dica">{st}</small></h3>
      <textarea rows={3} placeholder="Clique para escrever." value={txt} onChange={(e) => setTxt(e.target.value)} />
    </div>
  )
}

// Relatório mensal em PDF (impressão do navegador), com os mesmos registros do planner
function Relatorio({ cfg, setCfg, perfil, escola }) {
  const [dados, setDados] = useState(null)
  const de = new Date(cfg.ano, cfg.mes, 1), ate = fimMes(de)
  const marca = (k, v) => setCfg({ ...cfg, [k]: cfg[k].includes(v) ? cfg[k].filter((x) => x !== v) : [...cfg[k], v] })
  async function gerar() {
    let o = supabase.from('observacoes_periodo').select('tipo,inicio,texto').eq('perfil_id', perfil.id).gte('inicio', iso(soma(de, -6))).lte('inicio', iso(ate))
    o = escola ? o.eq('escola_id', escola) : o.is('escola_id', null)
    const [c, n, ob] = await Promise.all([carregarCompromissos(perfil, escola, de, ate), carregarNotas(perfil, escola, de, ate), o])
    const lista = (c.data || []).filter((x) => cfg.pris.includes(x.prioridade || 'nd') && cfg.sits.includes(x.situacao))
    setDados({ lista, notas: n.data || [], obs: (ob.data || []).filter((x) => x.texto.trim()), em: new Date() })
  }
  const conta = (f) => dados.lista.filter(f).length
  const parcial = dados && ate >= new Date(new Date().setHours(0, 0, 0, 0))
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && setCfg(null)}>
      <div className="modal-caixa">
        <div className="modal-barra"><b>Gerar relatório do Planner</b>{dados && <button onClick={() => window.print()}>Salvar em PDF / imprimir</button>}<button className="link" onClick={() => setCfg(null)}>Fechar</button></div>
        {!dados ? <div className="janela-escola" style={{ maxWidth: 'none' }}>
          <div className="linha">
            <label className="campo-rotulo">Mês<select value={cfg.mes} onChange={(e) => setCfg({ ...cfg, mes: +e.target.value })}>{MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
            <label className="campo-rotulo">Ano<input type="number" value={cfg.ano} onChange={(e) => setCfg({ ...cfg, ano: +e.target.value })} /></label>
            <label className="campo-rotulo">Título<input value={cfg.titulo} onChange={(e) => setCfg({ ...cfg, titulo: e.target.value })} /></label>
          </div>
          <div className="linha">Prioridades: {[['alta', 'Alta'], ['media', 'Média'], ['baixa', 'Baixa'], ['nd', 'Não definida']].map(([k, n]) => <label key={k} className="caixa"><input type="checkbox" checked={cfg.pris.includes(k)} onChange={() => marca('pris', k)} /> {n}</label>)}</div>
          <div className="linha">Situações: {Object.entries(SITUACOES).map(([k, n]) => <label key={k} className="caixa"><input type="checkbox" checked={cfg.sits.includes(k)} onChange={() => marca('sits', k)} /> {n}</label>)}</div>
          <div className="linha">{[['detalhes', 'Detalhes dos compromissos'], ['obs', 'Observações da semana e do mês'], ['notas', 'Notas diárias']].map(([k, n]) => <label key={k} className="caixa"><input type="checkbox" checked={cfg[k]} onChange={(e) => setCfg({ ...cfg, [k]: e.target.checked })} /> {n}</label>)}</div>
          <textarea rows={2} placeholder="Comentário final (opcional)" value={cfg.comentario} onChange={(e) => setCfg({ ...cfg, comentario: e.target.value })} />
          <button onClick={gerar}>Gerar</button>
        </div> : <div className="pl-rel">
          <h2>DUCAI · {cfg.titulo}</h2>
          <p><b>{perfil.nome}</b> · {MESES[cfg.mes]} de {cfg.ano} · {perfil.ativa?.nome || perfil.escolas?.nome || 'Conta Pessoal'}</p>
          <p className="dica">Emitido em {dados.em.toLocaleString('pt-BR')} (horário de Brasília). {parcial ? `Relatório parcial — posição em ${dados.em.toLocaleString('pt-BR')}.` : 'Período completo; nem todos os compromissos têm cumprimento confirmado.'}</p>
          <table><tbody>
            <tr><td>Total de compromissos</td><td>{dados.lista.length}</td></tr>
            <tr><td>Cumpridos</td><td>{conta((c) => c.situacao === 'cumprido')}</td></tr>
            <tr><td>Não cumpridos</td><td>{conta((c) => c.situacao === 'nao_cumprido')}</td></tr>
            <tr><td>Pendentes dentro do prazo ou futuros</td><td>{conta((c) => c.situacao === 'pendente' && !encerradoSemInfo(c))}</td></tr>
            <tr><td>Horário encerrado e sem confirmação</td><td>{conta(encerradoSemInfo)}</td></tr>
            <tr><td>Cancelados</td><td>{conta((c) => c.situacao === 'cancelado')}</td></tr>
          </tbody></table>
          {cfg.detalhes && <table><thead><tr><th>Data</th><th>Horário</th><th>Compromisso</th><th>Prioridade</th><th>Situação</th></tr></thead><tbody>
            {dados.lista.map((c) => <tr key={c.id}><td>{new Date(c.inicio).toLocaleDateString('pt-BR')}</td><td>{c.dia_inteiro ? 'Dia inteiro' : `${hora(c.inicio)}–${hora(c.fim)}`}</td><td>{c.titulo}{c.situacao_obs ? ` (${c.situacao_obs})` : ''}</td><td>{NOME_PRI[c.prioridade] || 'Não definida'}</td><td>{encerradoSemInfo(c) ? 'Sem confirmação' : SITUACOES[c.situacao]}</td></tr>)}
          </tbody></table>}
          {cfg.obs && dados.obs.map((o) => <p key={o.tipo + o.inicio}><b>Observações {o.tipo === 'mes' ? 'do mês' : `da semana de ${deIso(o.inicio).toLocaleDateString('pt-BR')}`}:</b> {o.texto}</p>)}
          {cfg.notas && dados.notas.map((n) => <p key={n.id}><b>📝 {deIso(n.data).toLocaleDateString('pt-BR')}{n.titulo ? ` · ${n.titulo}` : ''}:</b> {n.conteudo}</p>)}
          {cfg.comentario && <p><b>Comentário final:</b> {cfg.comentario}</p>}
          <p className="dica">Cumprir a agenda não equivale a comprovar a qualidade pedagógica do trabalho.</p>
        </div>}
      </div>
    </div>
  )
}

// Impressão do planner (pedido do usuário, 21/12/2026): dia, semana, período ou mês; folha na horizontal,
// com compromissos (descrição, situação e observação), eventos da rede, notas do dia e observações do período.
// Semanas do mês (segunda a domingo), numeradas 1 a 6; as do início e do fim contam só os dias do mês
function semanasDoMes(ano, mes) {
  const ini = new Date(ano, mes, 1), fim = fimMes(ini), lista = []
  for (let s = segunda(ini); s <= fim; s = soma(s, 7)) lista.push([s < ini ? ini : s, soma(s, 6) > fim ? fim : soma(s, 6)])
  return lista
}
function Imprimir({ cfg, setCfg, perfil, escola, rede }) {
  const [dados, setDados] = useState(null)
  const semMes = cfg.semMes ?? cfg.mes, semAno = cfg.semAno ?? cfg.ano, semanas = semanasDoMes(semAno, semMes)
  const semNum = cfg.semNum ?? Math.max(1, semanas.findIndex(([a, b]) => deIso(cfg.semana) >= a && deIso(cfg.semana) <= b) + 1)
  const intervalo = () => {
    if (cfg.tipo === 'dia') return [deIso(cfg.dia), deIso(cfg.dia)]
    if (cfg.tipo === 'semana') return semanas[Math.min(semNum, semanas.length) - 1]
    if (cfg.tipo === 'mes') { const d = new Date(cfg.ano, cfg.mes, 1); return [d, fimMes(d)] }
    return [deIso(cfg.de), deIso(cfg.ate)]
  }
  async function gerar() {
    const [de, ate] = intervalo()
    if (ate < de) return
    let o = supabase.from('observacoes_periodo').select('tipo,inicio,texto').eq('perfil_id', perfil.id).gte('inicio', iso(soma(de, -6))).lte('inicio', iso(ate))
    o = escola ? o.eq('escola_id', escola) : o.is('escola_id', null)
    const [c, n, ob, ev] = await Promise.all([carregarCompromissos(perfil, escola, de, ate), carregarNotas(perfil, escola, de, ate), o, eventosDaRede(rede, de, ate, municipioDoContexto(perfil))])
    const dias = []; for (let d = new Date(de); d <= ate; d = soma(d, 1)) dias.push(new Date(d))
    setDados({ de, ate, dias, comps: c.data || [], notas: n.data || [], obs: (ob.data || []).filter((x) => x.texto?.trim()), ev: ev || [], em: new Date() })
  }
  const nomePeriodo = (de, ate) => cfg.tipo === 'dia' ? de.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
    : cfg.tipo === 'mes' ? `${MESES[cfg.mes]} de ${cfg.ano}`
    : cfg.tipo === 'semana' ? `Semana ${Math.min(semNum, semanas.length)} de ${MESES[semMes]} de ${semAno} (${de.toLocaleDateString('pt-BR')} a ${ate.toLocaleDateString('pt-BR')})` : `${de.toLocaleDateString('pt-BR')} a ${ate.toLocaleDateString('pt-BR')}`
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && setCfg(null)}>
      <div className="modal-caixa">
        <div className="modal-barra nao-imprimir"><b>Imprimir planner</b>{dados && <><button onClick={() => window.print()}>🖨 Imprimir / salvar em PDF</button><button className="link" onClick={() => setDados(null)}>Mudar período</button></>}<button className="link" onClick={() => setCfg(null)}>Fechar</button></div>
        {!dados ? <div className="janela-escola" style={{ maxWidth: 'none' }}>
          <div className="pl-vistas">{[['dia', 'Dia'], ['semana', 'Semana'], ['periodo', 'Período'], ['mes', 'Mês todo']].map(([k, n]) => <button key={k} type="button" className={cfg.tipo === k ? 'ativo' : ''} onClick={() => setCfg({ ...cfg, tipo: k })}>{n}</button>)}</div>
          <div className="linha">
            {cfg.tipo === 'dia' && <label className="campo-rotulo">Dia<input type="date" value={cfg.dia} onChange={(e) => setCfg({ ...cfg, dia: e.target.value })} /></label>}
            {cfg.tipo === 'semana' && <><label className="campo-rotulo">Mês<select value={semMes} onChange={(e) => setCfg({ ...cfg, semMes: +e.target.value, semNum: 1 })}>{MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
              <label className="campo-rotulo">Ano<input type="number" value={semAno} onChange={(e) => setCfg({ ...cfg, semAno: +e.target.value, semNum: 1 })} /></label>
              <label className="campo-rotulo">Semana<select value={Math.min(semNum, semanas.length)} onChange={(e) => setCfg({ ...cfg, semNum: +e.target.value })}>{semanas.map(([a, b], i) => <option key={i} value={i + 1}>Semana {i + 1} ({a.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} a {b.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })})</option>)}</select></label></>}
            {cfg.tipo === 'periodo' && <><label className="campo-rotulo">De<input type="date" value={cfg.de} onChange={(e) => setCfg({ ...cfg, de: e.target.value })} /></label>
              <label className="campo-rotulo">Até<input type="date" value={cfg.ate} min={cfg.de} onChange={(e) => setCfg({ ...cfg, ate: e.target.value })} /></label></>}
            {cfg.tipo === 'mes' && <><label className="campo-rotulo">Mês<select value={cfg.mes} onChange={(e) => setCfg({ ...cfg, mes: +e.target.value })}>{MESES.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
              <label className="campo-rotulo">Ano<input type="number" value={cfg.ano} onChange={(e) => setCfg({ ...cfg, ano: +e.target.value })} /></label></>}
          </div>
          <p className="dica">A folha sai na horizontal, com todos os compromissos (descrição, prioridade, situação e observação), as datas da rede, as notas e as observações do período.</p>
          <button onClick={gerar}>Gerar</button>
        </div> : <div className="pl-imp">
          <h2>DUCAI · Planner</h2>
          <p><b>{perfil.nome}</b> · {nomePeriodo(dados.de, dados.ate)} · {perfil.ativa?.nome || perfil.escolas?.nome || 'Conta Pessoal'}</p>
          <table><thead><tr><th>Dia</th><th>Horário</th><th>Compromisso</th><th>Descrição</th><th>Prioridade</th><th>Situação</th><th>Observação</th></tr></thead>
            <tbody>{dados.dias.map((d) => {
              const k = iso(d), cs = dados.comps.filter((c) => iso(new Date(c.inicio)) === k), evs = noDia(dados.ev, k), ns = dados.notas.filter((n) => n.data === k)
              if (!cs.length && !evs.length && !ns.length && cfg.tipo !== 'dia') return null
              const rot = <td rowSpan={cs.length + evs.length + ns.length + (!cs.length && !evs.length ? 1 : 0)} className="pl-imp-dia"><b>{DIAS[(d.getDay() + 6) % 7]}</b><br />{d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}</td>
              const linhas = []
              evs.forEach((e, i) => linhas.push(<tr key={k + 'e' + i} className="pl-imp-ev">{!linhas.length && rot}<td colSpan={6}>🏛 {TIPOS_EVENTO[e.tipo] || ''}: {e.titulo}</td></tr>))
              cs.forEach((c) => linhas.push(<tr key={c.id}>{!linhas.length && rot}<td>{c.dia_inteiro ? 'Dia inteiro' : `${hora(c.inicio)}–${hora(c.fim)}`}</td><td><b>{c.titulo}</b></td><td>{c.descricao || ''}</td><td>{NOME_PRI[c.prioridade] || '—'}</td><td>{encerradoSemInfo(c) ? 'Sem confirmação' : SITUACOES[c.situacao]}</td><td>{c.situacao_obs || ''}</td></tr>))
              if (!cs.length && !evs.length) linhas.push(<tr key={k + 'v'}>{rot}<td colSpan={6} className="dica">Sem compromissos.</td></tr>)
              ns.forEach((n) => linhas.push(<tr key={n.id} className="pl-imp-nota"><td colSpan={6}>📝 <b>Nota{n.titulo ? `: ${n.titulo}` : ''}</b> · {n.conteudo}</td></tr>))
              return linhas
            })}</tbody></table>
          {!dados.comps.length && <p className="dica">Nenhum compromisso no período.</p>}
          {dados.obs.map((o) => <p key={o.tipo + o.inicio}><b>Observações {o.tipo === 'mes' ? 'do mês' : `da semana de ${deIso(o.inicio).toLocaleDateString('pt-BR')}`}:</b> {o.texto}</p>)}
          <p className="dica">Emitido em {dados.em.toLocaleString('pt-BR')}.</p>
        </div>}
      </div>
    </div>
  )
}
