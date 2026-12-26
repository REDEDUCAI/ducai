import { useEffect, useState } from 'react'
import { baixarImagemDoc } from '../lib/documentos'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { baixarFoto } from '../lib/foto'

const NOMES = { pago: 'Básico', premium: 'Premium' }
const PERIODOS = { mes: 'Mensal', tri: 'Trimestral', ano: 'Anual' }
const MEIOS = { pix: 'Pix', cartao: 'Cartão' }
const BANDEIRAS = { visa: 'Visa', master: 'Mastercard', amex: 'American Express', elo: 'Elo', hipercard: 'Hipercard' }
const OUTROS = { gratis: ['Assinar o Básico', 'Assinar o Premium'], pago: ['Subir para o Premium'], premium: ['Passar para o Básico'] }
const dia = (d) => new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('pt-BR')
const reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

// Plano da Conta Pessoal: validade, forma de pagamento, troca de plano e de cartão, histórico e cópia dos dados.
// Número e código do cartão ficam só no Mercado Pago; aqui chegam apenas a bandeira e a próxima cobrança.
export default function MeuPlano({ sempre }) {
  const { perfil } = useSessao()
  const [d, setD] = useState({})
  const [cartao, setCartao] = useState(null)
  const [msg, setMsg] = useState('')
  const [indo, setIndo] = useState(false)
  const chamar = (acao) => supabase.functions.invoke('pagamentos', { body: { acao } })
  useEffect(() => {
    Promise.all([supabase.from('assinaturas').select('plano,ate').eq('perfil_id', perfil.id).maybeSingle(), supabase.rpc('meus_pagamentos')])
      .then(([a, h]) => {
        const hist = h.data || []
        setD({ a: a.data, hist })
        if (hist.some((x) => x.meio === 'cartao')) chamar('assinatura').then(({ data }) => setCartao(data?.cartao || null))
      })
  }, [perfil.id])
  const vigente = d.a && (!d.a.ate || d.a.ate >= new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }))
  async function voltarGratis() {
    if (!window.confirm(`Voltar ao Grátis? A cobrança automática é cancelada e o plano pago continua até ${d.a.ate ? dia(d.a.ate) : 'o fim do período'}. Nada é apagado na troca; vale a regra dos 60 dias dos Termos de Uso.`)) return
    setIndo(true); setMsg('')
    const { data, error } = await chamar('cancelar')
    setIndo(false)
    if (error || data.falhas) return setMsg('Não foi possível cancelar. Tente novamente ou fale com contato@ducai.com.br.')
    setCartao(null)
    setMsg(`Pronto. Não haverá novas cobranças${d.a.ate ? ` e a conta volta ao Grátis depois de ${dia(d.a.ate)}` : ''}.`)
  }
  async function trocarCartao() {
    setIndo(true); setMsg('')
    const { data, error } = await chamar('trocar_cartao')
    if (data?.endereco) return location.assign(data.endereco)
    setIndo(false)
    setMsg((await error?.context?.json?.().catch(() => null))?.erro || 'Não foi possível trocar o cartão agora. Tente novamente.')
  }
  async function baixar() {
    setIndo(true); setMsg('')
    const { data, error } = await supabase.rpc('meus_dados')
    setIndo(false)
    if (error) return setMsg('Erro: ' + error.message)
    const foto = await baixarFoto(perfil.id)
    for (const i of data.documento_imagens || []) i.dados = await baixarImagemDoc(i.arquivo)
    if (foto) data.foto_de_perfil = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(foto) })
    const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const l = document.createElement('a'); l.href = u; l.download = 'meus-dados-ducai.json'; l.click()
    setTimeout(() => URL.revokeObjectURL(u), 1000)
  }
  // Quem já pagou continua vendo o cartão (e podendo cancelar), mesmo que mude de função
  if (!sempre && !d.hist?.length && !d.a) return null
  const forma = cartao ? `Cartão${BANDEIRAS[cartao.bandeira] ? ' ' + BANDEIRAS[cartao.bandeira] : ''}, guardado no Mercado Pago${cartao.proxima ? ` · próxima cobrança em ${dia(cartao.proxima)}` : ''}`
    : d.hist?.[0]?.meio === 'pix' ? 'Pix, sem cobrança automática' : 'Nenhuma cobrança automática'
  return (
    <div className="cartao meu-plano">
      <h3>Meu plano</h3>
      <p><b>{vigente ? NOMES[d.a.plano] : 'Grátis'}</b>{vigente && d.a.ate && ` até ${dia(d.a.ate)}`} · <Link to="/precos">Ver planos</Link></p>

      <h4>Forma de pagamento</h4>
      <p>{forma}</p>
      {cartao && <div className="abas"><button className="link" disabled={indo} onClick={trocarCartao}>Trocar cartão</button></div>}
      {cartao && <p className="dica">O novo cartão é informado na página do Mercado Pago. A primeira cobrança nele só ocorre no fim do período já pago.</p>}

      <h4>Mudar de plano</h4>
      <div className="tres-botoes">
        {OUTROS[vigente ? d.a.plano : 'gratis'].map((r) => <Link key={r} to="/precos" className="botao">{r}</Link>)}
        {vigente && d.a.ate && <button className="link" disabled={indo} onClick={voltarGratis}>Voltar ao Grátis</button>}
      </div>
      {vigente && <p className="dica">Ao pagar o novo plano, a troca é na hora e os dias que sobraram do atual viram dias do novo, na proporção do preço: você não paga duas vezes. Nada do que você criou é apagado.</p>}
      {msg && <p className="aviso" role="status">{msg}</p>}

      {d.hist?.length > 0 && <>
        <h4>Pagamentos</h4>
        <div className="rolagem"><table><thead><tr><th>Data</th><th>Plano</th><th>Forma</th><th>Valor</th></tr></thead>
          <tbody>{d.hist.map((x) => <tr key={x.em}><td>{dia(x.em)}</td><td>{NOMES[x.plano]} · {PERIODOS[x.periodo]}</td><td>{MEIOS[x.meio]}</td><td>{reais(x.valor)}</td></tr>)}</tbody></table></div>
        <p className="dica">Desistência em até 7 dias da contratação, com devolução do valor: <a href="mailto:contato@ducai.com.br">contato@ducai.com.br</a>.</p>
      </>}

      <h4>Meus dados</h4>
      <p className="dica">Arquivo com as suas turmas, alunos, planos, notas, provas e materiais. Guarde-o em local seguro.</p>
      <div className="abas"><button className="link" disabled={indo} onClick={baixar}>Baixar os meus dados</button></div>
    </div>
  )
}
