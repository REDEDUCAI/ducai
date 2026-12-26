import { usePrecos, reais } from '../lib/precos'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import FaleConosco from '../components/FaleConosco'
import ProgramasConvite, { cocriadorEsgotado } from '../components/ProgramasConvite'
import { supabase } from '../lib/supabase'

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
    [IC.trofeu, 'DUCAI Sala', 'Roleta da turma, equipes com placar, quiz, forca e cruzadinha para usar durante a aula.'],
    [IC.horario, 'Horários e agenda', 'Horário em formato de planner e agenda colorida da turma, com provas e recuperações em destaque.'],
  ] },
  { cor: 'verde', titulo: 'Avaliação', frase: 'Provas prontas e corrigidas em minutos.', itens: [
    [IC.banco, 'Banco de questões', 'Questões de múltipla escolha, verdadeiro ou falso e abertas, ligadas às habilidades do currículo.'],
    [IC.prova, 'Provas individuais', 'Ordem das questões embaralhada por aluno e impressão com cartão-resposta.'],
    [IC.qr, 'Correção pelo celular', 'A câmera lê o QR Code e o cartão-resposta; o resultado sai por habilidade e por aluno.'],
    [IC.check, 'Boletim e relatórios em PDF', 'Notas, faltas e resultados da turma prontos para imprimir ou salvar.'],
    [IC.painel, 'Acompanhamento de avaliações', 'Datas previstas, o que foi aplicado e o índice de resultado de cada turma para o pedagogo.'],
  ] },
  { cor: 'dourado', titulo: 'Monitoramento', frase: 'Quem precisa de ajuda aparece primeiro.', itens: [
    [IC.diario, 'Diário de classe', 'Frequência em grade, conteúdos das aulas, notas e recuperação seguindo o Regimento da rede.'],
    [IC.banco, 'Mapa da aprendizagem', 'O que foi planejado, trabalhado e avaliado em cada habilidade, e quem precisa retomar.'],
    [IC.painel, 'Painéis e alertas', 'Alunos abaixo de 75% de frequência ou de 60% na nota, pendências e painel da rede.'],
    [IC.escudo, 'Busca Ativa', 'Alunos com faltas elevadas, registro das ações com a família e encaminhamentos.'],
    [IC.trofeu, 'Programa Nota 10', 'Ranking das turmas, registro rápido de conduta e combate à discriminação.'],
  ] },
]
const PERFIS = [
  ['Professor', 'Pela escola, na rede, ou por conta própria: na Conta Pessoal, monta suas turmas, planos e provas usando a escola e a rede só como referência.'],
  ['Pedagogo', 'Aprova planos, confirma as aulas dadas, acompanha turmas e conselhos de classe sem papelada.'],
  ['Secretaria e gestão da rede', 'Redes estaduais e municipais: matrícula, horários, ano letivo, regras da rede e painel com os indicadores de todas as escolas.'],
]
// Conta pessoal do professor em destaque na página inicial (pedido do usuário, 22/12/2026)
const CONTA = [
  [IC.plano, 'Plano pronto para entregar', 'Do 1º ano ao Ensino Médio e EJA, com o plano em PDF ou Word.'],
  [IC.qr, 'Prova corrigida pelo celular', 'Uma prova para cada aluno e a câmera lê o cartão-resposta.'],
  [IC.diario, 'Frequência e notas', 'Chamada em um clique, com médias calculadas para você.'],
  [IC.escudo, 'Só sua', 'Não depende da escola: turmas, planos e notas aparecem só para você.'],
]
const PASSOS = [
  ['Crie a sua Conta Pessoal', 'Para professores: só nome, e-mail, senha e os componentes que leciona.'],
  ['Explore a demonstração', 'Turmas, alunos e planos fictícios já prontos.'],
  ['Trabalhe de verdade', 'Use a sua Conta Pessoal. Pedagogos e equipes das escolas recebem o acesso pelo cadastro da própria rede ou escola.'],
]
const TELAS = [
  ['/telas/painel.jpg?v=6', 'Painel inicial com pendências e prioridades'],
  ['/telas/plano.jpg?v=6', 'Plano de ensino trimestral'],
  ['/telas/planner.jpg?v=4', 'Planner semanal do professor'],
]
// Banners do topo: divulgam a plataforma (pedido do usuário, 22/12/2026). Só o que já está no ar,
// sem logomarca institucional e com dados fictícios. destino: convite | planos | conta | recursos | contato
const BANNERS = [
  { cor: 'verde', programa: 'cocriador', titulo: 'Seja CoCriador\nda DUCAI.', texto: 'Ajude a construir e estruturar a DUCAI: teste, opine e sugira melhorias. Uma rede de inteligência humanizada para a educação. Planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.', botao: 'Quero ser CoCriador', destino: 'convite', nota: '50 vagas · Premium grátis por 24 meses' },
  { cor: 'azul', programa: 'tester', titulo: 'Seja Tester\nda DUCAI.', texto: 'Ajude a construir e estruturar a DUCAI. Vagas divididas por município e região, em todo o Espírito Santo. Uma rede de inteligência humanizada para a educação. Planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.', botao: 'Quero ser Tester', destino: 'convite', nota: '500 vagas · 30 dias grátis e até mais 12 meses, se divulgar' },
  // Fundador: entra no lugar de CoCriador quando as vagas de CoCriador acabarem (pedido do usuário, 25/12/2026)
  { cor: 'dourado', programa: 'fundador', titulo: 'Seja Fundador\nda DUCAI.', texto: 'Uma rede de inteligência humanizada para a educação. Planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.', botao: 'Quero ser Fundador', destino: 'convite', nota: '7.500 vagas · 30 dias de Básico grátis' },
  { cor: 'azul', selo: 'Planos da Conta Pessoal', titulo: 'Comece grátis.\nCresça no seu ritmo.', texto: 'Uma rede de inteligência humanizada para a educação. Planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.', botao: 'Ver os planos', destino: 'planos', arte: 'planos' },
  { cor: 'azul', selo: 'Conheça a DUCAI', titulo: 'Uma rede de inteligência humanizada para a educação.', texto: 'Planejamento, provas, diário de classe e acompanhamento pedagógico em uma só plataforma.', botao: 'Conhecer a DUCAI', destino: 'recursos', arte: 'marca' },
  { cor: 'verde', selo: 'Para o professor', titulo: 'Menos papelada.\nMais tempo para ensinar.', texto: 'Planos, provas, frequência, notas e agenda da semana no mesmo lugar, no computador ou no celular.', botao: 'Criar minha conta grátis', destino: 'conta', tela: ['/telas/banner-planner.webp?v=1', 'Planner semanal do professor'], nota: 'A sua semana organizada' },
  { cor: 'dourado', selo: 'Novo · DUCAI Sala', titulo: 'A aula vira jogo,\ne a turma inteira participa.', texto: 'Roleta para sortear alunos, equipes com placar, quiz, forca e cruzadinha. Projete na TV ou na lousa e comece a jogar.', botao: 'Quero usar na minha aula', destino: 'conta', tela: ['/telas/banner-sala.webp?v=1', 'Roleta da turma projetada na aula'], nota: 'Sorteio sem repetir aluno' },
  { cor: 'verde', selo: 'No celular', titulo: 'Leve a DUCAI para\na sala de aula.', texto: 'A plataforma se adapta à tela do seu celular: faça a chamada, consulte o plano e jogue com a turma, com navegação simples e tudo na palma da mão.', botao: 'Criar minha conta grátis', destino: 'conta', arte: 'celular' },
  { cor: 'azul', selo: 'Planejamento', titulo: 'O plano de ensino pronto para entregar.', texto: 'Escolha as habilidades do Currículo do Espírito Santo e da BNCC e baixe o plano em PDF ou Word. Para o Ensino Fundamental, o Ensino Médio e a EJA.', botao: 'Começar meu plano', destino: 'conta', tela: ['/telas/banner-plano.webp?v=1', 'Plano de ensino gerado na DUCAI'], nota: 'Do 1º ano ao Ensino Médio' },
  { cor: 'verde', selo: 'Avaliação', titulo: 'Monte a prova, imprima e corrija pelo celular.', texto: 'Questões de múltipla escolha, verdadeiro ou falso e abertas, com uma prova para cada aluno. A câmera lê o cartão-resposta e soma os acertos.', botao: 'Ver como funciona', destino: 'recursos', arte: 'prova' },
  { cor: 'azul', selo: 'Diário de classe', titulo: 'Chamada em um clique.\nMédias calculadas para você.', texto: 'Frequência, conteúdos e notas em um só lugar. No fim do trimestre, o boletim e os relatórios saem em PDF.', botao: 'Criar minha conta grátis', destino: 'conta', tela: ['/telas/banner-frequencia.webp?v=1', 'Frequência da turma em grade'], nota: 'Um clique marca a falta' },
  { cor: 'verde', selo: 'Novo · Aprendizagem', titulo: 'Do que foi planejado ao que o aluno aprendeu.', texto: 'O mapa da aprendizagem reúne os seus planos, o diário e as provas corrigidas e mostra quais habilidades cada aluno precisa retomar.', botao: 'Ver como funciona', destino: 'recursos', tela: ['/telas/banner-mapa.webp?v=1', 'Mapa da aprendizagem da turma por habilidade'], nota: 'Habilidade por habilidade' },
  { cor: 'azul', selo: 'Acompanhamento', titulo: 'Veja quem precisa de ajuda antes do fim do trimestre.', texto: 'A DUCAI avisa quando a frequência ou a nota do estudante pede atenção, para a escola agir a tempo.', botao: 'Ver como funciona', destino: 'recursos', arte: 'alerta' },
  { cor: 'dourado', selo: 'Programa Nota 10 · para escolas', titulo: 'Boas atitudes também contam pontos.', texto: 'Participação, colaboração e respeito entram no ranking das turmas, com registro rápido feito pela equipe da escola.', botao: 'Levar para a minha escola', destino: 'contato', arte: 'nota10' },
  { cor: 'azul', selo: 'Para escolas e redes', titulo: 'Da sala de aula à secretaria, todos na mesma rede.', texto: 'Professor, pedagogo, secretaria e gestão trabalham conectados, e cada um vê só o que precisa para o seu trabalho.', botao: 'Levar para a minha escola', destino: 'contato', arte: 'rede' },
]
const GALERIA = [
  ['/telas/sala-roleta.jpg?v=1', 'DUCAI Sala: roleta da turma'],
  ['/telas/sala-quiz.jpg?v=1', 'DUCAI Sala: quiz com placar das equipes'],
  ['/telas/mapa.jpg?v=1', 'Mapa da aprendizagem por habilidade'],
  ...TELAS,
  ['/telas/boletim.jpg?v=1', 'Boletim da turma em PDF'],
  ['/telas/sala-cruzadinha.jpg?v=1', 'DUCAI Sala: cruzadinha para projetar ou imprimir'],
  ['/telas/ideb.jpg?v=1', 'Indicadores da escola: Ideb (números de exemplo)'],
  ['/telas/questoes.jpg?v=4', 'Banco de questões por habilidade'],
  ['/telas/provas.jpg?v=4', 'Montagem de provas com QR Code'],
  ['/telas/frequencia.jpg?v=4', 'Frequência da turma em grade'],
  ['/telas/turmas.jpg?v=4', 'Turmas da escola'],
  ['/telas/registro.jpg?v=4', 'Registro rápido de conduta'],
  ['/telas/relatorios.jpg?v=4', 'Relatórios em PDF'],
  ['/telas/aprovar.jpg?v=4', 'Pedagogo aprova ou devolve os planos'],
  ['/telas/acompanhamento.jpg?v=4', 'Acompanhamento da aplicação dos planos'],
]

