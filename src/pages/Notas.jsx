import { useEffect, useState } from 'react'
import { useAutoSalvar, StatusSalvo } from '../lib/autosalvar'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave } from '../lib/opcoes'
import { trimestresDaTurma } from '../lib/turnos'
import { TIPOS_AVALIACAO, PONTOS_TRIMESTRE, REGRAS, corte } from '../lib/modelo'
import Seletor from '../components/Seletor'
import SituacaoDiario from '../components/SituacaoDiario'
import { useAlunos, fmtData, num, arred, ANO, calcularFrequencia, notaTrimestreAluno, situacaoFinal, notaAnualFinal, reprovadosPorNota } from '../lib/diario'
import NomeAluno from '../components/NomeAluno'
import { AvisoDiario, SemAlunos } from '../components/DiarioAutonomo'
import SemTurma from '../components/SemTurma'
import { modoDe } from '../lib/modo'

// "Não fez" nas recuperações (trimestral, final e NOA): grava nota 0 com nao_fez = true (pedido do usuário, 21/12/2026)
const NF = 'NF'
const numR = (v) => (v === NF ? 0 : num(v))
const lido = (x) => (x.nao_fez ? NF : String(x.nota))
function Rec({ v, set, disabled, auto }) {
  return <span className="rec-cel">
    <input className="nota" inputMode="decimal" disabled={disabled || v === NF} value={v === NF ? '' : v ?? ''} onChange={(e) => { set(e.target.value); auto.agendar() }} onBlur={auto.agora} />
    <label className="rec-nf"><input type="checkbox" disabled={disabled} checked={v === NF} onChange={(e) => { set(e.target.checked ? NF : ''); auto.agendar() }} />Não fez</label>
  </span>
}

// Regimento Comum (Guarapari, 2010): art. 125, I (mínimo 3 instrumentos), art. 134 §4º (30/30/40),
// art. 137 (60 pontos e 75%), art. 142 (recuperação trimestral até 60% do valor do trimestre), art. 144 (recuperação final)
const MAX = 6
// Turma própria (conta autônoma): basta 1 avaliação; as regras do Regimento valem para as turmas da rede
const minAvs = (turma) => (turma.dono_id ? 1 : 3)
const minimo = (tri) => PONTOS_TRIMESTRE[tri] * corte()
const notaTri = (soma, rec) => (rec !== null && rec !== undefined && rec > soma ? rec : soma)

export default function Notas() {
  const { perfil } = useSessao()
  const { opcoes, gestor } = useOpcoes(perfil)
  const [sel, setSel] = useState('')
  const [tri, setTri] = useState(1)
  const [trimestres, setTrimestres] = useState([])
  const autonomo = modoDe(perfil) === 'autonomo'
  const atual = opcoes?.find((o) => chave(o) === sel)
  const alunos = useAlunos(atual?.turma.id)
  useEffect(() => { trimestresDaTurma(perfil, atual?.turma).then(({ data }) => setTrimestres(data || [])) }, [atual?.turma.id])

  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return autonomo ? <SemTurma /> : <p>Você ainda não está vinculado a nenhuma turma.</p>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Notas</h2>
        {autonomo && <AvisoDiario />}
        <Seletor opcoes={opcoes} onChange={setSel} />
      </div>
      {atual && <>
        <div className="abas">
          {[1, 2, 3].map((n) => <button key={n} className={tri === n ? '' : 'link'} onClick={() => setTri(n)}>{n}º trimestre<small>{PONTOS_TRIMESTRE[n]} pontos</small></button>)}
          <button className={tri === 0 ? '' : 'link'} onClick={() => setTri(0)}>Resultado anual<small>100 pontos</small></button>
        </div>
        {!alunos.length && <SemAlunos turma={atual.turma} />}
        {tri ? <Trimestre key={sel + tri} atual={atual} tri={tri} alunos={alunos} gestor={gestor} periodo={trimestres.find((t) => t.numero === tri)} />
          : <Anual key={sel} atual={atual} alunos={alunos} />}
      </>}
    </section>
  )
}

