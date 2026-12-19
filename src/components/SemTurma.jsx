import { Link } from 'react-router-dom'
import { useSessao } from '../lib/sessao'
import { modoDe } from '../lib/modo'

// Aviso de "sem turma": no uso autônomo leva a Minhas turmas; na rede, orienta pedir o vínculo.
export default function SemTurma() {
  const { perfil } = useSessao()
  return modoDe(perfil) === 'autonomo'
    ? <p className="dica">Você ainda não tem turma própria. <Link to="/minhas-turmas" className="acao-rapida"><span>👥</span>Criar turma em Minhas turmas</Link></p>
    : <p>Você ainda não está vinculado a nenhuma turma. Peça ao pedagogo ou ao administrador para fazer o vínculo em Turmas.</p>
}
