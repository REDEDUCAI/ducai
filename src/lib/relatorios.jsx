import { supabase } from './supabase'
import { ANO, fmtData, arred, calcularFrequencia, notaTrimestreAluno, notaEfetiva, situacaoFinal, notaAnualFinal } from './diario'
import { PONTOS_TRIMESTRE } from './modelo'

const ORDEM = ['LP', 'HI', 'GE', 'CI', 'MA', 'EF', 'AR', 'LI']

// Tudo o que o diário da turma tem no ano (todas as disciplinas)
export async function carregarTurma(turmaId) {
  const [t, al, co, av, rec, rf, au, at, fe, vi, ni, no] = await Promise.all([
    supabase.from('turmas').select('id,nome,serie,turno,pedagogo_id,escolas(nome,redes(municipio,logo)),supervisor:perfis!pedagogo_id(nome)').eq('id', turmaId).single(),
    supabase.from('alunos').select('id,numero,nome,ativo').eq('turma_id', turmaId).order('numero').order('nome'),
    supabase.from('componentes').select('id,codigo,nome'),
    supabase.from('notas_avaliacoes').select('id,componente_id,trimestre,ordem,nome,tipo,data,valor,sem_paralela,notas_lancamentos(aluno_id,nota),notas_paralela(aluno_id,nota,nao_fez)').eq('turma_id', turmaId).eq('ano_letivo', ANO).order('ordem'),
    supabase.from('notas_recuperacao').select('*').eq('turma_id', turmaId).eq('ano_letivo', ANO),
    supabase.from('notas_recuperacao_final').select('*').eq('turma_id', turmaId).eq('ano_letivo', ANO),
    supabase.from('diario_aulas').select('id,componente_id,data,aulas,conteudo,diario_faltas(aluno_id,faltas)').eq('turma_id', turmaId).order('data'),
    supabase.from('atestados').select('aluno_id,tipo,inicio,fim').eq('turma_id', turmaId),
    supabase.from('diario_fechamentos').select('*, conferidor:perfis!conferido_por(nome)').eq('turma_id', turmaId).eq('ano_letivo', ANO),
    supabase.from('vinculos').select('componente_id,perfis(nome)').eq('turma_id', turmaId),
    supabase.from('notas_iniciais').select('aluno_id,componente_id,trimestre,nota,faltas').eq('turma_id', turmaId).eq('ano_letivo', ANO),
    supabase.from('notas_noa').select('aluno_id,componente_id,nota,nao_fez').eq('turma_id', turmaId).eq('ano_letivo', ANO),
  ])
  const comps = (co.data || []).sort((a, b) => (ORDEM.indexOf(a.codigo) + 99) % 99 - (ORDEM.indexOf(b.codigo) + 99) % 99)
  const prof = Object.fromEntries((vi.data || []).map((v) => [v.componente_id, v.perfis?.nome]))
  return { turma: t.data, alunos: (al.data || []).filter((a) => a.ativo), comps, avs: av.data || [], rec: rec.data || [], rf: rf.data || [], aulas: au.data || [], atestados: at.data || [], fech: fe.data || [], prof, ini: ni.data || [], noa: no.data || [] }
}

export const periodoDe = (trimestres, tri) => trimestres.find((t) => t.numero === tri)
const noPeriodo = (aulas, per) => aulas.filter((a) => !per || (a.data >= per.inicio && a.data <= per.fim))

