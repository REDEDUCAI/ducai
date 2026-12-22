import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSessao } from '../lib/sessao'
import { CORES, JOGOS, podeJogar } from '../lib/sala'
import { apagarTudo, armazemLocal, guardarTelas, lerPacote, pendentes, sincronizar, vencido } from '../lib/salaOffline'
import { FERRAMENTAS } from '../components/sala/Ferramentas'
import { Jogo } from './SalaJogo'
import { TurmaTela } from './SalaTurma'
import { useProjecao } from '../lib/projecao'
import '../components/sala/sala.css'

// Página pública /sala-offline: abre sem internet e sem login, lendo só o que foi guardado neste aparelho
export default function SalaOffline() {
  const { sessao } = useSessao()
  const [sp, setSp] = useSearchParams()
  const [pacote, setPacote] = useState(null)
  const [estado, setEstado] = useState({ online: navigator.onLine, indo: false, faltam: 0, conflitos: [], erro: '' })
  const instalar = useInstalar()
  const [baixado, setBaixado] = useState(false)
  // Ao abrir com internet, já deixa o aplicativo guardado no aparelho
  useEffect(() => { navigator.serviceWorker?.ready.then(guardarTelas).then(() => setBaixado(true)).catch(() => {}) }, [])

  useEffect(() => { lerPacote().then((p) => setPacote(p || false)).catch(() => setPacote(false)) }, [])
  async function enviar(turma, escolha) {
    setEstado((e) => ({ ...e, indo: true }))
    try { const r = await sincronizar(turma, escolha); setEstado({ online: navigator.onLine, indo: false, faltam: r.faltam, conflitos: r.conflitos, erro: r.erro }) } catch { setEstado((e) => ({ ...e, indo: false, erro: 'falha' })) }
  }
  useEffect(() => {
    const tentar = () => { setEstado((e) => ({ ...e, online: navigator.onLine })); enviar() }
    const volta = () => document.visibilityState === 'visible' && tentar()
    window.addEventListener('online', tentar); window.addEventListener('offline', tentar); document.addEventListener('visibilitychange', volta)
    return () => { window.removeEventListener('online', tentar); window.removeEventListener('offline', tentar); document.removeEventListener('visibilitychange', volta) }
  }, [])
  const ver = sp.get('tela') || ''
  useEffect(() => { if (sessao !== undefined) enviar() }, [sessao, ver]) // ao abrir e a cada volta à lista

  async function apagar() {
    const n = (await pendentes()).length
    if (!window.confirm(n ? 'Há pontos que ainda não foram enviados e serão perdidos. Apagar mesmo assim?' : 'Apagar as atividades e turmas guardadas neste aparelho?')) return
    await apagarTudo(); setPacote(false); setSp({})
    guardarTelas().catch(() => {}) // as ferramentas continuam abrindo sem internet
  }

  if (pacote === null) return <p className="centro">Carregando...</p>
  const outro = pacote && sessao && sessao.user.id !== pacote.dono
  const pronto = pacote && !outro && !vencido(pacote)
  const voltar = <button className="link voltar nao-projetar" onClick={() => setSp({})}>‹ Voltar</button>

  if (pronto && ver.startsWith('jogo:')) {
    const [, id, jogo] = ver.split(':')
    const a = pacote.atividades.find((x) => x.id === id)
    if (a && JOGOS[jogo]) return <main className="sl-off"><Jogo key={id} a={a} qs={pacote.questoes.filter((q) => a.questoes.includes(q.id))} jogo={jogo} turmas={pacote.turmas} armazem={armazemLocal} voltar={voltar} irPara={(k) => setSp({ tela: `jogo:${id}:${k}` }, { replace: true })} /></main>
  }
  if (pronto && (ver === 'roleta' || ver === 'equipes')) return <main className="sl-off"><TurmaTela ver={ver} irPara={(k) => setSp({ tela: k }, { replace: true })} turmas={pacote.turmas} buscarAlunos={(t) => Promise.resolve(pacote.turmas.find((x) => x.id === t)?.alunos || [])} armazem={armazemLocal} voltar={voltar} /></main>
  if (FERRAMENTAS[ver]) return <main className="sl-off"><Ferramenta k={ver} voltar={voltar} /></main>

  const situacao = !estado.online ? '🔵 Modo sem internet' : estado.indo ? '🔄 Sincronizando' : estado.conflitos.length || estado.erro === 'falha' ? '⚠ Não foi possível sincronizar' : estado.faltam ? '🟡 Alterações aguardando envio' : '🟢 Online, sincronizado'
  return (
    <main className="sl-off">
      <section>
        <img src="/logo-horizontal.jpg" alt="DUCAI" className="sl-off-logo" />
        <h2>DUCAI Sala sem internet</h2>
        <p>Prepare sua aula e continue trabalhando mesmo quando a internet cair.</p>
        <p className="sl-situacao" role="status">{situacao}</p>
        {/* Baixar só depois de entrar na conta (pedido do usuário, 22/12/2026); o que já foi guardado continua abrindo */}
        {sessao ? <Baixar instalar={instalar} baixado={baixado} /> : sessao === null && <p className="dica"><Link to="/entrar">Entre na sua conta</Link> para baixar a DUCAI Sala.</p>}
        {estado.erro === 'sem-login' && estado.faltam > 0 && estado.online && <p className="aviso">Há pontos guardados neste aparelho. <Link to="/entrar">Entre na sua conta</Link> para enviá-los.</p>}
        {estado.conflitos.map((c) => (
          <div key={c.turma} className="aviso">
            <b>Encontramos duas versões do placar {pacote?.turmas.find((t) => t.id === c.turma)?.nome || 'sem turma'}.</b>
            <p>Neste aparelho: {resumo(c.aparelho)}<br />Na internet: {resumo(c.online)}</p>
            <div className="linha"><button onClick={() => enviar(c.turma, 'aparelho')}>Manter a deste aparelho</button><button className="link" onClick={() => enviar(c.turma, 'online')}>Manter a da internet</button></div>
          </div>))}

        <h3>Ferramentas de aula</h3>
        <div className="sl-ferramentas">
          {Object.entries(FERRAMENTAS).map(([k, [icone, nome]]) => <button key={k} onClick={() => setSp({ tela: k })}><span>{icone}</span><b>{nome}</b></button>)}
          {pronto && <><button onClick={() => setSp({ tela: 'roleta' })}><span>🎡</span><b>Sorteio</b></button><button onClick={() => setSp({ tela: 'equipes' })}><span>🏆</span><b>Equipes e placar</b></button></>}
        </div>

        {pronto && <>
          <h3>Atividades guardadas</h3>
          {pacote.atividades.length ? <ul className="sl-cartoes">{pacote.atividades.map((a) => (
            <li key={a.id} className="cartao"><b>{a.titulo}</b><div className="sl-jogos">{Object.entries(JOGOS).map(([k, j]) => podeJogar(a, k) && <button key={k} onClick={() => setSp({ tela: `jogo:${a.id}:${k}` })}>{j.icone} {j.nome}</button>)}</div></li>))}</ul>
            : <p className="dica">Nenhuma atividade foi guardada.</p>}
          <p className="dica">Guardado em {new Date(pacote.criado).toLocaleString('pt-BR')}. Vale até {new Date(pacote.expira).toLocaleString('pt-BR')}{pacote.compartilhado ? ' (computador compartilhado: apague ao terminar a aula)' : ''}. Turmas: {pacote.turmas.map((t) => t.nome).join(', ') || 'nenhuma'}.</p>
          <div className="linha">
            {estado.faltam > 0 && <button onClick={() => enviar()}>Sincronizar agora</button>}
            <button className="link" onClick={apagar}>Apagar o que está guardado neste aparelho</button>
          </div>
        </>}
        {!pronto && <div className="cartao">
          {outro ? <p>O conteúdo guardado neste aparelho é de outra conta.</p> : pacote ? <p>O prazo do conteúdo guardado venceu. Conecte-se à internet e prepare a aula de novo.</p> : <p>Para levar suas atividades, turmas e sorteios, entre na sua conta com internet, abra a DUCAI Sala e toque em <b>Usar sem internet</b>. Por enquanto, a DUCAI Sala está disponível na Conta Pessoal.</p>}
          <div className="linha"><Link className="botao" to={sessao ? '/sala' : '/entrar'}>{sessao ? 'Abrir a DUCAI Sala' : 'Entrar ou criar conta'}</Link>{pacote && <button className="link" onClick={apagar}>Apagar o que está guardado</button>}</div>
        </div>}

        <p><Link to="/">Conhecer a DUCAI</Link></p>
      </section>
    </main>
  )
}
const resumo = (eqs) => eqs.map((e) => `${e.nome} ${e.pontos || 0}`).join(' · ') || 'sem equipes'

