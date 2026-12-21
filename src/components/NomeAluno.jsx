import { Link } from 'react-router-dom'

// Nome do aluno sempre leva ao cadastro e à ficha (pedido do usuário, 21/12/2026).
// Quem pode ver cada parte é decidido no banco (RLS); a ficha mostra só o que a pessoa pode ver.
export default function NomeAluno({ id, nome, children }) {
  if (!id) return <>{children || nome}</>
  return <Link className="nome-aluno" to={'/alunos/' + id} onClick={(e) => e.stopPropagation()}>{children || nome}</Link>
}
