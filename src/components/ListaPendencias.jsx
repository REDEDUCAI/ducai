import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { usePendencias } from '../lib/pendencias'

const quando = (d) => d && new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')
const FUNCAO = { professor: 'Professor(a)', pedagogo: 'Pedagogo(a)' }

// Pendências com ações diretas: autorizar cadastro, aprovar ou devolver plano
export default function ListaPendencias({ so }) {
  const { cadastros, paraAprovar, devolvidos, recarregar } = usePendencias()
  const [obs, setObs] = useState({})
  const [msg, setMsg] = useState('')

  async function autorizar(u) {
    const { error } = await supabase.rpc('definir_perfil', { usuario: u.id, novo_papel: u.funcao_solicitada, escola: u.escola_solicitada })
    setMsg(error ? 'Erro: ' + error.message : `${u.nome || u.email} autorizado(a).`); recarregar()
  }
  async function decidir(p, aprovar) {
    const o = obs[p.id]?.trim()
    if (!aprovar && !o) return setMsg('Escreva as observações de ajuste antes de devolver.')
    const agora = new Date().toISOString()
    const campos = aprovar ? { status: 'aprovado', aprovado_em: agora, observacao_pedagogo: o || p.observacao_pedagogo } : { status: 'devolvido', devolvido_em: agora, observacao_pedagogo: o }
    const { data: u } = await supabase.auth.getUser()
    if (aprovar) campos.aprovado_por = u.user.id
    const { error } = await supabase.from('planos_trimestrais').update(campos).eq('id', p.id)
    setMsg(error ? 'Erro: ' + error.message : aprovar ? 'Plano aprovado.' : 'Plano devolvido com as observações.'); recarregar()
  }

  const nada = !cadastros.length && !paraAprovar.length && !devolvidos.length
  return (
    <div className="pendencias">
      {nada && <p className="dica">Nenhuma pendência. ✓</p>}
      {(!so || so === 'cadastros') && cadastros.map((u) => (
        <div key={u.id} className="pend pend-cad">
          <span>👤 <b>{u.nome || u.email}</b> pediu acesso como {FUNCAO[u.funcao_solicitada] || '—'}</span>
          <button disabled={!u.funcao_solicitada || (!u.escola_solicitada && u.modo_trabalho !== 'autonomo')} onClick={() => autorizar(u)}>Autorizar</button>
          <Link to="/usuarios" className="dica">ver em Usuários</Link>
        </div>
      ))}
      {(!so || so === 'planos') && paraAprovar.map((p) => (
        <div key={p.id} className="pend pend-env">
          <span>📨 <b>{p.componentes?.nome}</b> · {p.turmas?.nome}{p.turmas_ids?.length > 1 ? ` e mais ${p.turmas_ids.length - 1}` : ''} · {p.trimestre}º tri · {p.perfis?.nome} · enviado {quando(p.enviado_em)}<br /><small className="dica">{p.habilidades?.length || 0} {p.habilidades?.length === 1 ? 'habilidade' : 'habilidades'} · {(p.avaliacoes || []).filter((a) => a.tipo).length} avaliações ({(p.avaliacoes || []).filter((a) => a.tipo).reduce((t, a) => t + Number(a.pontos || 0), 0)} pontos)</small></span>
          <a href={`/plano-de-ensino/${p.id}`} target="_blank" rel="noreferrer">Ler o plano</a>
          <input placeholder="Observação ao professor" title="Obrigatória para devolver o plano" value={obs[p.id] || ''} onChange={(e) => setObs({ ...obs, [p.id]: e.target.value })} />
          <button onClick={() => decidir(p, true)}>✓ Aprovar</button>
          <button className="devolver" onClick={() => decidir(p, false)}>↩ Devolver</button>
        </div>
      ))}
      {!so && devolvidos.map((p) => (
        <div key={p.id} className="pend pend-dev">
          <span>↩ Seu plano de <b>{p.componentes?.nome}</b> · {p.turmas?.nome} · {p.trimestre}º tri foi devolvido em {quando(p.devolvido_em)}: {p.observacao_pedagogo}</span>
          <Link to="/plano-trimestral">Ajustar</Link>
        </div>
      ))}
      {msg && <p className="aviso">{msg}</p>}
    </div>
  )
}
