import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PainelPulso } from '../components/Pulso'
import { supabase } from '../lib/supabase'

// Administração › Planos: liga ou desliga os limites, marca o que cada plano (e as redes) acessa e define o plano de uma conta. Sem cobrança.
const NOMES = { gratis: 'Grátis', pago: 'Básico', premium: 'Premium' }
const PRECOS = { gratis: 'R$ 0', pago: 'R$ 9,70/mês', premium: 'R$ 19,70/mês' }
const PLANOS = Object.keys(NOMES)

export default function Planos() {
  const [d, setD] = useState(null)
  const [f, setF] = useState({ email: '', plano: 'pago', ate: '' })
  const [msg, setMsg] = useState('')
  async function carregar() {
    const [c, l, a] = await Promise.all([supabase.from('planos_config').select('*').single(), supabase.from('planos_limites').select('*'), supabase.from('assinaturas').select('perfil_id,plano,ate,perfis!perfil_id(nome,email)').order('criada_em')])
    setD({ ativo: !!c.data?.ativo, exclusao: !!c.data?.exclusao, limites: (l.data || []).sort((x, y) => (x.gratis === 0) - (y.gratis === 0) || (x.pago === 0) - (y.pago === 0) || x.nome.localeCompare(y.nome)), contas: a.data || [] })
  }
  useEffect(() => { carregar() }, [])
  async function alternar() {
    if (!window.confirm(d.ativo ? 'Desligar os limites? Todas as contas voltam a usar tudo.' : 'Ligar os limites agora? Eles passam a valer para TODAS as Contas Pessoais, e quem não tem plano definido fica no Grátis. Nada do que já existe é apagado.')) return
    const { error } = await supabase.rpc('ligar_limites', { p_ativo: !d.ativo }); setMsg(error ? 'Erro: ' + error.message : 'Salvo.'); carregar()
  }
  async function alternarExclusao() {
    if (!window.confirm(d.exclusao ? 'Desligar os avisos e a exclusão automática?' : 'Ligar os avisos e a exclusão automática? Quem pagou e deixou de pagar recebe e-mail 30 e 7 dias antes e, 60 dias após o fim do plano, o que passar do Grátis é APAGADO, sem recuperação.')) return
    const { error } = await supabase.rpc('ligar_exclusao', { p_ligar: !d.exclusao }); setMsg(error ? 'Erro: ' + error.message : 'Salvo.'); carregar()
  }
  const mudar = (recurso, campo, v) => setD({ ...d, limites: d.limites.map((x) => (x.recurso === recurso ? { ...x, [campo]: v, mudou: true } : x)) })
  async function salvarTabela() {
    for (const x of d.limites.filter((l) => l.mudou)) {
      const { error } = await supabase.rpc('salvar_limite', { p_recurso: x.recurso, p_gratis: x.gratis, p_pago: x.pago, p_premium: x.premium, p_rede: x.rede })
      if (error) return setMsg(`Erro em ${x.nome}: ${error.message}`)
    }
    setMsg('Tabela de planos salva.'); carregar()
  }
  async function definir(email, plano, ate) {
    const { data, error } = await supabase.rpc('definir_plano', { p_email: email, p_plano: plano, p_ate: ate || null })
    setMsg(error ? 'Erro: ' + error.message : `${data}: plano ${NOMES[plano]}.`); if (!error) { setF({ ...f, email: '' }); carregar() }
  }
  if (!d) return <p>Carregando...</p>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Planos e acessos</h2>
      </div>
      <div className="cartao">
        <p>Limites: <span className={'selo ' + (d.ativo ? 'ok' : '')}>{d.ativo ? 'Ligados' : 'Desligados'}</span> {d.ativo ? 'Cada conta segue o seu plano.' : 'Todas as contas usam tudo, sem limite.'}</p>
        <p className="dica">Combinado: ligar só depois do 1º trimestre. Não há cobrança nesta tela.</p>
        <button className={d.ativo ? 'link' : ''} onClick={alternar}>{d.ativo ? 'Desligar limites' : 'Ligar limites'}</button> <Link className="botao link" to="/termos">Ver os Termos de Uso</Link>
        <p>Exclusão após 60 dias sem pagamento: <span className={'selo ' + (d.exclusao ? 'ok' : '')}>{d.exclusao ? 'Ligada' : 'Desligada'}</span></p>
        <button className="link" onClick={alternarExclusao}>{d.exclusao ? 'Desligar avisos e exclusão' : 'Ligar avisos e exclusão'}</button>
      </div>
      {msg && <p className="aviso">{msg}</p>}
      <div className="rolagem"><table><thead><tr><th>Recurso</th>{PLANOS.map((p) => <th key={p}>{NOMES[p]}<br /><small>{PRECOS[p]}</small></th>)}<th>Redes</th></tr></thead>
        <tbody>{d.limites.map((x) => <tr key={x.recurso}><td>{x.nome}</td>
          {PLANOS.map((p) => <td key={p}>{x.quantidade
            ? <input type="number" min="0" className="campo-limite" placeholder="Sem limite" aria-label={`${x.nome}, ${NOMES[p]}`} value={x[p] ?? ''} onChange={(e) => mudar(x.recurso, p, e.target.value === '' ? null : Number(e.target.value))} />
            : <input type="checkbox" aria-label={`${x.nome}, ${NOMES[p]}`} checked={x[p] !== 0} onChange={(e) => mudar(x.recurso, p, e.target.checked ? null : 0)} />}</td>)}
          <td>{x.quantidade ? 'Sem limite' : <input type="checkbox" aria-label={`${x.nome}, redes`} checked={x.rede} onChange={(e) => mudar(x.recurso, 'rede', e.target.checked)} />}</td></tr>)}</tbody></table></div>
      <p className="dica">Marcado = incluído. Nas quantidades, deixe em branco para não ter limite.</p>
      <p><button disabled={!d.limites.some((l) => l.mudou)} onClick={salvarTabela}>Salvar tabela de planos</button></p>
      <form className="cartao" onSubmit={(e) => { e.preventDefault(); definir(f.email, f.plano, f.ate) }}>
        <h3>Definir o plano de uma conta</h3>
        <div className="linha">
          <label className="campo">E-mail da conta<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
          <label className="campo">Plano<select value={f.plano} onChange={(e) => setF({ ...f, plano: e.target.value })}>{Object.entries(NOMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="campo">Válido até (opcional)<input type="date" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></label>
        </div>
        <button>Salvar plano</button>
      </form>
      {d.contas.length > 0 && <table className="em-cartoes"><thead><tr><th>Conta</th><th>Plano</th><th>Válido até</th><th /></tr></thead>
        <tbody>{d.contas.map((x) => <tr key={x.perfil_id}><td>{x.perfis?.nome}<br /><small>{x.perfis?.email}</small></td><td>{NOMES[x.plano]}</td><td>{x.ate ? x.ate.split('-').reverse().join('/') : 'sem prazo'}</td><td><button className="link" onClick={() => definir(x.perfis?.email, 'gratis')}>Voltar ao Grátis</button></td></tr>)}</tbody></table>}
      <PainelPulso />
    </section>
  )
}
