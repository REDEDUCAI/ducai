import { Link } from 'react-router-dom'
import { usePendencias } from '../lib/pendencias'

// Sino com o total de pendências
export default function Sino() {
  const { cadastros, paraAprovar, devolvidos, ocorrencias = [], relatorio, total } = usePendencias()
  return (
    <div className="menu-sub sino" tabIndex={0} title="Pendências">
      <span>🔔{total > 0 && <b className="contador">{total}</b>}</span>
      <div className="menu-itens direita">
        {!total && <span className="dica item">Nenhuma pendência</span>}
        {cadastros.length > 0 && <Link to="/usuarios">👤 {cadastros.length} cadastro(s) aguardando autorização</Link>}
        {paraAprovar.length > 0 && <Link to="/para-aprovar">📨 {paraAprovar.length} plano(s) enviado(s) para aprovar</Link>}
        {devolvidos.length > 0 && <Link to="/plano-trimestral">↩ {devolvidos.length} plano(s) devolvido(s) para ajuste</Link>}
        {ocorrencias.length > 0 && <Link to="/nota10">⚠ {ocorrencias.length} ocorrência(s) grave(s) ou de discriminação para ciência</Link>}
        {relatorio && <Link to="/relatorio-ocorrencias">📋 Relatório semanal de ocorrências ({relatorio.map((s) => s.slice(8, 10) + '/' + s.slice(5, 7)).join(' a ')})</Link>}
      </div>
    </div>
  )
}
