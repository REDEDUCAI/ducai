import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import FaleConosco from '../components/FaleConosco'

// Ícones em traço simples (SVG próprio, sem biblioteca externa)
export const IC = {
  plano: 'M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2M8 14h3M8 17h6',
  semana: 'M4 4h16v16H4zM4 9h16M9 9v11M14 9v11',
  horario: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18',
  prova: 'M9 2h6v4H9zM16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M8 12h8M8 16h5',
  qr: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4',
  banco: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM9 8h7M9 12h5',
  diario: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9',
  painel: 'M3 3v18h18M7 15l4-4 3 3 6-6',
  trofeu: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3',
  escudo: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10',
  rede: 'M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6',
  check: 'M20 6 9 17l-5-5',
}
export const Icone = ({ d, t = 26 }) => <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>

const PILARES = [
  { cor: 'azul', titulo: 'Planejamento', frase: 'Do currículo à aula, sem retrabalho.', itens: [
    [IC.plano, 'Plano trimestral', 'Habilidades do Currículo das Redes e da BNCC, estratégias, avaliações e projeto interdisciplinar.'],
    [IC.semana, 'Plano semanal em quadro', 'Habilidade, eixo, objeto de conhecimento, conteúdo e metodologia; aulas puxadas do horário e confirmação de plano cumprido.'],
    [IC.check, 'Habilidades não trabalhadas', 'O que ficou para trás, o que falta no período e bloco de nivelamento para retomar com a turma.'],
    [IC.horario, 'Horários e agenda', 'Horário em formato de planner e agenda colorida da turma, com provas e recuperações em destaque.'],
  ] },
  { cor: 'verde', titulo: 'Avaliação', frase: 'Provas prontas e corrigidas em minutos.', itens: [
    [IC.banco, 'Banco de questões', 'Questões ligadas às habilidades da BNCC, prontas para montar provas.'],
    [IC.prova, 'Provas individuais', 'Ordem das questões embaralhada por aluno e impressão com cartão-resposta.'],
    [IC.qr, 'Correção pelo celular', 'A câmera lê o QR Code e o cartão-resposta; o resultado sai por habilidade e por aluno.'],
    [IC.painel, 'Acompanhamento de avaliações', 'Datas previstas, o que foi aplicado e o índice de resultado de cada turma para o pedagogo.'],
  ] },
  { cor: 'dourado', titulo: 'Monitoramento', frase: 'Quem precisa de ajuda aparece primeiro.', itens: [
    [IC.diario, 'Diário de classe', 'Frequência em grade, conteúdos das aulas, notas e recuperação seguindo o Regimento da rede.'],
    [IC.painel, 'Painéis e alertas', 'Alunos abaixo de 75% de frequência ou de 60% na nota, pendências e painel da rede.'],
    [IC.escudo, 'Busca Ativa', 'Alunos com faltas elevadas, registro das ações com a família e encaminhamentos.'],
    [IC.trofeu, 'Programa Nota 10', 'Ranking das turmas, registro rápido de conduta e combate à discriminação.'],
  ] },
]
const PERFIS = [
  ['Professor', 'Pela escola, na rede, ou por conta própria: na conta individual, monta suas turmas, planos e provas usando a escola e a rede só como referência.'],
  ['Pedagogo', 'Aprova planos, confirma as aulas dadas, acompanha turmas e conselhos de classe sem papelada.'],
  ['Secretaria e gestão da rede', 'Redes estaduais e municipais: matrícula, horários, ano letivo, regras da rede e painel com os indicadores de todas as escolas.'],
]
// Conta pessoal do professor em destaque na página inicial (pedido do usuário, 22/12/2026)
const CONTA = [
  [IC.plano, 'Plano pronto para entregar', 'Habilidades do 1º ao 9º ano e o plano em PDF ou Word.'],
  [IC.qr, 'Prova corrigida pelo celular', 'Uma prova para cada aluno e a câmera lê o cartão-resposta.'],
  [IC.diario, 'Frequência e notas', 'Chamada em um clique, com médias calculadas para você.'],
  [IC.escudo, 'Só sua', 'Não depende da escola: turmas, planos e notas aparecem só para você.'],
]
const PASSOS = [
  ['Crie sua conta de professor(a)', 'Uso pessoal: só nome, e-mail, senha e os componentes que leciona.'],
  ['Explore a demonstração', 'Turmas, alunos e planos fictícios já prontos.'],
  ['Trabalhe de verdade', 'Use sua conta pessoal. Pedagogos e equipes das escolas recebem o acesso pelo cadastro da própria rede ou escola.'],
]
const TELAS = [
  ['/telas/painel.jpg?v=6', 'Painel inicial com pendências e prioridades'],
  ['/telas/plano.jpg?v=6', 'Plano de ensino trimestral'],
  ['/telas/planner.jpg?v=4', 'Planner semanal do professor'],
]
const SLIDES = [
  ['/telas/painel.jpg?v=6', 'Área de trabalho', 'Pendências, prioridades e a semana de cada profissional em uma só tela.'],
  ['/telas/plano.jpg?v=6', 'Plano de ensino', 'Planejamento trimestral alinhado ao Currículo das Redes e à BNCC.'],
  ['/telas/planner.jpg?v=4', 'Planner semanal', 'Aulas previstas por dia, acompanhadas e confirmadas pelo pedagogo.'],
  ['/telas/frequencia.jpg?v=4', 'Frequência em um clique', 'Todos começam presentes: um clique marca a falta, e o atestado vira falta justificada.'],
  ['/telas/questoes.jpg?v=4', 'Banco de questões', 'Questões por ano, componente e habilidade, prontas para montar avaliações.'],
  ['/telas/provas.jpg?v=4', 'Provas com QR Code', 'Monte uma vez, vincule às turmas e corrija pela câmera do celular.'],
]
const GALERIA = [
  ...TELAS,
  ['/telas/questoes.jpg?v=4', 'Banco de questões por habilidade'],
  ['/telas/provas.jpg?v=4', 'Montagem de provas com QR Code'],
  ['/telas/frequencia.jpg?v=4', 'Frequência da turma em grade'],
  ['/telas/turmas.jpg?v=4', 'Turmas da escola'],
  ['/telas/registro.jpg?v=4', 'Registro rápido de conduta'],
  ['/telas/relatorios.jpg?v=4', 'Relatórios em PDF'],
  ['/telas/aprovar.jpg?v=4', 'Pedagogo aprova ou devolve os planos'],
  ['/telas/acompanhamento.jpg?v=4', 'Acompanhamento da aplicação dos planos'],
]

