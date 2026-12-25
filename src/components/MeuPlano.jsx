import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

const NOMES = { pago: 'Básico', premium: 'Premium' }
const dia = (d) => d.split('-').reverse().join('/')

// Plano da Conta Pessoal: validade, cancelamento da renovação no cartão e cópia dos próprios dados.
export default function MeuPlano({ sempre }) {
  const { perfil } = useSessao()
  const [d, setD] = useState({})
  const [msg, setMsg] = useState('')
  const [indo, setIndo] = useState(false)
  useEffect(() => {
    Promise.all([supabase.from('assinaturas').select('plano,ate').eq('perfil_id', perfil.id).maybeSingle(),
      supabase.from('pagamentos').select('id').eq('perfil_id', perfil.id).eq('meio', 'cartao').limit(1)])
      .then(([a, p]) => setD({ a: a.data, cartao: p.data?.length > 0 }))
  }, [perfil.id])
  async function cancelar() {
    if (!window.confirm('Cancelar a renovação automática no cartão? O plano continua até o fim do período já pago.')) return
    setIndo(true); setMsg('')
    const { data, error } = await supabase.functions.invoke('pagamentos', { body: { acao: 'cancelar' } })
    setIndo(false)
    if (error || data.falhas) setMsg('Não foi possível cancelar. Tente novamente ou fale com contato@ducai.com.br.')
    else setMsg(data.canceladas ? 'Renovação cancelada. Não haverá novas cobranças no cartão.' : 'Você não tem renovação ativa no cartão.')
  }
  async function baixar() {
    setIndo(true); setMsg('')
    const { data, error } = await supabase.rpc('meus_dados')
    setIndo(false)
    if (error) return setMsg('Erro: ' + error.message)
    const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const l = document.createElement('a'); l.href = u; l.download = 'meus-dados-ducai.json'; l.click()
    setTimeout(() => URL.revokeObjectURL(u), 1000)
  }
  const vigente = d.a && (!d.a.ate || d.a.ate >= new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }))
  // Quem já pagou continua vendo o cartão (e podendo cancelar), mesmo que mude de função
  if (!sempre && !d.cartao && !d.a) return null
  return (
    <div className="cartao">
      <h3>Meu plano</h3>
      <p><b>{vigente ? NOMES[d.a.plano] : 'Grátis'}</b>{vigente && d.a.ate && ` até ${dia(d.a.ate)}`} · <Link to="/precos">Ver planos</Link></p>
      <p className="dica">Baixar os dados gera um arquivo com as suas turmas, alunos, planos, notas, provas e materiais. Guarde-o em local seguro.</p>
      <div className="abas" style={{ marginTop: 12 }}>
        <button disabled={indo} onClick={baixar}>Baixar os meus dados</button>
        {d.cartao && <button className="link" disabled={indo} onClick={cancelar}>Cancelar renovação no cartão</button>}
      </div>
      {msg && <p className="aviso" role="status">{msg}</p>}
    </div>
  )
}