function Trimestre({ atual, tri, alunos, periodo, gestor }) {
  const { perfil } = useSessao()
  const [travado, setTravado] = useState(false)
  const t = atual.turma.id, c = atual.comp.id, lim = PONTOS_TRIMESTRE[tri], propria = !!atual.turma.dono_id
  const [avs, setAvs] = useState(null)
  const [editar, setEditar] = useState(false)
  const [notas, setNotas] = useState({})
  const [rec, setRec] = useState({})
  const [ini, setIni] = useState({})
  const [par, setPar] = useState({})
  const [recInfo, setRecInfo] = useState({ data: '', conteudos: '' })
  const [msg, setMsg] = useState('')
  // Coluna em lançamento ('' = todas as colunas). No celular abre em uma avaliação por vez
  const [so, setSo] = useState(null)

  async function ler() {
    const { data: a } = await supabase.from('notas_avaliacoes').select('*').eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO).eq('trimestre', tri).order('ordem')
    setAvs(a || [])
    const ids = (a || []).map((x) => x.id)
    const [l, r, n, pa] = await Promise.all([
      ids.length ? supabase.from('notas_lancamentos').select('*').in('avaliacao_id', ids) : { data: [] },
      supabase.from('notas_recuperacao').select('*').eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO).eq('trimestre', tri),
      supabase.from('notas_iniciais').select('aluno_id,nota,faltas').eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO).eq('trimestre', tri),
      ids.length ? supabase.from('notas_paralela').select('*').in('avaliacao_id', ids) : { data: [] },
    ])
    setPar(Object.fromEntries((pa.data || []).map((x) => [x.avaliacao_id + x.aluno_id, lido(x)])))
    setIni(Object.fromEntries((n.data || []).map((x) => [x.aluno_id, x])))
    setNotas(Object.fromEntries((l.data || []).map((x) => [x.avaliacao_id + x.aluno_id, String(x.nota)])))
    setRec(Object.fromEntries((r.data || []).map((x) => [x.aluno_id, lido(x)])))
    const r0 = (r.data || [])[0]
    if (r0) setRecInfo({ data: r0.data || '', conteudos: r0.conteudos || '' })
    if (!(a || []).length) setEditar(true)
  }
  useEffect(() => { ler() }, [])

  // Nota inicial (aluno vindo de outra escola) soma com as avaliações do trimestre
  const inicial = (id) => (ini[id]?.nota === null || ini[id]?.nota === undefined ? null : Number(ini[id].nota))
  // Paralela (uma por avaliação, rede de Guarapari): só para quem ficou abaixo de 60% do valor da avaliação;
  // a nota maior entre a avaliação e a paralela vale (nunca diminui).
  const abaixo = (a, id) => { const v = num(notas[a.id + id]); return v !== null && !isNaN(v) && v < a.valor * corte() }
  const efetiva = (a, id) => { const v = num(notas[a.id + id]) || 0; const p = abaixo(a, id) && !a.sem_paralela ? numR(par[a.id + id]) : null; return p !== null && !isNaN(p) && p > v ? p : v }
  const soma = (id) => avs.reduce((s, a) => s + efetiva(a, id), 0) + (inicial(id) || 0)
  const todosAcima = (a) => alunos.length > 0 && alunos.every((al) => { const v = num(notas[a.id + al.id]); return v !== null && !isNaN(v) && v >= a.valor * corte() })
  async function semParalela(a, v) {
    const { error } = await supabase.from('notas_avaliacoes').update({ sem_paralela: v }).eq('id', a.id)
    if (error) return setMsg('Erro: ' + error.message)
    setAvs(avs.map((x) => (x.id === a.id ? { ...x, sem_paralela: v } : x)))
  }
  async function infoParalela(a, k, v) {
    setAvs(avs.map((x) => (x.id === a.id ? { ...x, [k]: v } : x)))
    await supabase.from('notas_avaliacoes').update({ [k]: v || null }).eq('id', a.id)
  }

  async function salvarNotas() {
    const up = [], del = []
    for (const al of alunos) for (const a of avs) {
      const v = num(notas[a.id + al.id])
      if (v === null) del.push([a.id, al.id])
      else if (isNaN(v) || v < 0 || v > a.valor) return (`nota inválida para ${al.nome} em "${a.nome}" (0 a ${a.valor}).`)
      else up.push({ avaliacao_id: a.id, aluno_id: al.id, nota: v })
    }
    if (up.length) { const r = await supabase.from('notas_lancamentos').upsert(up); if (r.error) return r.error.message }
    for (const [av, al] of del) await supabase.from('notas_lancamentos').delete().eq('avaliacao_id', av).eq('aluno_id', al)
    // Paralelas
    const parUp = [], parDel = []
    for (const al of alunos) for (const a of avs) {
      const v = numR(par[a.id + al.id])
      if (v === null || a.sem_paralela || !abaixo(a, al.id)) { if (par[a.id + al.id] !== undefined) parDel.push([a.id, al.id]) }
      else if (isNaN(v) || v < 0 || v > a.valor) return (`paralela de ${al.nome} em "${a.nome}" vai de 0 a ${a.valor}.`)
      else parUp.push({ avaliacao_id: a.id, aluno_id: al.id, nota: v, nao_fez: par[a.id + al.id] === NF })
    }
    if (parUp.length) { const r = await supabase.from('notas_paralela').upsert(parUp); if (r.error) return r.error.message }
    for (const [av, al] of parDel) await supabase.from('notas_paralela').delete().eq('avaliacao_id', av).eq('aluno_id', al)
    // Recuperação trimestral
    const recUp = [], recDel = []
    for (const al of alunos) {
      const v = numR(rec[al.id])
      if (v === null || soma(al.id) >= minimo(tri)) recDel.push(al.id)
      else if (isNaN(v) || v < 0 || v > minimo(tri)) return (`recuperação de ${al.nome} vai de 0 a ${minimo(tri)} pontos (${REGRAS.media}% do trimestre).`)
      else recUp.push({ turma_id: t, componente_id: c, ano_letivo: ANO, trimestre: tri, aluno_id: al.id, nota: v, nao_fez: rec[al.id] === NF, data: recInfo.data || null, conteudos: recInfo.conteudos || null })
    }
    if (recUp.length) { const r = await supabase.from('notas_recuperacao').upsert(recUp); if (r.error) return r.error.message }
    if (recDel.length) await supabase.from('notas_recuperacao').delete().eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO).eq('trimestre', tri).in('aluno_id', recDel)
    setMsg('')
  }

  const auto = useAutoSalvar(salvarNotas)
  if (!avs) return <p>Carregando...</p>
  if (editar && !travado) return <EditorAvaliacoes atual={atual} tri={tri} periodo={periodo} atuais={avs} onFim={(ok) => { setEditar(false); if (ok) ler() }} />

  const celular = window.matchMedia('(max-width: 600px)').matches
  const falta = avs.find((a) => alunos.some((al) => num(notas[a.id + al.id]) === null))
  const col = so ?? (celular ? (falta || avs[avs.length - 1])?.id || '' : '')
  const um = col && col !== 'rec' ? avs.filter((a) => a.id === col) : null
  const colunas = col === 'rec' ? [] : um?.length ? um : avs
  const todas = !col || (col !== 'rec' && !um.length)
  // Enter (ou "avançar" no teclado do celular) leva ao próximo aluno na mesma avaliação
  const proximo = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); const l = [...e.target.closest('tbody').querySelectorAll(`input[data-av="${e.target.dataset.av}"]`)]; const p = l[l.indexOf(e.target) + 1]; if (p) p.focus(); else e.target.blur() }
  const algumaRec = alunos.some((al) => soma(al.id) < minimo(tri))
  return (
    <>
      {!propria && <SituacaoDiario turma={t} comp={c} tri={tri} gestor={gestor} secretaria={perfil?.secretaria} onTrava={setTravado} />}
      {!avs.length && <p className="aviso">Nenhuma avaliação criada neste trimestre.</p>}
      <div className="linha"><span>Avaliações do {tri}º trimestre: <b>{arred(avs.reduce((s, a) => s + Number(a.valor), 0))}</b> de {lim} pontos distribuídos · mínimo para aprovação no trimestre: {minimo(tri)}</span>
        {!travado && <button className="link" onClick={() => setEditar(true)}>Editar avaliações</button>}</div>
      {avs.length > 0 && <label className="campo lancar-so">Lançar<select value={col} onChange={(e) => setSo(e.target.value)}>
        <option value="">Todas as colunas</option>{avs.map((a) => <option key={a.id} value={a.id}>{a.nome} (vale {Number(a.valor)})</option>)}<option value="rec">Recuperação do trimestre</option>
      </select></label>}
      <div className="rolagem"><table className={'notas' + (todas ? '' : ' uma')}>
        <thead><tr><th>Nº</th><th>Aluno</th>
          {colunas.map((a) => [<th key={a.id} title={a.tipo || ''}>{a.nome}<small>{fmtData(a.data)} · vale {Number(a.valor)}</small></th>,
            <th key={a.id + 'p'} className="th-par" title="Paralela desta avaliação: só para quem ficou abaixo da média da avaliação">🎯 Paralela<small>{a.sem_paralela ? 'sem paralela' : 'até ' + Number(a.valor)}</small></th>])}
          {!propria && todas && <th title="Lançada pelo pedagógico em Diário › Notas e faltas externas">Nota externa</th>}{todas && <th>Soma</th>}{(todas || col === 'rec') && <th>Recuperação<small>até {minimo(tri)}</small></th>}<th>Nota do trimestre</th></tr></thead>
        <tbody>{alunos.map((al) => {
          const s = soma(al.id), podeRec = s < minimo(tri), r = podeRec ? numR(rec[al.id]) : null, final = notaTri(s, r)
          // Sem nenhum lançamento, não mostra zero (nem vermelho) para o estudante
          const lancado = inicial(al.id) !== null || r !== null || avs.some((a) => num(notas[a.id + al.id]) !== null)
          return (
            <tr key={al.id}><td>{al.numero}</td><td><NomeAluno id={al.id} nome={al.nome} /></td>
              {colunas.map((a) => [<td key={a.id}><input className="nota" inputMode="decimal" enterKeyHint="next" data-av={a.id} onKeyDown={proximo} disabled={travado} value={notas[a.id + al.id] ?? ''} onChange={(e) => { setNotas({ ...notas, [a.id + al.id]: e.target.value }); auto.agendar() }} onBlur={auto.agora} /></td>,
                <td key={a.id + 'p'} className="td-par">{abaixo(a, al.id) && !a.sem_paralela ? <Rec v={par[a.id + al.id]} set={(x) => setPar((o) => ({ ...o, [a.id + al.id]: x }))} disabled={travado} auto={auto} /> : <small>—</small>}</td>])}
              {!propria && todas && <td>{inicial(al.id) === null ? <small>—</small> : arred(inicial(al.id))}</td>}
              {todas && <td>{lancado ? <b>{arred(s)}</b> : <small>—</small>}</td>}
              {(todas || col === 'rec') && <td>{podeRec ? <Rec v={rec[al.id]} set={(x) => setRec((o) => ({ ...o, [al.id]: x }))} disabled={travado} auto={auto} /> : <small>—</small>}</td>}
              {lancado ? <td className={final < minimo(tri) ? 'st-devolvido' : 'st-aprovado'}><b>{arred(final)}</b></td> : <td><small>—</small></td>}</tr>
          )
        })}</tbody>
      </table></div>
      {avs.length > 0 && <div className="cartao">
        <b>🎯 Paralelas</b> <small>(uma por avaliação: recupera a pontuação de quem ficou abaixo de {REGRAS.media}% do valor; vale a maior nota, nunca diminui)</small>
        <div className="rolagem"><table className="quadro-semana em-cartoes"><thead><tr><th>Avaliação</th><th>Situação</th><th>Data da paralela</th><th>Novo método de avaliação (sugestão)</th></tr></thead>
          <tbody>{avs.map((a) => {
            const lancadas = alunos.filter((al) => par[a.id + al.id] !== undefined && par[a.id + al.id] !== '').length
            const acima = todosAcima(a)
            return <tr key={a.id}><td>{a.nome}</td>
              <td>{a.sem_paralela ? '✓ Sem paralela (todos acima da média)' : lancadas ? `Aplicada · ${lancadas} nota(s)` : 'Não aplicada'}
                {(acima || a.sem_paralela) && !lancadas && <label className="rec-nf" style={{ display: 'block' }}><input type="checkbox" disabled={travado} checked={!!a.sem_paralela} onChange={(e) => semParalela(a, e.target.checked)} />Sem paralela: todos acima da média na avaliação principal</label>}</td>
              <td>{!a.sem_paralela && <input type="date" disabled={travado} value={a.paralela_data || ''} onChange={(e) => infoParalela(a, 'paralela_data', e.target.value)} />}</td>
              <td>{!a.sem_paralela && <input disabled={travado} defaultValue={a.paralela_metodo || ''} placeholder="Opcional" onBlur={(e) => e.target.value !== (a.paralela_metodo || '') && infoParalela(a, 'paralela_metodo', e.target.value)} />}</td></tr>
          })}</tbody></table></div>
        {!propria && <p className="dica">O pedagogo recebe aviso quando a paralela não é aplicada em até 15 dias após a avaliação principal (sem notas da paralela e sem a paralela marcada no plano semanal).</p>}
      </div>}
      {algumaRec && <div className="cartao">
        <b>Recuperação trimestral</b> <small>{propria ? `(opcional: para quem não alcançou ${minimo(tri)} pontos; registro de até ${REGRAS.media}% do valor do trimestre)` : `(Regimento, arts. 142 e 143: para quem não alcançou ${minimo(tri)} pontos; registro de até ${REGRAS.media}% do valor do trimestre; conteúdos e resultado no diário)`}</small>
        <div className="linha">
          <label className="campo">Data da recuperação<input type="date" value={recInfo.data} onChange={(e) => { setRecInfo({ ...recInfo, data: e.target.value }); auto.agendar() }} /></label>
          <label className="campo" style={{ flex: 1 }}>Conteúdos trabalhados<input value={recInfo.conteudos} onChange={(e) => { setRecInfo({ ...recInfo, conteudos: e.target.value }); auto.agendar() }} onBlur={auto.agora} /></label>
        </div>
        <p className="dica">A nota do trimestre fica com o maior valor entre a soma das avaliações e a recuperação.</p>
      </div>}
      <div className="linha"><StatusSalvo estado={auto.estado} erro={auto.erro} /><small className="dica">As notas são salvas automaticamente enquanto você digita.</small>{msg && <span className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</span>}</div>
    </>
  )
}

