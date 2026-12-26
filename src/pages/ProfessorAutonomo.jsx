import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import FaleConosco from '../components/FaleConosco'
import { IC, Icone } from './Inicial'

// Página pública da conta individual do professor (pedido do usuário, 22/12/2026).
// Só anuncia o que a conta autônoma tem hoje. Telas com dados fictícios, sem logomarca institucional nem escola real.
const BLOCOS = [
  { cor: 'azul', titulo: 'Planejar', frase: 'O plano pronto para entregar.', itens: [
    [IC.plano, 'Plano trimestral', 'Escolha as habilidades do Currículo do Espírito Santo e da BNCC, do 1º ao 9º ano, e baixe o plano em PDF ou Word.'],
    [IC.semana, 'Plano semanal e planner', 'Organize as aulas da semana, os compromissos e as datas de entrega.'],
    [IC.check, 'Habilidades não trabalhadas', 'Veja o que ainda falta em cada turma antes de o trimestre acabar.'],
  ] },
  { cor: 'verde', titulo: 'Avaliar', frase: 'Da prova ao resultado, sem planilha.', itens: [
    [IC.banco, 'Banco de questões', 'Questões do 6º ao 9º ano ligadas às habilidades. Você também cria as suas, para qualquer ano.'],
    [IC.prova, 'Uma prova para cada aluno', 'A ordem das questões muda de aluno para aluno, com cartão-resposta e gabarito.'],
    [IC.qr, 'Correção pelo celular', 'A câmera lê o cartão-resposta e lança o resultado do aluno.'],
  ] },
  { cor: 'dourado', titulo: 'Acompanhar', frase: 'Cada turma sob controle.', itens: [
    [IC.diario, 'Frequência em um clique', 'Todos começam presentes: um clique marca a falta.'],
    [IC.painel, 'Notas e médias', 'Avaliações, recuperação e média calculadas para você.'],
    [IC.semana, 'Conteúdos das aulas', 'O que foi dado em cada aula, puxado do seu plano semanal.'],
  ] },
]
const PASSOS = [
  ['Crie a sua conta', 'Nome, e-mail, senha e os componentes que você leciona. Confirme o e-mail.'],
  ['Complete os seus dados', 'CPF, nascimento, Estado e o termo de proteção de dados. A liberação é automática.'],
  ['Monte as suas turmas', 'Escolha a escola em que atua, crie a turma, inclua os alunos e comece a planejar.'],
]
const DUVIDAS = [
  ['Minha escola precisa usar a DUCAI?', 'Não. A conta é sua. Você escolhe a escola em que atua apenas como referência para as turmas, os documentos e o calendário.'],
  ['A escola vê o que eu faço?', 'Não. As turmas, os alunos, os planos e as notas da Conta Pessoal aparecem só para você.'],
  ['O diário substitui o da escola?', 'Não. Ele é o seu controle pessoal. O registro oficial continua no sistema da sua escola ou rede.'],
  ['Quanto custa?', 'Hoje você começa sem pagar nada e sem informar cartão. Se houver planos pagos no futuro, você será avisado antes e decide se quer.'],
]
const TELAS = [
  ['/telas/prof-frequencia', 'Frequência da turma em grade'],
  ['/telas/prof-notas', 'Notas com a soma do trimestre'],
  ['/telas/prof-plano', 'Plano de ensino pronto para entregar'],
]