// Panorama: por aluno e disciplina, nota (trimestre ou ano) e faltas; total e % de faltas; resultado
export function panorama(d, tri, trimestres, compId) {
  const per = tri ? periodoDe(trimestres, tri) : null
  const aulas = noPeriodo(d.aulas, per)
  const ini = d.ini.filter((x) => !tri || x.trimestre === tri)
  const geral = calcularFrequencia(aulas, d.alunos, d.atestados, ini)
  const porComp = Object.fromEntries(d.comps.map((c) => [c.id, calcularFrequencia(aulas.filter((a) => a.componente_id === c.id), d.alunos, d.atestados, ini.filter((x) => x.componente_id === c.id))]))
  const aulasDadas = Object.fromEntries(d.comps.map((c) => [c.id, aulas.filter((a) => a.componente_id === c.id).reduce((s, a) => s + a.aulas, 0)]))
  // Todas as disciplinas da turma (com professor vinculado, aula ou avaliação); filtro opcional por disciplina
  const comps = d.comps.filter((c) => (d.prof[c.id] || aulasDadas[c.id] > 0 || d.avs.some((a) => a.componente_id === c.id)) && (!compId || c.id === compId))
  const linhas = d.alunos.map((al) => {
    const cel = Object.fromEntries(comps.map((c) => {
      let nota, sit = null, tris = null
      if (tri) nota = notaTrimestreAluno(d, al.id, tri, c.id)
      else {
        const n = [1, 2, 3].map((x) => notaTrimestreAluno(d, al.id, x, c.id)), total = n.reduce((s, x) => s + (x || 0), 0), completo = n.every((x) => x !== null)
        const r = d.rf.find((x) => x.aluno_id === al.id && x.componente_id === c.id), o = (d.noa || []).find((x) => x.aluno_id === al.id && x.componente_id === c.id)
        const recf = r ? Number(r.nota) : null, noa = o ? Number(o.nota) : null
        nota = n.some((x) => x !== null) ? notaAnualFinal({ total, recf, noa }) : null
        sit = situacaoFinal({ completo, total, fr: geral[al.id]?.pct, recf, noa })
        tris = n
      }
      return [c.id, { nota, tris, faltas: porComp[c.id][al.id].faltas, sit }]
    }))
    const g = geral[al.id]
    // Sem notas = Cursando (pedido do usuário, 21/12/2026); Aprovado só quando atinge a média em todas as disciplinas
    let resultado = 'Cursando'
    const comNota = comps.filter((c) => cel[c.id].nota !== null)
    if (!tri) {
      const sits = comps.map((c) => cel[c.id].sit)
      if (sits.length && sits.every((s) => s && s.startsWith('Aprovado'))) resultado = 'Aprovado'
      else if (sits.some((s) => s === 'Reprovado' || s === 'Reprovado por frequência')) resultado = 'Reprovado'
      else if (sits.some((s) => s === 'Recuperação final')) resultado = 'Recuperação final'
    } else if (comNota.length) {
      const baixas = comNota.filter((c) => cel[c.id].nota < PONTOS_TRIMESTRE[tri] * 0.6).length
      resultado = baixas ? `${baixas} abaixo da média` : comNota.length === comps.length ? 'Na média' : 'Cursando'
    }
    return { al, cel, faltas: g.faltas - g.compensadas, pctFaltas: g.total ? arred(((g.faltas - g.compensadas) / g.total) * 100) : null, resultado }
  })
  return { comps, aulasDadas, linhas }
}

export function Cabecalho({ d, titulo, sub }) {
  const rede = d.turma?.escolas?.redes
  return (
    <>
      <table className="pdf-cab"><tbody><tr>
        {rede?.logo && <td><img src={rede.logo.startsWith('data:') ? rede.logo : location.origin + rede.logo} alt="Logo da rede" /></td>}
        <td className="pdf-cab-txt"><b>PREFEITURA MUNICIPAL DE {(rede?.municipio || 'Guarapari').toUpperCase()}</b><br />SECRETARIA MUNICIPAL DE EDUCAÇÃO<br />{(d.turma?.escolas?.nome || '').toUpperCase()}</td>
      </tr></tbody></table>
      <h1>{titulo}</h1>
      <p className="pdf-sub">Turma: <b>{d.turma?.nome}</b> · Turno: {d.turma?.turno || '—'} · Período letivo: {ANO}{sub ? ' · ' + sub : ''}</p>
    </>
  )
}
export const Rodape = () => <div className="pdf-marca"><img src={location.origin + '/logo-assinatura.jpg'} alt="DUCAI" /><br />Gerado pela DUCAI em {new Date().toLocaleString('pt-BR')} · www.ducai.com.br</div>

