import { MarcaDucai } from '../lib/marca'
import { useEffect, useState } from 'react'
import { useSessao } from '../lib/sessao'
import { trimestresDaTurma } from '../lib/turnos'
import { carregarTurma, Cabecalho, Rodape, TabelaPanorama, DocDiario, DocFrequencia, DocBoletim, DocNotasTabela } from '../lib/relatorios'

// Página só para impressão: /relatorios/imprimir?tipo=&turma=&comp=&tri=
export default function ImprimirRelatorio() {
  const { perfil } = useSessao()
  const q = new URLSearchParams(location.search)
  const tipo = q.get('tipo'), tri = Number(q.get('tri') || 0), compId = q.get('comp')
  const [d, setD] = useState(null)
  const [trimestres, setTrimestres] = useState([])
  useEffect(() => { carregarTurma(q.get('turma')).then(async (x) => { const t = await trimestresDaTurma(perfil, x.turma); setTrimestres(t.data || []); setD(x) }) }, [])
  useEffect(() => { if (d) setTimeout(() => window.print(), 800) }, [d])
  if (!d) return <p className="centro">Preparando o relatório...</p>
  if (!d.turma) return <p className="centro">Turma não encontrada ou sem permissão.</p>
  const comp = d.comps.find((c) => c.id === compId)
  return (
    <div className={'relatorio ' + (tipo === 'boletim' ? 'retrato' : 'paisagem')}>
      <style>{`@page { size: A4 ${tipo === 'boletim' ? 'portrait' : 'landscape'}; margin: 15mm; }`}</style>
      <div className="barra-pdf so-tela"><button onClick={() => window.print()}>Imprimir / salvar em PDF</button></div>
      {tipo === 'resultados' && <div className="pdf folha"><Cabecalho d={d} titulo={`RESULTADOS DA TURMA · ${tri ? tri + 'º TRIMESTRE' : 'ANO LETIVO'}${comp ? ' · ' + comp.nome.toUpperCase() : ''}`} /><TabelaPanorama d={d} tri={tri} trimestres={trimestres} compId={compId} /><Rodape d={d} /></div>}
      {tipo === 'diario' && comp && <DocDiario d={d} comp={comp} tri={tri || 1} trimestres={trimestres} />}
      {tipo === 'frequencia' && <DocFrequencia d={d} tri={tri} trimestres={trimestres} />}
      {tipo === 'notas' && <div className="pdf folha"><Cabecalho d={d} titulo={`NOTAS · ${tri || 1}º TRIMESTRE`} />
        {d.comps.filter((c) => d.avs.some((a) => a.componente_id === c.id && a.trimestre === (tri || 1))).map((c) => <div key={c.id} className="bloco"><h2>{c.nome}</h2><DocNotasTabela d={d} comp={c} tri={tri || 1} avs={d.avs.filter((a) => a.componente_id === c.id && a.trimestre === (tri || 1))} /></div>)}
        <Rodape d={d} /></div>}
      {tipo === 'boletim' && <DocBoletim d={d} trimestres={trimestres} alunoId={q.get('aluno')} />}
      <MarcaDucai />
    </div>
  )
}