// Telas para navegar na ampliação com setas
const TODAS = GALERIA

// Ilustrações dos banners, feitas em HTML/CSS (dados fictícios)
const RESPOSTAS = [1, 3, 0, 2, 1]
function Arte({ tipo }) {
  const precos = usePrecos()
  if (tipo === 'marca') return (
    <div className="bn-marca">
      <span className="bn-simbolo"><img src="/icone-512.png" alt="" width="512" height="512" /></span>
      <span className="bn-chip c1"><Icone d={IC.plano} t={20} /> Planejar com intenção</span>
      <span className="bn-chip c2"><Icone d={IC.prova} t={20} /> Avaliar para compreender</span>
      <span className="bn-chip c3"><Icone d={IC.painel} t={20} /> Acompanhar cada estudante</span>
    </div>
  )
  if (tipo === 'planos') return (
    <div className="bn-planos">
      {[['Grátis', 'R$ 0', 'Para começar'], ['Básico', reais(precos['pago/mes']), 'Para o dia a dia'], ['Premium', reais(precos['premium/mes']), 'Para acompanhar cada estudante']].map(([n, v, f]) => <div key={n} className={n === 'Básico' ? 'meio' : ''}><b>{n}</b><strong>{v}</strong><small>{v === 'R$ 0' ? 'sempre' : 'por mês'}</small><span>{f}</span></div>)}
    </div>
  )
  if (tipo === 'prova') return (
    <div className="bn-prova">
      <div className="bn-folha"><b>Matemática</b><i /><i /><i className="m" /><i /><i className="m" /><span><Icone d={IC.qr} t={44} /></span></div>
      <div className="bn-celular">
        <small>Cartão-resposta</small>
        {RESPOSTAS.map((r, i) => <p key={i}><b>{i + 1}</b>{['A', 'B', 'C', 'D'].map((l, n) => <em key={l} className={n === r ? 'x' : ''}>{l}</em>)}</p>)}
        <strong><Icone d={IC.check} t={18} /> Nota 8,0</strong>
      </div>
    </div>
  )
  if (tipo === 'alerta') return (
    <div className="bn-cartao">
      <b className="bn-tit">Turma 6º A</b>
      {[['Aluno Exemplo 1', 96, 'ok'], ['Aluno Exemplo 2', 71, 'at', 'Frequência abaixo de 75%'], ['Aluno Exemplo 3', 88, 'ok'], ['Aluno Exemplo 4', 52, 'at', 'Nota abaixo de 60%']].map(([n, v, c, aviso]) => (
        <div key={n} className={'bn-linha ' + c}><span>{n}{aviso && <small>{aviso}</small>}</span><i><u style={{ width: v + '%' }} /></i><b>{v}%</b></div>
      ))}
    </div>
  )
  if (tipo === 'celular') return (
    <div className="bn-fones">
      <span><img src="/telas/celular-chamada.webp?v=1" alt="Chamada da turma na tela do celular" width="390" height="760" loading="lazy" /></span>
      <span><img src="/telas/celular-sala.webp?v=1" alt="Roleta da turma na tela do celular" width="390" height="760" loading="lazy" /></span>
    </div>
  )
  if (tipo === 'nota10') return (
    <div className="bn-podio">
      {[['2º', '7º B', 118, 62], ['1º', '6º A', 134, 88], ['3º', '8º A', 97, 46]].map(([p, t, pts, h]) => <div key={p}><span>{t}<small>{pts} pontos</small></span><b style={{ height: h + '%' }}>{p === '1º' && <Icone d={IC.trofeu} t={40} />}{p}</b></div>)}
    </div>
  )
  return (
    <div className="bn-rede">
      <span className="bn-simbolo"><img src="/icone-512.png" alt="" width="512" height="512" /></span>
      {[['Professor', IC.plano], ['Pedagogo', IC.check], ['Secretaria', IC.diario], ['Gestão da rede', IC.rede]].map(([t, ic], i) => <span key={t} className={'bn-chip r' + (i + 1)}><Icone d={ic} t={20} /> {t}</span>)}
    </div>
  )
}

