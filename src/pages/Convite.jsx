import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import UfCidade from '../components/UfCidade'
import { CONDICOES } from '../components/Programa'

// Página pública dos programas: vagas, busca de convite (Passe) por cidade e inscrição de Tester
const numero = (n) => Number(n).toLocaleString('pt-BR')

export default function Convite({ logado }) {
  const [programas, setProgramas] = useState([])
  const [busca, setBusca] = useState({ uf: 'ES', cidade: '' })
  const [achados, setAchados] = useState(null)
  const [f, setF] = useState({ nome: '', email: '', uf: 'ES', cidade: '', aceite: false })
  const [msg, setMsg] = useState('')
  useEffect(() => { supabase.rpc('vagas_programas').then(({ data }) => setProgramas(data || [])) }, [])
  const tester = programas.find((p) => p.codigo === 'tester')
  async function buscar(e) {
    e.preventDefault()
    const { data, error } = await supabase.rpc('buscar_convites', { p_uf: busca.uf, p_municipio: busca.cidade })
    setAchados(error ? [] : data || [])
  }
  async function inscrever(e) {
    e.preventDefault(); setMsg('')
    const { error } = await supabase.rpc('inscrever_tester', { p_nome: f.nome, p_email: f.email, p_uf: f.uf, p_municipio: f.cidade, p_aceite: f.aceite })
    setMsg(error ? error.message : 'Inscrição recebida. Se houver vaga, você receberá o convite por e-mail.')
    if (!error) setF({ ...f, nome: '', email: '', aceite: false })
  }
  return (
    <div className="lp2">
      <header className="lp2-topo">
        <Link to="/" title="Página inicial"><img src="/logo-horizontal.jpg" alt="DUCAI" className="lp2-logo" /></Link>
        <div style={{ marginLeft: 'auto' }}><Link to={logado ? '/areadetrabalho' : '/entrar'} className="lp2-btn contorno">{logado ? 'Voltar à plataforma' : 'Entrar'}</Link></div>
      </header>
      <section className="lp2-secao">
        <h2>Programas por convite</h2>
        <p className="fc-intro lp2-sub">Para professores(as) com Conta Pessoal. A entrada é feita com um Passe.</p>
        <div className="lp2-perfis lp2-precos">
          {programas.map((p) => <div key={p.codigo} className="lp2-perfil">
            <h3>{p.nome}</h3>
            <p className="preco"><b>{numero(p.restantes)}</b> de {numero(p.vagas)} vagas</p>
            <p><b>{p.aberto ? 'Aberto' : 'Em breve'}</b></p>
            <p>{CONDICOES[p.codigo]}</p>
          </div>)}
        </div>
        <div className="convite-caixas">
          <form className="cartao" onSubmit={buscar}>
            <h3>Procurar convite na minha cidade</h3>
            <p className="dica">Aparecem os Testers que pediram para ser encontrados e ainda têm Passe.</p>
            <UfCidade uf={busca.uf} cidade={busca.cidade} onChange={(uf, cidade) => { setBusca({ uf, cidade }); setAchados(null) }} />
            <button disabled={!busca.cidade}>Procurar</button>
            {achados && (achados.length ? <ul>{achados.map((a, i) => <li key={i}><b>{a.nome}</b>: {a.contato}</li>)}</ul> : <p role="status">Ainda não há convites disponíveis nesta cidade.</p>)}
          </form>
          {tester?.inscricoes && <form className="cartao" onSubmit={inscrever}>
            <h3>Quero ser Tester</h3>
            <label className="campo">Nome completo<input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required minLength={3} maxLength={120} /></label>
            <label className="campo">E-mail<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required maxLength={160} /></label>
            <UfCidade uf={f.uf} cidade={f.cidade} onChange={(uf, cidade) => setF({ ...f, uf, cidade })} />
            <label className="convite-aceite"><input type="checkbox" checked={f.aceite} onChange={(e) => setF({ ...f, aceite: e.target.checked })} required />
              <span>Concordo que a DUCAI guarde estes dados para tratar do convite, conforme a <Link to="/privacidade">Política de Privacidade</Link>.</span></label>
            <button disabled={!f.cidade || !f.aceite}>Enviar inscrição</button>
            {msg && <p className="aviso" role="status">{msg}</p>}
          </form>}
        </div>
      </section>
    </div>
  )
}