export function TabelaPanorama({ d, tri, trimestres, compId }) {
  const p = panorama(d, tri, trimestres, compId)
  const f = (v) => (v === null || v === undefined ? '--' : arred(v).toLocaleString('pt-BR', { minimumFractionDigits: 1 }))
  // Cor da nota: verde = na média (60% do valor ou mais); vermelho = abaixo da média
  const cls = (v, max) => (v === null || v === undefined ? '' : v < max * 0.6 ? 'baixa' : 'media')
  const ano = !tri, cols = ano ? 5 : 2
  return (<>
    <table className="panorama">
      <thead>
        <tr><th rowSpan={3}>Nº</th><th rowSpan={3}>Alunos</th>{p.comps.map((c) => <th key={c.id} colSpan={cols}>{c.nome.toUpperCase()}</th>)}<th rowSpan={3}>Total de faltas</th><th rowSpan={3}>% de faltas</th><th rowSpan={3}>Resultado</th></tr>
        <tr>{p.comps.map((c) => <th key={c.id} colSpan={cols}>Aulas dadas: {p.aulasDadas[c.id]}</th>)}</tr>
        <tr>{p.comps.map((c) => ano
          ? [<th key={c.id + '1'}>1º tri</th>, <th key={c.id + '2'}>2º tri</th>, <th key={c.id + '3'}>3º tri</th>, <th key={c.id + 'n'}>Final</th>, <th key={c.id + 'f'}>Faltas</th>]
          : [<th key={c.id + 'n'}>Nota {tri}º tri</th>, <th key={c.id + 'f'}>Faltas</th>])}</tr>
      </thead>
      <tbody>{p.linhas.map((l) => (
        <tr key={l.al.id}><td>{l.al.numero}</td><td className="nome">{l.al.nome}</td>
          {p.comps.map((c) => { const x = l.cel[c.id]; return ano
            ? [...[1, 2, 3].map((t) => <td key={c.id + t} className={cls(x.tris?.[t - 1], PONTOS_TRIMESTRE[t])}>{f(x.tris?.[t - 1])}</td>), <td key={c.id + 'n'} className={'final ' + cls(x.nota, 100)}>{f(x.nota)}</td>, <td key={c.id + 'f'}>{x.faltas}</td>]
            : [<td key={c.id + 'n'} className={cls(x.nota, PONTOS_TRIMESTRE[tri])}>{f(x.nota)}</td>, <td key={c.id + 'f'}>{x.faltas}</td>] })}
          <td>{l.faltas}</td><td className={l.pctFaltas > 25 ? 'baixa' : ''}>{l.pctFaltas === null ? '--' : l.pctFaltas.toLocaleString('pt-BR')}</td><td className={l.resultado === 'Aprovado' || l.resultado === 'Na média' ? 'media' : /abaixo|Reprovado|Recupera/.test(l.resultado) ? 'baixa' : ''}>{l.resultado.toUpperCase()}</td></tr>
      ))}</tbody>
    </table>
    <p className="legenda-pan"><span className="media">■ Na média</span> (60% do valor ou mais: 18 de 30 no 1º e 2º tri, 24 de 40 no 3º, 60 de 100 no ano) · <span className="baixa">■ Abaixo da média</span> · <b>--</b> sem nota · CURSANDO: ainda sem notas suficientes para o resultado</p>
  </>)
}

