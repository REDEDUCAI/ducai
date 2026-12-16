import { useSessao } from '../lib/sessao'

export default function Inicio() {
  const { perfil } = useSessao()
  return (
    <section>
      <h2>Olá, {perfil.nome || 'bem-vindo(a)'}!</h2>
      <p>Escola: {perfil.escolas?.nome || 'não vinculada'}</p>
      <p>Em breve: plano trimestral, plano semanal, registro de aplicação, relatórios, banco de questões e agenda.</p>
    </section>
  )
}
