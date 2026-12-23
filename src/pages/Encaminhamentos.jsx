import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { usePendencias } from '../lib/pendencias'
import { minhasTurmas } from './Nota10'
import NomeAluno from '../components/NomeAluno'
import { podeEncaminhar, recebeEncaminhamento, TIPOS_ENCAMINHAMENTO } from '../lib/encaminhar'

// Encaminhar aluno ao pedagógico (pedido do usuário, 21/12/2026): o professor encaminha; o pedagogo atende (ou
// reencaminha) e faz a devolutiva no próprio registro, que volta ao professor. O atendimento entra também na ficha do aluno (intervenções).
const data = (d) => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function Encaminhamentos() {
  const { perfil } = useSessao()
  const { recarregar } = usePendencias() || {}
  // Destino escolhido pelo professor: pedagogo ou coordenador de turno (pedido do usuário, 21/12/2026)
  const recebe = (x) => perfil.papel === 'admin' || (perfil.papel === 'pedagogo' && (x.destino || 'pedagogo') === 'pedagogo') || (perfil.coordenacao && x.destino === 'coordenacao')
  const gestor = recebeEncaminhamento(perfil)
  const encaminha = podeEncaminhar(perfil)
  const [destino, setDestino] = useState('pedagogo')
  const [tipo, setTipo] = useState('')
  const [turmas, setTurmas] = useState([])
  const [turma, setTurma] = useState('')
  const [alunos, setAlunos] = useState([])
  const [aluno, setAluno] = useState('')
  const [motivo, setMotivo] = useState('')
  const [lista, setLista] = useState([])
  const [resp, setResp] = useState({})
  const [msg, setMsg] = useState('')

  useEffect(() => { minhasTurmas(perfil).then((t) => { setTurmas(t); if (t.length === 1) setTurma(t[0].id) }) }, [perfil.id])
  useEffect(() => { setAluno(''); if (turma) supabase.from('alunos').select('id,nome,numero').eq('turma_id', turma).eq('ativo', true).order('numero', { nullsFirst: false }).order('nome').then(({ data: d }) => setAlunos(d || [])) }, [turma])
  async function ler() {
    const { data: d } = await supabase.from('encaminhamentos').select('*,alunos(nome),turmas(nome),prof:perfis!professor_id(nome),ped:perfis!atendido_por(nome),reenc:perfis!reencaminhado_por(nome)').order('criado_em', { ascending: false }).limit(200)
    setLista(d || [])
    // Devolutivas abertas por aqui contam como vistas pelo professor
    const novas = (d || []).filter((x) => x.professor_id === perfil.id && x.devolutiva && !x.visto_professor).map((x) => x.id)
    if (novas.length) { await supabase.from('encaminhamentos').update({ visto_professor: true }).in('id', novas); recarregar?.() }
  }
  useEffect(() => { ler() }, [])

  async function encaminhar() {
    if (!turma || !aluno) return setMsg('Escolha a turma e o aluno.')
    if (!tipo) return setMsg('Marque se o motivo é pedagógico ou disciplinar.')
    if (motivo.trim().length < 5) return setMsg('Descreva o motivo do encaminhamento.')
    const { error } = await supabase.from('encaminhamentos').insert({ turma_id: turma, aluno_id: aluno, motivo: motivo.trim(), destino, tipo })
    if (error) return setMsg('Erro: ' + error.message)
    setMotivo(''); setTipo(''); setAluno(''); setMsg((destino === 'coordenacao' ? '✓ Aluno encaminhado à coordenação.' : '✓ Aluno encaminhado ao pedagogo.') + ' A devolutiva aparecerá aqui e no sino 🔔.'); ler()
  }
  async function responder(x) {
    const texto = (resp[x.id] || '').trim()
    if (texto.length < 5) return setMsg('Escreva a devolutiva do atendimento.')
    const { error } = await supabase.from('encaminhamentos').update({ devolutiva: texto }).eq('id', x.id)
    if (error) return setMsg('Erro: ' + error.message)
    setMsg('✓ Devolutiva registrada. O professor foi avisado e o atendimento entrou na ficha do aluno.'); ler(); recarregar?.()
  }

  async function reencaminhar(x) {
    const para = x.destino === 'coordenacao' ? 'ao pedagogo' : 'à coordenação'
    if (!window.confirm(`Reencaminhar ${x.alunos?.nome || 'o aluno'} ${para}?`)) return
    const { error } = await supabase.rpc('reencaminhar_encaminhamento', { p_id: x.id })
    if (error) return setMsg('Erro: ' + error.message)
    setMsg(`✓ Encaminhamento reencaminhado ${para}.`); ler(); recarregar?.()
  }

  const meus = lista.filter((x) => x.professor_id === perfil.id)
  const recebidos = gestor ? lista.filter((x) => recebe(x) && (x.professor_id !== perfil.id || perfil.papel === 'admin')) : []
  const pendentes = recebidos.filter((x) => !x.devolutiva)
  const passados = gestor ? lista.filter((x) => x.reencaminhado_por === perfil.id && !recebidos.includes(x)) : []
  const atendidos = [...recebidos, ...passados].filter((x) => x.devolutiva)
  const Item = ({ x, comResposta }) => (
    <div className="cartao enc-item">
      <div><b><NomeAluno id={x.aluno_id} nome={x.alunos?.nome} /></b> · Turma {x.turmas?.nome} · <span className="selo">{x.destino === 'coordenacao' ? 'Coordenação' : 'Pedagogo'}</span> <small className="dica">· {data(x.criado_em)} · por {x.prof?.nome}</small></div>
      <div><b>Motivo ({TIPOS_ENCAMINHAMENTO[x.tipo]?.toLowerCase()}):</b> {x.motivo}</div>
      {x.reencaminhado_em && <div><small className="dica">Reencaminhado por {x.reenc?.nome}, {data(x.reencaminhado_em)}</small></div>}
      {x.devolutiva ? <div className="enc-dev"><b>Devolutiva {x.destino === 'coordenacao' ? 'da coordenação' : 'do pedagogo'}</b> <small className="dica">({x.ped?.nome}, {data(x.atendido_em)})</small>: {x.devolutiva}</div>
        : comResposta ? <><label className="campo">Atendimento e devolutiva ao professor<textarea rows={3} value={resp[x.id] || ''} onChange={(e) => setResp({ ...resp, [x.id]: e.target.value })} /></label>
          <div className="linha"><button onClick={() => responder(x)}>Registrar atendimento e devolutiva</button>
            <button className="link" onClick={() => reencaminhar(x)}>Reencaminhar {x.destino === 'coordenacao' ? 'ao pedagogo' : 'à coordenação'}</button></div></>
          : <span className="selo alerta">Aguardando atendimento do pedagógico</span>}
    </div>
  )

  return (
    <section>
      <h2>📨 {encaminha ? 'Encaminhar aluno' : 'Encaminhamentos'}</h2>
      {encaminha && <>
        <fieldset><legend>Novo encaminhamento</legend>
          <div className="linha">
            <label className="campo">Turma<select value={turma} onChange={(e) => setTurma(e.target.value)}><option value="">Escolha</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
            <label className="campo">Aluno<select value={aluno} onChange={(e) => setAluno(e.target.value)} disabled={!turma}><option value="">Escolha</option>{alunos.map((a) => <option key={a.id} value={a.id}>{a.numero ? a.numero + '. ' : ''}{a.nome}</option>)}</select></label>
          </div>
          <div className="campo"><span>Encaminhar para</span><div className="linha">
            <label className={'caixa escolha' + (destino === 'pedagogo' ? ' marcada' : '')}><input type="radio" name="destino" checked={destino === 'pedagogo'} onChange={() => setDestino('pedagogo')} /> Pedagogo</label>
            <label className={'caixa escolha' + (destino === 'coordenacao' ? ' marcada' : '')}><input type="radio" name="destino" checked={destino === 'coordenacao'} onChange={() => setDestino('coordenacao')} /> Coordenador de turno</label>
          </div></div>
          <div className="campo"><span>Tipo de motivo</span><div className="linha">
          {Object.entries(TIPOS_ENCAMINHAMENTO).map(([k, v]) => <label key={k} className={'caixa escolha' + (tipo === k ? ' marcada' : '')}><input type="radio" name="tipo" checked={tipo === k} onChange={() => setTipo(k)} /> {v}</label>)}
        </div></div>
        <label className="campo">Motivo do encaminhamento<textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="O que aconteceu, desde quando, o que você já tentou..." /></label>
          <button onClick={encaminhar}>Encaminhar</button>
        </fieldset>
      </>}
      {msg && <p className="aviso">{msg}</p>}
      {gestor && <>
        <h3>Recebidos para atender ({pendentes.length})</h3>
        {pendentes.map((x) => <Item key={x.id} x={x} comResposta />)}
        {!pendentes.length && <p className="dica">Nenhum encaminhamento aguardando atendimento.</p>}
      </>}
      {passados.some((x) => !x.devolutiva) && <>
        <h3>Reencaminhados, aguardando retorno ({passados.filter((x) => !x.devolutiva).length})</h3>
        {passados.filter((x) => !x.devolutiva).map((x) => <Item key={x.id} x={x} />)}
      </>}
      {(encaminha || meus.length > 0) && <>
        <h3>Meus encaminhamentos ({meus.length})</h3>
        {meus.map((x) => <Item key={x.id} x={x} />)}
        {!meus.length && <p className="dica">Você ainda não encaminhou nenhum aluno.</p>}
      </>}
      {atendidos.length > 0 && <details><summary>Já atendidos ({atendidos.length})</summary>
        {atendidos.map((x) => <Item key={x.id} x={x} />)}</details>}
    </section>
  )
}
