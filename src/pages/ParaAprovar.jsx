import ListaPendencias from '../components/ListaPendencias'
import { Recebidas } from './Substituicao'

export default function ParaAprovar() {
  return (
    <section>
      <div className="topo-pagina">
        <h2>Planos para aprovar</h2>
        <p className="dica">Planos enviados das turmas em que você é o pedagogo supervisor. A equipe da rede vê os planos de todas as turmas da escola. Leia o plano antes de decidir.</p>
      </div>
      <ListaPendencias so="planos" />
      <Recebidas soPendentes />
    </section>
  )
}
