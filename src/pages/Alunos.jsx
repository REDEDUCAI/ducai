import { situacaoAluno, matriculaTardia } from '../lib/diario'
import { useEffect, useState } from 'react'
import NomeAluno from '../components/NomeAluno'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { modoDe } from '../lib/modo'

// Todos os alunos das turmas que o usuário pode ver
export default function Alunos() {
  const { perfil } = useSessao()
  const rede = modoDe(perfil) !== 'autonomo'
  const [lista, setLista] = useState(null)
  const [busca, setBusca] = useState('')
  const [turma, setTurma] = useState('')
  useEffect(() => {
    // Na rede, só as turmas da rede: as da Conta Pessoal (com dono) ficam de fora
    let q = supabase.from('alunos').select(`id,nome,numero,ativo,situacao,situacao_em,matriculado_em,entrada_como,entrada_em,turma_id,turmas!alunos_turma_id_fkey${rede ? '!inner' : ''}(nome,dono_id)`)
    if (rede) q = q.is('turmas.dono_id', null)
    q.order('nome').then(({ data }) => setLista(data || []))
  }, [])
  if (!lista) return <p>Carregando...</p>
  const turmas = [...new Map(lista.map((a) => [a.turma_id, a.turmas?.nome])).entries()].sort((a, b) => (a[1] || '').localeCompare(b[1] || ''))
  const b = busca.trim().toLowerCase()
  const vis = lista.filter((a) => (!turma || a.turma_id === turma) && (!b || a.nome.toLowerCase().includes(b)))
  return (
    <section>
      <div className="topo-pagina">
        <h2>Alunos ({vis.length})</h2>
        <div className="linha">
          <input placeholder="Buscar aluno pelo nome" value={busca} onChange={(e) => setBusca(e.target.value)} />
          <select value={turma} onChange={(e) => setTurma(e.target.value)}><option value="">Todas as turmas</option>{turmas.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>
        </div>
        <p className="dica">Para incluir ou importar alunos, abra a turma em Escola › Turmas.</p>
      </div>
      <div className="rolagem">
        <table>
          <thead><tr><th>Nº</th><th>Aluno</th><th>Turma</th><th>Situação</th></tr></thead>
          <tbody>{vis.map((a) => <tr key={a.id} className={a.situacao ? 'saiu' : ''}><td>{a.numero}</td><td><NomeAluno id={a.id} nome={a.nome} /></td><td><Link to={`/turmas/${a.turma_id}`}>{a.turmas?.nome}</Link></td><td>{situacaoAluno(a)}{matriculaTardia(a) && !a.situacao && <small> · {matriculaTardia(a)}</small>}</td></tr>)}</tbody>
        </table>
      </div>
      {!lista.length && <p>Nenhum aluno cadastrado ainda.</p>}
    </section>
  )
}
