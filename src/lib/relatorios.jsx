import { supabase } from './supabase'
import { ANO, fmtData, arred, calcularFrequencia, situacaoAluno, matriculaTardia, foraDaTurma, notaTrimestreAluno, notaEfetiva, situacaoFinal, notaAnualFinal } from './diario'
import { PONTOS_TRIMESTRE, REGRAS, corte } from './modelo'
import { TimbradoTopo, TimbradoRodape } from '../components/Timbrado'
import { NOTA_AUTONOMO } from './timbre'
import NomeAluno from '../components/NomeAluno'

const ORDEM = ['LP', 'HI', 'GE', 'CI', 'MA', 'EF', 'AR', 'LI']

// Tudo o que o diário da turma tem no ano (todas as disciplinas)
export async function carregarTurma(turmaId) {
  const [t, al, co, av, rec, rf, au, at, fe, vi, ni, no] = await Promise.all([
    supabase.from('turmas').select('id,nome,serie,turno,pedagogo_id,dono_id,timbre_rede,escolas(nome,rede_id,logo,endereco,telefone,email_contato,redes(nome,tipo,uf,municipio,logo)),supervisor:perfis!pedagogo_id(nome)').eq('id', turmaId).single(),
    supabase.from('alunos').select('id,numero,nome,ativo,situacao,situacao_em,matriculado_em,entrada_como,entrada_em').eq('turma_id', turmaId).order('numero').order('nome'),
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
  return { turma: t.data, alunos: (al.data || []).filter((a) => a.ativo), chamada: (al.data || []).filter((a) => a.ativo || a.situacao), comps, avs: av.data || [], rec: rec.data || [], rf: rf.data || [], aulas: au.data || [], atestados: at.data || [], fech: fe.data || [], prof, ini: ni.data || [], noa: no.data || [] }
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
      const baixas = comNota.filter((c) => cel[c.id].nota < PONTOS_TRIMESTRE[tri] * corte()).length
      resultado = baixas ? `${baixas} abaixo da média` : comNota.length === comps.length ? 'Na média' : 'Cursando'
    }
    return { al, cel, faltas: g.faltas - g.compensadas, pctFaltas: g.total ? arred(((g.faltas - g.compensadas) / g.total) * 100) : null, resultado }
  })
  return { comps, aulasDadas, linhas }
}

export function Cabecalho({ d, titulo, sub }) {
  return (
    <>
      <TimbradoTopo rede={d.turma?.escolas?.redes} escola={d.turma?.escolas} turma={d.turma} />
      <h1>{titulo}</h1>
      <p className="pdf-sub">Turma: <b>{d.turma?.nome}</b> · Turno: {d.turma?.turno || '—'} · Período letivo: {ANO}{sub ? ' · ' + sub : ''}</p>
    </>
  )
}
export const Rodape = ({ d }) => <>{d?.turma?.dono_id ? <p className="pdf-nota">{NOTA_AUTONOMO} Não substitui o documento oficial da escola.</p> : <TimbradoRodape escola={d?.turma?.escolas} />}<div className="pdf-marca">Gerado pela DUCAI em {new Date().toLocaleString('pt-BR')} · Uma rede de inteligência humanizada para a educação. · www.ducai.com.br</div></>