// Passo a passo de cada aparelho; o do aparelho em uso vem aberto
const PASSOS = [
  ['iphone', '📱 iPhone ou iPad', ['Abra esta página no Safari.', 'Toque em Compartilhar (quadrado com seta para cima).', 'Escolha “Adicionar à Tela de Início” e toque em “Adicionar”.', 'Abra o ícone DUCAI Sala, entre na sua conta por ele e prepare a aula.']],
  ['android', '📱 Celular ou tablet Android', ['Abra esta página no Chrome.', 'Toque no menu ⋮, no alto da tela.', 'Escolha “Instalar app” ou “Adicionar à tela inicial”.']],
  ['computador', '💻 Computador', ['Abra esta página no Chrome ou no Edge.', 'Clique no ícone de instalar, no fim da barra de endereço, ou no menu do navegador em “Instalar DUCAI Sala”.', 'O ícone fica no menu Iniciar e pode ir para a área de trabalho.']],
]
const aparelho = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent)) ? 'iphone' : /Android/.test(navigator.userAgent) ? 'android' : 'computador'

function Baixar({ instalar, baixado }) {
  const meu = aparelho()
  return (
    <div className="cartao sl-baixar">
      <h3>⬇ Baixar no computador ou no celular</h3>
      <p>Sem loja de aplicativos e sem custo: a DUCAI Sala é instalada pelo próprio navegador.</p>
      {instalar.instalado ? <p className="ok">✓ DUCAI Sala instalada neste aparelho.</p>
        : instalar.pedir && <button className="verde sl-grande" onClick={instalar.pedir}>⬇ Baixar DUCAI Sala</button>}
      {!instalar.instalado && [...PASSOS].sort((a, b) => (b[0] === meu) - (a[0] === meu)).map(([k, titulo, passos]) => (
        <details key={k} open={k === meu && !instalar.pedir}><summary>{titulo}</summary><ol>{passos.map((x) => <li key={x}>{x}</li>)}</ol></details>))}
      {baixado && <p className="dica" role="status">✓ As ferramentas já estão guardadas e abrem sem internet. Para levar atividades e turmas, use “Usar sem internet” na DUCAI Sala.</p>}
    </div>
  )
}

