import { REGRAS, num } from '../lib/modelo'
import { Link } from 'react-router-dom'
import { hora } from '../lib/planner'
import { supabase } from '../lib/supabase'
import { usePendencias, marcarAprovadosVistos } from '../lib/pendencias'

// Sino com o total de pendências
export default function Sino() {
  const { cadastros, paraAprovar, devolvidos, recomposicoes = [], aprovados = [], recarregar, ocorrencias = [], relatorio, alertas = [], inconsistencias = [], buscaAtiva = 0, paralelas = [], encPendentes = 0, encDevolutivas = 0, plHoje = [], plAtrasados = 0, docsNovos = [], respostasRede = [], denuncias = 0, lembretes = [], total } = usePendencias()
  return (
    <div className="menu-sub sino" tabIndex={0} title="Pendências">
      <span>🔔{total > 0 && <b className="contador">{total}</b>}</span>
      <div className="menu-itens direita">
        {!total && <span className="dica item">Nenhuma pendência</span>}
        {lembretes.map((x) => <Link key={x.id} to="/pendencias" onClick={async () => { await supabase.from('lembretes').update({ visto_em: new Date().toISOString() }).eq('id', x.id); recarregar() }}>⏰ Lembrete do pedagogo · {x.componentes?.nome} · {x.turmas?.nome}: {x.texto}</Link>)}
        {respostasRede.map((x) => <Link key={x.id} to={'/comunidade/' + x.id}>💬 {x.n} resposta(s) nova(s): {x.titulo}</Link>)}
        {denuncias > 0 && <Link to="/comunidade">🛡 Rede DUCAI: {denuncias} denúncia(s) para analisar</Link>}
        {docsNovos.map((x) => <Link key={x.documento_id} to={'/documentos/' + x.documento_id}>📄 Documento compartilhado com você: {x.documentos.titulo}</Link>)}
        {plHoje.slice(0, 5).map((x) => <Link key={x.id} to="/planner">📒 Hoje{x.dia_inteiro ? '' : ', ' + hora(x.inicio)}: {x.titulo}</Link>)}
        {plHoje.length > 5 && <Link to="/planner">📒 Mais {plHoje.length - 5} compromisso(s) hoje</Link>}
        {plAtrasados > 0 && <Link to="/planner">📒 {plAtrasados} compromisso(s) dos últimos 7 dias sem confirmação</Link>}
        {cadastros.length > 0 && <Link to="/usuarios">👤 {cadastros.length} cadastro(s) aguardando autorização</Link>}
        {paraAprovar.length > 0 && <Link to="/para-aprovar">📨 {paraAprovar.length} plano(s) enviado(s) para aprovar</Link>}
        {recomposicoes.some((r) => r.envio === 'enviado') && <Link to="/para-aprovar">📨 {recomposicoes.filter((r) => r.envio === 'enviado').length} plano(s) de recomposição para aprovar</Link>}
        {recomposicoes.filter((r) => r.envio === 'devolvido').map((r) => <Link key={r.id} to={`/aprendizagem?turma=${r.turma_id}&comp=${r.componente_id}`}>↩ Plano de recomposição devolvido · {r.turmas?.nome}</Link>)}
        {devolvidos.length > 0 && <Link to="/plano-trimestral">↩ {devolvidos.length} plano(s) devolvido(s) para ajuste</Link>}
        {aprovados.map((x) => <Link key={x.id} to="/plano-trimestral" onClick={() => { marcarAprovadosVistos([x.id]); recarregar() }}>✅ Plano aprovado: {x.componentes?.nome} · {x.turmas?.nome} · {x.trimestre}º tri{x.observacao_pedagogo ? ` ("${x.observacao_pedagogo}")` : ''}</Link>)}
        {ocorrencias.length > 0 && <Link to="/nota10">⚠ {ocorrencias.length} ocorrência(s) grave(s) ou de discriminação para ciência</Link>}
        {alertas.map((x) => <Link key={x.turma_id + x.componente_id} to={x.nota_baixa ? '/notas' : '/frequencia'}>📉 {x.turma} · {x.componente}: {[x.freq_baixa && `${x.freq_baixa} aluno(s) com frequência abaixo de 75%`, x.nota_baixa && `${x.nota_baixa} aluno(s) com nota abaixo de 60%`].filter(Boolean).join(' e ')}</Link>)}
        {paralelas.map((x) => <Link key={x.avaliacao_id} to="/acompanhamento-avaliacoes">🎯 Paralela não aplicada: {x.avaliacao} · {x.componente} · {x.turma} ({x.dias} dias)</Link>)}
        {encPendentes > 0 && <Link to="/encaminhamentos">📨 {encPendentes} aluno(s) encaminhado(s) a você aguardando atendimento</Link>}
        {encDevolutivas > 0 && <Link to="/encaminhamentos">📨 {encDevolutivas} devolutiva(s) sobre alunos que você encaminhou</Link>}
        {buscaAtiva > 0 && <Link to="/busca-ativa">🚸 Busca Ativa: {buscaAtiva} aluno(s) acima de {num(REGRAS.busca)}% de faltas sem acompanhamento</Link>}
        {inconsistencias.map((x) => <Link key={x.tipo} to={x.onde}>🧩 {x.tipo}: {x.quantidade}</Link>)}
        {relatorio && <Link to="/relatorio-ocorrencias">📋 Relatório semanal de ocorrências ({relatorio.map((s) => s.slice(8, 10) + '/' + s.slice(5, 7)).join(' a ')})</Link>}
      </div>
    </div>
  )
}