export function TabelaPanorama({ d, tri, trimestres, compId }) {
  const p = panorama(d, tri, trimestres, compId), propria = !!d.turma?.dono_id
  const f = (v) => (v === null || v === undefined ? '--' : arred(v).toLocaleString('pt-BR', { minimumFractionDigits: 1 }))
  // Cor da nota: verde = na média (60% do valor ou mais); vermelho = abaixo da média
  const cls = (v, max) => (v === null || v === undefined ? '' : v < max * corte() ? 'baixa' : 'media')
  const ano = !tri, cols = ano ? 5 : 2
  return (<>
    <table className="panorama">
      <thead>
        <tr><th rowSpan={3}>Nº</th><th rowSpan={3}>Alunos</th>{p.comps.map((c) => <th key={c.id} colSpan={cols}>{c.nome.toUpperCase()}</th>)}<th rowSpan={3}>Total de faltas</th><th rowSpan={3}>% de faltas</th>{!propria && <th rowSpan={3}>Resultado</th>}</tr>
        <tr>{p.comps.map((c) => <th key={c.id} colSpan={cols}>Aulas dadas: {p.aulasDadas[c.id]}</th>)}</tr>
        <tr>{p.comps.map((c) => ano
          ? [<th key={c.id + '1'}>1º tri</th>, <th key={c.id + '2'}>2º tri</th>, <th key={c.id + '3'}>3º tri</th>, <th key={c.id + 'n'}>Final</th>, <th key={c.id + 'f'}>Faltas</th>]
          : [<th key={c.id + 'n'}>Nota {tri}º tri</th>, <th key={c.id + 'f'}>Faltas</th>])}</tr>
      </thead>
      <tbody>{p.linhas.map((l) => (
        <tr key={l.al.id}><td>{l.al.numero}</td><td className="nome"><NomeAluno id={l.al.id} nome={l.al.nome} /></td>
          {p.comps.map((c) => { const x = l.cel[c.id]; return ano
            ? [...[1, 2, 3].map((t) => <td key={c.id + t} className={cls(x.tris?.[t - 1], PONTOS_TRIMESTRE[t])}>{f(x.tris?.[t - 1])}</td>), <td key={c.id + 'n'} className={'final ' + cls(x.nota, 100)}>{f(x.nota)}</td>, <td key={c.id + 'f'}>{x.faltas}</td>]
            : [<td key={c.id + 'n'} className={cls(x.nota, PONTOS_TRIMESTRE[tri])}>{f(x.nota)}</td>, <td key={c.id + 'f'}>{x.faltas}</td>] })}
          <td>{l.faltas}</td><td className={l.pctFaltas > 25 ? 'baixa' : ''}>{l.pctFaltas === null ? '--' : l.pctFaltas.toLocaleString('pt-BR')}</td>{!propria && <td className={l.resultado === 'Aprovado' || l.resultado === 'Na média' ? 'media' : /abaixo|Reprovado|Recupera/.test(l.resultado) ? 'baixa' : ''}>{l.resultado.toUpperCase()}</td>}</tr>
      ))}</tbody>
    </table>
    <p className="legenda-pan"><span className="media">■ Na média</span> ({REGRAS.media}% do valor ou mais) · <span className="baixa">■ Abaixo da média</span> · <b>--</b> sem nota{!propria && ' · CURSANDO: ainda sem notas suficientes para o resultado'}</p>
  </>)
}

