import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePendencias } from '../lib/pendencias'
import { useOpcoes } from '../lib/opcoes'
import { trimestresDaRede } from '../lib/turnos'
import { pendenciasProfessor } from '../lib/pendProf'

// Avisos em destaque na página inicial (bilhetes coloridos), a partir das pendências do sino e das pendências de lançamento
export default function Avisos({ perfil }) {
  const { paraAprovar, devolvidos, ocorrencias = [], alertas = [], inconsistencias = [] } = usePendencias()
  const { opcoes } = useOpcoes(perfil)
  const [prof, setProf] = useState(null)
  useEffect(() => { if (opcoes && perfil.papel === 'professor') trimestresDaRede(perfil).then(({ data }) => pendenciasProfessor(opcoes, data || []).then(setProf)) }, [opcoes])
  const n = (prof?.itens || []).reduce((t, x) => t + x.p.length, 0)
  const avisos = [
    n > 0 && { cor: 'amarelo', txt: `Você tem ${n} pendência(s) de lançamento no diário e nos planos.`, rota: '/pendencias' },
    paraAprovar.length > 0 && { cor: 'azul', txt: `${paraAprovar.length} plano(s) aguardando sua aprovação.`, rota: '/para-aprovar' },
    devolvidos.length > 0 && { cor: 'rosa', txt: `${devolvidos.length} plano(s) devolvido(s) para ajuste.`, rota: '/plano-trimestral' },
    alertas.length > 0 && { cor: 'rosa', txt: `${alertas.length} turma(s) com alunos abaixo de 75% de frequência ou de 60% na nota.`, rota: '/panorama' },
    ocorrencias.length > 0 && { cor: 'rosa', txt: `${ocorrencias.length} ocorrência(s) aguardando ciência.`, rota: '/nota10' },
    ...inconsistencias.map((x) => ({ cor: 'verde', txt: `${x.tipo}: ${x.quantidade}.`, rota: x.onde })),
  ].filter(Boolean)
  if (!avisos.length) return null
  return <div className="postits">{avisos.map((a) => <Link key={a.txt} to={a.rota} className={'postit ' + a.cor}>{a.txt}</Link>)}</div>
}
