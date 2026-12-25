import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { BARRACAS, TOTAL, acertou, lerNumero, missoesDe } from '../lib/feira'
import { pautasDe } from '../lib/jornal'
import { viagensDe } from '../lib/maquina'
import { experienciasDe } from '../lib/laboratorio'
import { itens, posicoes } from '../lib/retomada'
import * as museu from '../lib/museu'
import { brasil, roteiro, tipos } from '../lib/galerias'
import { passeio } from '../lib/passeio'
import Verificacao from '../components/Verificacao'
import { aparelho, sairDaAtividade } from '../lib/aparelho'
import '../components/feira/feira.css'

// O mundo em 3D só é baixado por quem abre o museu
const Museu = lazy(() => import('../components/museu/Museu'))
const Passeio = lazy(() => import('../components/passeio/Passeio'))

const guardar = (k, v) => { try { if (v !== undefined) localStorage.setItem(k, v); return localStorage.getItem(k) } catch { return null } }
// Quem está jogando vale só para esta aba: em aparelho da escola, o próximo aluno não cai no jogo do anterior
const quem = (k, v) => { try { if (v !== undefined) sessionStorage.setItem(k, v); return sessionStorage.getItem(k) } catch { return null } }
const juntar = (a, b = '') => Array.from({ length: TOTAL }, (_, i) => (a[i] && a[i] !== '-' ? a[i] : b[i] || '-')).join('')
const VAZIO = '-'.repeat(TOTAL)

// As atividades de mapa e em 3D usam o mesmo componente; muda o acervo
const ACERVOS = { museu, brasil, roteiro, tipos, passeio }
const JOGOS = {
  passeio: { nome: 'Passeio Capixaba', icone: '📜', classe: ' mu-entrada', entrar: 'Começar o passeio', lista: passeio.missoesDe },
  tipos: { nome: 'Tipos de Arte', icone: '🎨', classe: ' mu-entrada', entrar: 'Entrar', lista: tipos.missoesDe },
  brasil: { nome: 'Museu Brasileiro', icone: '🇧🇷', classe: ' mu-entrada', entrar: 'Entrar no museu', lista: brasil.missoesDe },
  roteiro: { nome: 'Roteiro Cultural do ES', icone: '🗺️', classe: ' mu-entrada', entrar: 'Começar o roteiro', lista: roteiro.missoesDe },
  museu: { nome: 'Museu Virtual', icone: '🏛️', classe: ' mu-entrada', entrar: 'Entrar no museu', lista: museu.missoesDe },
  feira: { nome: 'Feira da Cidade', icone: '🎪', classe: '', entrar: 'Entrar na feira', voltar: 'Voltar à feira', continuar: 'Continuar na feira', item: 'Barraca', icones: BARRACAS, lista: missoesDe, pontos: (c) => `🪙 ${c * 100}`, fim: 'Você visitou todas as barracas' },
  jornal: { nome: 'Redação do Jornal', icone: '🗞️', classe: ' jr-pagina', entrar: 'Entrar na redação', voltar: 'Voltar à redação', continuar: 'Continuar na redação', item: 'Pauta', icones: Array(TOTAL).fill('📝'), lista: pautasDe, pontos: (c) => `📰 ${c} de ${TOTAL}`, fim: 'A edição está fechada: você fez todas as pautas' },
  maquina: { nome: 'Máquina do Tempo', icone: '⏳', classe: ' mt-pagina', entrar: 'Entrar na máquina', voltar: 'Voltar à máquina', continuar: 'Continuar a viagem', item: 'Viagem', icones: Array(TOTAL).fill('🕰️'), lista: viagensDe, pontos: (c) => `⚡ ${c} de ${TOTAL}`, fim: 'Missão cumprida: você fez todas as viagens' },
  laboratorio: { nome: 'Laboratório de Ciências', icone: '🔬', classe: ' lb-pagina', entrar: 'Entrar no laboratório', voltar: 'Voltar ao laboratório', continuar: 'Continuar no laboratório', item: 'Experiência', icones: Array(TOTAL).fill('🧪'), lista: experienciasDe, pontos: (c) => `🔬 ${c} de ${TOTAL}`, fim: 'Relatório pronto: você fez todas as experiências' },
}