// Diário de classe de uma disciplina no trimestre (pedido do usuário, 21/12/2026): capa, frequência como foi lançada
// (mês a mês, • presente, F falta, FJ falta com atestado médico), conteúdos, notas e visto do pedagogo. Folha horizontal.
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export function DocDiario({ d, comp, tri, trimestres }) {
  const per = periodoDe(trimestres, tri)
  const aulas = noPeriodo(d.aulas, per).filter((a) => a.componente_id === comp.id)
  const avs = d.avs.filter((a) => a.componente_id === comp.id && a.trimestre === tri)
  const fe = d.fech.find((x) => x.componente_id === comp.id && x.trimestre === tri)
  const freq = calcularFrequencia(aulas, d.chamada, d.atestados, d.ini.filter((x) => x.componente_id === comp.id && x.trimestre === tri))
  const dadas = aulas.reduce((s, a) => s + a.aulas, 0)
  const meses = [...new Set(aulas.map((a) => a.data.slice(0, 7)))]
  const atest = (id, dt) => d.atestados.some((x) => x.aluno_id === id && x.tipo === 'atestado_medico' && dt >= x.inicio && dt <= x.fim)
  const titulo = `DIÁRIO DE CLASSE · ${comp.nome.toUpperCase()} · ${tri}º TRIMESTRE`
  return (<>
    <div className="pdf folha quebra diario-capa">
      <TimbradoTopo rede={d.turma?.escolas?.redes} escola={d.turma?.escolas} turma={d.turma} />
      <div className="capa-titulo">{titulo}</div>
      <table className="capa-dados"><tbody>
        <tr><th>Turma</th><td>{d.turma?.nome}</td></tr>
        <tr><th>Turno</th><td>{d.turma?.turno || '—'}</td></tr>
        <tr><th>Professor(a)</th><td>{d.prof[comp.id] || '—'}</td></tr>
        <tr><th>Componente curricular</th><td>{comp.nome}</td></tr>
        <tr><th>Período</th><td>{tri}º trimestre de {ANO}{per ? ` (${fmtData(per.inicio)} a ${fmtData(per.fim)})` : ''}</td></tr>
        <tr><th>Aulas dadas</th><td>{dadas}</td></tr>
        {!d.turma?.dono_id && <tr><th>Pedagogo(a) supervisor(a)</th><td>{d.turma?.supervisor?.nome || '—'}</td></tr>}
      </tbody></table>
      <Rodape d={d} />
    </div>
    <div className="pdf folha">
      <Cabecalho d={d} titulo={titulo} sub={`Professor(a): ${d.prof[comp.id] || '—'}`} />
      <h2>Frequência ({dadas} aulas dadas)</h2>
      {!meses.length && <p>Nenhuma aula registrada neste trimestre.</p>}
      {meses.map((m) => { const am = aulas.filter((a) => a.data.startsWith(m)); return (
        <div key={m} className="bloco-mes"><h3>{MESES[Number(m.slice(5)) - 1]} de {m.slice(0, 4)}</h3>
          <table className="diario-freq"><thead><tr><th>Nº</th><th>Aluno</th>{am.map((a) => <th key={a.id}>{a.data.slice(8)}{a.aulas > 1 ? <small><br />{a.aulas} aulas</small> : ''}</th>)}<th>Faltas no mês</th></tr></thead>
            <tbody>{d.chamada.map((al) => <tr key={al.id} className={al.situacao ? 'saiu' : ''}><td>{al.numero}</td><td className="nome">{al.nome}{(al.situacao || matriculaTardia(al)) && <small><br />{al.situacao ? situacaoAluno(al) : matriculaTardia(al)}</small>}</td>
              {am.map((a) => { if (foraDaTurma(al, a.data)) return <td key={a.id}>–</td>; const f = a.diario_faltas.find((x) => x.aluno_id === al.id), j = f && atest(al.id, a.data); return <td key={a.id} className={f ? (j ? 'fq-j' : 'fq-f') : ''}>{f ? (j ? 'FJ' : 'F') + (f.faltas > 1 ? f.faltas : '') : '•'}</td> })}
              <td>{am.reduce((s, a) => s + (a.diario_faltas.find((x) => x.aluno_id === al.id)?.faltas || 0), 0)}</td></tr>)}</tbody></table></div>) })}
      <h3>Resumo do trimestre</h3>
      <table className="diario-freq"><thead><tr><th>Nº</th><th>Aluno</th><th>Aulas dadas</th><th>Faltas</th><th>Frequência</th></tr></thead>
        <tbody>{d.chamada.map((al) => <tr key={al.id} className={al.situacao ? 'saiu' : ''}><td>{al.numero}</td><td className="nome">{al.nome}{(al.situacao || matriculaTardia(al)) && <small><br />{al.situacao ? situacaoAluno(al) : matriculaTardia(al)}</small>}</td><td>{dadas}</td><td>{freq[al.id].faltas}</td><td className={freq[al.id].pct !== null && freq[al.id].pct < 75 ? 'baixa' : ''}>{freq[al.id].pct === null ? '--' : String(freq[al.id].pct).replace('.', ',')}{freq[al.id].pct !== null && '%'}</td></tr>)}</tbody></table>
      <p className="legenda-pan">• presente · <b>F</b> falta (com número, quando mais de uma aula no dia) · <b>FJ</b> falta com atestado médico · frequência mínima de 75% (LDB, art. 24, VI)</p>
      <h2>Conteúdos registrados</h2>
      <table><thead><tr><th>Data</th><th>Aulas</th><th>Conteúdo</th></tr></thead>
        <tbody>{aulas.map((a) => <tr key={a.id}><td>{fmtData(a.data)}</td><td>{a.aulas}</td><td>{a.conteudo || '—'}</td></tr>)}</tbody></table>
      <DocNotasTabela d={d} comp={comp} tri={tri} avs={avs} />
      {!d.turma?.dono_id && <p className="pdf-visto">Visto do pedagogo: {fe?.estado === 'conferido' ? <b>CONFERIDO por {fe.conferidor?.nome || '—'} em {new Date(fe.conferido_em).toLocaleString('pt-BR')}</b> : 'aguardando conferência'}</p>}
      <p className="assinaturas"><span>Professor(a)</span>{!d.turma?.dono_id && <span>Pedagogo(a)</span>}</p>
      <Rodape d={d} />
    </div>
  </>)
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
        <tbody>{p.linhas.map((l) => <tr key={l.al.id}><td>{l.al.numero}</td><td className="nome"><NomeAluno id={l.al.id} nome={l.al.nome} /></td>{p.comps.map((c) => <td key={c.id}>{l.cel[c.id].faltas}</td>)}
          <td>{l.faltas}</td><td>{l.pctFaltas ?? '--'}</td><td className={l.pctFaltas > 25 ? 'baixa' : ''}>{l.pctFaltas === null ? '--' : arred(100 - l.pctFaltas) + '%'}</td></tr>)}</tbody></table>
      <p className="pdf-nota">Frequência mínima: 75% do total da carga horária letiva (LDB, art. 24, VI{!d.turma?.dono_id && '; Regimento, art. 137'}). Faltas compensadas por exercícios domiciliares não entram no cálculo.</p>
      <Rodape d={d} />
    </div>
  )
}