// Todas as telas (sem repetir) para navegar na ampliação com setas
const TODAS = [...SLIDES.map(([src, t]) => [src, t]), ...GALERIA].filter(([src], i, a) => a.findIndex((x) => x[0] === src) === i)

// Carrossel do bloco "Veja por dentro": 3 telas por vez (1 no celular), setas e troca automática
function Galeria({ ampliar }) {
  const [i, setI] = useState(0)
  const [pausa, setPausa] = useState(false)
  const [vis, setVis] = useState(() => (window.matchMedia('(max-width: 820px)').matches ? 1 : 3))
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 820px)')
    const f = () => setVis(mq.matches ? 1 : 3)
    mq.addEventListener('change', f); return () => mq.removeEventListener('change', f)
  }, [])
  const max = GALERIA.length - vis
  const ir = (n) => setI(n < 0 ? max : n > max ? 0 : n)
  useEffect(() => {
    if (pausa) return
    const t = setInterval(() => setI((n) => (n >= max ? 0 : n + 1)), 3500)
    return () => clearInterval(t)
  }, [pausa, max])
  const pos = Math.min(i, max)
  return (
    <div className="lp2-galeria" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)}>
      <button type="button" className="lp2-seta esq" onClick={() => ir(pos - 1)} aria-label="Tela anterior">‹</button>
      <div className="lp2-galeria-janela">
        <div className="lp2-telas lp2-trilho" style={{ transform: `translateX(-${pos * (100 / vis)}%)` }}>
          {GALERIA.map(([src, t]) => <figure key={src} style={{ flex: `0 0 ${100 / vis}%` }}><button type="button" onClick={() => ampliar([src, t])} title="Clique para ampliar"><img src={src.replace(/\.jpg(\?v=\d+)/, '-p.webp$1')} alt={t} loading="lazy" width="1200" height="543" /></button><figcaption>{t}</figcaption></figure>)}
        </div>
      </div>
      <button type="button" className="lp2-seta dir" onClick={() => ir(pos + 1)} aria-label="Próxima tela">›</button>
      <span className="lp2-pontos escuro">{Array.from({ length: max + 1 }, (_, n) => <button type="button" key={n} className={n === pos ? 'ativo' : ''} onClick={() => setI(n)} aria-label={'Mostrar a partir da tela ' + (n + 1)} />)}</span>
    </div>
  )
}

