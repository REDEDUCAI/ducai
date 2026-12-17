import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

const RECURSOS = [
  ['📘', 'Plano de ensino trimestral', 'Habilidades do Currículo do Espírito Santo e da BNCC, estratégias por habilidade, habilidades prioritárias, avaliações e projeto interdisciplinar em um só lugar.'],
  ['🗓️', 'Plano semanal', 'O planejamento de cada semana nasce do plano trimestral, com conteúdos, atividades, recursos e aulas previstas.'],
  ['🤝', 'Acompanhamento do pedagogo', 'Envio, aprovação ou devolução com observações, com histórico de cada etapa e pendências do dia em destaque.'],
  ['⏱️', 'Trimestre organizado', 'Abertura, encerramento e fechamento do trimestre seguindo o calendário da rede, com avaliações e datas da escola já incluídas nos planos.'],
  ['📄', 'Documentos prontos', 'Plano de ensino em PDF e em Word, com o timbre da rede e da escola, pronto para imprimir ou arquivar.'],
  ['📅', 'Planner do professor', 'Agenda por dia, semana e mês, das 7h às 22h30, com prioridades alta, média e baixa, notas do dia e relatório mensal.'],
  ['🏛️', 'Calendário da rede', 'A rede publica o calendário oficial do ano, e todas as escolas usam as mesmas datas de feriados, conselhos, recuperação e avaliações.'],
  ['🏫', 'Uso em rede e individual', 'A escola usa a plataforma com acompanhamento pedagógico, e o professor também pode criar as próprias turmas e planejar com autonomia.'],
]
const PASSOS = [
  ['1', 'Cadastre-se', 'Só nome, e-mail e senha. Os dados de identificação (CPF, nascimento e Estado) podem ser informados em até 7 dias.'],
  ['2', 'Conheça na demonstração', 'Enquanto aguarda a autorização, você usa a Escola Demonstração com turmas, alunos e planos fictícios.'],
  ['3', 'Trabalhe de verdade', 'Autorizado pelo administrador, você passa a trabalhar na sua escola real, com as suas turmas.'],
]
const TELAS = [
  ['/telas/plano.jpg?v=2', 'Plano de ensino trimestral'],
  ['/telas/painel.jpg?v=2', 'Painel inicial com pendências e prioridades'],
  ['/telas/planner.jpg?v=2', 'Planner semanal do professor'],
]
const PUBLICO = [
  ['Professores', 'Planejam com o currículo à mão, reaproveitam o trimestre anterior e têm o rascunho salvo automaticamente.'],
  ['Pedagogos', 'Acompanham a situação dos planos por turma e disciplina, aprovam, devolvem e organizam o trimestre da escola.'],
  ['Redes de ensino', 'Configuram o calendário, a identidade visual dos documentos e as escolas da rede.'],
]

// Página pública da DUCAI (visitante sem login)
export default function Inicial({ logado }) {
  const entrar = logado ? '/areadetrabalho' : '/entrar'
  const rotulo = logado ? 'Área de trabalho' : 'Acessar'
  const [amplia, setAmplia] = useState(null)
  useEffect(() => {
    if (!amplia) return
    const esc = (e) => e.key === 'Escape' && setAmplia(null)
    document.addEventListener('keydown', esc); document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [amplia])
  return (
    <div className="lp">
      <header className="lp-topo">
        <a href="/" className="logo-link" title="Página inicial" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><img src="/logo-horizontal.jpg" alt="DUCAI" className="logo-topo" /></a>
        <nav><a href="#experimente">Experimente</a><a href="#recursos">Recursos</a><a href="#para-quem">Para quem</a><Link to={entrar} className="lp-botao">{rotulo}</Link></nav>
      </header>

      <section className="lp-hero">
        <img src="/logo-assinatura.jpg" alt="DUCAI: uma rede de inteligência humanizada para a educação" />
        <h1>Planejamento e acompanhamento pedagógico em um só lugar</h1>
        <p>A DUCAI apoia professores, pedagogos e redes de ensino no planejamento das aulas, no acompanhamento da aplicação e na organização do trimestre escolar.</p>
        <div className="lp-acoes"><Link to={entrar} className="lp-botao grande">{rotulo}</Link>{!logado && <Link to="/entrar?cadastro" className="lp-botao claro grande">Criar cadastro</Link>}</div>
      </section>

      <section id="experimente" className="lp-secao lp-demo">
        <h2>Experimente grátis</h2>
        <p className="lp-texto">Crie seu cadastro só com e-mail e senha e conheça a DUCAI por dentro, na <b>Escola Demonstração</b>: turmas, alunos fictícios, plano de ensino de exemplo e planner já prontos para você explorar. Nada é oficial e ninguém vê o seu espaço de testes.</p>
        <div className="lp-acoes"><Link to="/entrar?cadastro" className="lp-botao grande">Criar cadastro e experimentar</Link></div>
      </section>

      <section className="lp-secao lp-faixa">
        <h2>Como funciona</h2>
        <div className="lp-grade tres">{PASSOS.map(([n, t, d]) => <div key={n} className="lp-cartao lp-passo"><b>{n}</b><h3>{t}</h3><p>{d}</p></div>)}</div>
      </section>

      <section className="lp-secao">
        <h2>Veja as telas</h2>
        <div className="lp-grade tres">{TELAS.map(([src, t]) => <figure key={src} className="lp-tela"><button type="button" className="lp-amplia" onClick={() => setAmplia([src, t])} title="Clique para ampliar"><img src={src} alt={t} loading="lazy" /><span>🔍 Ampliar</span></button><figcaption>{t}</figcaption></figure>)}</div>
      </section>

      <section id="recursos" className="lp-secao">
        <h2>O que a DUCAI faz</h2>
        <div className="lp-grade">{RECURSOS.map(([i, t, d]) => <div key={t} className="lp-cartao"><span>{i}</span><h3>{t}</h3><p>{d}</p></div>)}</div>
      </section>

      <section id="para-quem" className="lp-secao lp-faixa">
        <h2>Para quem</h2>
        <div className="lp-grade tres">{PUBLICO.map(([t, d]) => <div key={t} className="lp-cartao"><h3>{t}</h3><p>{d}</p></div>)}</div>
      </section>

      <section className="lp-secao">
        <h2>Dados protegidos</h2>
        <p className="lp-texto">O tratamento de dados segue a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018). Cada usuário confirma um termo de ciência no primeiro acesso, e cada perfil vê apenas o que é necessário para o seu trabalho.</p>
        <div className="lp-acoes"><Link to={entrar} className="lp-botao grande">{logado ? 'Ir para a área de trabalho' : 'Acessar a plataforma'}</Link></div>
      </section>

      <footer className="lp-rodape">
        <img src="/logo-assinatura.jpg" alt="DUCAI" />
        <div>www.ducai.com.br · Contato: <a href="mailto:ducairede@gmail.com">ducairede@gmail.com</a> · <a href="/privacidade">Política de Privacidade</a> · © {new Date().getFullYear()} DUCAI</div>
      </footer>
      {amplia && <div className="lp-lightbox" role="dialog" aria-label={amplia[1]} onClick={() => setAmplia(null)}>
        <button type="button" className="lp-fechar" onClick={() => setAmplia(null)} aria-label="Fechar">✕</button>
        <figure onClick={(e) => e.stopPropagation()}><img src={amplia[0]} alt={amplia[1]} /><figcaption>{amplia[1]} · clique fora da imagem ou tecle Esc para fechar</figcaption></figure>
      </div>}
    </div>
  )
}