// Diário de classe de uma disciplina no trimestre: frequência por dia, conteúdos, notas e visto do pedagogo
export function DocDiario({ d, comp, tri, trimestres }) {
  const per = periodoDe(trimestres, tri)
  const aulas = noPeriodo(d.aulas, per).filter((a) => a.componente_id === comp.id)
  const avs = d.avs.filter((a) => a.componente_id === comp.id && a.trimestre === tri)
  const fe = d.fech.find((x) => x.componente_id === comp.id && x.trimestre === tri)
  const freq = calcularFrequencia(aulas, d.alunos, d.atestados, d.ini.filter((x) => x.componente_id === comp.id && x.trimestre === tri))
  return (
    <div className="pdf folha">
      <Cabecalho d={d} titulo={`DIÁRIO DE CLASSE · ${comp.nome.toUpperCase()} · ${tri}º TRIMESTRE`} sub={`Professor(a): ${d.prof[comp.id] || '—'}`} />
      <h2>Frequência ({aulas.reduce((s, a) => s + a.aulas, 0)} aulas dadas)</h2>
      <table className="diario-freq"><thead><tr><th>Nº</th><th>Aluno</th>{aulas.map((a) => <th key={a.id} className="vert">{fmtData(a.data).slice(0, 5)}{a.aulas > 1 ? ` (${a.aulas})` : ''}</th>)}<th>Faltas</th><th>%</th></tr></thead>
        <tbody>{d.alunos.map((al) => <tr key={al.id}><td>{al.numero}</td><td className="nome">{al.nome}</td>
          {aulas.map((a) => { const f = a.diario_faltas.find((x) => x.aluno_id === al.id); return <td key={a.id}>{f ? 'F' + (f.faltas > 1 ? f.faltas : '') : '•'}</td> })}
          <td>{freq[al.id].faltas}</td><td>{freq[al.id].pct ?? '--'}</td></tr>)}</tbody></table>
      <h2>Conteúdos registrados</h2>
      <table><thead><tr><th>Data</th><th>Aulas</th><th>Conteúdo</th></tr></thead>
        <tbody>{aulas.map((a) => <tr key={a.id}><td>{fmtData(a.data)}</td><td>{a.aulas}</td><td>{a.conteudo || '—'}</td></tr>)}</tbody></table>
      <DocNotasTabela d={d} comp={comp} tri={tri} avs={avs} />
      <p className="pdf-visto">Visto do pedagogo: {fe?.estado === 'conferido' ? <b>CONFERIDO por {fe.conferidor?.nome || '—'} em {new Date(fe.conferido_em).toLocaleString('pt-BR')}</b> : 'aguardando conferência'}</p>
      <Rodape />
    </div>
  )
}

export function DocNotasTabela({ d, comp, tri, avs }) {
  return (
    <>
      <h2>Notas do {tri}º trimestre ({PONTOS_TRIMESTRE[tri]} pontos)</h2>
      <table><thead><tr><th>Nº</th><th>Aluno</th>{avs.map((a) => <th key={a.id}>{a.nome}<br /><small>{fmtData(a.data)} · {Number(a.valor)}</small></th>)}<th>Soma</th><th>Rec.</th><th>Nota</th></tr></thead>
        <tbody>{d.alunos.map((al) => {
          const s = avs.reduce((x, a) => x + notaEfetiva(a, al.id), 0)
          const r = d.rec.find((x) => x.aluno_id === al.id && x.componente_id === comp.id && x.trimestre === tri)
          return <tr key={al.id}><td>{al.numero}</td><td className="nome">{al.nome}</td>{avs.map((a) => { const p = a.notas_paralela?.find((l) => l.aluno_id === al.id); return <td key={a.id}>{a.notas_lancamentos.find((l) => l.aluno_id === al.id)?.nota ?? '--'}{p && <small> (P: {p.nao_fez ? 'NF' : Number(p.nota)})</small>}</td> })}
            <td>{arred(s)}</td><td>{r ? Number(r.nota) : '--'}</td><td><b>{arred(r && Number(r.nota) > s ? Number(r.nota) : s)}</b></td></tr>
        })}</tbody></table>
    </>
  )
}