// Boletim por aluno (modelo aprovado em 21/12/2026): folha vertical, timbrado, tabela por componente com nota e faltas
// de cada trimestre, total, recuperação final, NOA, nota final, faltas no ano e situação. Nota abaixo da média em vermelho.
// Linhas do boletim de um aluno (usado no boletim impresso e na ficha do aluno)
export function linhasAluno(d, al, trimestres) {
  const geral = calcularFrequencia(d.aulas, d.alunos, d.atestados, d.ini)
  const comps = d.comps.filter((c) => d.prof[c.id] || d.avs.some((a) => a.componente_id === c.id) || d.aulas.some((a) => a.componente_id === c.id))
  const faltasDe = (c, tri) => {
    const per = tri ? periodoDe(trimestres, tri) : null
    if (tri && !per && d.turma?.dono_id) return null // escola sem calendário na DUCAI: só o total do ano
    return calcularFrequencia(noPeriodo(d.aulas, per).filter((a) => a.componente_id === c.id), [al], d.atestados, d.ini.filter((x) => x.componente_id === c.id && (!tri || x.trimestre === tri)))[al.id].faltas
  }
  const linhas = comps.map((c) => {
    const n = [1, 2, 3].map((x) => notaTrimestreAluno(d, al.id, x, c.id)), total = n.reduce((s, x) => s + (x || 0), 0), tem = n.some((x) => x !== null)
    const r = d.rf.find((x) => x.aluno_id === al.id && x.componente_id === c.id), o = (d.noa || []).find((x) => x.aluno_id === al.id && x.componente_id === c.id)
    const recf = r && !r.nao_fez ? Number(r.nota) : null, noa = o && !o.nao_fez ? Number(o.nota) : null
    const sit = situacaoFinal({ completo: n.every((x) => x !== null), total, fr: geral[al.id].pct, recf, noa })
    return { c, n, total: tem ? total : null, r, o, recf, noa, final: tem ? notaAnualFinal({ total, recf, noa }) : null, ft: [1, 2, 3].map((t) => faltasDe(c, t)), fa: faltasDe(c, 0), sit }
  })
  const sits = linhas.map((l) => l.sit)
  const resultado = sits.length && sits.every((x) => x.startsWith('Aprovado')) ? 'APROVADO' : sits.some((x) => x.startsWith('Reprovado')) ? 'REPROVADO' : sits.some((x) => x === 'Recuperação final') ? 'RECUPERAÇÃO FINAL' : 'CURSANDO'
  return { linhas, resultado, g: geral[al.id] }
}
export const fmtNota = (v) => (v === null || v === undefined ? '--' : arred(v).toLocaleString('pt-BR', { minimumFractionDigits: 1 }))
export const clsNota = (v, max) => (v === null || v === undefined ? '' : v < max * corte() ? 'baixa' : 'media')