function EditorAvaliacoes({ atual, tri, periodo, atuais, onFim }) {
  const MIN = minAvs(atual.turma), propria = !!atual.turma.dono_id
  const lim = PONTOS_TRIMESTRE[tri]
  const [lista, setLista] = useState(atuais.length ? atuais.map((a) => ({ ...a, valor: String(a.valor), data: a.data || '' })) : [])
  const [msg, setMsg] = useState('')
  const soma = lista.reduce((s, a) => s + (num(a.valor) || 0), 0)
  const muda = (i, k, v) => setLista(lista.map((a, j) => (j === i ? { ...a, [k]: v } : a)))
  const problemas = []
  if (lista.length < MIN) problemas.push(propria ? 'Crie pelo menos 1 avaliação.' : `Crie no mínimo ${MIN} avaliações (Regimento, art. 125, I).`)
  if (soma > lim) problemas.push(`A soma (${arred(soma)}) passa de ${lim} pontos.`)
  lista.forEach((a, i) => {
    if (!a.nome?.trim()) problemas.push(`Avaliação ${i + 1}: informe o nome.`)
    if (!(num(a.valor) > 0)) problemas.push(`Avaliação ${i + 1}: informe o valor.`)
    if (!a.data) problemas.push(`Avaliação ${i + 1}: informe a data.`)
    else if (!propria && periodo && (a.data < periodo.inicio || a.data > periodo.fim)) problemas.push(`Avaliação ${i + 1}: a data está fora do ${tri}º trimestre.`)
  })

  async function migrar() {
    setMsg('Buscando o plano de ensino...')
    const { data } = await supabase.from('planos_trimestrais').select('avaliacoes,status').contains('turmas_ids', [atual.turma.id]).eq('componente_id', atual.comp.id).eq('ano_letivo', ANO).eq('trimestre', tri).maybeSingle()
    const av = (data?.avaliacoes || []).filter((a) => a.tipo)
    if (!av.length) return setMsg(`Não há avaliações no plano de ensino do ${tri}º trimestre desta turma e disciplina.`)
    setLista(av.slice(0, MAX).map((a) => ({ nome: a.nome || a.tipo, tipo: a.tipo, data: a.data || '', valor: String(a.pontos || ''), origem: 'plano' })))
    setMsg(`${Math.min(av.length, MAX)} avaliação(ões) trazida(s) do plano de ensino${!propria && data.status !== 'aprovado' ? ' (atenção: o plano ainda não foi aprovado)' : ''}. Confira e salve.`)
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
      {lista.length > 0 && <div className="rolagem"><table className="em-cartoes">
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
  const [rf, setRf] = useState({})
  const [info, setInfo] = useState({ data: '', conteudos: '' })
  const [noa, setNoa] = useState({})
  const [infoN, setInfoN] = useState({ data: '', conteudos: '' })
  const [msg, setMsg] = useState('')
  const t = atual.turma.id, c = atual.comp.id, propria = !!atual.turma.dono_id
  function ler() {
    Promise.all([
      supabase.from('notas_avaliacoes').select('id,componente_id,trimestre,valor,sem_paralela,notas_lancamentos(aluno_id,nota),notas_paralela(aluno_id,nota)').eq('turma_id', t).eq('ano_letivo', ANO),
      supabase.from('notas_recuperacao').select('aluno_id,componente_id,trimestre,nota').eq('turma_id', t).eq('ano_letivo', ANO),
      supabase.from('diario_aulas').select('data,aulas,componente_id,diario_faltas(aluno_id,faltas)').eq('turma_id', t),
      supabase.from('atestados').select('aluno_id,tipo,inicio,fim').eq('turma_id', t),
      supabase.from('notas_recuperacao_final').select('*').eq('turma_id', t).eq('ano_letivo', ANO),
      supabase.from('notas_iniciais').select('aluno_id,componente_id,trimestre,nota,faltas').eq('turma_id', t).eq('ano_letivo', ANO),
      supabase.from('notas_noa').select('*').eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO),
    ]).then(([a, r, f, at, x, ni, no]) => {
      const iniC = (ni.data || []).filter((y) => y.componente_id === c), rfC = (x.data || []).filter((y) => y.componente_id === c)
      // todas as disciplinas (para a NOA: até 2 disciplinas abaixo de 60 no ano)
      const todas = { avs: a.data || [], rec: r.data || [], ini: ni.data || [], rf: x.data || [] }
      setD({ todas, avs: (a.data || []).filter((y) => y.componente_id === c), rec: (r.data || []).filter((y) => y.componente_id === c), ini: iniC, freq: calcularFrequencia((f.data || []).filter((y) => y.componente_id === c), alunos, at.data || [], iniC), geral: calcularFrequencia(f.data || [], alunos, at.data || [], ni.data || []) })
      setRf(Object.fromEntries(rfC.map((y) => [y.aluno_id, lido(y)])))
      setNoa(Object.fromEntries((no.data || []).map((y) => [y.aluno_id, lido(y)])))
      if (rfC[0]) setInfo({ data: rfC[0].data || '', conteudos: rfC[0].conteudos || '' })
      if (no.data?.[0]) setInfoN({ data: no.data[0].data || '', conteudos: no.data[0].conteudos || '' })
    })
  }
  useEffect(ler, [alunos.length])
  const autoRf = useAutoSalvar(() => salvarRf())
  const autoNoa = useAutoSalvar(() => salvarNoa())
  if (!d) return <p>Carregando...</p>
  const linhas = alunos.map((al) => {
    const n = [1, 2, 3].map((x) => notaTrimestreAluno(d, al.id, x, c)), total = n.reduce((s, x) => s + (x || 0), 0), completo = n.every((x) => x !== null)
    const fr = d.freq[al.id]?.pct, recf = numR(rf[al.id]), vn = numR(noa[al.id])
    const semNoa = situacaoFinal({ completo, total, fr: d.geral[al.id]?.pct, recf })
    const nReprov = semNoa === 'Reprovado' ? reprovadosPorNota(d.todas, al.id) : 0
    const podeNoa = semNoa === 'Reprovado' && nReprov <= 2
    const noaV = podeNoa && vn !== null && !isNaN(vn) ? vn : null
    // Sem nenhuma nota no ano, o total e a nota final não aparecem como zero
    const semNota = n.every((x) => x === null) && recf === null && noaV === null
    return { al, n, semNota, total, completo, fr, recf, nReprov, podeNoa, noa: noaV, final: notaAnualFinal({ total, recf, noa: noaV }), sit: situacaoFinal({ completo, total, fr: d.geral[al.id]?.pct, recf, noa: noaV }) }
  })
  async function salvarNoa() {
    const up = [], del = []
    for (const l of linhas) {
      const v = numR(noa[l.al.id])
      if (v === null || !l.podeNoa) del.push(l.al.id)
      else if (isNaN(v) || v < 0 || v > 100) return (`NOA de ${l.al.nome} vai de 0 a 100.`)
      else up.push({ turma_id: t, componente_id: c, ano_letivo: ANO, aluno_id: l.al.id, nota: v, nao_fez: noa[l.al.id] === NF, data: infoN.data || null, conteudos: infoN.conteudos || null, atualizado_em: new Date().toISOString() })
    }
    if (up.length) { const r = await supabase.from('notas_noa').upsert(up); if (r.error) return r.error.message }
    if (del.length) await supabase.from('notas_noa').delete().eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO).in('aluno_id', del)
  }
  async function salvarRf() {
    const up = [], del = []
    for (const l of linhas) {
      const v = numR(rf[l.al.id])
      if (v === null || !(l.completo && l.total < REGRAS.media)) del.push(l.al.id)
      else if (isNaN(v) || v < 0 || v > 100) return (`recuperação final de ${l.al.nome} vai de 0 a 100.`)
      else up.push({ turma_id: t, componente_id: c, ano_letivo: ANO, aluno_id: l.al.id, nota: v, nao_fez: rf[l.al.id] === NF, data: info.data || null, conteudos: info.conteudos || null, atualizado_em: new Date().toISOString() })
    }
    if (up.length) { const r = await supabase.from('notas_recuperacao_final').upsert(up); if (r.error) return r.error.message }
    if (del.length) await supabase.from('notas_recuperacao_final').delete().eq('turma_id', t).eq('componente_id', c).eq('ano_letivo', ANO).in('aluno_id', del)
    setMsg('')
  }
  const algumaRf = linhas.some((l) => l.completo && l.total < REGRAS.media)
  return (
    <>
      <div className="rolagem"><table className="notas notas-anual">
        <thead><tr><th>Nº</th><th>Aluno</th><th>1º tri (30)</th><th>2º tri (30)</th><th>3º tri (40)</th><th>Total (100)</th><th>Recuperação final (0 a 100)</th>{!propria && <th>NOA (0 a 100)</th>}<th>Nota final</th><th>Frequência</th>{!propria && <th>Situação</th>}</tr></thead>
        <tbody>{linhas.map((l) => <tr key={l.al.id}><td>{l.al.numero}</td><td><NomeAluno id={l.al.id} nome={l.al.nome} /></td>{l.n.map((x, i) => <td key={i}>{x === null ? '—' : arred(x)}</td>)}
          <td>{l.semNota ? <small>—</small> : <b>{arred(l.total)}</b>}</td>
          <td>{l.completo && l.total < REGRAS.media ? <Rec v={rf[l.al.id]} set={(x) => setRf((o) => ({ ...o, [l.al.id]: x }))} auto={autoRf} /> : <small>—</small>}</td>
          {!propria && <td>{l.podeNoa ? <Rec v={noa[l.al.id]} set={(x) => setNoa((o) => ({ ...o, [l.al.id]: x }))} auto={autoNoa} /> : l.nReprov > 2 ? <small title="A NOA é só para quem ficou abaixo de 60 em até 2 disciplinas">{l.nReprov} disciplinas</small> : <small>—</small>}</td>}
          <td className={propria && l.completo ? (l.final < REGRAS.media ? 'st-devolvido' : 'st-aprovado') : ''}>{l.completo ? <b>{arred(l.final)}</b> : '—'}</td>
          <td>{l.fr === null || l.fr === undefined ? '—' : l.fr + '%'}</td>
          {!propria && <td className={l.sit.startsWith('Aprovado') ? 'st-aprovado' : l.sit.startsWith('Cursando') ? '' : 'st-devolvido'}>{l.sit}</td>}</tr>)}</tbody>
      </table></div>
      {algumaRf && <div className="cartao">
        <b>Recuperação final</b> <small>{propria ? '(opcional; vale 100 pontos)' : '(Regimento, arts. 144 a 146: após o ano letivo, em dias não letivos; vale 100 pontos; aprovado com 60)'}</small>
        <div className="linha">
          <label className="campo">Data<input type="date" value={info.data} onChange={(e) => { setInfo({ ...info, data: e.target.value }); autoRf.agendar() }} /></label>
          <label className="campo" style={{ flex: 1 }}>Conteúdos<input value={info.conteudos} onChange={(e) => { setInfo({ ...info, conteudos: e.target.value }); autoRf.agendar() }} onBlur={autoRf.agora} /></label>
        </div>
        <StatusSalvo estado={autoRf.estado} erro={autoRf.erro} /> {msg && <span className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</span>}
      </div>}
      {!propria && linhas.some((l) => l.podeNoa) && <div className="cartao">
        <b>NOA</b> <small>(depois do conselho de classe final, para quem ficou abaixo de 60 pontos no ano em até 2 disciplinas; vale 100 pontos; a nota maior substitui a anual, nunca diminui; aprovado com 60)</small>
        <div className="linha">
          <label className="campo">Data<input type="date" value={infoN.data} onChange={(e) => { setInfoN({ ...infoN, data: e.target.value }); autoNoa.agendar() }} /></label>
          <label className="campo" style={{ flex: 1 }}>Conteúdos<input value={infoN.conteudos} onChange={(e) => { setInfoN({ ...infoN, conteudos: e.target.value }); autoNoa.agendar() }} onBlur={autoNoa.agora} /></label>
        </div>
        <StatusSalvo estado={autoNoa.estado} erro={autoNoa.erro} />
      </div>}
      {propria && <p className="dica">Em vermelho, nota final abaixo de 60 pontos. O resultado oficial segue as regras da sua escola ou rede.</p>}
      {!propria && <p className="dica">Aprovação no componente: 60 pontos no ano e 75% de frequência (Regimento, art. 137). Quem não alcança 60 pontos faz a recuperação final, que vale 100 pontos e aprova com 60 (arts. 144 e 146). A coluna mostra a frequência neste componente; a situação usa a frequência sobre o total da carga horária (art. 137).</p>}
    </>
  )
}
