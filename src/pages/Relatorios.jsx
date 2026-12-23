import { useEffect, useState } from 'react'
import { useSessao } from '../lib/sessao'
import { useOpcoes } from '../lib/opcoes'
import { trimestresDaRede } from '../lib/turnos'
import { modoDe } from '../lib/modo'
import SemTurma from '../components/SemTurma'
import { carregarTurma, TabelaPanorama } from '../lib/relatorios'

import { Link } from 'react-router-dom'

// Central de relatórios: tudo em um só lugar, agrupado (reaproveita os relatórios que já existem)
const GRUPOS = [
  ['Diário', [['diario', 'Diário de classe (frequência, conteúdos, notas e visto)'], ['frequencia', 'Frequência da turma']]],
  ['Trimestrais', [['notas', 'Notas do trimestre (todas as disciplinas)'], ['resultados', 'Resultados da turma (notas e faltas)'], ['boletim', 'Boletins dos alunos (1 página por aluno)']]],
  ['Anuais', [['anual', 'Resultado final do ano letivo']]],
]
const OUTROS = [
  ['/panorama', 'Panorama das turmas', true], ['/busca-ativa', 'Busca Ativa (faltas)', 'ba'], ['/acompanhamento-turma', 'Intervenções pedagógicas', true],
  ['/conselho', 'Conselho de classe', true], ['/relatorio-ocorrencias', 'Ocorrências (Programa Nota 10)', true], ['/agenda', 'Agenda da turma', true],
]
const turmasDe = (opcoes) => [...new Map((opcoes || []).map((o) => [o.turma.id, o.turma])).values()].sort((a, b) => a.nome.localeCompare(b.nome))

