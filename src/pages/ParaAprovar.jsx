import ListaPendencias from '../components/ListaPendencias'

export default function ParaAprovar() {
  return (
    <section>
      <div className="topo-pagina">
        <h2>Planos para aprovar</h2>
        <p className="dica">Planos enviados das turmas em que você é o pedagogo supervisor. Leia o plano antes de decidir.</p>
      </div>
      <ListaPendencias so="planos" />
    </section>
  )
}
