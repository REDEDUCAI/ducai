import { Link } from 'react-router-dom'
import { useSessao } from '../lib/sessao'
import { modoDe } from '../lib/modo'

// Nome do aluno sempre leva ao cadastro e à ficha (pedido do usuário, 21/12/2026).
// Quem pode ver cada parte é decidido no banco (RLS); a ficha mostra só o que a pessoa pode ver.
export default function NomeAluno({ id, nome, children }) {
  const autonomo = modoDe(useSessao()?.perfil) === 'autonomo' // no uso autônomo não há ficha escolar do aluno
  if (!id || autonomo) return <>{children || nome}</>
  return <Link className="nome-aluno" to={'/alunos/' + id} onClick={(e) => e.stopPropagation()}>{children || nome}</Link>
}