// Carrossel de divulgação do topo: setas, pontos, gesto no celular e troca a cada 3 segundos (pedido do usuário).
// Pausa só com o mouse sobre um botão ou com foco do teclado. Com as animações do sistema desligadas, troca sem transição.
function Banners({ logado, entrar, programas }) {
  const slides = BANNERS.filter((b) => !b.programa || b.programa !== (cocriadorEsgotado(programas) ? 'cocriador' : 'fundador'))
  const [n, setN] = useState(0)
  const [pausa, setPausa] = useState(false)
  const toque = useRef(null)
  const ir = (d) => setN((x) => (x + d + slides.length) % slides.length)
  useEffect(() => {
    if (pausa) return
    const t = setTimeout(() => ir(1), 3000)
    return () => clearTimeout(t)
  }, [pausa, n, slides.length])
  const botao = (b) => {
    const cls = 'lp2-btn grande claro'
    if (b.destino === 'conta') return <Link to={logado ? entrar : '/entrar?cadastro'} className={cls}>{logado ? 'Acessar plataforma' : b.botao}</Link>
    if (b.destino === 'convite') return <Link to="/convite" className={cls}>{b.botao}</Link>
    if (b.destino === 'planos') return <Link to="/precos" className={cls}>{b.botao}</Link>
    return <a href={'#' + b.destino} className={cls}>{b.botao}</a>
  }
  return (
    <section className="bn" aria-roledescription="carrossel" aria-label="Conheça a DUCAI"
      onPointerOver={(e) => { if (e.pointerType === 'mouse') setPausa(!!e.target.closest('a, button')) }} onPointerLeave={() => setPausa(false)}
      onFocus={(e) => setPausa(e.target.matches(':focus-visible'))} onBlur={() => setPausa(false)}
      onTouchStart={(e) => { toque.current = [e.touches[0].clientX, e.touches[0].clientY] }}
      onTouchEnd={(e) => {
        if (!toque.current) return
        const dx = e.changedTouches[0].clientX - toque.current[0], dy = e.changedTouches[0].clientY - toque.current[1]
        toque.current = null
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) ir(dx < 0 ? 1 : -1)
      }}>
      {slides.map((b, i) => {
        const T = i === 0 ? 'h1' : 'h2'
        return (
          <div key={b.titulo} className={'bn-slide ' + b.cor + (i === n ? ' ativo' : '')} inert={i !== n}>
            <div className="bn-texto"><span className="bn-selo">{b.programa ? 'Programa por convite · ' + (programas.find((p) => p.codigo === b.programa)?.aberto ? 'Aberto' : 'Em breve') : b.selo}</span><T>{b.titulo}</T><p>{b.texto}</p>{botao(b)}</div>
            <div className="bn-arte">
              {b.programa ? <figure className="bn-programa"><img src={`/selos/${b.programa}.webp`} alt={'Selo ' + b.titulo.replace(/^Seja |\nda DUCAI\.$/g, '')} width="320" height="320" /><figcaption>{b.nota}</figcaption></figure> : b.tela ? <figure className="bn-tela"><span className="lp2-janela"><i /><i /><i /></span><img src={b.tela[0]} alt={b.tela[1]} loading={i > 1 ? 'lazy' : undefined} /><figcaption><Icone d={IC.check} t={18} /> {b.nota}</figcaption></figure> : <Arte tipo={b.arte} />}
            </div>
          </div>
        )
      })}
      <button type="button" className="bn-seta esq" onClick={() => ir(-1)} aria-label="Anterior">‹</button>
      <button type="button" className="bn-seta dir" onClick={() => ir(1)} aria-label="Próximo">›</button>
      <span className="lp2-pontos bn-pontos">{slides.map((b, i) => <button type="button" key={i} className={i === n ? 'ativo' : ''} onClick={() => setN(i)} aria-label={(i + 1) + ': ' + b.titulo} />)}</span>
    </section>
  )
}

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
  const [programas, setProgramas] = useState([])
  useEffect(() => { supabase.rpc('vagas_programas').then(({ data }) => setProgramas(data || [])) }, [])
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
      <header className="lp2-topo cheio">
        <a href="/" title="Página inicial" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><img src="/logo-horizontal.jpg" alt="DUCAI" className="lp2-logo" /></a>
        <Link to={entrar} className="lp2-btn contorno lp2-entrar">{rotulo}</Link>
        <button className="lp2-hamb" onClick={() => setMenu(!menu)} aria-label="Abrir menu">☰</button>
        <nav className={menu ? 'aberto' : ''} onClick={() => setMenu(false)}>
          <a href="#recursos">Recursos</a><a href="#para-quem">Para quem</a><a href="#programas">Programas</a><Link to="/professor">Sou professor(a)</Link><Link to="/precos">Planos</Link><a href="#como-funciona">Como funciona</a><a href="#contato">Contato</a>
          <Link to={entrar} className="lp2-btn contorno lp2-no-menu">{rotulo}</Link>
          {!logado && <Link to="/entrar?cadastro" className="lp2-btn">Comece grátis</Link>}
        </nav>
      </header>

      <Banners logado={logado} entrar={entrar} programas={programas} />
      <ul className="lp2-garantias bn-garantias">
        <li><Icone d={IC.check} t={18} /> Sem custo para começar</li>
        <li><Icone d={IC.check} t={18} /> Funciona no computador e no celular</li>
        <li><Icone d={IC.check} t={18} /> Segue a LGPD</li>
      </ul>

      <section className="lp2-missao">
        <small>Nossa missão</small>
        <p>Planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.</p>
      </section>

      <ProgramasConvite inicial />

      <section id="conta-professor" className="lp2-secao lp2-conta">
        <div>
          <span className="lp2-selo">Conta Pessoal do professor</span>
          <h2>É professor(a)? Comece hoje, por conta própria.</h2>
          <p className="lp2-sub">Você não precisa esperar a sua escola ou a sua rede. Crie a sua conta, monte as suas turmas e use a DUCAI no dia a dia.</p>
          <div className="lp2-conta-itens">{CONTA.map(([ic, t, d]) => <div key={t} className="lp2-item"><span className="lp2-ic"><Icone d={ic} /></span><div><b>{t}</b><p>{d}</p></div></div>)}</div>
          <div className="lp2-acoes">
            <Link to={logado ? entrar : '/entrar?cadastro'} className="lp2-btn grande">{logado ? 'Acessar plataforma' : 'Criar minha conta grátis'}</Link>
            <Link to="/professor" className="lp2-btn grande contorno">Conhecer a Conta Pessoal</Link>
            <Link to="/precos" className="lp2-btn grande contorno">Ver os planos</Link>
          </div>
          <small>Sem custo para começar e sem cartão.</small>
        </div>
        <Link to="/professor" className="lp2-conta-tela" title="Conhecer a Conta Pessoal do professor">
          <span className="lp2-janela"><i /><i /><i /></span>
          <img src="/telas/prof-frequencia.webp?v=2" alt="Frequência da turma na Conta Pessoal do professor (dados fictícios)" loading="lazy" width="1200" height="543" />
          <img src="/telas/prof-plano.webp?v=2" alt="Plano de ensino gerado na Conta Pessoal do professor (dados fictícios)" loading="lazy" width="1200" height="543" />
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
        <div className="lp2-centro"><Link to={logado ? entrar : '/entrar?cadastro'} className="lp2-btn grande">{logado ? 'Acessar plataforma' : 'Criar minha Conta Pessoal'}</Link></div>
      </section>

      <section className="lp2-secao lp2-cinza">
        <h2>Veja por dentro</h2>
        <Galeria ampliar={setAmplia} />
      </section>

      <section id="para-quem" className="lp2-secao">
        <h2>Feita para quem faz a escola acontecer</h2>
        <div className="lp2-perfis">{PERFIS.map(([t, d]) => <div key={t} className="lp2-perfil"><h3>{t}</h3><p>{d}</p>{t === 'Professor' && <Link to="/professor" className="lp2-btn">Conhecer a Conta Pessoal</Link>}</div>)}</div>
      </section>

      <section id="como-funciona" className="lp2-secao lp2-cinza">
        <h2>Comece em 3 passos</h2>
        <div className="lp2-passos">{PASSOS.map(([t, d], i) => <div key={t} className="lp2-passo"><b>{i + 1}</b><h3>{t}</h3><p>{d}</p></div>)}</div>
        <div className="lp2-centro"><Link to={logado ? entrar : '/entrar?cadastro'} className="lp2-btn grande">{logado ? 'Acessar plataforma' : 'Criar minha Conta Pessoal'}</Link></div>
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
        <div>www.ducai.com.br · <a href="mailto:contato@ducai.com.br">contato@ducai.com.br</a> · <a href="/sala-offline">DUCAI Sala sem internet</a> · <a href="/privacidade">Política de Privacidade</a> · © {new Date().getFullYear()} DUCAI</div>
      </footer>
      {amplia && <div className="lp-lightbox" role="dialog" aria-label={amplia[1]} onClick={() => setAmplia(null)}>
        <button type="button" className="lp-fechar" onClick={() => setAmplia(null)} aria-label="Fechar">✕</button>
        <button type="button" className="lp-nav esq" onClick={(e) => { e.stopPropagation(); passar(-1) }} aria-label="Tela anterior">‹</button>
        <figure onClick={(e) => e.stopPropagation()}><img src={amplia[0]} alt={amplia[1]} /><figcaption>{amplia[1]} · {TODAS.findIndex((x) => x[0] === amplia[0]) + 1} de {TODAS.length}</figcaption></figure>
        <button type="button" className="lp-nav dir" onClick={(e) => { e.stopPropagation(); passar(1) }} aria-label="Próxima tela">›</button>
      </div>}
    </div>
  )
}