export function DocFrequencia({ d, tri, trimestres }) {
  const p = panorama(d, tri, trimestres)
  return (
    <div className="pdf folha">
      <Cabecalho d={d} titulo={`RELATÓRIO DE FREQUÊNCIA · ${tri ? tri + 'º TRIMESTRE' : 'ANO LETIVO'}`} />
      <table><thead><tr><th>Nº</th><th>Aluno</th>{p.comps.map((c) => <th key={c.id}>{c.nome}<br /><small>{p.aulasDadas[c.id]} aulas</small></th>)}<th>Total de faltas</th><th>% de faltas</th><th>Frequência</th></tr></thead>
        <tbody>{p.linhas.map((l) => <tr key={l.al.id}><td>{l.al.numero}</td><td className="nome">{l.al.nome}</td>{p.comps.map((c) => <td key={c.id}>{l.cel[c.id].faltas}</td>)}
          <td>{l.faltas}</td><td>{l.pctFaltas ?? '--'}</td><td className={l.pctFaltas > 25 ? 'baixa' : ''}>{l.pctFaltas === null ? '--' : arred(100 - l.pctFaltas) + '%'}</td></tr>)}</tbody></table>
      <p className="pdf-nota">Frequência mínima: 75% do total da carga horária letiva (LDB, art. 24, VI; Regimento, art. 137). Faltas compensadas por exercícios domiciliares não entram no cálculo.</p>
      <Rodape />
    </div>
  )
}

export function DocBoletim({ d, trimestres }) {
  const geral = calcularFrequencia(d.aulas, d.alunos, d.atestados, d.ini)
  return d.alunos.map((al) => (
    <div key={al.id} className="pdf folha quebra">
      <Cabecalho d={d} titulo="BOLETIM ESCOLAR" sub={`Aluno(a): ${al.numero ? al.numero + ' · ' : ''}${al.nome}`} />
      <table><thead><tr><th>Componente</th><th>1º tri<br /><small>30</small></th><th>2º tri<br /><small>30</small></th><th>3º tri<br /><small>40</small></th><th>Total</th><th>Rec. final</th><th>NOA</th><th>Faltas</th><th>Situação</th></tr></thead>
        <tbody>{d.comps.filter((c) => d.avs.some((a) => a.componente_id === c.id) || d.aulas.some((a) => a.componente_id === c.id)).map((c) => {
          const n = [1, 2, 3].map((x) => notaTrimestreAluno(d, al.id, x, c.id)), total = n.reduce((s, x) => s + (x || 0), 0)
          const r = d.rf.find((x) => x.aluno_id === al.id && x.componente_id === c.id)
          const fc = calcularFrequencia(d.aulas.filter((a) => a.componente_id === c.id), [al], d.atestados, d.ini.filter((x) => x.componente_id === c.id))[al.id]
          const o = (d.noa || []).find((x) => x.aluno_id === al.id && x.componente_id === c.id)
          const sit = situacaoFinal({ completo: n.every((x) => x !== null), total, fr: geral[al.id].pct, recf: r ? Number(r.nota) : null, noa: o ? Number(o.nota) : null })
          return <tr key={c.id}><td>{c.nome}</td>{n.map((x, i) => <td key={i}>{x === null ? '--' : arred(x)}</td>)}<td><b>{arred(total)}</b></td><td>{r ? (r.nao_fez ? 'Não fez' : Number(r.nota)) : '--'}</td><td>{o ? (o.nao_fez ? 'Não fez' : Number(o.nota)) : '--'}</td><td>{fc.faltas}</td><td>{sit}</td></tr>
        })}</tbody></table>
      <p>Frequência geral: <b>{geral[al.id].pct ?? '--'}{geral[al.id].pct !== null && '%'}</b> · Aprovação: 60 pontos e 75% de frequência (Regimento, art. 137).</p>
      <p className="assinaturas"><span>Pedagogo(a)</span><span>Responsável</span></p>
      <Rodape />
    </div>
  ))
}