function Ferramenta({ k, voltar }) {
  const [icone, nome, Tela] = FERRAMENTAS[k]
  const proj = useProjecao()
  return (
    <section ref={proj.ref} className={'sl-tela' + (proj.on ? ' projetando' : '')}>
      {voltar}
      <div className="linha sl-entre sl-topo"><h2>{icone} {nome}</h2><button onClick={proj.alternar}>{proj.on ? '✕ Sair da projeção' : '📺 Projetar'}</button></div>
      <Tela />
    </section>
  )
}

// Instalação como aplicativo "DUCAI Sala" (quando o navegador permite)
function useInstalar() {
  const [evento, setEvento] = useState(null)
  const [instalado, setInstalado] = useState(() => matchMedia('(display-mode: standalone)').matches)
  useEffect(() => {
    const link = document.querySelector('link[rel="manifest"]'), antes = link?.getAttribute('href')
    link?.setAttribute('href', '/sala.webmanifest')
    setEvento(null)
    const ouvir = (e) => { e.preventDefault(); setEvento(e) }
    const ok = () => setInstalado(true)
    window.addEventListener('beforeinstallprompt', ouvir); window.addEventListener('appinstalled', ok)
    return () => { window.removeEventListener('beforeinstallprompt', ouvir); window.removeEventListener('appinstalled', ok); link?.setAttribute('href', antes) }
  }, [])
  return { instalado, pedir: evento && (async () => { evento.prompt(); await evento.userChoice; setEvento(null) }) }
}
