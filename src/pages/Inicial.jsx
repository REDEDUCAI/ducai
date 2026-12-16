import { Link } from 'react-router-dom'

const RECURSOS = [
  ['📘', 'Plano de ensino trimestral', 'Habilidades do Currículo do Espírito Santo e da BNCC, estratégias por habilidade, habilidades prioritárias, avaliações e projeto interdisciplinar em um só lugar.'],
  ['🗓️', 'Plano semanal', 'O planejamento de cada semana nasce do plano trimestral, com conteúdos, atividades, recursos e aulas previstas.'],
  ['🤝', 'Acompanhamento do pedagogo', 'Envio, aprovação ou devolução com observações, com histórico de cada etapa e pendências do dia em destaque.'],
  ['⏱️', 'Trimestre organizado', 'Abertura, encerramento e fechamento do trimestre seguindo o calendário da rede, com avaliações e datas da escola já incluídas nos planos.'],
  ['📄', 'Documentos prontos', 'Plano de ensino em PDF e Word, com o timbre da rede e da escola, pronto para imprimir ou arquivar.'],
  ['🏫', 'Uso em rede e individual', 'A escola usa a plataforma com acompanhamento pedagógico, e o professor também pode criar as próprias turmas e planejar com autonomia.'],
]
const PUBLICO = [
  ['Professores', 'Planejam com o currículo à mão, reaproveitam o trimestre anterior e têm o rascunho salvo automaticamente.'],
  ['Pedagogos', 'Acompanham a situação dos planos por turma e disciplina, aprovam, devolvem e organizam o trimestre da escola.'],
  ['Redes de ensino', 'Configuram o calendário, a identidade visual dos documentos e as escolas da rede.'],
]

// Página pública da DUCAI (visitante sem login)
export default function Inicial() {
  return (
    <div className="lp">
      <header className="lp-topo">
        <a href="/" className="logo-link" title="Página inicial" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }) }}><img src="/logo-horizontal.jpg" alt="DUCAI" className="logo-topo" /></a>
        <nav><a href="#recursos">Recursos</a><a href="#para-quem">Para quem</a><Link to="/entrar" className="lp-botao">Acessar</Link></nav>
      </header>

      <section className="lp-hero">
        <img src="/logo-assinatura.jpg" alt="DUCAI: uma rede de inteligência humanizada para a educação" />
        <h1>Planejamento e acompanhamento pedagógico em um só lugar</h1>
        <p>A DUCAI apoia professores, pedagogos e redes de ensino no planejamento das aulas, no acompanhamento da aplicação e na organização do trimestre escolar.</p>
        <div className="lp-acoes"><Link to="/entrar" className="lp-botao grande">Acessar</Link><Link to="/entrar?cadastro" className="lp-botao claro grande">Criar cadastro</Link></div>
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
        <div className="lp-acoes"><Link to="/entrar" className="lp-botao grande">Acessar a plataforma</Link></div>
      </section>

      <footer className="lp-rodape">
        <img src="/logo-assinatura.jpg" alt="DUCAI" />
        <div>www.ducai.com.br · © {new Date().getFullYear()} DUCAI</div>
      </footer>
    </div>
  )
}
