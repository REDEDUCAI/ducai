import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave } from '../lib/opcoes'
import { trimestresDaRede } from '../lib/turnos'
import { TIPOS_AVALIACAO, PONTOS_TRIMESTRE } from '../lib/modelo'
import Seletor from '../components/Seletor'
import { useAlunos, fmtData, num, arred, ANO, calcularFrequencia } from '../lib/diario'

// Regimento Comum (Guarapari, 2010): art. 125, I (mínimo 3 instrumentos), art. 134 §4º (30/30/40),
// art. 137 (60 pontos e 75%), art. 142 (recuperação trimestral até 60% do valor do trimestre), art. 144 (recuperação final)
const MIN = 3, MAX = 6
const minimo = (tri) => PONTOS_TRIMESTRE[tri] * 0.6
const notaTri = (soma, rec) => (rec !== null && rec !== undefined && rec > soma ? rec : soma)

export default function Notas() {
  const { perfil } = useSessao()
  const { opcoes } = useOpcoes(perfil)
  const [sel, setSel] = useState('')
  const [tri, setTri] = useState(1)
  const [trimestres, setTrimestres] = useState([])
  const atual = opcoes?.find((o) => chave(o) === sel)
  const alunos = useAlunos(atual?.turma.id)
  useEffect(() => { trimestresDaRede(perfil).then(({ data }) => setTrimestres(data || [])) }, [])

  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return <p>Você ainda não está vinculado a nenhuma turma.</p>
  return (
    <section>
      <h2>Notas</h2>
      <Seletor opcoes={opcoes} onChange={setSel} />
      {atual && <>
        <div className="abas">
          {[1, 2, 3].map((n) => <button key={n} className={tri === n ? '' : 'link'} onClick={() => setTri(n)}>{n}º trimestre<small>{PONTOS_TRIMESTRE[n]} pontos</small></button>)}
          <button className={tri === 0 ? '' : 'link'} onClick={() => setTri(0)}>Resultado anual<small>100 pontos</small></button>
        </div>
        {!alunos.length && <p className="aviso">Esta turma ainda não tem alunos cadastrados (Escola › Alunos).</p>}
        {tri ? <Trimestre key={sel + tri} atual={atual} tri={tri} alunos={alunos} periodo={trimestres.find((t) => t.numero === tri)} />
          : <Anual key={sel} atual={atual} alunos={alunos} />}
      </>}
    </section>
  )
}