// Menu Acompanhamento › Central de relatórios
export default function Relatorios() {
  const { perfil } = useSessao()
  const { opcoes } = useOpcoes(perfil)
  const [f, setF] = useState({ tipo: 'diario', turma: '', comp: '', tri: '1' })
  const turmas = turmasDe(opcoes)
  useEffect(() => { if (!f.turma && turmas.length === 1) setF((x) => ({ ...x, turma: turmas[0].id })) }, [turmas.length])
  const comps = [...new Map((opcoes || []).filter((o) => o.turma.id === f.turma).map((o) => [o.comp.id, o.comp])).values()]
  const anual = f.tipo === 'anual', tipo = anual ? 'resultados' : f.tipo
  const precisaComp = tipo === 'diario', precisaTri = tipo === 'diario' || tipo === 'notas', semPeriodo = anual || tipo === 'boletim'
  const tri = anual ? '0' : precisaTri && f.tri === '0' ? '1' : f.tri
  const pronto = f.turma && (!precisaComp || f.comp)
  const abrir = () => window.open(`/relatorios/imprimir?tipo=${tipo}&turma=${f.turma}&comp=${f.comp}&tri=${tri}`, '_blank')
  const gestor = perfil.papel === 'admin' || perfil.papel === 'pedagogo'
  // Conta Pessoal: só os relatórios da própria turma, sem os gerenciais e sem resultado final (que é da escola)
  const pessoal = modoDe(perfil) === 'autonomo'
  if (!opcoes) return <p>Carregando...</p>
  if (pessoal && !turmas.length) return <SemTurma />
  return (
    <section>
      <div className="topo-pagina">
        <h2>{pessoal ? 'Relatórios em PDF' : 'Central de relatórios'}</h2>
        <p className="dica">Escolha o relatório, a turma e o período. Todos abrem em outra aba, prontos para imprimir ou salvar em PDF.</p>
      </div>
      <div className="cartao">
        <div className="rel-grupos">
          {GRUPOS.filter(([g]) => !pessoal || g !== 'Anuais').map(([g, itens]) => <fieldset key={g} className="rel-grupo"><legend>{g}</legend>
            {itens.map(([k, t]) => <label key={k} className="rel-op"><input type="radio" name="rel" checked={f.tipo === k} onChange={() => setF({ ...f, tipo: k })} /> {pessoal ? t.replace(', notas e visto', ' e notas') : t}</label>)}
          </fieldset>)}
          {!pessoal && <fieldset className="rel-grupo"><legend>Gerenciais</legend>
            {OUTROS.filter(([, , r]) => r === true || (r === 'ba' && (gestor || perfil.secretaria))).map(([to, t]) => <Link key={to} to={to} className="rel-op link">↗ {t}</Link>)}
          </fieldset>}
        </div>
        <div className="linha">
          <label className="campo">Turma<select value={f.turma} onChange={(e) => setF({ ...f, turma: e.target.value, comp: '' })}><option value="">Escolha</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
          {precisaComp && <label className="campo">Disciplina<select value={f.comp} onChange={(e) => setF({ ...f, comp: e.target.value })}><option value="">Escolha</option>{comps.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>}
          {!semPeriodo && <label className="campo">Período<select value={f.tri} onChange={(e) => setF({ ...f, tri: e.target.value })}>
            {!precisaTri && <option value="0">Ano letivo</option>}{[1, 2, 3].map((n) => <option key={n} value={n}>{n}º trimestre</option>)}</select></label>}
        </div>
        <button disabled={!pronto} onClick={abrir}>Gerar PDF</button>
        <p className="dica">No PDF, em "Destino", escolha "Salvar como PDF".{!pessoal && ' Os relatórios gerenciais abrem a própria tela, com botão de imprimir.'}</p>
      </div>
    </section>
  )
}

// Menu Relatórios › Panorama das turmas (modelo do usuário: notas e faltas por disciplina, total e % de faltas, resultado)
export function Panorama() {
  const { perfil } = useSessao()
  const { opcoes } = useOpcoes(perfil)
  const [turma, setTurma] = useState('')
  const [tri, setTri] = useState(0)
  const [comp, setComp] = useState('')
  const [trimestres, setTrimestres] = useState([])
  const [dados, setDados] = useState(null)
  const turmas = turmasDe(opcoes)
  useEffect(() => { if (!turma && turmas.length === 1) setTurma(turmas[0].id) }, [turmas.length])
  useEffect(() => { trimestresDaRede(perfil).then(({ data }) => setTrimestres(data || [])) }, [])
  useEffect(() => {
    if (!turma) return setDados(null)
    setDados('carregando')
    const lista = turma === 'todas' ? turmas : turmas.filter((t) => t.id === turma)
    Promise.all(lista.map((t) => carregarTurma(t.id))).then(setDados)
  }, [turma])
  if (!opcoes) return <p>Carregando...</p>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Panorama das turmas</h2>
        <div className="linha">
          <label className="campo">Turma<select value={turma} onChange={(e) => setTurma(e.target.value)}><option value="">Escolha</option><option value="todas">Todas as turmas</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
          <label className="campo">Disciplina<select value={comp} onChange={(e) => setComp(e.target.value)}><option value="">Todas as disciplinas</option>{(Array.isArray(dados) && dados[0] ? dados[0].comps.filter((c) => dados.some((d) => d.prof[c.id] || d.avs.some((a) => a.componente_id === c.id))) : []).map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select></label>
          <div className="abas">{[[0, 'Ano letivo'], [1, '1º tri'], [2, '2º tri'], [3, '3º tri']].map(([n, v]) => <button key={n} className={tri === n ? '' : 'link'} onClick={() => setTri(n)}>{v}</button>)}</div>
          {turma && turma !== 'todas' && <button onClick={() => window.open(`/relatorios/imprimir?tipo=resultados&turma=${turma}&tri=${tri}${comp ? '&comp=' + comp : ''}`, '_blank')}>🖨 Gerar PDF (horizontal)</button>}
        </div>
      </div>
      {dados === 'carregando' && <p>Carregando...</p>}
      {Array.isArray(dados) && dados.map((d) => (
        <div key={d.turma.id} className="cartao">
          <h3>{d.turma.nome} <small>· {d.alunos.length} alunos</small></h3>
          {!d.alunos.length ? <p className="dica">Sem alunos cadastrados.</p> : <div className="rolagem"><TabelaPanorama d={d} tri={tri} trimestres={trimestres} compId={comp || null} /></div>}
        </div>
      ))}
      <p className="dica">% de faltas sobre as aulas dadas em todas as disciplinas; acima de 25%, a frequência fica abaixo do mínimo de 75% (Regimento, art. 137).</p>
    </section>
  )
}
