import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { ordenarRanking, pontuar } from '../lib/cidade'
import AvisoCodigos from '../components/AvisoCodigos'
import CodigosTurma from '../components/CodigosTurma'
import { useTurmas, useTurmaEscolhida, SeletorTurma } from '../components/sala/placar'
import { NIVEIS } from '../lib/cidadeNiveis'
import '../components/cidade/cidade.css'

const RANKING = { professor: 'Só o professor vê', individual: 'Cada aluno vê só a própria posição', publico: 'Ranking visível para a turma' }
const SITUACAO = { ativa: 'Aberta', pausada: 'Pausada', encerrada: 'Encerrada' }

// Painel do professor: criar a sessão, compartilhar o link e acompanhar a turma
export default function Cidade() {
  const turmas = useTurmas(useSessao().perfil)
  const [turma, setTurma] = useTurmaEscolhida()
  const [nivel, setNivel] = useState(1)
  const [ranking, setRanking] = useState('professor')
  const [lista, setLista] = useState(null)
  const [id, setId] = useState('')
  const [msg, setMsg] = useState('')
  const sessao = lista?.find((s) => s.id === id)
  const carregar = () => supabase.from('cidade_sessoes').select('id,codigo,turma_id,nivel,situacao,ranking,criado_em,expira_em,turmas(nome)').order('criado_em', { ascending: false }).limit(20)
    .then(({ data, error }) => { setLista(data || []); if (error) setMsg('Não foi possível carregar as sessões. Atualize a página.') })
  useEffect(() => { carregar() }, [])

  async function criar() {
    setMsg('')
    if (!turma) return setMsg('Escolha a turma.')
    const { count } = await supabase.from('alunos').select('id', { count: 'exact', head: true }).eq('turma_id', turma).eq('ativo', true)
    if (!count) return setMsg('Essa turma ainda não tem estudantes cadastrados.')
    const { data, error } = await supabase.from('cidade_sessoes').insert({ turma_id: turma, ranking, nivel }).select('id').single()
    if (error) return setMsg('Não foi possível criar a sessão: ' + error.message)
    await carregar(); setId(data.id)
  }
  async function mudar(campos) {
    const { error } = await supabase.from('cidade_sessoes').update(campos).eq('id', id)
    if (error) return setMsg('Não foi possível alterar: ' + error.message)
    carregar()
  }

  return (
    <section>
      <p><Link to="/sala">← DUCAI Sala</Link></p>
      <h2>Cidade Cidadã</h2>
      <p className="dica">Jogo 3D de cidadania em 5 níveis. Cada nível tem 10 missões, vale até 1.000 pontos (jornada de 5.000) e leva cerca de 15 a 20 minutos. A pontuação não vira nota.</p>
      <div className="cartao">
        <h3>Nova sessão</h3>
        <div className="linha cc-nova">
          <SeletorTurma turmas={turmas} turma={turma} onChange={setTurma} vazio="Escolha a turma" />
          <label className="campo-rotulo">Nível<select value={nivel} onChange={(e) => setNivel(Number(e.target.value))}>{Object.entries(NIVEIS).map(([k, v]) => <option key={k} value={k}>{k}. {v.nome}</option>)}</select></label>
          <label className="campo-rotulo">Ranking<select value={ranking} onChange={(e) => setRanking(e.target.value)}>{Object.entries(RANKING).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <button onClick={criar}>Criar sessão</button>
          <Link to={`/cidade/teste?nivel=${nivel}`}>Testar o jogo (não grava)</Link>
        </div>
        <CodigosTurma turma={turma} nomeTurma={turmas?.find((t) => t.id === turma)?.nome} />
      </div>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {lista?.length > 0 && <label className="campo-rotulo">Sessões<select value={id} onChange={(e) => setId(e.target.value)}><option value="">Escolha uma sessão</option>{lista.map((s) => <option key={s.id} value={s.id}>{s.turmas?.nome} · Nível {s.nivel} · {new Date(s.criado_em).toLocaleDateString('pt-BR')} · {SITUACAO[s.situacao]}</option>)}</select></label>}
      {sessao && <Painel key={sessao.id} s={sessao} mudar={mudar} />}
    </section>)
}

function Painel({ s, mudar }) {
  const [alunos, setAlunos] = useState([])
  const [parts, setParts] = useState([])
  const [qr, setQr] = useState('')
  const [msg, setMsg] = useState('')
  const link = `${location.origin}/cidade/${s.codigo}`
  const aberta = s.situacao !== 'encerrada' && new Date(s.expira_em) > new Date()
  const buscar = () => supabase.from('cidade_participantes').select('aluno_id,aparelho,bloqueios,erros,sem_dados,token,missoes,descobertas,lixo,pontos,visto_em,entrou_em,concluido_em').eq('sessao_id', s.id).then(({ data, error }) => { if (data) setParts(data); if (error) setMsg('Não foi possível carregar os resultados. Atualize a página.') })
  useEffect(() => {
    QRCode.toDataURL(link, { width: 220, margin: 1 }).then(setQr)
    supabase.from('alunos').select('id,numero,nome').eq('turma_id', s.turma_id).eq('ativo', true).order('numero').then(({ data }) => setAlunos(data || []))
    buscar()
    if (!aberta) return
    const t = setInterval(() => document.hidden || buscar(), 30000); return () => clearInterval(t) // poupa servidor e tráfego
  }, [s.id, aberta])
  const copiar = (t) => navigator.clipboard.writeText(t).then(() => setMsg('Link copiado.'), () => setMsg(t))
  async function individual(aluno) {
    const { data, error } = await supabase.rpc('cidade_link_individual', { p_sessao: s.id, p_aluno: aluno })
    if (error) return setMsg('Não foi possível gerar o link: ' + error.message)
    copiar(link + '#' + data)
  }
  const nome = (id) => alunos.find((a) => a.id === id)?.nome || '—'
  const jogando = ordenarRanking(parts.filter((p) => p.entrou_em))
  const fora = alunos.filter((a) => !jogando.some((p) => p.aluno_id === a.id))
  return (
    <div className="cartao">
      <h3>{s.turmas?.nome} · Nível {s.nivel}: {NIVEIS[s.nivel]?.nome} · {aberta ? SITUACAO[s.situacao] : 'Encerrada'}</h3>
      {aberta && <>
        <p><a href={link} target="_blank" rel="noreferrer">{link}</a></p>
        {qr && <img src={qr} width="220" height="220" alt="QR Code do link da sessão" />}
        <div className="linha">
          <button onClick={() => copiar(link)}>Copiar link</button>
          {s.situacao === 'ativa' ? <button onClick={() => mudar({ situacao: 'pausada' })}>⏸️ Pausar todos</button> : <button onClick={() => mudar({ situacao: 'ativa' })}>▶️ Continuar</button>}
          <button onClick={() => window.confirm('Encerrar a sessão? Os alunos não poderão mais jogar nela.') && mudar({ situacao: 'encerrada' })}>Encerrar</button>
          <label className="campo-rotulo">Ranking<select value={s.ranking} onChange={(e) => mudar({ ranking: e.target.value })}>{Object.entries(RANKING).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </div>
      </>}
      {msg && <p className="aviso" role="status">{msg}</p>}
      <h4>Jogando ou concluído ({jogando.length})</h4>
      {jogando.length ? <table className="cc-tabela"><thead><tr><th>Posição</th><th>Estudante</th><th>Situação</th><th>Missões</th><th>Acertos</th><th>Pontos</th></tr></thead>
        <tbody>{jogando.map((p, i) => { const r = pontuar(p.missoes, p.descobertas, p.lixo); return <tr key={p.aluno_id}><td>{i + 1}º</td><td>{nome(p.aluno_id)}</td><td>{p.concluido_em ? '✅ Concluiu' : Date.now() - new Date(p.visto_em) < 70000 ? '🟢 Online' : '⚪ Offline'}</td><td>{r.concluidas}/10</td><td>{r.certas}</td><td><b>{p.pontos}</b></td></tr> })}</tbody></table>
        : <p className="dica">Ninguém entrou ainda.</p>}
      <AvisoCodigos tipo="cidade" sessao={s.id} parts={parts} alunos={alunos} depois={buscar} />
      {fora.length > 0 && <details><summary>Ainda não entraram ({fora.length})</summary><ul>{fora.map((a) => <li key={a.id}>{a.numero}. {a.nome} {aberta && <button className="link" onClick={() => individual(a.id)}>Copiar link individual</button>}</li>)}</ul></details>}
      <p className="dica">O aluno entra com o código dele, sem login (lista em “Códigos dos alunos desta turma”) ou pelo link individual (lista “Ainda não entraram”). A sessão vale por 7 dias.</p>
    </div>)
}