function Trimestre({ atual, tri, alunos, periodo }) {
  const t = atual.turma.id, c = atual.comp.id, lim = PONTOS_TRIMESTRE[tri]
  const [avs, setAvs] = useState(null)
  const [editar, setEditar] = useState(false)
  const [notas, setNotas] = useState({})
  const [rec, setRec] = useState({})
  const [recInfo, setRecInfo] = useState({ data: '', conteudos: '' })
  const [msg, setMsg] = useState('')

  async function ler() {
    const { data: a } = await supabase.from('notas_avaliacoes').select('*').eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO).eq('trimestre', tri).order('ordem')
    setAvs(a || [])
    const ids = (a || []).map((x) => x.id)
    const [l, r] = await Promise.all([
      ids.length ? supabase.from('notas_lancamentos').select('*').in('avaliacao_id', ids) : { data: [] },
      supabase.from('notas_recuperacao').select('*').eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO).eq('trimestre', tri),
    ])
    setNotas(Object.fromEntries((l.data || []).map((x) => [x.avaliacao_id + x.aluno_id, String(x.nota)])))
    setRec(Object.fromEntries((r.data || []).map((x) => [x.aluno_id, String(x.nota)])))
    const r0 = (r.data || [])[0]
    if (r0) setRecInfo({ data: r0.data || '', conteudos: r0.conteudos || '' })
    if (!(a || []).length) setEditar(true)
  }
  useEffect(() => { ler() }, [])

  const soma = (id) => avs.reduce((s, a) => s + (num(notas[a.id + id]) || 0), 0)

  async function salvarNotas() {
    setMsg('Salvando...')
    const up = [], del = []
    for (const al of alunos) for (const a of avs) {
      const v = num(notas[a.id + al.id])
      if (v === null) del.push([a.id, al.id])
      else if (isNaN(v) || v < 0 || v > a.valor) return setMsg(`Erro: nota inválida para ${al.nome} em "${a.nome}" (0 a ${a.valor}).`)
      else up.push({ avaliacao_id: a.id, aluno_id: al.id, nota: v })
    }
    if (up.length) { const r = await supabase.from('notas_lancamentos').upsert(up); if (r.error) return setMsg('Erro: ' + r.error.message) }
    for (const [av, al] of del) await supabase.from('notas_lancamentos').delete().eq('avaliacao_id', av).eq('aluno_id', al)
    // Recuperação trimestral
    const recUp = [], recDel = []
    for (const al of alunos) {
      const v = num(rec[al.id])
      if (v === null || soma(al.id) >= minimo(tri)) recDel.push(al.id)
      else if (isNaN(v) || v < 0 || v > minimo(tri)) return setMsg(`Erro: recuperação de ${al.nome} vai de 0 a ${minimo(tri)} pontos (60% do trimestre).`)
      else recUp.push({ turma_id: t, componente_id: c, ano_letivo: ANO, trimestre: tri, aluno_id: al.id, nota: v, data: recInfo.data || null, conteudos: recInfo.conteudos || null })
    }
    if (recUp.length) { const r = await supabase.from('notas_recuperacao').upsert(recUp); if (r.error) return setMsg('Erro: ' + r.error.message) }
    if (recDel.length) await supabase.from('notas_recuperacao').delete().eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO).eq('trimestre', tri).in('aluno_id', recDel)
    setMsg('Notas salvas.'); ler()
  }

  if (!avs) return <p>Carregando...</p>
  if (editar) return <EditorAvaliacoes atual={atual} tri={tri} periodo={periodo} atuais={avs} onFim={(ok) => { setEditar(false); if (ok) ler() }} />

  const algumaRec = alunos.some((al) => soma(al.id) < minimo(tri))
  return (
    <>
      <div className="linha"><span>Avaliações do {tri}º trimestre: <b>{arred(avs.reduce((s, a) => s + Number(a.valor), 0))}</b> de {lim} pontos distribuídos · mínimo para aprovação no trimestre: {minimo(tri)}</span>
        <button className="link" onClick={() => setEditar(true)}>Editar avaliações</button></div>
      <div className="rolagem"><table className="notas">
        <thead><tr><th>Nº</th><th>Aluno</th>
          {avs.map((a) => <th key={a.id} title={a.tipo || ''}>{a.nome}<small>{fmtData(a.data)} · vale {Number(a.valor)}</small></th>)}
          <th>Soma</th><th>Recuperação<small>até {minimo(tri)}</small></th><th>Nota do trimestre</th></tr></thead>
        <tbody>{alunos.map((al) => {
          const s = soma(al.id), podeRec = s < minimo(tri), r = podeRec ? num(rec[al.id]) : null, final = notaTri(s, r)
          return (
            <tr key={al.id}><td>{al.numero}</td><td>{al.nome}</td>
              {avs.map((a) => <td key={a.id}><input className="nota" inputMode="decimal" value={notas[a.id + al.id] ?? ''} onChange={(e) => setNotas({ ...notas, [a.id + al.id]: e.target.value })} /></td>)}
              <td><b>{arred(s)}</b></td>
              <td>{podeRec ? <input className="nota" inputMode="decimal" value={rec[al.id] ?? ''} onChange={(e) => setRec({ ...rec, [al.id]: e.target.value })} /> : <small>—</small>}</td>
              <td className={final < minimo(tri) ? 'st-devolvido' : 'st-aprovado'}><b>{arred(final)}</b></td></tr>
          )
        })}</tbody>
      </table></div>
      {algumaRec && <div className="cartao">
        <b>Recuperação trimestral</b> <small>(Regimento, arts. 142 e 143: para quem não alcançou {minimo(tri)} pontos; registro de até 60% do valor do trimestre; conteúdos e resultado no diário)</small>
        <div className="linha">
          <label className="campo">Data da recuperação<input type="date" value={recInfo.data} onChange={(e) => setRecInfo({ ...recInfo, data: e.target.value })} /></label>
          <label className="campo" style={{ flex: 1 }}>Conteúdos trabalhados<input value={recInfo.conteudos} onChange={(e) => setRecInfo({ ...recInfo, conteudos: e.target.value })} /></label>
        </div>
        <p className="dica">A nota do trimestre fica com o maior valor entre a soma das avaliações e a recuperação.</p>
      </div>}
      <div className="linha"><button onClick={salvarNotas} disabled={!alunos.length}>Salvar notas</button>{msg && <span className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</span>}</div>
    </>
  )
}

