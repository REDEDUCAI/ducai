import { ANO_LETIVO } from '../lib/ano'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { escolaDoContexto } from '../lib/modo'
import { GRAV, DISCRIM } from './Nota10'
import { iso, semanaDoRelatorio } from '../lib/semana'

const br = (s) => new Date(s + 'T12:00').toLocaleDateString('pt-BR')

// Relatório semanal de ocorrências para a orientação escolar
export default function RelatorioOcorrencias() {
  const { perfil } = useSessao()
  const escola = escolaDoContexto(perfil)
  const [semana, setSemana] = useState(semanaDoRelatorio())
  const [regs, setRegs] = useState([])
  const [turmas, setTurmas] = useState([])
  const [soMinhas, setSoMinhas] = useState(false)
  const [escolaNome, setEscolaNome] = useState('')
  useEffect(() => {
    if (!escola) return
    supabase.from('turmas').select('id,nome,orientador_id,perfis!orientador_id(nome)').eq('escola_id', escola).is('dono_id', null).eq('ano_letivo', ANO_LETIVO).order('nome').then(({ data }) => { setTurmas(data || []); setSoMinhas((data || []).some((t) => t.orientador_id === perfil.id)) })
    supabase.from('escolas').select('nome').eq('id', escola).single().then(({ data }) => setEscolaNome(data?.nome || ''))
  }, [escola])
  useEffect(() => {
    supabase.from('registros_conduta').select('id,tipo,gravidade,categoria,pontos,descricao,data,encaminhamento,ciente_em,turma_id,alunos(nome),perfis!registrado_por(nome)').in('tipo', ['ocorrencia', 'discriminacao']).gte('data', semana[0]).lte('data', semana[1]).order('data')
      .then(({ data }) => setRegs(data || []))
    localStorage.setItem('ducai-rel-ocorr', semanaDoRelatorio()[0])
  }, [semana])
  const mover = (dias) => setSemana(semana.map((s) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + dias); return iso(d) }))
  const lista = turmas.filter((t) => !soMinhas || t.orientador_id === perfil.id)
  const porTurma = lista.map((t) => ({ t, rs: regs.filter((r) => r.turma_id === t.id).sort((a, b) => (a.alunos?.nome || '').localeCompare(b.alunos?.nome || '') || a.data.localeCompare(b.data)) })).filter((x) => x.rs.length)
  const total = porTurma.reduce((s, x) => s + x.rs.length, 0)
  const conta = (f) => porTurma.reduce((s, x) => s + x.rs.filter(f).length, 0)
  const tipoDe = (r) => r.tipo === 'discriminacao' ? DISCRIM[r.categoria] : 'Ocorrência ' + GRAV[r.gravidade]
  return (
    <section className="relatorio-ocorr">
      <div className="nao-imprimir linha">
        <Link className="voltar" to="/nota10">‹ Nota 10</Link>
        <button className="link" onClick={() => mover(-7)}>‹ Semana anterior</button>
        <button className="link" onClick={() => mover(7)}>Próxima semana ›</button>
        {turmas.some((t) => t.orientador_id === perfil.id) && <label><input type="checkbox" checked={soMinhas} onChange={(e) => setSoMinhas(e.target.checked)} /> Só as turmas que oriento</label>}
        <button onClick={() => window.print()}>🖨 Imprimir / salvar PDF</button>
      </div>
      <h2>Relatório semanal de ocorrências · Orientação escolar</h2>
      <p><b>{escolaNome}</b> · Semana de {br(semana[0])} a {br(semana[1])} · gerado em {new Date().toLocaleDateString('pt-BR')}</p>
      <p>{total} registro(s): {conta((r) => r.tipo === 'ocorrencia' && r.gravidade === 'leve')} leve(s), {conta((r) => r.gravidade === 'grave')} grave(s), {conta((r) => r.gravidade === 'gravissima')} gravíssima(s), {conta((r) => r.tipo === 'discriminacao')} de discriminação.</p>
      {porTurma.map(({ t, rs }) => (
        <div key={t.id} className="cartao">
          <h3>Turma {t.nome} <small>· orientador(a): {t.perfis?.nome || 'não definido'}</small></h3>
          <table className="em-cartoes"><thead><tr><th>Aluno</th><th>Data</th><th>Tipo</th><th>Pontos</th><th>Motivo</th><th>Registrado por</th><th>Encaminhamento</th></tr></thead>
            <tbody>{rs.map((r) => <tr key={r.id}><td>{r.alunos?.nome}</td><td>{br(r.data)}</td><td>{tipoDe(r)}</td><td>{r.pontos}</td><td>{r.descricao || '—'}</td><td>{r.perfis?.nome}</td><td>{r.encaminhamento || '—'}</td></tr>)}</tbody></table>
        </div>))}
      {!total && <p className="dica">Nenhuma ocorrência registrada nesta semana{soMinhas ? ' nas turmas que você orienta' : ''}.</p>}
      <p className="dica">Documento restrito à equipe pedagógica e à direção (ECA, arts. 17 e 18; LGPD, art. 14). O relatório de cada semana fica disponível a partir da segunda-feira seguinte.</p>
    </section>
  )
}
