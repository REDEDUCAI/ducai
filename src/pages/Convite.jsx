import { Link } from 'react-router-dom'
import ProgramasConvite from '../components/ProgramasConvite'

// Página pública dos programas: vagas, busca de convite (Passe) por cidade e inscrição de Tester
export default function Convite({ logado }) {
  return (
    <div className="lp2">
      <header className="lp2-topo">
        <Link to="/" title="Página inicial"><img src="/logo-horizontal.jpg" alt="DUCAI" className="lp2-logo" /></Link>
        <div style={{ marginLeft: 'auto' }}><Link to={logado ? '/areadetrabalho' : '/entrar'} className="lp2-btn contorno">{logado ? 'Voltar à plataforma' : 'Entrar'}</Link></div>
      </header>
      <ProgramasConvite />
    </div>
  )
}