function EditorAvaliacoes({ atual, tri, periodo, atuais, onFim }) {
  const lim = PONTOS_TRIMESTRE[tri]
  const [lista, setLista] = useState(atuais.length ? atuais.map((a) => ({ ...a, valor: String(a.valor), data: a.data || '' })) : [])
  const [msg, setMsg] = useState('')
  const soma = lista.reduce((s, a) => s + (num(a.valor) || 0), 0)
  const muda = (i, k, v) => setLista(lista.map((a, j) => (j === i ? { ...a, [k]: v } : a)))
  const problemas = []
  if (lista.length < MIN) problemas.push(`Crie no mínimo ${MIN} avaliações (Regimento, art. 125, I).`)
  if (soma > lim) problemas.push(`A soma (${arred(soma)}) passa de ${lim} pontos.`)
  lista.forEach((a, i) => {
    if (!a.nome?.trim()) problemas.push(`Avaliação ${i + 1}: informe o nome.`)
    if (!(num(a.valor) > 0)) problemas.push(`Avaliação ${i + 1}: informe o valor.`)
    if (!a.data) problemas.push(`Avaliação ${i + 1}: informe a data.`)
    else if (periodo && (a.data < periodo.inicio || a.data > periodo.fim)) problemas.push(`Avaliação ${i + 1}: a data está fora do ${tri}º trimestre.`)
  })

  async function migrar() {
    setMsg('Buscando o plano de ensino...')
    const { data } = await supabase.from('planos_trimestrais').select('avaliacoes,status').contains('turmas_ids', [atual.turma.id]).eq('componente_id', atual.comp.id).eq('ano_letivo', ANO).eq('trimestre', tri).maybeSingle()
    const av = (data?.avaliacoes || []).filter((a) => a.tipo)
    if (!av.length) return setMsg(`Não há avaliações no plano de ensino do ${tri}º trimestre desta turma e disciplina.`)
    setLista(av.slice(0, MAX).map((a) => ({ nome: a.nome || a.tipo, tipo: a.tipo, data: a.data || '', valor: String(a.pontos || ''), origem: 'plano' })))
    setMsg(`${Math.min(av.length, MAX)} avaliação(ões) trazida(s) do plano de ensino${data.status !== 'aprovado' ? ' (atenção: o plano ainda não foi aprovado)' : ''}. Confira e salve.`)
  }
  async function salvar() {
    if (problemas.length) return
    const apagadas = atuais.filter((a) => !lista.some((l) => l.id === a.id))
    if (apagadas.length && !confirm(`As notas lançadas em ${apagadas.map((a) => a.nome).join(', ')} serão apagadas. Continuar?`)) return
    const p_lista = lista.map((a) => ({ id: a.id, nome: a.nome.trim(), tipo: a.tipo || '', data: a.data, valor: num(a.valor), origem: a.origem || 'manual' }))
    const { error } = await supabase.rpc('salvar_avaliacoes', { p_turma: atual.turma.id, p_comp: atual.comp.id, p_ano: ANO, p_tri: tri, p_lista })
    if (error) return setMsg('Erro: ' + error.message)
    onFim(true)
  }

  return (
    <div className="cartao">
      <h3>{atuais.length ? 'Editar' : 'Criar'} as notas do {tri}º trimestre</h3>
      <p className="dica">De {MIN} a {MAX} avaliações, somando até {lim} pontos. Cada uma tem nome, data e valor.</p>
      <div className="linha">
        <button onClick={migrar}>⇩ Migrar do plano de ensino</button>
        <button className="link" disabled={lista.length >= MAX} onClick={() => setLista([...lista, { nome: '', tipo: '', data: '', valor: '', origem: 'manual' }])}>+ Avaliação</button>
      </div>
      {lista.length > 0 && <div className="rolagem"><table>
        <thead><tr><th>#</th><th>Nome da avaliação</th><th>Tipo</th><th>Data</th><th>Valor</th><th></th></tr></thead>
        <tbody>{lista.map((a, i) => <tr key={i}><td>{i + 1}</td>
          <td><input value={a.nome} onChange={(e) => muda(i, 'nome', e.target.value)} /></td>
          <td><select value={a.tipo || ''} onChange={(e) => muda(i, 'tipo', e.target.value)}><option value="">—</option>{TIPOS_AVALIACAO.map((x) => <option key={x}>{x}</option>)}</select></td>
          <td><input type="date" value={a.data} onChange={(e) => muda(i, 'data', e.target.value)} /></td>
          <td><input className="nota" inputMode="decimal" value={a.valor} onChange={(e) => muda(i, 'valor', e.target.value)} /></td>
          <td><button className="link" onClick={() => setLista(lista.filter((_, j) => j !== i))}>✕</button></td></tr>)}</tbody>
        <tfoot><tr><td></td><td colSpan={3}><b>Total</b></td><td className={soma > lim ? 'st-devolvido' : ''}><b>{arred(soma)}</b> / {lim}</td><td></td></tr></tfoot>
      </table></div>}
      {problemas.length > 0 && <ul className="aviso">{problemas.map((p) => <li key={p}>{p}</li>)}</ul>}
      <div className="linha">
        <button onClick={salvar} disabled={problemas.length > 0}>Salvar avaliações</button>
        {atuais.length > 0 && <button className="link" onClick={() => onFim(false)}>Cancelar</button>}
        {msg && <span className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</span>}
      </div>
    </div>
  )
}

