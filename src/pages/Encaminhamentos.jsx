import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { usePendencias } from '../lib/pendencias'
import { minhasTurmas } from './Nota10'
import NomeAluno from '../components/NomeAluno'

// Encaminhar aluno ao pedagógico (pedido do usuário, 21/12/2026): o professor encaminha; o pedagogo atende e faz a
// devolutiva no próprio registro, que volta ao professor. O atendimento entra também na ficha do aluno (intervenções).
const data = (d) => new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function Encaminhamentos() {
  const { perfil } = useSessao()
  const { recarregar } = usePendencias() || {}
  const gestor = perfil.papel === 'admin' || perfil.papel === 'pedagogo'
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
    const { data: d } = await supabase.from('encaminhamentos').select('*,alunos(nome),turmas(nome),prof:perfis!professor_id(nome),ped:perfis!atendido_por(nome)').order('criado_em', { ascending: false }).limit(200)
    setLista(d || [])
    // Devolutivas abertas por aqui contam como vistas pelo professor
    const novas = (d || []).filter((x) => x.professor_id === perfil.id && x.devolutiva && !x.visto_professor).map((x) => x.id)
    if (novas.length) { await supabase.from('encaminhamentos').update({ visto_professor: true }).in('id', novas); recarregar?.() }
  }
  useEffect(() => { ler() }, [])

  async function encaminhar() {
    if (!turma || !aluno) return setMsg('Escolha a turma e o aluno.')
    if (motivo.trim().length < 5) return setMsg('Descreva o motivo do encaminhamento.')
    const { error } = await supabase.from('encaminhamentos').insert({ turma_id: turma, aluno_id: aluno, motivo: motivo.trim() })
    if (error) return setMsg('Erro: ' + error.message)
    setMotivo(''); setAluno(''); setMsg('✓ Aluno encaminhado ao pedagógico. A devolutiva aparecerá aqui e no sino 🔔.'); ler()
  }
  async function responder(x) {
    const texto = (resp[x.id] || '').trim()
    if (texto.length < 5) return setMsg('Escreva a devolutiva do atendimento.')
    const { error } = await supabase.from('encaminhamentos').update({ devolutiva: texto }).eq('id', x.id)
    if (error) return setMsg('Erro: ' + error.message)
    setMsg('✓ Devolutiva registrada. O professor foi avisado e o atendimento entrou na ficha do aluno.'); ler(); recarregar?.()
  }

  const meus = lista.filter((x) => x.professor_id === perfil.id)
  const recebidos = gestor ? lista.filter((x) => x.professor_id !== perfil.id || perfil.papel === 'admin') : []
  const pendentes = recebidos.filter((x) => !x.devolutiva)
  const Item = ({ x, comResposta }) => (
    <div className="cartao enc-item">
      <div><b><NomeAluno id={x.aluno_id} nome={x.alunos?.nome} /></b> · Turma {x.turmas?.nome} <small className="dica">· {data(x.criado_em)} · por {x.prof?.nome}</small></div>
      <div><b>Motivo:</b> {x.motivo}</div>
      {x.devolutiva ? <div className="enc-dev"><b>Devolutiva do pedagógico</b> <small className="dica">({x.ped?.nome}, {data(x.atendido_em)})</small>: {x.devolutiva}</div>
        : comResposta ? <><label className="campo">Atendimento e devolutiva ao professor<textarea rows={3} value={resp[x.id] || ''} onChange={(e) => setResp({ ...resp, [x.id]: e.target.value })} /></label>
          <button onClick={() => responder(x)}>Registrar atendimento e devolutiva</button></>
          : <span className="selo alerta">Aguardando atendimento do pedagógico</span>}
    </div>
  )

  return (
    <section>
      <h2>📨 Encaminhar aluno ao pedagógico</h2>
      <fieldset><legend>Novo encaminhamento</legend>
        <div className="linha">
          <label className="campo">Turma<select value={turma} onChange={(e) => setTurma(e.target.value)}><option value="">Escolha</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
          <label className="campo">Aluno<select value={aluno} onChange={(e) => setAluno(e.target.value)} disabled={!turma}><option value="">Escolha</option>{alunos.map((a) => <option key={a.id} value={a.id}>{a.numero ? a.numero + '. ' : ''}{a.nome}</option>)}</select></label>
        </div>
        <label className="campo">Motivo do encaminhamento<textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="O que aconteceu, desde quando, o que você já tentou..." /></label>
        <button onClick={encaminhar}>Encaminhar</button>
      </fieldset>
      {msg && <p className="aviso">{msg}</p>}
      {gestor && <>
        <h3>Recebidos para atender ({pendentes.length})</h3>
        {pendentes.map((x) => <Item key={x.id} x={x} comResposta />)}
        {!pendentes.length && <p className="dica">Nenhum encaminhamento aguardando atendimento.</p>}
      </>}
      <h3>Meus encaminhamentos ({meus.length})</h3>
      {meus.map((x) => <Item key={x.id} x={x} />)}
      {!meus.length && <p className="dica">Você ainda não encaminhou nenhum aluno.</p>}
      {gestor && recebidos.some((x) => x.devolutiva) && <details><summary>Já atendidos ({recebidos.filter((x) => x.devolutiva).length})</summary>
        {recebidos.filter((x) => x.devolutiva).map((x) => <Item key={x.id} x={x} />)}</details>}
    </section>
  )
}
