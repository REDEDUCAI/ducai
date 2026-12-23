import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes } from '../lib/opcoes'
import { useAlunos, fmtData, hoje } from '../lib/diario'
import SemTurma from '../components/SemTurma'
import { SemAlunos } from '../components/DiarioAutonomo'

// Conta Pessoal › Turmas › Atividades e conquistas. Sem pontos e sem ranking: os alunos ficam na ordem da chamada.
const TIPOS = {
  atividade: { aba: '📝 Atividades', novo: 'Nova atividade', ex: 'Ex.: Lista de frações', marca: '✓', dica: 'Clique no quadrinho para marcar quem fez a atividade.', sug: ['Tarefa de casa', 'Atividade em sala', 'Trabalho em grupo', 'Pesquisa'] },
  conquista: { aba: '⭐ Conquistas', novo: 'Nova conquista', ex: 'Ex.: Leitor da semana', marca: '⭐', dica: 'Clique no quadrinho para dar a conquista ao aluno. Valorize também o esforço e a evolução, não só as melhores notas.', sug: ['Participação', 'Evolução', 'Pontualidade', 'Desafio concluído', 'Sequência de atividades', 'Bom desempenho'] },
}

export default function Atividades() {
  const { perfil } = useSessao()
  const { opcoes } = useOpcoes(perfil)
  const turmas = [...new Map((opcoes || []).map((o) => [o.turma.id, o.turma])).values()]
  const [turmaId, setTurmaId] = useState('')
  const [tipo, setTipo] = useState('atividade')
  const [lista, setLista] = useState([])
  const [nome, setNome] = useState('')
  const [msg, setMsg] = useState('')
  const alunos = useAlunos(turmaId)
  const turma = turmas.find((t) => t.id === turmaId), T = TIPOS[tipo], itens = lista.filter((x) => x.tipo === tipo)

  useEffect(() => { if (!turmaId && turmas.length) setTurmaId(turmas[0].id) }, [turmas.length])
  useEffect(() => { setLista([]); if (turmaId) supabase.from('turma_atividades').select('*').eq('turma_id', turmaId).order('data').order('criado_em').then(({ data }) => setLista(data || [])) }, [turmaId])

  async function criar(n) {
    if (!n.trim()) return
    const { data, error } = await supabase.from('turma_atividades').insert({ turma_id: turmaId, tipo, nome: n.trim(), data: hoje() }).select().single()
    if (error) return setMsg('Erro: ' + error.message)
    setLista([...lista, data]); setNome(''); setMsg('')
  }
  async function marcar(x, novos) {
    setLista((l) => l.map((y) => (y.id === x.id ? { ...y, alunos: novos } : y)))
    const { error } = await supabase.from('turma_atividades').update({ alunos: novos }).eq('id', x.id)
    if (error) { setLista((l) => l.map((y) => (y.id === x.id ? x : y))); setMsg('Não foi salvo: ' + error.message) } else setMsg('')
  }
  async function excluir(x) {
    if (!window.confirm(`Excluir "${x.nome}" com as marcações dos alunos?`)) return
    const { error } = await supabase.from('turma_atividades').delete().eq('id', x.id)
    if (error) return setMsg('Erro: ' + error.message)
    setLista(lista.filter((y) => y.id !== x.id))
  }

  if (!opcoes) return <p>Carregando...</p>
  if (!turmas.length) return <SemTurma />
  return (
    <section>
      <div className="topo-pagina">
        <h2>Atividades e conquistas</h2>
        <p className="dica">Só você vê. Não há pontos nem ranking: a lista segue a ordem da chamada.</p>
        <div className="linha">
          <label className="campo">Turma<select value={turmaId} onChange={(e) => setTurmaId(e.target.value)}>{turmas.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}</select></label>
          <div className="abas">{Object.entries(TIPOS).map(([k, v]) => <button key={k} className={k === tipo ? '' : 'link'} onClick={() => setTipo(k)}>{v.aba}</button>)}</div>
        </div>
      </div>
      {!alunos.length && turma ? <SemAlunos turma={turma} /> : <>
        <form className="linha nao-imprimir" onSubmit={(e) => { e.preventDefault(); criar(nome) }}>
          <input value={nome} maxLength={80} onChange={(e) => setNome(e.target.value)} placeholder={T.ex} aria-label={T.novo} />
          <button disabled={!nome.trim()}>+ {T.novo}</button>
        </form>
        <div className="linha at-sug nao-imprimir"><small className="dica">Sugestões:</small>{T.sug.filter((s) => !itens.some((x) => x.nome === s)).map((s) => <button key={s} type="button" className="link" onClick={() => criar(s)}>+ {s}</button>)}</div>
        {msg && <p className="aviso">{msg}</p>}
        {itens.length > 0 && <>
          <p className="dica nao-imprimir">{T.dica} Tudo é salvo na hora.</p>
          <div className="rolagem"><table className="at-grade">
            <thead><tr><th>Nº</th><th>Aluno</th>{itens.map((x) => <th key={x.id}>{x.nome}<small>{fmtData(x.data)} · {alunos.filter((a) => x.alunos.includes(a.id)).length} de {alunos.length}</small>
              <span className="nao-imprimir"><button className="link" onClick={() => marcar(x, alunos.every((a) => x.alunos.includes(a.id)) ? [] : alunos.map((a) => a.id))}>Todos</button> <button className="link" title="Excluir" aria-label={'Excluir ' + x.nome} onClick={() => excluir(x)}>🗑</button></span></th>)}</tr></thead>
            <tbody>{alunos.map((a) => <tr key={a.id}><td>{a.numero}</td><td className="nome">{a.nome}</td>{itens.map((x) => { const tem = x.alunos.includes(a.id); return (
              <td key={x.id}><button type="button" className={'at-cel' + (tem ? ' sim' : '')} aria-pressed={tem} aria-label={`${a.nome}: ${x.nome}`} onClick={() => marcar(x, tem ? x.alunos.filter((i) => i !== a.id) : [...x.alunos, a.id])}>{tem ? T.marca : ''}</button></td>) })}</tr>)}</tbody>
          </table></div>
          <button className="nao-imprimir" onClick={() => window.print()}>🖨 Imprimir</button>
        </>}
      </>}
    </section>
  )
}