function Anual({ atual, alunos }) {
  const [d, setD] = useState(null)
  useEffect(() => {
    const t = atual.turma.id, c = atual.comp.id
    Promise.all([
      supabase.from('notas_avaliacoes').select('id,trimestre,notas_lancamentos(aluno_id,nota)').eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO),
      supabase.from('notas_recuperacao').select('aluno_id,trimestre,nota').eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO),
      supabase.from('diario_aulas').select('data,aulas,diario_faltas(aluno_id,faltas)').eq('turma_id', t).eq('componente_id', c),
      supabase.from('atestados').select('aluno_id,tipo,inicio,fim').eq('turma_id', t),
    ]).then(([a, r, f, at]) => setD({ avs: a.data || [], rec: r.data || [], freq: calcularFrequencia(f.data || [], alunos, at.data || []) }))
  }, [alunos.length])
  if (!d) return <p>Carregando...</p>
  const triNota = (al, n) => {
    const avs = d.avs.filter((a) => a.trimestre === n)
    if (!avs.length) return null
    const s = avs.reduce((x, a) => x + Number(a.notas_lancamentos.find((l) => l.aluno_id === al)?.nota || 0), 0)
    const r = d.rec.find((x) => x.aluno_id === al && x.trimestre === n)
    return notaTri(s, r ? Number(r.nota) : null)
  }
  return (
    <>
      <div className="rolagem"><table>
        <thead><tr><th>Nº</th><th>Aluno</th><th>1º tri<small>30</small></th><th>2º tri<small>30</small></th><th>3º tri<small>40</small></th><th>Total<small>100</small></th><th>Frequência</th><th>Situação</th></tr></thead>
        <tbody>{alunos.map((al) => {
          const n = [1, 2, 3].map((x) => triNota(al.id, x)), total = n.reduce((s, x) => s + (x || 0), 0), completo = n.every((x) => x !== null)
          const fr = d.freq[al.id]?.pct
          const sit = !completo ? 'Em andamento' : total >= 60 && (fr === null || fr >= 75) ? 'Aprovado' : total < 60 ? 'Recuperação final' : 'Frequência abaixo de 75%'
          return <tr key={al.id}><td>{al.numero}</td><td>{al.nome}</td>{n.map((x, i) => <td key={i}>{x === null ? '—' : arred(x)}</td>)}
            <td><b>{arred(total)}</b></td><td>{fr === null || fr === undefined ? '—' : fr + '%'}</td>
            <td className={sit === 'Aprovado' ? 'st-aprovado' : sit === 'Em andamento' ? '' : 'st-devolvido'}>{sit}</td></tr>
        })}</tbody>
      </table></div>
      <p className="dica">Aprovação no componente: 60 pontos no ano e 75% de frequência (Regimento, art. 137). Quem não alcança 60 pontos vai para a recuperação final, que vale 100 pontos (arts. 144 e 146). A frequência aqui é a deste componente.</p>
    </>
  )
}