export default function ProfessorAutonomo({ logado }) {
  const destino = logado ? '/areadetrabalho' : '/entrar?cadastro'
  const rotulo = logado ? 'Acessar plataforma' : 'Criar minha conta'
  const [menu, setMenu] = useState(false)
  useEffect(() => { const t = document.title; document.title = 'DUCAI para professores'; return () => { document.title = t } }, [])
  return (
    <div className="lp2">
      <header className="lp2-topo">
        <Link to="/" title="Página inicial"><img src="/logo-horizontal.jpg" alt="DUCAI" className="lp2-logo" /></Link>
        <Link to={logado ? destino : '/entrar'} className="lp2-btn contorno lp2-entrar">{logado ? 'Acessar plataforma' : 'Entrar'}</Link>
        <button className="lp2-hamb" onClick={() => setMenu(!menu)} aria-label="Abrir menu">☰</button>
        <nav className={menu ? 'aberto' : ''} onClick={() => setMenu(false)}>
          <a href="#recursos">O que você faz</a><a href="#como-funciona">Como começar</a><a href="#duvidas">Dúvidas</a><a href="#contato">Contato</a>
          <Link to={logado ? destino : '/entrar'} className="lp2-btn contorno lp2-no-menu">{logado ? 'Acessar plataforma' : 'Entrar'}</Link>
          {!logado && <Link to={destino} className="lp2-btn">Comece grátis</Link>}
        </nav>
      </header>

      <section className="lp2-hero">
        <div className="lp2-hero-texto">
          <span className="lp2-selo">Conta Pessoal do professor</span>
          <h1>Planeje, avalie e acompanhe<br /><em>as suas turmas.</em></h1>
          <p className="lp2-just">A conta é sua, não da escola. Plano de ensino, provas com correção pelo celular, frequência e notas em um só lugar, do 1º ao 9º ano do Ensino Fundamental.</p>
          <div className="lp2-acoes">
            <Link to={destino} className="lp2-btn grande">{rotulo}</Link>
            <a href="#recursos" className="lp2-btn grande contorno">Ver o que tem</a>
          </div>
          <ul className="lp2-garantias">
            <li><Icone d={IC.check} t={18} /> Sem custo para começar</li>
            <li><Icone d={IC.check} t={18} /> Sem cartão</li>
            <li><Icone d={IC.check} t={18} /> Só você vê as suas turmas</li>
          </ul>
        </div>
        <div className="lp2-hero-tela" style={{ cursor: 'default' }}>
          <span className="lp2-janela"><i /><i /><i /></span>
          <img src="/telas/prof-inicio.webp?v=2" alt="Área de trabalho da Conta Pessoal" width="1200" height="543" />
        </div>
      </section>

      <section className="lp2-missao">
        <small>Uma rede de inteligência humanizada para a educação.</small>
        <p>Nossa missão: planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.</p>
      </section>

      <section id="recursos" className="lp2-secao">
        <h2>Menos tempo com papel, mais tempo com a turma</h2>
        <p className="lp2-sub">O que você planeja vira aula, a aula vira registro e o registro mostra quem precisa de ajuda.</p>
        <div className="lp2-pilares">
          {BLOCOS.map((p) => (
            <div key={p.titulo} className={'lp2-pilar ' + p.cor}>
              <h3>{p.titulo}</h3><p className="lp2-frase">{p.frase}</p>
              {p.itens.map(([ic, t, d]) => <div key={t} className="lp2-item"><span className="lp2-ic"><Icone d={ic} /></span><div><b>{t}</b><p>{d}</p></div></div>)}
            </div>
          ))}
        </div>
      </section>

      <section className="lp2-secao lp2-cinza">
        <h2>Veja por dentro</h2>
        <div className="lp2-telas">{TELAS.map(([src, t]) => <figure key={src}><a href={src + '.webp?v=2'} target="_blank" rel="noreferrer" title="Abrir em tamanho maior"><img src={src + '.webp?v=2'} alt={t} loading="lazy" width="1200" height="543" /></a><figcaption>{t} (dados fictícios)</figcaption></figure>)}</div>
      </section>

      <section id="como-funciona" className="lp2-secao">
        <h2>Comece em 3 passos</h2>
        <div className="lp2-passos">{PASSOS.map(([t, d], i) => <div key={t} className="lp2-passo"><b>{i + 1}</b><h3>{t}</h3><p>{d}</p></div>)}</div>
        <div className="lp2-centro"><Link to={destino} className="lp2-btn grande">{rotulo}</Link></div>
      </section>

      <section id="duvidas" className="lp2-secao lp2-cinza">
        <h2>Dúvidas comuns</h2>
        <div className="lp2-duvidas">{DUVIDAS.map(([t, d]) => <div key={t} className="lp2-perfil"><h3>{t}</h3><p>{d}</p></div>)}</div>
      </section>

      <section className="lp2-secao lp2-lgpd">
        <span className="lp2-ic grande"><Icone d={IC.escudo} t={34} /></span>
        <div><h2>Dados protegidos</h2><p>A DUCAI segue a Lei Geral de Proteção de Dados (Lei nº 13.709/2018). O seu CPF não fica visível para ninguém, e, para cadastrar os alunos, pedimos só o nome e o número de chamada.</p></div>
      </section>

      <section className="lp2-cta">
        <h2>Comece pela sua próxima turma</h2>
        <Link to={destino} className="lp2-btn grande claro">{logado ? 'Acessar plataforma' : 'Criar minha conta grátis'}</Link>
      </section>

      <section id="contato" className="lp2-secao lp2-cinza">
        <h2>Fale conosco</h2>
        <p className="fc-intro">Ficou com alguma dúvida ou quer dar uma sugestão? Escreva para nós.</p>
        <FaleConosco />
      </section>

      <footer className="lp2-rodape">
        <img src="/logo-assinatura.jpg" alt="DUCAI" />
        <div>www.ducai.com.br · <a href="mailto:contato@ducai.com.br">contato@ducai.com.br</a> · <a href="/privacidade">Política de Privacidade</a> · © {new Date().getFullYear()} DUCAI</div>
      </footer>
    </div>
  )
}
