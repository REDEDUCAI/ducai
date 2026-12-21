import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Roteiro de primeiro acesso do pedagogo: aparece até ele clicar em "Entendi"
export default function PrimeiroAcesso({ perfil }) {
  const chave = 'ducai-roteiro-pedagogo-' + perfil.id
  const [oculto, setOculto] = useState(localStorage.getItem(chave) === '1')
  const [sup, setSup] = useState(null)
  useEffect(() => {
    if (!oculto) supabase.from('turmas').select('nome').eq('pedagogo_id', perfil.id).is('dono_id', null).order('nome').then(({ data }) => setSup(data || []))
  }, [oculto])
  if (oculto) return null
  const fechar = () => { localStorage.setItem(chave, '1'); setOculto(true) }
  return (
    <div className="cartao" style={{ marginTop: '1rem', borderLeft: '6px solid #12306b' }}>
      <h3 style={{ marginTop: 0 }}>👋 Primeiros passos do pedagogo</h3>
      <ol style={{ lineHeight: 1.7, paddingLeft: '1.2rem' }}>
        <li>
          <b>Confira as turmas em que você é o pedagogo supervisor.</b>{' '}
          {sup === null ? 'Verificando...' : sup.length
            ? <>Você supervisiona: {sup.map((t) => t.nome).join(', ')}.</>
            : <span style={{ color: '#8e2a1f' }}>Nenhuma turma ainda. Peça à secretaria escolar para indicar você como supervisor em Escola › Turmas.</span>}
        </li>
        <li><b>Confira os professores vinculados</b> a cada disciplina dessas turmas. <Link to="/turmas">Abrir Turmas</Link></li>
        <li><b>Acompanhe os planos enviados</b> pelos professores para aprovar ou devolver com observação. <Link to="/para-aprovar">Abrir Planos para aprovar</Link></li>
      </ol>
      <button onClick={fechar}>Entendi</button>
    </div>
  )
}
