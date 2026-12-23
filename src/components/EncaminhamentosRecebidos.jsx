import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import NomeAluno from './NomeAluno'
import { TIPOS_ENCAMINHAMENTO } from '../lib/encaminhar'

// Quadro do Início: encaminhamentos de professores aguardando atendimento (pedagogo e coordenador de turno; pedido do usuário, 21/12/2026)
const dh = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

export default function EncaminhamentosRecebidos({ perfil }) {
  const [lista, setLista] = useState(null)
  useEffect(() => {
    supabase.from('encaminhamentos').select('id,aluno_id,tipo,criado_em,destino,professor_id,alunos(nome),turmas(nome),prof:perfis!professor_id(nome)').is('devolutiva', null).order('criado_em').limit(100)
      .then(({ data }) => setLista((data || []).filter((x) => x.professor_id !== perfil.id && (perfil.papel === 'admin' || (perfil.papel === 'pedagogo' && (x.destino || 'pedagogo') === 'pedagogo') || (perfil.coordenacao && x.destino === 'coordenacao')))))
  }, [perfil.id])
  if (!lista) return null
  return (
    <div className="cartao enc-resumo">
      <div className="linha entre enc-cab"><h3>📨 Encaminhamentos recebidos ({lista.length})</h3><Link className="botao" to="/encaminhamentos">Atender</Link></div>
      <div className="tabela-rolagem"><table className="tab-grade em-cartoes"><thead><tr><th>Aluno</th><th>Data e hora</th><th>Professor que encaminhou</th><th>Motivo</th></tr></thead>
        <tbody>{lista.map((x) => <tr key={x.id}><td><NomeAluno id={x.aluno_id} nome={x.alunos?.nome} /> <small className="dica">· {x.turmas?.nome}</small></td><td>{dh(x.criado_em)}</td><td>{x.prof?.nome || '—'}</td><td>{TIPOS_ENCAMINHAMENTO[x.tipo]}</td></tr>)}
          {!lista.length && <tr><td colSpan={4} className="dica">Nenhum aluno encaminhado aguardando atendimento.</td></tr>}</tbody></table></div>
    </div>
  )
}
