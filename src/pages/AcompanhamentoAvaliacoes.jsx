import { REGRAS } from '../lib/modelo'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes } from '../lib/opcoes'
import { ANO_LETIVO } from '../lib/ano'
import { trimestresDaRede } from '../lib/turnos'
import { triDaData } from '../lib/habSituacao'

// Acompanhamento de avaliações (pedagogo, pedido do usuário 19/12/2026): avaliações previstas no plano de ensino,
// datas, se foram aplicadas (notas lançadas no diário), índice de resultado por turma e alertas.
const hoje = () => new Date().toLocaleDateString('sv-SE')
const fmt = (d) => (d ? d.split('-').reverse().slice(0, 2).join('/') : '—')
const pct = (x) => (x == null ? '—' : Math.round(x) + '%')
const norm = (s) => (s || '').trim().toLowerCase()
const SIT = { aplicada: ['Aplicada', '#1a7f37'], parcial: ['Notas incompletas', '#bf8700'], atrasada: ['Atrasada (sem notas)', '#cf222e'], prevista: ['Prevista', '#1f6feb'], sem_data: ['Sem data', '#57606a'] }

export default function AcompanhamentoAvaliacoes() {
  const { perfil } = useSessao()
  const { opcoes } = useOpcoes(perfil)
  const [tri, setTri] = useState(null)
  const [turma, setTurma] = useState('')
  const [dados, setDados] = useState(null)
  useEffect(() => { trimestresDaRede(perfil).then(({ data }) => setTri(triDaData(data, hoje()))) }, [])
  const turmas = useMemo(() => [...new Map((opcoes || []).map((o) => [o.turma.id, o.turma])).values()].sort((a, b) => a.nome.localeCompare(b.nome)), [opcoes])

  useEffect(() => {
    if (!opcoes || !tri) return
    setDados(null)
    const ids = turmas.map((t) => t.id)
    if (!ids.length) return setDados({ linhas: [] })
    Promise.all([
      supabase.from('planos_trimestrais').select('turmas_ids,componente_id,avaliacoes,status').eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri).overlaps('turmas_ids', ids),
      supabase.from('notas_avaliacoes').select('id,turma_id,componente_id,nome,tipo,data,valor,sem_paralela,paralela_data,notas_lancamentos(nota,atualizado_em),notas_paralela(nota)').eq('ano_letivo', ANO_LETIVO).eq('trimestre', tri).in('turma_id', ids),
      supabase.from('alunos').select('turma_id').in('turma_id', ids).eq('ativo', true),
      supabase.from('planos_semanais').select('turma_id,componente_id,aulas').in('turma_id', ids),
    ]).then(([pt, na, al, ps]) => {
      const nAlunos = {}; (al.data || []).forEach((a) => { nAlunos[a.turma_id] = (nAlunos[a.turma_id] || 0) + 1 })
      const h = hoje(), linhas = []
      for (const o of opcoes) {
        const plano = (pt.data || []).find((p) => p.componente_id === o.comp.id && (p.turmas_ids || []).includes(o.turma.id))
        const doDiario = (na.data || []).filter((a) => a.turma_id === o.turma.id && a.componente_id === o.comp.id)
        const usadas = new Set()
        const linha = (prev, d) => {
          const notas = (d?.notas_lancamentos || []).map((x) => Number(x.nota))
          const total = nAlunos[o.turma.id] || 0
          const valor = Number(d?.valor || prev?.pontos || 0)
          const media = notas.length && valor ? (notas.reduce((s, x) => s + x, 0) / notas.length / valor) * 100 : null
          const acima = notas.length && valor ? (notas.filter((x) => x / valor >= 0.6).length / notas.length) * 100 : null
          const data = d?.data || prev?.data || ''
          const s = notas.length ? (total && notas.length < total ? 'parcial' : 'aplicada') : !data ? 'sem_data' : data < h ? 'atrasada' : 'prevista'
          // Paralela (uma por avaliação): aviso se não aplicada em até 15 dias após a principal (sem notas e sem marcação no plano semanal)
          let par = null
          if (d && notas.length) {
            const dia = d.data || (d.notas_lancamentos || []).map((x) => x.atualizado_em.slice(0, 10)).sort()[0]
            const dias = Math.round((new Date(h + 'T12:00:00') - new Date(dia + 'T12:00:00')) / 864e5)
            const noPlano = (ps.data || []).some((p) => p.turma_id === o.turma.id && p.componente_id === o.comp.id && (p.aulas || []).some((a) => a.marca === 'recuperacao_paralela' && norm(a.marca_nome) === norm(d.nome)))
            par = d.sem_paralela ? ['Sem paralela (todos acima da média)', '#57606a']
              : d.notas_paralela?.length ? [`Aplicada · ${d.notas_paralela.length} nota(s)`, '#1a7f37']
              : noPlano ? ['Prevista no plano semanal' + (d.paralela_data ? ' · ' + fmt(d.paralela_data) : ''), '#1f6feb']
              : dias > REGRAS.paralela ? [`Não aplicada (${dias} dias)`, '#cf222e'] : [`Aguardando (${dias} de ${REGRAS.paralela} dias)`, '#bf8700']
          }
          linhas.push({ o, par, nome: [prev?.tipo || d?.tipo, prev?.nome || d?.nome].filter(Boolean).join(': '), valor, data, s, lancadas: notas.length, total, media, acima, foraDoPlano: !prev, plano })
        }
        for (const prev of (plano?.avaliacoes || []).filter((a) => a.tipo || a.nome)) {
          const d = doDiario.find((x) => !usadas.has(x.id) && norm(x.nome) === norm(prev.nome) && (!prev.tipo || !x.tipo || norm(x.tipo) === norm(prev.tipo)))
            || doDiario.find((x) => !usadas.has(x.id) && norm(x.nome) === norm(prev.nome))
          if (d) usadas.add(d.id)
          linha(prev, d)
        }
        doDiario.filter((x) => !usadas.has(x.id)).forEach((d) => linha(null, d))
        if (!plano?.avaliacoes?.some((a) => a.tipo || a.nome) && !doDiario.length && o.professor) linhas.push({ o, semPlano: true, plano })
      }
      setDados({ linhas })
    })
  }, [opcoes, tri, turmas.length])

  if (!opcoes || !tri) return <p>Carregando...</p>
  const ls = (dados?.linhas || []).filter((l) => !turma || l.o.turma.id === turma)
  const avs = ls.filter((l) => !l.semPlano)
  const em7 = (() => { const d = new Date(hoje() + 'T12:00:00'); d.setDate(d.getDate() + 7); return d.toLocaleDateString('sv-SE') })()
  const proximas = avs.filter((l) => l.s === 'prevista' && l.data <= em7).sort((a, b) => a.data.localeCompare(b.data))
  const porTurma = turmas.filter((t) => !turma || t.id === turma).map((t) => {
    const a = avs.filter((l) => l.o.turma.id === t.id), ap = a.filter((l) => l.media != null)
    return { t, total: a.length, aplicadas: a.filter((l) => l.s === 'aplicada' || l.s === 'parcial').length, atrasadas: a.filter((l) => l.s === 'atrasada').length,
      media: ap.length ? ap.reduce((s, l) => s + l.media, 0) / ap.length : null, acima: ap.length ? ap.reduce((s, l) => s + l.acima, 0) / ap.length : null,
      semPlano: ls.filter((l) => l.semPlano && l.o.turma.id === t.id).length }
  })
  const cor = (x) => (x == null ? '' : x >= 70 ? '#1a7f37' : x >= 60 ? '#bf8700' : '#cf222e')

  return (
    <section>
      <div className="topo-pagina">
        <h2>Acompanhamento de avaliações</h2>
        <p className="dica">Avaliações previstas no plano de ensino, datas, aplicação (notas lançadas no diário) e resultado por turma. Índice = média das notas em relação ao valor da avaliação; meta da rede: 60%. Paralela: uma por avaliação; fica em vermelho se não for aplicada em até 15 dias após a avaliação principal (sem notas da paralela e sem marcação no plano semanal).</p>
        <div className="linha">
          <label className="campo">Trimestre<select value={tri} onChange={(e) => setTri(+e.target.value)}>{[1, 2, 3].map((t) => <option key={t} value={t}>{t}º trimestre</option>)}</select></label>
          <label className="campo">Turma<select value={turma} onChange={(e) => setTurma(e.target.value)}><option value="">Todas as turmas</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
          <button className="link" onClick={() => window.print()}>🖨 Imprimir</button>
        </div>
      </div>
      {!dados ? <p>Carregando...</p> : <>
        <div className="rolagem"><table className="quadro-semana em-cartoes">
          <thead><tr><th>Turma</th><th>Previstas</th><th>Aplicadas</th><th>Atrasadas</th><th>Índice geral</th><th>Alunos ≥ 60%</th><th>Disciplinas sem avaliação no plano</th></tr></thead>
          <tbody>{porTurma.map((r) => <tr key={r.t.id}><td><b>{r.t.nome}</b></td><td>{r.total}</td><td>{r.aplicadas}</td><td style={{ color: r.atrasadas ? '#cf222e' : '' }}>{r.atrasadas}</td>
            <td style={{ color: cor(r.media), fontWeight: 700 }}>{pct(r.media)}</td><td style={{ color: cor(r.acima) }}>{pct(r.acima)}</td><td>{r.semPlano || ''}</td></tr>)}</tbody>
        </table></div>
        {proximas.length > 0 && <><h3>Próximos 7 dias</h3><ul>{proximas.map((l, i) => <li key={i}><b>{fmt(l.data)}</b> · {l.o.turma.nome} · {l.o.comp.nome} · {l.nome}</li>)}</ul></>}
        <h3>Avaliações</h3>
        {!avs.length ? <p className="dica">Nenhuma avaliação prevista ou lançada neste trimestre.</p> :
          <div className="rolagem"><table className="quadro-semana em-cartoes">
            <thead><tr><th>Turma</th><th>Disciplina</th><th>Avaliação</th><th>Pontos</th><th>Data</th><th>Situação</th><th>Notas lançadas</th><th>Índice</th><th>Alunos ≥ 60%</th><th>🎯 Paralela</th></tr></thead>
            <tbody>{avs.sort((a, b) => a.o.turma.nome.localeCompare(b.o.turma.nome) || (a.data || '9').localeCompare(b.data || '9')).map((l, i) => (
              <tr key={i}><td>{l.o.turma.nome}</td><td>{l.o.comp.nome}{l.o.professor ? <small className="dica"><br />{l.o.professor}</small> : null}</td>
                <td>{l.nome}{l.foraDoPlano && <small className="dica"><br />fora do plano de ensino</small>}</td><td>{l.valor || '—'}</td><td>{fmt(l.data)}</td>
                <td style={{ color: SIT[l.s][1], fontWeight: 700 }}>{SIT[l.s][0]}</td><td>{l.lancadas}/{l.total}</td>
                <td style={{ color: cor(l.media), fontWeight: 700 }}>{pct(l.media)}</td><td>{pct(l.acima)}</td><td style={{ color: l.par?.[1], fontWeight: 600 }}>{l.par ? l.par[0] : '—'}</td></tr>))}</tbody>
          </table></div>}
      </>}
    </section>
  )
}
