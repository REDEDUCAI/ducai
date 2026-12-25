import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { ANOS, CONTEUDOS, JOGOS, missoesDe, nomeTri, resultado, rotuloHab } from '../lib/expedicao'
import AntesDepois from '../components/AntesDepois'
import AvisoCodigos from '../components/AvisoCodigos'
import CodigosTurma from '../components/CodigosTurma'
import { useTurmas, useTurmaEscolhida, SeletorTurma } from '../components/sala/placar'
import '../components/cidade/cidade.css'
import Mapa from '../components/expedicao/Mapa'
import { Desenho } from '../components/expedicao/MinhaCidade'
import { CACA_PADRAO } from '../components/expedicao/Caca'
import '../components/expedicao/expedicao.css'

const SITUACAO = { ativa: 'Aberta', pausada: 'Pausada', encerrada: 'Encerrada' }

// Painel do professor: criar a sessão, compartilhar o código e ver o relatório
export default function Expedicao() {
  const turmas = useTurmas(useSessao().perfil)
  const [turma, setTurma] = useTurmaEscolhida()
  const [lista, setLista] = useState(null)
  const [id, setId] = useState('')
  const [msg, setMsg] = useState('')
  const [escolhaAno, setAno] = useState(0)
  const [tri, setTri] = useState(1)
  const [caca, setCaca] = useState([])
  const ano = escolhaAno || Number(turmas?.find((t) => t.id === turma)?.nome?.match(/^[6-9]/)?.[0]) || 6
  const sessao = lista?.find((s) => s.id === id)
  const carregar = () => supabase.from('expedicao_sessoes').select('id,codigo,turma_id,ano,tri,caca,situacao,criado_em,expira_em,turmas(nome)').order('criado_em', { ascending: false }).limit(30)
    .then(({ data, error }) => { setLista(data || []); if (error) setMsg('Não foi possível carregar as sessões. Atualize a página.') })
  useEffect(() => { carregar() }, [])
  async function criar() {
    setMsg('')
    if (!turma) return setMsg('Escolha a turma.')
    const { count } = await supabase.from('alunos').select('id', { count: 'exact', head: true }).eq('turma_id', turma).eq('ativo', true)
    if (!count) return setMsg('Essa turma ainda não tem estudantes cadastrados.')
    const { data, error } = await supabase.from('expedicao_sessoes').insert({ turma_id: turma, ano, tri, caca, total: missoesDe(ano, tri).length }).select('id').single()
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
      <p className="dica">Mapas para Geografia: 10 missões por trimestre, reforço por habilidade e conexões com outras disciplinas, do 6º ao 9º ano, e um mapa para explorar. A pontuação não vira nota.</p>
      <div className="cartao">
        <h3>Nova sessão</h3>
        <div className="linha cc-nova">
          <SeletorTurma turmas={turmas} turma={turma} onChange={setTurma} vazio="Escolha a turma" />
          <label className="campo-rotulo">Ano<select value={ano} onChange={(e) => setAno(Number(e.target.value))}>{ANOS.map((a) => <option key={a} value={a}>{a}º ano</option>)}</select></label>
          <label className="campo-rotulo">Conteúdo<select value={tri} onChange={(e) => setTri(Number(e.target.value))}>{CONTEUDOS.map((t) => <option key={t} value={t}>{t === 4 ? 'Conexões: História, Matemática e Ciências' : nomeTri(t)}</option>)}</select></label>
          <button onClick={criar}>Criar sessão</button>
          <Link to={`/expedicao/teste?ano=${ano}&tri=${tri}`}>Testar (não grava)</Link>
        </div>
        <CodigosTurma turma={turma} nomeTurma={turmas?.find((t) => t.id === turma)?.nome} />
        <MinhaCaca pontos={caca} mudar={setCaca} />
      </div>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {lista?.length > 0 && <label className="campo-rotulo">Sessões<select value={id} onChange={(e) => setId(e.target.value)}><option value="">Escolha uma sessão</option>{lista.map((s) => <option key={s.id} value={s.id}>{s.turmas?.nome} · {s.ano}º ano, {nomeTri(s.tri)} · {new Date(s.criado_em).toLocaleDateString('pt-BR')} · {SITUACAO[s.situacao]}</option>)}</select></label>}
      {sessao && <Painel key={sessao.id} s={sessao} mudar={mudar} />}
    </section>)
}

