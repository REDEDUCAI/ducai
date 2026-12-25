import { REGRAS, num } from '../lib/modelo'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePendencias, soSecretaria, marcarAprovadosVistos } from '../lib/pendencias'
import { useOpcoes } from '../lib/opcoes'
import { trimestresDaRede } from '../lib/turnos'
import { pendenciasProfessor } from '../lib/pendProf'

// Prioridade pela cor: vermelho = urgente, amarelo = atenção, verde = informativo
// Avisos em destaque na página inicial (bilhetes coloridos), a partir das pendências do sino e das pendências de lançamento
const ORDEM = { vermelho: 0, amarelo: 1, verde: 2 }
export default function Avisos({ perfil }) {
  const { paraAprovar, devolvidos, aprovados = [], recarregar, ocorrencias = [], alertas = [], inconsistencias = [], buscaAtiva = 0, paralelas = [] } = usePendencias()
  const { opcoes } = useOpcoes(perfil)
  const [prof, setProf] = useState(null)
  useEffect(() => { if (opcoes && perfil.papel === 'professor') trimestresDaRede(perfil).then(({ data }) => pendenciasProfessor(opcoes, data || []).then(setProf)) }, [opcoes])
  const n = (prof?.itens || []).reduce((t, x) => t + x.p.length, 0)
  const avisos = [
    n > 0 && { cor: 'amarelo', txt: `Você tem ${n} ${n === 1 ? 'pendência' : 'pendências'} de lançamento no diário e nos planos.`, rota: '/pendencias' },
    paraAprovar.length > 0 && { cor: 'amarelo', txt: `${paraAprovar.length} ${paraAprovar.length === 1 ? 'plano aguardando' : 'planos aguardando'} sua aprovação.`, rota: '/para-aprovar' },
    devolvidos.length > 0 && { cor: 'vermelho', txt: `${devolvidos.length} ${devolvidos.length === 1 ? 'plano devolvido' : 'planos devolvidos'} para ajuste.`, rota: '/plano-trimestral' },
    ...aprovados.map((x) => ({ cor: 'verde', txt: `Plano aprovado: ${x.componentes?.nome} · ${x.turmas?.nome} · ${x.trimestre}º trimestre.`, rota: '/plano-trimestral', id: x.id })),
    alertas.length > 0 && { cor: 'vermelho', txt: `${alertas.length} ${alertas.length === 1 ? 'turma' : 'turmas'} com alunos abaixo de ${REGRAS.freq}% de frequência ou de ${REGRAS.media}% na nota.`, rota: '/panorama' },
    paralelas.length > 0 && { cor: 'vermelho', txt: `${paralelas.length} ${paralelas.length === 1 ? 'paralela não aplicada' : 'paralelas não aplicadas'} em até ${REGRAS.paralela} dias após a avaliação principal.`, rota: '/acompanhamento-avaliacoes' },
    buscaAtiva > 0 && { cor: 'vermelho', txt: `Busca Ativa: ${buscaAtiva} ${buscaAtiva === 1 ? 'aluno' : 'alunos'} com faltas acima de ${num(REGRAS.busca)}% sem acompanhamento.`, rota: '/busca-ativa' },
    ocorrencias.length > 0 && { cor: 'vermelho', txt: `${ocorrencias.length} ${ocorrencias.length === 1 ? 'ocorrência aguardando' : 'ocorrências aguardando'} ciência.`, rota: '/nota10' },
    ...inconsistencias.map((x) => ({ cor: soSecretaria(x.tipo) ? 'amarelo' : 'verde', txt: `${x.tipo}: ${x.quantidade}.`, rota: x.onde })),
  ].filter(Boolean).sort((a, b) => ORDEM[a.cor] - ORDEM[b.cor])
  if (!avisos.length) return null
  return <div className="postits"><h4 className="avisos-titulo">Avisos</h4>{avisos.map((a) => <Link key={a.txt} to={a.rota} className={'postit ' + a.cor} onClick={() => { if (a.id) { marcarAprovadosVistos([a.id]); recarregar?.() } }}>{a.txt}</Link>)}</div>
}
