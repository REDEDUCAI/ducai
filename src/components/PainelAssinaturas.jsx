import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// Retaguarda › Assinaturas: vencimentos, pagamentos e redes. Só contas e números.
const NOMES = { pago: 'Básico', premium: 'Premium' }
const MEIOS = { pix: 'Pix', cartao: 'Cartão' }
const dia = (v) => (v ? new Date(v.length === 10 ? v + 'T12:00' : v).toLocaleDateString('pt-BR') : '—')
const reais = (v) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
// Soma meses a partir do vencimento (ou de hoje, se já venceu), sem pular mês (31/01 + 1 = 28/02)
export function prorrogada(ate, meses, hoje = iso(new Date())) {
  const [a, m, d] = (ate && ate > hoje ? ate : hoje).split('-').map(Number)
  return iso(new Date(a, m - 1 + meses, Math.min(d, new Date(a, m + meses, 0).getDate())))
}

export default function PainelAssinaturas() {
  const [d, setD] = useState(null)
  // O Painel abre a lista já filtrada: /planos?filtro=vencendo
  const [filtro, setFiltro] = useState(() => { const q = new URLSearchParams(location.search).get('filtro'); return ['ativas', 'vencendo', 'vencidas'].includes(q) ? q : 'todas' })
  const [msg, setMsg] = useState('')
  async function carregar() {
    const { data, error } = await supabase.rpc('assinaturas_painel')
    if (error) return setMsg('Erro: ' + error.message)
    setD(data)
  }
  useEffect(() => { carregar() }, [])
  async function prorrogar(c, meses) {
    const ate = prorrogada(c.ate, meses)
    if (!window.confirm(`Prorrogar o plano ${NOMES[c.plano]} de ${c.nome || c.email} até ${dia(ate)}?`)) return
    const { error } = await supabase.rpc('definir_plano', { p_email: c.email, p_plano: c.plano, p_ate: ate })
    setMsg(error ? 'Erro: ' + error.message : 'Plano prorrogado.'); carregar()
  }
  async function cancelar(c) {
    if (!window.confirm(`Cancelar o plano de ${c.nome || c.email}?${c.meio === 'cartao' ? ' A cobrança no cartão é encerrada.' : ''} A conta volta ao Grátis agora.`)) return
    // Primeiro a cobrança: se ela não for cancelada, o plano não muda
    if (c.meio === 'cartao') {
      const { data, error } = await supabase.functions.invoke('pagamentos', { body: { acao: 'cancelar_conta', perfil: c.id } })
      if (error || data?.erro || data?.falhas) return setMsg('Não foi possível cancelar a cobrança no cartão. O plano não foi alterado.')
    }
    const { error } = await supabase.rpc('definir_plano', { p_email: c.email, p_plano: 'gratis', p_ate: null })
    setMsg(error ? 'Erro: ' + error.message : 'Plano cancelado.'); carregar()
  }
  async function marcar(p) {
    if (!window.confirm(p.teste ? 'Voltar a contar este pagamento na receita?' : 'Marcar como teste ou estornado? Sai da receita. O dinheiro e o plano não mudam.')) return
    const { error } = await supabase.rpc('marcar_pagamento', { p_pedido: p.pedido, p_teste: !p.teste })
    setMsg(error ? 'Erro: ' + error.message : 'Pagamento atualizado.'); carregar()
  }
  if (!d) return <p>{msg || 'Carregando...'}</p>
  const hoje = iso(new Date()), limite = iso(new Date(Date.now() + 30 * 864e5))
  const GRUPOS = {
    todas: ['com plano', () => true],
    ativas: ['ativas', (c) => !c.ate || c.ate >= hoje],
    vencendo: ['vencem em 30 dias', (c) => c.ate && c.ate >= hoje && c.ate <= limite],
    vencidas: ['vencidas', (c) => c.ate && c.ate < hoje],
  }
  const vistas = d.contas.filter(GRUPOS[filtro][1])
  return (
    <>
      <div className="retaguarda-cartoes">
        {Object.entries(GRUPOS).map(([k, [texto, teste]]) => <button key={k} type="button" className={'pe-card ' + (k === 'vencidas' && d.contas.some(teste) ? 'alerta' : 'ok') + (filtro === k ? ' marcado' : '')} onClick={() => setFiltro(k)}><b>{d.contas.filter(teste).length}</b><span>{texto}</span></button>)}
        <div className="pe-card ok"><b>{reais(d.recebido_mes)}</b><span>recebido neste mês</span></div>
      </div>
      {msg && <p className="aviso">{msg}</p>}
      <h3>Conta Pessoal</h3>
      {vistas.length ? <table className="em-cartoes"><thead><tr><th>Conta</th><th>Plano</th><th>Válido até</th><th>Forma</th><th>Ações</th></tr></thead>
        <tbody>{vistas.map((c) => <tr key={c.id}><td><Link to={'/usuarios/' + c.id}>{c.nome || c.email}</Link><br /><small>{c.email}</small></td><td>{NOMES[c.plano]}</td>
          <td>{c.ate ? dia(c.ate) : 'sem data'} {c.ate && c.ate < hoje && <span className="selo alerta">vencido</span>}</td><td>{MEIOS[c.meio] || 'liberado'}</td>
          <td><div className="linha">{c.ate && <><button type="button" className="link" onClick={() => prorrogar(c, 1)}>+1 mês</button><button type="button" className="link" onClick={() => prorrogar(c, 12)}>+1 ano</button></>}
            <button type="button" className="link" onClick={() => cancelar(c)}>Cancelar</button></div></td></tr>)}</tbody></table>
        : <p className="dica">Nenhuma conta neste grupo.</p>}
      <h3>Pagamentos confirmados</h3>
      {d.pagamentos.length ? <table className="em-cartoes"><thead><tr><th>Pago em</th><th>Conta</th><th>Plano</th><th>Forma</th><th>Valor</th><th>Libera até</th><th>Receita</th></tr></thead>
        <tbody>{d.pagamentos.map((p, i) => <tr key={i}><td>{dia(p.em)}</td><td><Link to={'/usuarios/' + p.id}>{p.nome || p.email}</Link></td><td>{NOMES[p.plano]}</td><td>{MEIOS[p.meio]}</td><td>{reais(p.valor)}</td><td>{dia(p.ate)}</td><td>{p.teste && <span className="selo">teste ou estornado</span>} <button type="button" className="link" onClick={() => marcar(p)}>{p.teste ? 'Contar' : 'Não contar'}</button></td></tr>)}</tbody></table>
        : <p className="dica">Nenhum pagamento registrado.</p>}
      <h3>Redes</h3>
      <table className="em-cartoes"><thead><tr><th>Rede</th><th>Escolas ativas</th><th>Contas vinculadas</th></tr></thead>
        <tbody>{d.redes.map((r) => <tr key={r.nome}><td>{r.nome}</td><td>{r.escolas}</td><td>{r.contas}</td></tr>)}</tbody></table>
      <p className="dica">As redes não têm cobrança na plataforma.</p>
    </>
  )
}
