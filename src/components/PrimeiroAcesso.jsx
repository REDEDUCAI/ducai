import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Roteiro de primeiro acesso (pedagogo ou professor): aparece até a pessoa clicar em "Entendi"
export default function PrimeiroAcesso({ perfil }) {
  const prof = perfil.papel === 'professor'
  const chave = `ducai-roteiro-${prof ? 'professor' : 'pedagogo'}-${perfil.id}`
  const [oculto, setOculto] = useState(localStorage.getItem(chave) === '1')
  const [lista, setLista] = useState(null)
  useEffect(() => {
    if (oculto) return
    if (prof) supabase.from('vinculos').select('turmas!inner(nome,dono_id),componentes(nome)').eq('professor_id', perfil.id).is('turmas.dono_id', null)
      .then(({ data }) => {
        const por = {}
        ;(data || []).forEach((v) => { (por[v.turmas.nome] ||= []).push(v.componentes?.nome) })
        setLista(Object.keys(por).sort().map((t) => `${t} (${por[t].sort().join(', ')})`))
      })
    else supabase.from('turmas').select('nome').eq('pedagogo_id', perfil.id).is('dono_id', null).order('nome').then(({ data }) => setLista((data || []).map((t) => t.nome)))
  }, [oculto])
  if (oculto) return null
  const fechar = () => { localStorage.setItem(chave, '1'); setOculto(true) }
  const turmas = lista === null ? 'Verificando...' : lista.length ? (prof ? 'Você leciona em: ' : 'Você supervisiona: ') + lista.join('; ') + '.' : null
  const semTurma = <span style={{ color: '#8e2a1f' }}>{prof ? 'Nenhuma turma ainda. Peça à secretaria escolar ou ao pedagogo para vincular você às suas turmas.' : 'Nenhuma turma ainda. Peça à secretaria escolar para indicar você como supervisor em Escola › Turmas.'}</span>
  return (
    <div className="cartao" style={{ marginTop: '1rem', borderLeft: '6px solid #12306b' }}>
      <h3 style={{ marginTop: 0 }}>👋 Primeiros passos {prof ? 'do professor' : 'do pedagogo'}</h3>
      {prof ? (
        <ol style={{ lineHeight: 1.7, paddingLeft: '1.2rem' }}>
          <li><b>Confira suas turmas e disciplinas.</b> {turmas || semTurma}</li>
          <li><b>Faça o plano trimestral</b> de cada disciplina e envie ao pedagogo. <Link className="botao" to="/plano-trimestral">Abrir Plano trimestral</Link></li>
          <li><b>Monte o plano semanal</b> com a previsão de cada aula. <Link className="botao" to="/plano-semanal">Abrir Plano semanal</Link></li>
          <li><b>No dia a dia, faça a chamada e registre os conteúdos.</b> <Link className="botao" to="/frequencia">Abrir Frequência</Link></li>
        </ol>
      ) : (
        <ol style={{ lineHeight: 1.7, paddingLeft: '1.2rem' }}>
          <li><b>Confira as turmas em que você é o pedagogo supervisor.</b> {turmas || semTurma}</li>
          <li><b>Confira os professores vinculados</b> a cada disciplina dessas turmas. <Link className="botao" to="/turmas">Abrir Turmas</Link></li>
          <li><b>Acompanhe os planos enviados</b> pelos professores para aprovar ou devolver com observação. <Link className="botao" to="/para-aprovar">Abrir Planos para aprovar</Link></li>
        </ol>
      )}
      <button onClick={fechar}>Entendi</button>
    </div>
  )
}
