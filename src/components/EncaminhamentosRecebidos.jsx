import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import NomeAluno from './NomeAluno'

// Quadro do Início: encaminhamentos de professores aguardando atendimento (pedagogo e coordenador de turno; pedido do usuário, 21/12/2026)
const dh = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function EncaminhamentosRecebidos({ perfil }) {
  const [lista, setLista] = useState(null)
  useEffect(() => {
    supabase.from('encaminhamentos').select('id,aluno_id,motivo,criado_em,destino,professor_id,alunos(nome),turmas(nome),prof:perfis!professor_id(nome)').is('devolutiva', null).order('criado_em').limit(100)
      .then(({ data }) => setLista((data || []).filter((x) => x.professor_id !== perfil.id && (perfil.papel === 'admin' || (perfil.papel === 'pedagogo' && (x.destino || 'pedagogo') === 'pedagogo') || (perfil.coordenacao && x.destino === 'coordenacao')))))
  }, [perfil.id])
  if (!lista) return null
  return (
    <div className="cartao">
      <div className="linha entre"><h3>📨 Encaminhamentos recebidos ({lista.length})</h3><Link className="botao" to="/encaminhamentos">Atender</Link></div>
      {!lista.length ? <p className="dica">Nenhum aluno encaminhado aguardando atendimento.</p>
        : <div className="tabela-rolagem"><table className="tab-grade tab-registros em-cartoes"><thead><tr><th>Aluno</th><th>Turma</th><th>Para</th><th>Motivo</th><th>Encaminhado por</th><th>Encaminhado em</th></tr></thead>
          <tbody>{lista.map((x) => <tr key={x.id}><td><NomeAluno id={x.aluno_id} nome={x.alunos?.nome} /></td><td>{x.turmas?.nome}</td><td>{x.destino === 'coordenacao' ? 'Coordenação' : 'Pedagogo'}</td><td>{x.motivo}</td><td>{x.prof?.nome || '—'}</td><td>{dh(x.criado_em)}</td></tr>)}</tbody></table></div>}
    </div>
  )
}