export function DocBoletim({ d, trimestres, alunoId }) {
  const f = fmtNota, cls = clsNota, propria = !!d.turma?.dono_id
  return d.alunos.filter((al) => !alunoId || al.id === alunoId).map((al) => {
    const { linhas, resultado, g } = linhasAluno(d, al, trimestres)
    return (
      <div key={al.id} className="pdf folha quebra boletim">
        <TimbradoTopo rede={d.turma?.escolas?.redes} escola={d.turma?.escolas} turma={d.turma} />
        <div className="bol-titulo"><h1>{propria ? 'BOLETIM DO(A) PROFESSOR(A)' : 'BOLETIM ESCOLAR'} · {ANO}</h1><span>Emitido em {new Date().toLocaleDateString('pt-BR')}</span></div>
        <table className="bol-id"><tbody><tr>
          <td><small>Aluno(a)</small><b>{al.nome}</b></td><td><small>Nº</small>{al.numero || '—'}</td><td><small>Turma</small>{d.turma?.nome}</td>
          <td><small>Turno</small>{d.turma?.turno || '—'}</td>{propria ? <td><small>Professor(a)</small>{Object.values(d.prof)[0] || '—'}</td> : <td><small>Pedagogo(a) supervisor(a)</small>{d.turma?.supervisor?.nome || '—'}</td>}
        </tr></tbody></table>
        <table className="bol-tab"><thead>
          <tr><th rowSpan={2}>Componente curricular</th><th colSpan={2}>1º trimestre</th><th colSpan={2}>2º trimestre</th><th colSpan={2}>3º trimestre</th><th rowSpan={2}>Total<br />(100)</th><th rowSpan={2}>Recuperação<br />final</th>{!propria && <th rowSpan={2}>NOA</th>}<th rowSpan={2}>Nota<br />final</th><th rowSpan={2}>Faltas<br />no ano</th>{!propria && <th rowSpan={2}>Situação</th>}</tr>
          <tr><th>Nota (30)</th><th>Faltas</th><th>Nota (30)</th><th>Faltas</th><th>Nota (40)</th><th>Faltas</th></tr>
        </thead><tbody>{linhas.map((l) => (
          <tr key={l.c.id}><td className="nome"><b>{l.c.nome}</b></td>
            {l.n.map((x, i) => [<td key={'n' + i} className={cls(x, PONTOS_TRIMESTRE[i + 1])}>{f(x)}</td>, <td key={'f' + i}>{l.ft[i] === null || (x === null && !l.ft[i]) ? '--' : l.ft[i]}</td>])}
            <td className={propria && l.n.includes(null) ? '' : cls(l.total, 100)}>{f(l.total)}</td>
            <td className={l.r?.nao_fez ? 'baixa' : cls(l.recf, 100)}>{l.r ? (l.r.nao_fez ? 'Não fez' : f(l.recf)) : '--'}</td>
            {!propria && <td className={l.o?.nao_fez ? 'baixa' : cls(l.noa, 100)}>{l.o ? (l.o.nao_fez ? 'Não fez' : f(l.noa)) : '--'}</td>}
            <td className={'final ' + (propria && l.n.includes(null) ? '' : cls(l.final, 100))}>{propria && l.n.includes(null) ? '--' : f(l.final)}</td><td>{l.fa}</td>
            {!propria && <td className={l.sit.startsWith('Aprovado') ? 'media' : /Reprovado|Recupera/.test(l.sit) ? 'baixa' : ''}>{l.sit}</td>}</tr>
        ))}</tbody></table>
        <div className="bol-res">
          <div><small>Frequência geral</small><b className={g.pct !== null && g.pct < REGRAS.freq ? 'baixa' : ''}>{g.pct === null ? '--' : String(g.pct).replace('.', ',') + '%'}</b>{g.total ? ` (${g.faltas - g.compensadas} faltas em ${g.total} aulas)` : ''}</div>
          {!propria && <div><small>Resultado no ano</small><b>{resultado}</b></div>}
          <div><small>{propria ? 'Observações do(a) professor(a)' : 'Observações do conselho de classe'}</small><br /><br /></div>
        </div>
        <p className="legenda-pan"><span className="media">■ Verde</span> na média ({REGRAS.media}% do valor) · <span className="baixa">■ Vermelho</span> abaixo da média · -- sem nota lançada{!propria && ' · Aprovação: 60 pontos e 75% de frequência (Regimento Comum, art. 137)'}. A nota do trimestre já considera a paralela e a recuperação trimestral (vale a maior).</p>
        <p className="assinaturas">{propria ? <span>Professor(a)</span> : <><span>Pedagogo(a)</span><span>Direção</span></>}<span>Responsável</span></p>
        <Rodape d={d} />
      </div>
    )
  })
}