// Tela pública do aluno (/feira, /jornal, /maquina, /laboratorio, /museu, /brasil, /roteiro, /tipos ou /passeio/<código>). "teste" abre sem gravar nada.
// Pouco tráfego: uma chamada para entrar; as respostas ficam no aparelho e são enviadas na 5ª, na última e ao sair da tela.
export default function FeiraJogo() {
  const [, jogo, codigo = ''] = useLocation().pathname.split('/')
  const j = JOGOS[jogo] || JOGOS.feira
  const teste = codigo === 'teste'
  const chave = `ducai-${jogo}-${codigo}`
  const q = new URLSearchParams(location.search)
  const [aluno, setAluno] = useState(teste ? { semente: String(Date.now()), ano: Number(q.get('ano')) || 6, tri: Number(q.get('tri')) || 1, aberta: true, feitas: VAZIO, retomada: VAZIO } : null)
  const [carregando, setCarregando] = useState(!teste)
  const [codAluno, setCodAluno] = useState('')
  const [verif, setVerif] = useState(null)
  const [msg, setMsg] = useState('')
  const [aberta, setAberta] = useState(null)
  const [volta, setVolta] = useState(null) // questão aberta na Trilha de Retomada (posição original)
  const enviado = useRef(VAZIO)
  const atual = useRef(null); atual.current = aluno

  async function enviar() {
    const a = atual.current
    if (teste || !a?.token || a.feitas + a.retomada === enviado.current) return
    const { data, error } = await supabase.rpc('feira_salvar', { p_token: a.token, p_feitas: a.feitas, p_retomada: a.retomada })
    if (error || !data) return setMsg('Sem conexão. Suas respostas estão guardadas neste aparelho e serão enviadas depois.')
    enviado.current = data.feitas + data.retomada; setMsg(data.aberta ? '' : 'A sessão foi encerrada pelo professor.')
    setAluno((x) => ({ ...x, aberta: data.aberta, feitas: juntar(data.feitas, x.feitas), retomada: juntar(data.retomada || VAZIO, x.retomada) }))
  }
  function entrou(data) {
    if (data.jogo && data.jogo !== jogo) return location.replace(`/${data.jogo}/${codigo}${location.hash}`)
    quem(chave, data.token); enviado.current = data.feitas + (data.retomada || VAZIO)
    setAluno({ ...data, feitas: juntar(data.feitas, guardar(chave + data.token) || ''), retomada: juntar(data.retomada || VAZIO, guardar(chave + data.token + 'r') || '') })
  }
  useEffect(() => {
    document.title = j.nome
    if (teste) return
    const token = location.hash.slice(1) || quem(chave)
    if (!token) return setCarregando(false)
    supabase.rpc('feira_salvar', { p_token: token }).then(({ data }) => { if (data) entrou(data); setCarregando(false) })
  }, [])
  useEffect(() => {
    const sair = () => document.visibilityState === 'hidden' && enviar()
    document.addEventListener('visibilitychange', sair); addEventListener('online', enviar)
    return () => { document.removeEventListener('visibilitychange', sair); removeEventListener('online', enviar) }
  }, [])

  const missoes = useMemo(() => (aluno ? j.lista(aluno.ano, aluno.tri, aluno.semente) : []), [aluno?.semente])

  async function sair() {
    await enviar()
    sairDaAtividade('feira', aluno.token, [chave, chave + aluno.token, chave + aluno.token + 'r'], atual.current.feitas + atual.current.retomada !== enviado.current)
  }
  async function entrar(e, respostas = null) {
    e?.preventDefault(); setMsg('')
    const { data, error } = await supabase.rpc('feira_entrar_codigo', { p_codigo: codigo, p_aluno: codAluno, p_aparelho: aparelho(), p_respostas: respostas })
    if (data?.perguntas) return setVerif({ perguntas: data.perguntas, erro: data.erro })
    setVerif(null)
    if (error || data.erro) return setMsg(error?.message || data.erro)
    entrou(data)
  }
  function responder(i, certa) {
    const feitas = juntar(aluno.feitas, VAZIO.slice(0, i) + (certa ? '1' : '0'))
    const novo = { ...aluno, feitas }
    setAluno(novo); atual.current = novo
    if (!teste) { guardar(chave + aluno.token, feitas); const n = feitas.replaceAll('-', '').length; if (n === 5 || n === TOTAL) enviar() }
  }

  const trilha = useMemo(() => (aluno && !aluno.feitas.includes('-') ? itens(jogo, aluno.ano, aluno.tri, aluno.semente, aluno.feitas) : []), [aluno?.semente, aluno?.feitas])
  const pendente = () => posicoes(jogo, atual.current.ano, atual.current.tri, atual.current.feitas).find((i) => atual.current.retomada[i] === '-')
  function retomar(i, certa) {
    const retomada = juntar(aluno.retomada, VAZIO.slice(0, i) + (certa ? '1' : '0'))
    const novo = { ...aluno, retomada }
    setAluno(novo); atual.current = novo
    if (!teste) { guardar(chave + aluno.token + 'r', retomada); if (pendente() === undefined) enviar() }
  }

  if (!aluno) return (
    <div className={'fr-pagina' + j.classe}>
      {verif && <Verificacao key={verif.erro} perguntas={verif.perguntas} erro={verif.erro} enviar={(r) => entrar(null, r)} voltar={() => { setVerif(null); setCodAluno('') }} />}
      <form className="fr-cartao fr-entrada" onSubmit={entrar}>
        <h1>{j.icone} {j.nome}</h1>
        {carregando ? <p>Carregando...</p> : <>
          <input placeholder="Seu código (ex.: M12S-K7)" aria-label="Seu código de aluno" autoComplete="off" maxLength={10} required value={codAluno} onChange={(e) => setCodAluno(e.target.value.toUpperCase())} />
          <button>{j.entrar}</button>
        </>}
        {msg && <p className="fr-erro" role="status">{msg}</p>}
      </form>
    </div>)

  if (jogo === 'passeio') return (
    <Suspense fallback={<p className="centro">Abrindo o mapa...</p>}>
      <Passeio acervo={passeio} aluno={aluno} missoes={missoes} trilha={trilha} msg={msg} responder={responder} retomar={retomar} pendente={pendente} sair={teste ? null : sair} />
    </Suspense>)

  if (ACERVOS[jogo]) return (
    <Suspense fallback={<p className="centro">Abrindo o museu...</p>}>
      <Museu acervo={ACERVOS[jogo]} homenagem={jogo === 'brasil'} aluno={aluno} missoes={missoes} trilha={trilha} msg={msg} responder={responder} retomar={retomar} pendente={pendente} sair={teste ? null : sair} />
    </Suspense>)

  const feitas = aluno.feitas, certas = feitas.split('1').length - 1, fim = !feitas.includes('-')
  return (
    <div className={'fr-pagina' + j.classe}>
      <header className="fr-topo"><h1>{j.icone} {j.nome}</h1><span>{aluno.aluno ? `${aluno.aluno} · ${aluno.turma} · ` : ''}{aluno.ano}º ano, {aluno.tri}º tri</span><b>{j.pontos(certas)}</b>{!teste && <button className="fr-sec" onClick={sair}>Sair / próximo aluno</button>}</header>
      {msg && <p className="fr-erro" role="status">{msg}</p>}
      {volta !== null ? <>
        <p className="fr-cartao">🔁 Trilha de Retomada: questão {trilha.findIndex((m) => m.id === volta + 1) + 1} de {trilha.length}</p>
        <Missao key={'r' + volta} j={{ ...j, voltar: 'Sair da retomada', continuar: 'Continuar' }} m={trilha.find((m) => m.id === volta + 1)}
          responder={(c) => retomar(volta, c)} voltar={(feita) => setVolta(feita ? pendente() ?? null : null)} />
      </> : aberta === null ? <>
        {fim && <p className="fr-cartao">🎉 {j.fim} e acertou {certas} de {TOTAL}.</p>}
        {trilha.length > 0 && (trilha.some((m) => aluno.retomada[m.id - 1] === '-')
          ? aluno.aberta && <div className="fr-cartao"><p>🔁 <b>Trilha de Retomada</b>: cerca de 5 minutos só com o que você errou.</p><button onClick={() => setVolta(pendente())}>Começar a retomada</button></div>
          : <p className="fr-cartao">🔁 Retomada concluída: você acertou {trilha.filter((m) => aluno.retomada[m.id - 1] === '1').length} de {trilha.length}.</p>)}
        {!aluno.aberta && <p className="fr-cartao">Esta sessão está encerrada.</p>}
        <div className="fr-feira">{missoes.map((m, i) => { const f = feitas[m.id - 1]; return (
          <button key={m.id} className={'fr-barraca' + (f === '-' ? '' : f === '1' ? ' certa' : ' errada')} disabled={f !== '-' || !aluno.aberta} onClick={() => setAberta(i)}>
            <span>{f === '-' ? j.icones[i] : f === '1' ? '✅' : '❌'}</span>{j.item} {i + 1}
          </button>) })}</div>
      </> : <Missao key={aberta} j={j} m={missoes[aberta]} responder={(c) => responder(missoes[aberta].id - 1, c)} voltar={() => setAberta(null)} />}
    </div>)
}

