import { Link, useNavigate, useParams } from 'react-router-dom'
import FichaProfessor from '../components/FichaProfessor'

// Novo professor (ou ficha de quem ainda não criou acesso)
export default function NovoProfessor() {
  const { fichaId } = useParams()
  const ir = useNavigate()
  return (
    <section>
      <Link className="voltar" to="/professores">‹ Voltar para professores</Link>
      <h2>{fichaId ? 'Ficha do professor' : 'Novo professor'}</h2>
      <FichaProfessor fichaId={fichaId} comDisciplinas onSalva={(f) => !fichaId && ir('/professores/ficha/' + f.id, { replace: true })} />
    </section>
  )
}
