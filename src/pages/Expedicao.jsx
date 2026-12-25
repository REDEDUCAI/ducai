import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { HABILIDADES, resultado } from '../lib/expedicao'
import { useTurmas, useTurmaEscolhida, SeletorTurma } from '../components/sala/placar'
import '../components/cidade/cidade.css'

const SITUACAO = { ativa: 'Aberta', pausada: 'Pausada', encerrada: 'Encerrada' }

// Painel do professor: criar a sessão, compartilhar o código e ver o relatório
export default function Expedicao() {
  const turmas = useTurmas(useSessao().perfil)
  const [turma, setTurma] = useTurmaEscolhida()
  const [lista, setLista] = useState(null)
  const [id, setId] = useState('')
  const [msg, setMsg] = useState('')
  const sessao = lista?.find((s) => s.id === id)
  const carregar = () => supabase.from('expedicao_sessoes').select('id,codigo,turma_id,situacao,criado_em,expira_em,turmas(nome)').order('criado_em', { ascending: false }).limit(30)
    .then(({ data, error }) => { setLista(data || []); if (error) setMsg('Não foi possível carregar as sessões. Atualize a página.') })
  useEffect(() => { carregar() }, [])
  async function criar() {
    setMsg('')
    if (!turma) return setMsg('Escolha a turma.')
    const { count } = await supabase.from('alunos').select('id', { count: 'exact', head: true }).eq('turma_id', turma).eq('ativo', true)
    if (!count) return setMsg('Essa turma ainda não tem estudantes cadastrados.')
    const { data, error } = await supabase.from('expedicao_sessoes').insert({ turma_id: turma }).select('id').single()
    if (error) return setMsg('Não foi possível criar a sessão: ' + error.message)
    await carregar(); setId(data.id)
  }
  async function mudar(situacao) {
    const { error } = await supabase.from('expedicao_sessoes').update({ situacao }).eq('id', id)
    if (error) return setMsg('Não foi possível alterar: ' + error.message)
    carregar()
  }
  return (
    <section>
      <p><Link to="/sala">← DUCAI Sala</Link></p>
      <h2>DUCAI Expedição</h2>
      <p className="dica">Mapas para Geografia: 6 missões de cartografia do 6º ano e um mapa para explorar. A pontuação não vira nota.</p>
      <div className="cartao">
        <h3>Nova sessão</h3>
        <div className="linha cc-nova">
          <SeletorTurma turmas={turmas} turma={turma} onChange={setTurma} vazio="Escolha a turma" />
          <button onClick={criar}>Criar sessão</button>
          <Link to="/expedicao/teste">Testar (não grava)</Link>
        </div>
      </div>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {lista?.length > 0 && <label className="campo-rotulo">Sessões<select value={id} onChange={(e) => setId(e.target.value)}><option value="">Escolha uma sessão</option>{lista.map((s) => <option key={s.id} value={s.id}>{s.turmas?.nome} · {new Date(s.criado_em).toLocaleDateString('pt-BR')} · {SITUACAO[s.situacao]}</option>)}</select></label>}
      {sessao && <Painel key={sessao.id} s={sessao} mudar={mudar} />}
    </section>)
}

function Painel({ s, mudar }) {
  const [alunos, setAlunos] = useState([])
  const [parts, setParts] = useState([])
  const [qr, setQr] = useState('')
  const [msg, setMsg] = useState('')
  const link = `${location.origin}/expedicao/${s.codigo}`
  const aberta = s.situacao !== 'encerrada' && new Date(s.expira_em) > new Date()
  const buscar = () => supabase.from('expedicao_participantes').select('aluno_id,missoes,pontos,visto_em,entrou_em,concluido_em').eq('sessao_id', s.id).then(({ data }) => data && setParts(data))
  useEffect(() => {
    QRCode.toDataURL(link, { width: 220, margin: 1 }).then(setQr)
    supabase.from('alunos').select('id,numero,nome').eq('turma_id', s.turma_id).eq('ativo', true).order('numero').then(({ data }) => setAlunos(data || []))
    buscar()
    if (!aberta) return
    const t = setInterval(buscar, 10000); return () => clearInterval(t)
  }, [s.id, aberta])
  const copiar = (t) => navigator.clipboard.writeText(t).then(() => setMsg('Link copiado.'), () => setMsg(t))
  async function individual(aluno) {
    const { data, error } = await supabase.rpc('expedicao_link_individual', { p_sessao: s.id, p_aluno: aluno })
    if (error) return setMsg('Não foi possível gerar o link: ' + error.message)
    copiar(link + '#' + data)
  }
  const jogando = parts.filter((p) => p.entrou_em).map((p) => ({ ...p, a: alunos.find((x) => x.id === p.aluno_id) })).sort((x, y) => (x.a?.numero || 0) - (y.a?.numero || 0))
  const fora = alunos.filter((a) => !jogando.some((p) => p.aluno_id === a.id))
  return (
    <div className="cartao">
      <h3>{s.turmas?.nome} · {aberta ? SITUACAO[s.situacao] : 'Encerrada'}</h3>
      {aberta && <>
        <p><a href={link} target="_blank" rel="noreferrer">{link}</a></p>
        {qr && <img src={qr} width="220" height="220" alt="QR Code do link da sessão" />}
        <div className="linha">
          <button onClick={() => copiar(link)}>Copiar link</button>
          {s.situacao === 'ativa' ? <button onClick={() => mudar('pausada')}>⏸️ Pausar todos</button> : <button onClick={() => mudar('ativa')}>▶️ Continuar</button>}
          <button onClick={() => window.confirm('Encerrar a sessão? Os alunos não poderão mais jogar nela.') && mudar('encerrada')}>Encerrar</button>
        </div>
      </>}
      {msg && <p className="aviso" role="status">{msg}</p>}
      <h4>Relatório por aluno e habilidade ({jogando.length})</h4>
      {jogando.length ? <div style={{ overflowX: 'auto' }}><table className="cc-tabela"><thead><tr><th>Nº</th><th>Estudante</th>{Object.entries(HABILIDADES).map(([h, n]) => <th key={h}>{n}<br /><small>{h}</small></th>)}<th>Pontos</th></tr></thead>
        <tbody>{jogando.map((p) => <tr key={p.aluno_id}><td>{p.a?.numero}</td><td>{p.a?.nome}{p.concluido_em ? ' ✅' : ''}</td>{Object.entries(resultado(p.missoes)).map(([h, r]) => <td key={h}>{r.feitas ? `${r.certas} de ${r.total}` : '—'}</td>)}<td><b>{p.pontos}</b></td></tr>)}</tbody></table></div>
        : <p className="dica">Ninguém entrou ainda.</p>}
      {jogando.length > 0 && <p><button onClick={() => window.print()}>Imprimir relatório</button></p>}
      {fora.length > 0 && <details><summary>Ainda não entraram ({fora.length})</summary><ul>{fora.map((a) => <li key={a.id}>{a.numero}. {a.nome} {aberta && <button className="link" onClick={() => individual(a.id)}>Copiar link individual</button>}</li>)}</ul></details>}
      <p className="dica">O aluno entra com o primeiro e o último nome, sem login. A sessão vale por 7 dias. Se dois alunos tiverem o mesmo nome, use o link individual.</p>
    </div>)
}
