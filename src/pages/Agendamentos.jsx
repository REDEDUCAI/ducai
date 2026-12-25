import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { supervisiona } from '../lib/modo'
import { usePendencias } from '../lib/pendencias'
import { confirmar, perguntar } from '../lib/perguntar'
import { iso, deIso, soma, segunda, inicioMes, fimMes, periodo, DIAS, MESES } from '../lib/planner'
import { ESPACOS, SITUACAO } from '../lib/agendamentos'

const dm = (d) => deIso(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
const horario = (a) => (a.inicio ? `${a.inicio.slice(0, 5)} às ${a.fim.slice(0, 5)}` : 'Dia todo')

const CORES_DIA = ['lilas', 'azul', 'agua', 'amarelo', 'coral', 'rosa', 'cinza']
const hojeData = () => new Date(new Date().setHours(0, 0, 0, 0))

// Agenda de cada local, no jeito do Planner (semana ou mês). Pedagogo vê tudo; professor vê os seus e, nos demais, só "Ocupado".
export default function Agendamentos() {
  const { perfil } = useSessao()
  const { recarregar: recarregarAvisos } = usePendencias()
  const escola = perfil.escola_id
  const gestor = perfil.papel === 'admin' || perfil.papel === 'pedagogo'
  const [busca, setBusca] = useSearchParams()
  const hoje = iso(new Date())
  const [ref, setRef] = useState(hojeData())
  const [vista, setVista] = useState(gestor ? 'mes' : 'semana') // pedagogo: todos os locais, por mês
  const [local, setLocal] = useState('informatica')
  const [itens, setItens] = useState(null)
  const [pendentes, setPendentes] = useState([])
  const [turmas, setTurmas] = useState([])
  const [novo, setNovo] = useState(null)
  const [ver, setVer] = useState(null)
  const [msg, setMsg] = useState('')
  const [de, ate] = periodo(vista, ref)
  // Dias exibidos: a semana, ou o mês completado com os dias vizinhos (como no Planner)
  const dias = []
  for (let d = segunda(de); d <= ate || dias.length % 7; d = soma(d, 1)) dias.push(d)

  async function carregar() {
    const [s, p] = await Promise.all([
      supabase.rpc('agenda_espacos', { p_escola: escola, p_de: iso(dias[0]), p_ate: iso(dias[dias.length - 1]) }),
      supabase.from('agendamentos').select('*, turmas(pedagogo_id)').eq('escola_id', escola).eq('situacao', 'pendente').gte('data', hoje).order('data'),
    ])
    if (s.error || p.error) return setMsg('Erro: ' + (s.error || p.error).message)
    setItens(s.data); setPendentes(p.data)
  }
  useEffect(() => { if (escola) carregar() }, [escola, vista, iso(de)])
  useEffect(() => {
    supabase.from('vinculos').select('turmas!inner(id, nome, escola_id, dono_id)').eq('professor_id', perfil.id).eq('turmas.escola_id', escola).is('turmas.dono_id', null)
      .then(({ data }) => setTurmas([...new Map((data || []).map((v) => [v.turmas.id, v.turmas])).values()].sort((a, b) => a.nome.localeCompare(b.nome))))
  }, [escola])

  const pedir = (espaco = local, data = '') => setNovo({ espaco, data, turma: turmas.length === 1 ? turmas[0].id : '', inicio: '', fim: '', atividade: '', erro: '' })
  // Botão "Fazer agendamento" do Início abre direto o pedido
  useEffect(() => { if (busca.get('novo') && turmas.length) { pedir(); setBusca({}, { replace: true }) } }, [busca, turmas])

  async function acao(nome, args) {
    const { error } = await supabase.rpc(nome, args)
    setMsg(error ? error.message : ''); setVer(null); await carregar(); recarregarAvisos()
  }
  // Decide o Pedagogo Supervisor da turma; turma sem supervisor, qualquer pedagogo da escola (o banco confere)
  const decide = (a) => gestor && (perfil.papel === 'admin' || !a.turmas?.pedagogo_id || supervisiona(perfil, a.turmas))
  const aprovar = (a) => acao('decidir_agendamento', { p_id: a.id, p_aprovar: true })
  const recusar = async (a) => { const m = await perguntar('Motivo da recusa (opcional):'); if (m !== null) acao('decidir_agendamento', { p_id: a.id, p_aprovar: false, p_motivo: m }) }
  const cancelar = async (a) => { if (await confirmar(`Cancelar o agendamento de ${dm(a.data)} (${ESPACOS[a.espaco]})?`, 'Cancelar agendamento', 'Voltar')) acao('cancelar_agendamento', { p_id: a.id }) }

  async function enviar(e) {
    e.preventDefault()
    const { error } = await supabase.rpc('solicitar_agendamento', { p_turma: novo.turma, p_espaco: novo.espaco, p_data: novo.data, p_atividade: novo.atividade, p_inicio: novo.inicio || null, p_fim: novo.fim || null })
    if (error) return setNovo({ ...novo, erro: error.message })
    setNovo(null); setMsg('Pedido enviado ao Pedagogo Supervisor.'); setLocal(novo.espaco); if (iso(periodo(vista, deIso(novo.data))[0]) === iso(de)) carregar(); else setRef(deIso(novo.data))
  }

  function dia(local, d, i) {
    const data = iso(d)
    const lista = (itens || []).filter((a) => a.espaco === local && a.data === data).sort((a, b) => (a.criado_em || '').localeCompare(b.criado_em || ''))
    const ativo = lista.some((a) => !['recusado', 'cancelado'].includes(a.situacao))
    const fora = vista === 'mes' && d.getMonth() !== ref.getMonth()
    return (
      <div key={data} className={`${vista === 'mes' ? 'pl-mes-dia' : 'pl-dia'} cor-${CORES_DIA[i % 7]}${fora ? ' fora' : ''}${data === hoje ? ' hoje' : ''}`}>
        <div className="pl-dia-cab"><b>{vista === 'semana' && DIAS[i % 7] + ' '}{d.getDate()}</b></div>
        {lista.map((a, k) => (a.situacao === 'ocupado' ? <span key={k} className="ag-item ag-ocupado">Ocupado</span>
          : <button key={a.id} type="button" className={'ag-item ag-' + a.situacao} onClick={() => setVer({ ...a, turmas: pendentes.find((p) => p.id === a.id)?.turmas })}>
            <b>{gestor ? a.professor_nome : SITUACAO[a.situacao]}</b><small>{a.turma_nome} · {horario(a)}</small>{gestor && <small>{SITUACAO[a.situacao]}</small>}
          </button>))}
        {!ativo && itens && (turmas.length > 0 && data >= hoje ? <button type="button" className="ag-livre" onClick={() => pedir(local, data)}>+ Agendar</button> : !lista.length && <small className="dica">Livre</small>)}
      </div>
    )
  }
  const mover = (n) => setRef(vista === 'semana' ? soma(ref, 7 * n) : new Date(ref.getFullYear(), ref.getMonth() + n, 1))
  const titulo = vista === 'semana' ? `Semana de ${de.toLocaleDateString('pt-BR')} a ${ate.toLocaleDateString('pt-BR')}` : `${MESES[ref.getMonth()][0].toUpperCase() + MESES[ref.getMonth()].slice(1)} de ${ref.getFullYear()}`

  if (!escola) return <section><h2>📍 Agendamentos</h2><p className="dica">Entre em uma escola para ver os agendamentos.</p></section>
  return (
    <section className="planner">
      <div className="linha entre"><h2>📍 Agendamentos</h2>{turmas.length > 0 && <button onClick={() => pedir()}>+ Fazer agendamento</button>}</div>
      <p className="dica">Cada local aceita um agendamento por dia. O pedido é autorizado pelo Pedagogo Supervisor.</p>
      {msg && <p className="aviso">{msg}</p>}
      {gestor && <div className="cartao">
        <h3>⏳ Agendamentos pendentes ({pendentes.length})</h3>
        {!pendentes.length && <p className="dica">Nenhum pedido aguardando.</p>}
        {pendentes.map((a) => <div key={a.id} className="ag-pendente">
          <span><b>{dm(a.data)} · {ESPACOS[a.espaco]}</b><small>{a.professor_nome} · {a.turma_nome} · {horario(a)} · {a.atividade}</small></span>
          {decide(a) ? <span className="ag-botoes"><button onClick={() => aprovar(a)}>✓ Aprovar</button><button className="btn-secundario" onClick={() => recusar(a)}>Recusar</button></span>
            : <small className="dica">Aguarda o supervisor da turma</small>}
        </div>)}
      </div>}
      {!gestor && <div className="pl-nav ag-locais">
        <div className="pl-vistas">{Object.entries(ESPACOS).map(([k, n]) => <button key={k} className={local === k ? 'ativo' : ''} onClick={() => setLocal(k)}>{n}</button>)}</div>
      </div>}
      <div className="pl-nav">
        <button onClick={() => mover(-1)}>‹ Anterior</button>
        <button onClick={() => setRef(hojeData())}>Hoje</button>
        <button onClick={() => mover(1)}>Próximo ›</button>
        <div className="pl-vistas">{[['semana', 'Semana'], ['mes', 'Mês']].map(([v, n]) => <button key={v} className={vista === v ? 'ativo' : ''} onClick={() => setVista(v)}>{n}</button>)}</div>
      </div>
      {!itens && <p className="dica">Carregando...</p>}
      {/* Pedagogo: todos os locais na mesma página, um abaixo do outro. Professor: o local escolhido. */}
      {(gestor ? Object.keys(ESPACOS) : [local]).map((k) => <div key={k} className="ag-local">
        <h3 className="pl-titulo">{ESPACOS[k]} · {titulo}</h3>
        {vista === 'semana' ? <div className="pl-semana">{dias.map((d, i) => dia(k, d, i))}</div>
          : <div className="pl-mes ag-mes">{DIAS.map((d) => <div key={d} className="pl-mes-cab">{d}</div>)}{dias.map((d, i) => dia(k, d, i))}</div>}
      </div>)}

      {novo && <div className="modal" onClick={(e) => e.target === e.currentTarget && setNovo(null)}>
        <form className="modal-caixa janela-escola" onSubmit={enviar}>
          <h3>📍 Fazer agendamento</h3>
          <label>Local<select required value={novo.espaco} onChange={(e) => setNovo({ ...novo, espaco: e.target.value })}><option value="">Escolha</option>{Object.entries(ESPACOS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
          <label>Data<input type="date" required min={hoje} value={novo.data} onChange={(e) => setNovo({ ...novo, data: e.target.value })} /></label>
          <label>Turma<select required value={novo.turma} onChange={(e) => setNovo({ ...novo, turma: e.target.value })}><option value="">Escolha</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
          <div className="linha">
            <label className="campo-rotulo">Início (opcional)<input type="time" value={novo.inicio} required={!!novo.fim} onChange={(e) => setNovo({ ...novo, inicio: e.target.value })} /></label>
            <label className="campo-rotulo">Fim (opcional)<input type="time" value={novo.fim} required={!!novo.inicio} onChange={(e) => setNovo({ ...novo, fim: e.target.value })} /></label>
          </div>
          <label>Atividade<textarea required maxLength={500} rows={2} value={novo.atividade} onChange={(e) => setNovo({ ...novo, atividade: e.target.value })} /></label>
          {novo.erro && <p className="aviso">{novo.erro}</p>}
          <div className="linha"><button>Enviar pedido</button><button type="button" className="link" onClick={() => setNovo(null)}>Cancelar</button></div>
        </form>
      </div>}

      {ver && <div className="modal" onClick={(e) => e.target === e.currentTarget && setVer(null)}>
        <div className="modal-caixa janela-escola">
          <h3>📍 {ESPACOS[ver.espaco]}</h3>
          <p><b>{dm(ver.data)}</b> · {horario(ver)} · {SITUACAO[ver.situacao]}</p>
          <p>{ver.professor_nome} · {ver.turma_nome}<br />{ver.atividade}</p>
          {ver.decidido_nome && <p className="dica">{ver.situacao === 'recusado' ? 'Recusado' : 'Decidido'} por {ver.decidido_nome}{ver.motivo ? `: ${ver.motivo}` : ''}</p>}
          <div className="linha">
            {ver.situacao === 'pendente' && decide(ver) && <><button onClick={() => aprovar(ver)}>✓ Aprovar</button><button className="btn-secundario" onClick={() => recusar(ver)}>Recusar</button></>}
            {['pendente', 'aprovado'].includes(ver.situacao) && (ver.professor_id === perfil.id || decide(ver)) && <button className="btn-secundario" onClick={() => cancelar(ver)}>Cancelar agendamento</button>}
            <button className="link" onClick={() => setVer(null)}>Fechar</button>
          </div>
        </div>
      </div>}
    </section>
  )
}