const DINHEIRO = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.25, 0.1, 0.05]
const reais = (v) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2 })

function Missao({ j, m, responder, voltar }) {
  const [texto, setTexto] = useState('')
  const [pago, setPago] = useState([])
  const [certa, setCerta] = useState(null)
  const total = Math.round(pago.reduce((s, v) => s + v, 0) * 100) / 100
  function conferir(resposta) { const c = m.pergunta ? resposta === m.ok : acertou(m, resposta); setCerta(c); responder(c) }
  return (
    <div className="fr-cartao">
      {m.pergunta && <blockquote className="jr-texto">{m.texto}</blockquote>}
      <p className="fr-pergunta">{m.pergunta || m.texto}</p>
      {m.grafico && <Grafico {...m.grafico} />}
      {m.tabela && <table className="fr-tabela"><thead><tr>{m.tabela.cab.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{m.tabela.linhas.map((l) => <tr key={l[0]}>{l.map((c, i) => <td key={i}>{c}</td>)}</tr>)}</tbody></table>}
      {certa === null ? <>
        {m.opcoes && <div className="fr-opcoes">{m.opcoes.map((o) => <button key={o} onClick={() => conferir(o)}>{o}</button>)}</div>}
        {m.tipo === 'n' && <form className="fr-resposta" onSubmit={(e) => { e.preventDefault(); if (lerNumero(texto) !== null) conferir(texto) }}>
          <button type="button" className="fr-sec" aria-label="Trocar o sinal" onClick={() => setTexto(texto.startsWith('-') ? texto.slice(1) : '-' + texto)}>±</button>
          <input inputMode="decimal" aria-label="Sua resposta" placeholder="Sua resposta" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <button disabled={lerNumero(texto) === null}>Responder</button>
        </form>}
        {m.tipo === 't' && <>
          <div className="fr-dinheiro">{DINHEIRO.map((v) => <button key={v} className={v >= 2 ? 'fr-nota' : 'fr-moeda'} onClick={() => setPago([...pago, v])}>{v >= 1 ? 'R$ ' + v : Math.round(v * 100) + ' c'}</button>)}</div>
          <div className="fr-resposta"><b>{reais(total)}</b><button className="fr-sec" onClick={() => setPago(pago.slice(0, -1))} disabled={!pago.length}>Desfazer</button><button disabled={!pago.length} onClick={() => conferir(total)}>Entregar</button></div>
        </>}
        <button className="fr-sec" onClick={() => voltar(false)}>← {j.voltar}</button>
      </> : <>
        <p className={certa ? 'fr-certo' : 'fr-erro'} role="status">{certa ? 'Muito bem! ' : 'Não foi dessa vez. '}{m.porque}</p>
        <button onClick={() => voltar(true)}>{j.continuar}</button>
      </>}
    </div>)
}

const CORES = ['#15803d', '#c2410c', '#1d4ed8', '#7e22ce', '#a16207']
function Grafico({ tipo, titulo, dados }) {
  const max = Math.max(...dados.map((d) => d[1]))
  let ini = 0
  const fatias = dados.map((d, i) => `${CORES[i]} ${ini}% ${(ini += d[1])}%`).join(', ')
  return (
    <figure className="fr-grafico">
      <figcaption>{titulo}</figcaption>
      {tipo === 'barras'
        ? <div className="fr-barras">{dados.map(([r, v]) => <div key={r}><b>{v}</b><i style={{ height: (v / max) * 8 + 'rem' }} /><span>{r}</span></div>)}</div>
        : <div className="fr-setores"><div style={{ background: `conic-gradient(${fatias})` }} /><ul>{dados.map(([r, v], i) => <li key={r}><i style={{ background: CORES[i] }} />{r}: {v}%</li>)}</ul></div>}
    </figure>)
}