function Painel({ s, mudar }) {
  const [alunos, setAlunos] = useState([])
  const [parts, setParts] = useState([])
  const [qr, setQr] = useState('')
  const [msg, setMsg] = useState('')
  const lista = missoesDe(s.ano, s.tri)
  const [noPlano, setNoPlano] = useState(null)
  useEffect(() => {
    supabase.from('planos_trimestrais').select('habilidades').contains('turmas_ids', [s.turma_id])
      .then(({ data }) => setNoPlano(new Set((data || []).flatMap((p) => p.habilidades || []).map((c) => c.split('/')[0]))))
  }, [s.turma_id])
  const link = `${location.origin}/expedicao/${s.codigo}`
  const aberta = s.situacao !== 'encerrada' && new Date(s.expira_em) > new Date()
  const buscar = () => supabase.from('expedicao_participantes').select('aluno_id,aparelho,bloqueios,erros,sem_dados,missoes,extras,pontos,visto_em,entrou_em,concluido_em').eq('sessao_id', s.id).then(({ data, error }) => { if (data) setParts(data); if (error) setMsg('Não foi possível carregar os resultados. Atualize a página.') })
  useEffect(() => {
    QRCode.toDataURL(link, { width: 220, margin: 1 }).then(setQr)
    supabase.from('alunos').select('id,numero,nome').eq('turma_id', s.turma_id).eq('ativo', true).order('numero').then(({ data }) => setAlunos(data || []))
    buscar()
    if (!aberta) return
    const t = setInterval(() => document.hidden || buscar(), 30000); return () => clearInterval(t) // poupa servidor e tráfego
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
      <h3>{s.turmas?.nome} · {s.ano}º ano, {nomeTri(s.tri)} · {aberta ? SITUACAO[s.situacao] : 'Encerrada'}</h3>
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
      {noPlano && <p><b>Habilidades desta sessão:</b> {[...new Set(lista.map((m) => rotuloHab(s.ano, m.hab)))].map((h) => `${h} ${noPlano.has(h) ? '✓ no plano de ensino' : '(fora do plano de ensino)'}`).join(' · ')}</p>}
      <p className="dica">As respostas entram sozinhas em <Link to="/aprendizagem">Aprendizagem</Link> (mapa, cobertura, evidências e recomposição).</p>
      <h4>Relatório por aluno e habilidade ({jogando.length})</h4>
      {jogando.length ? <div style={{ overflowX: 'auto' }}><table className="cc-tabela"><thead><tr><th>Nº</th><th>Estudante</th>{[...new Set(lista.map((m) => m.hab))].map((h) => <th key={h}><small>{rotuloHab(s.ano, h)}</small></th>)}<th>Tesouros</th>{JOGOS.map((j) => <th key={j.chave}><small>Revisão: {j.nome}</small></th>)}<th>Pontos</th></tr></thead>
        <tbody>{jogando.map((p) => <tr key={p.aluno_id}><td>{p.a?.numero}</td><td>{p.a?.nome}{p.concluido_em ? ' ✅' : ''}</td>{Object.entries(resultado(lista, p.missoes)).map(([h, r]) => <td key={h}>{r.feitas ? `${r.certas} de ${r.total}` : '—'}</td>)}<td>{p.extras?.caca ? `${p.extras.caca} de ${s.caca?.length || CACA_PADRAO.length}` : '—'}</td>{JOGOS.map((j) => <td key={j.chave}>{p.extras?.[j.chave] ? `${p.extras[j.chave].certas} de ${p.extras[j.chave].total}` : '—'}</td>)}<td><b>{p.pontos}</b></td></tr>)}</tbody></table></div>
        : <p className="dica">Ninguém entrou ainda.</p>}
      {jogando.length > 0 && <p><button onClick={() => window.print()}>Imprimir relatório</button></p>}
      <AntesDepois titulo="Trilha de Retomada: antes → depois, por habilidade" colunas={[...new Set(lista.map((m) => m.hab))]} rotulo={(h) => rotuloHab(s.ano, h)}
        linhas={jogando.map((p) => {
          const contas = (f) => Object.fromEntries(Object.entries(resultado(lista, f)).map(([h, r]) => [h, [r.certas, r.feitas]]))
          return { id: p.aluno_id, numero: p.a?.numero, nome: p.a?.nome, antes: contas(p.missoes), depois: contas(Object.fromEntries(Object.entries(p.extras?.retomada || {}).map(([k, a]) => [k, { a }]))) }
        })} />
      {jogando.filter((p) => p.extras?.cidade).map((p) => <details key={p.aluno_id}><summary>Cidade de {p.a?.nome}</summary><div style={{ maxWidth: '20rem' }}><Desenho grade={p.extras.cidade.grade} /></div><p>{p.extras.cidade.texto}</p></details>)}
      <AvisoCodigos tipo="expedicao" sessao={s.id} parts={parts} alunos={alunos} depois={buscar} />
      {fora.length > 0 && <details><summary>Ainda não entraram ({fora.length})</summary><ul>{fora.map((a) => <li key={a.id}>{a.numero}. {a.nome} {aberta && <button className="link" onClick={() => individual(a.id)}>Copiar link individual</button>}</li>)}</ul></details>}
      <p className="dica">O aluno entra com o código dele, sem login (lista em “Códigos dos alunos desta turma”) ou pelo link individual. A sessão vale por 7 dias.</p>
    </div>)
}

// O professor cria a própria caça: toca no mapa e escreve a pista de cada ponto. Sem pontos, vale a caça padrão.
function MinhaCaca({ pontos, mudar }) {
  const [aberto, setAberto] = useState(false)
  const [toque, setToque] = useState(null)
  const [pista, setPista] = useState('')
  const [nome, setNome] = useState('')
  function incluir() {
    mudar([...pontos, [pista.trim(), +toque[0].toFixed(4), +toque[1].toFixed(4), nome.trim() || `Ponto ${pontos.length + 1}`]]); setToque(null); setPista(''); setNome('')
  }
  return (
    <details onToggle={(e) => setAberto(e.currentTarget.open)}>
      <summary>Criar minha caça ao tesouro (opcional){pontos.length > 0 && `: ${pontos.length} ponto(s)`}</summary>
      {aberto && <>
        <p className="dica">Toque no mapa, escreva a pista e inclua. Sem pontos seus, a sessão usa a caça pelo Espírito Santo.</p>
        <Mapa livre centro={[-40.4997, -20.6713]} zoom={12} toque={setToque} marcado={toque} />
        <div className="linha">
          <label className="campo-rotulo">Pista<input value={pista} maxLength="200" onChange={(e) => setPista(e.target.value)} /></label>
          <label className="campo-rotulo">Nome do lugar<input value={nome} maxLength="60" onChange={(e) => setNome(e.target.value)} /></label>
          <button type="button" disabled={!toque || !pista.trim() || pontos.length >= 10} onClick={incluir}>Incluir ponto</button>
        </div>
      </>}
      {pontos.length > 0 && <ol>{pontos.map((p, i) => <li key={i}>{p[0]} ({p[3]}) <button type="button" className="link" onClick={() => mudar(pontos.filter((_, j) => j !== i))}>Remover</button></li>)}</ol>}
    </details>)
}
