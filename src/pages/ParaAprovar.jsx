import ListaPendencias from '../components/ListaPendencias'

export default function ParaAprovar() {
  return (
    <section>
      <h2>Planos para aprovar</h2>
      <p className="dica">Planos enviados das turmas em que você é o pedagogo supervisor. Leia o plano antes de decidir.</p>
      <ListaPendencias so="planos" />
    </section>
  )
}