// Página pública da DUCAI (visitante sem login)
export default function Inicial({ logado }) {
  const entrar = logado ? '/areadetrabalho' : '/entrar'
  const rotulo = logado ? 'Acessar plataforma' : 'Entrar'
  const [amplia, setAmplia] = useState(null)
  const [menu, setMenu] = useState(false)
  const [slide, setSlide] = useState(0)
  const [pausa, setPausa] = useState(false)
  useEffect(() => {
    if (pausa || amplia) return
    const t = setInterval(() => setSlide((n) => (n + 1) % SLIDES.length), 3000)
    return () => clearInterval(t)
  }, [pausa, amplia])
  const passar = (d) => setAmplia((a) => {
    if (!a) return a
    const i = TODAS.findIndex((x) => x[0] === a[0])
    return TODAS[(i + d + TODAS.length) % TODAS.length]
  })
  useEffect(() => {
    if (!amplia) return
    const esc = (e) => {
      if (e.key === 'Escape') setAmplia(null)
      else if (e.key === 'ArrowRight') { e.preventDefault(); passar(1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); passar(-1) }
    }
    document.addEventListener('keydown', esc); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [amplia])
  return (
    <div className="lp2">
      <header className="lp2-topo">
        <a href="/" title="Página inicial" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><img src="/logo-horizontal.jpg" alt="DUCAI" className="lp2-logo" /></a>
        <button className="lp2-hamb" onClick={() => setMenu(!menu)} aria-label="Abrir menu">☰</button>
        <nav className={menu ? 'aberto' : ''} onClick={() => setMenu(false)}>
          <a href="#recursos">Recursos</a><a href="#para-quem">Para quem</a><Link to="/professor">Sou professor(a)</Link><a href="#como-funciona">Como funciona</a><a href="#contato">Contato</a>
          <Link to={entrar} className="lp2-btn contorno">{rotulo}</Link>
          {!logado && <Link to="/entrar?cadastro" className="lp2-btn">Comece grátis</Link>}
        </nav>
      </header>

      <section className="lp2-hero">
        <div className="lp2-hero-texto">
          <span className="lp2-selo">Planejamento · Avaliação · Monitoramento</span>
          <h1>Menos papelada.<br /><em>Mais aprendizagem.</em></h1>
          <p className="lp2-just">A DUCAI reúne planejamento, provas, diário de classe e acompanhamento pedagógico em uma só plataforma, alinhada ao Currículo das Redes e à BNCC.</p>
          <div className="lp2-acoes">
            <Link to={logado ? entrar : '/entrar?cadastro'} className="lp2-btn grande">{logado ? 'Acessar plataforma' : 'Comece grátis agora'}</Link>
            <a href="#recursos" className="lp2-btn grande contorno">Ver recursos</a>
          </div>
          <ul className="lp2-garantias">
            <li><Icone d={IC.check} t={18} /> Sem custo para começar</li>
            <li><Icone d={IC.check} t={18} /> Funciona no computador e no celular</li>
            <li><Icone d={IC.check} t={18} /> Dados protegidos pela LGPD</li>
          </ul>
        </div>
        <div className="lp2-hero-tela lp2-carrossel" onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)}>
          <span className="lp2-janela"><i /><i /><i /></span>
          <div className="lp2-slides">
            {SLIDES.map(([src, t, frase], i) => (
              <button type="button" key={src} className={'lp2-slide' + (i === slide ? ' ativo' : '')} onClick={() => setAmplia([src, t])} title="Clique para ampliar" aria-hidden={i !== slide} tabIndex={i === slide ? 0 : -1}>
                <img src={src.replace(/\.jpg(\?v=\d+)/, '-p.webp$1')} alt={t} width="1200" height="543" {...(i === 0 ? { fetchpriority: 'high' } : { loading: 'lazy' })} />
              </button>
            ))}
          </div>
          <div className="lp2-legenda">
            <p><b>{SLIDES[slide][1]}</b>{SLIDES[slide][2]}</p>
            <span className="lp2-pontos">{SLIDES.map((x, i) => <button type="button" key={i} className={i === slide ? 'ativo' : ''} onClick={() => setSlide(i)} aria-label={'Mostrar tela ' + (i + 1) + ': ' + x[1]} />)}</span>
          </div>
        </div>
      </section>

      <section className="lp2-missao">
        <small>Nossa missão</small>
        <p>Planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.</p>
      </section>

      <section id="conta-professor" className="lp2-secao lp2-conta">
        <div>
          <span className="lp2-selo">Conta pessoal do professor</span>
          <h2>É professor(a)? Comece hoje, por conta própria.</h2>
          <p className="lp2-sub">Você não precisa esperar a sua escola ou a sua rede. Crie a sua conta, monte as suas turmas e use a DUCAI no dia a dia.</p>
          <div className="lp2-conta-itens">{CONTA.map(([ic, t, d]) => <div key={t} className="lp2-item"><span className="lp2-ic"><Icone d={ic} /></span><div><b>{t}</b><p>{d}</p></div></div>)}</div>
          <div className="lp2-acoes">
            <Link to={logado ? entrar : '/entrar?cadastro'} className="lp2-btn grande">{logado ? 'Acessar plataforma' : 'Criar minha conta grátis'}</Link>
            <Link to="/professor" className="lp2-btn grande contorno">Conhecer a conta</Link>
          </div>
          <small>Sem custo para começar e sem cartão.</small>
        </div>
        <Link to="/professor" className="lp2-conta-tela" title="Conhecer a conta pessoal do professor">
          <span className="lp2-janela"><i /><i /><i /></span>
          <img src="/telas/prof-frequencia.webp" alt="Frequência da turma na conta pessoal do professor (dados fictícios)" loading="lazy" width="1200" height="543" />
          <img src="/telas/prof-plano.webp" alt="Plano de ensino gerado na conta pessoal do professor (dados fictícios)" loading="lazy" width="1200" height="543" />
        </Link>
      </section>

      <section className="lp2-faixa-numeros">
        <div><b>3</b><span>pilares em uma só plataforma</span></div>
        <div><b>8</b><span>componentes do Ensino Fundamental</span></div>
        <div><b>1.000</b><span>questões no banco</span></div>
        <div><b>1</b><span>acesso para professor, pedagogo e rede</span></div>
      </section>

      <section id="recursos" className="lp2-secao">
        <h2>Tudo o que a escola precisa, no mesmo lugar</h2>
        <p className="lp2-sub">Três pilares conectados: o que é planejado vira aula, a aula vira diário e o diário vira dado para decidir.</p>
        <div className="lp2-pilares">
          {PILARES.map((p) => (
            <div key={p.titulo} className={'lp2-pilar ' + p.cor}>
              <h3>{p.titulo}</h3><p className="lp2-frase">{p.frase}</p>
              {p.itens.map(([ic, t, d]) => <div key={t} className="lp2-item"><span className="lp2-ic"><Icone d={ic} /></span><div><b>{t}</b><p>{d}</p></div></div>)}
            </div>
          ))}
        </div>
        <div className="lp2-centro"><Link to={logado ? entrar : '/entrar?cadastro'} className="lp2-btn grande">{logado ? 'Acessar plataforma' : 'Criar conta de professor(a)'}</Link></div>
      </section>

      <section className="lp2-secao lp2-cinza">
        <h2>Veja por dentro</h2>
        <Galeria ampliar={setAmplia} />
      </section>

      <section id="para-quem" className="lp2-secao">
        <h2>Feita para quem faz a escola acontecer</h2>
        <div className="lp2-perfis">{PERFIS.map(([t, d]) => <div key={t} className="lp2-perfil"><h3>{t}</h3><p>{d}</p>{t === 'Professor' && <p><Link to="/professor">Conheça a conta individual do professor ›</Link></p>}</div>)}</div>
      </section>

      <section id="como-funciona" className="lp2-secao lp2-cinza">
        <h2>Comece em 3 passos</h2>
        <div className="lp2-passos">{PASSOS.map(([t, d], i) => <div key={t} className="lp2-passo"><b>{i + 1}</b><h3>{t}</h3><p>{d}</p></div>)}</div>
        <div className="lp2-centro"><Link to={logado ? entrar : '/entrar?cadastro'} className="lp2-btn grande">{logado ? 'Acessar plataforma' : 'Criar conta de professor(a)'}</Link></div>
      </section>

      <section className="lp2-secao lp2-lgpd">
        <span className="lp2-ic grande"><Icone d={IC.escudo} t={34} /></span>
        <div><h2>Seus dados, protegidos</h2><p>Segue a Lei Geral de Proteção de Dados (Lei nº 13.709/2018): cada perfil vê só o necessário para o seu trabalho, e dados sensíveis ficam restritos à equipe gestora.</p></div>
      </section>

      <section className="lp2-cta">
        <h2>Pronto para planejar menos no papel e acompanhar mais de perto?</h2>
        <Link to={logado ? entrar : '/entrar?cadastro'} className="lp2-btn grande claro">{logado ? 'Acessar plataforma' : 'Criar meu cadastro grátis'}</Link>
      </section>

      <section id="contato" className="lp2-secao lp2-cinza">
        <h2>Fale conosco</h2>
        <p className="fc-intro">Quer conhecer a DUCAI, implantar na sua rede ou escola, tirar uma dúvida ou dar uma sugestão? Escreva para nós.</p>
        <FaleConosco />
      </section>

      <footer className="lp2-rodape">
        <img src="/logo-assinatura.jpg" alt="DUCAI" />
        <div>www.ducai.com.br · <a href="mailto:contato@ducai.com.br">contato@ducai.com.br</a> · <a href="/privacidade">Política de Privacidade</a> · © {new Date().getFullYear()} DUCAI</div>
      </footer>
      {amplia && <div className="lp-lightbox" role="dialog" aria-label={amplia[1]} onClick={() => setAmplia(null)}>
        <button type="button" className="lp-fechar" onClick={() => setAmplia(null)} aria-label="Fechar">✕</button>
        <button type="button" className="lp-nav esq" onClick={(e) => { e.stopPropagation(); passar(-1) }} aria-label="Tela anterior">‹</button>
        <figure onClick={(e) => e.stopPropagation()}><img src={amplia[0]} alt={amplia[1]} /><figcaption>{amplia[1]} · {TODAS.findIndex((x) => x[0] === amplia[0]) + 1} de {TODAS.length} · use as setas ‹ › ou do teclado para trocar; Esc fecha</figcaption></figure>
        <button type="button" className="lp-nav dir" onClick={(e) => { e.stopPropagation(); passar(1) }} aria-label="Próxima tela">›</button>
      </div>}
    </div>
  )
}
