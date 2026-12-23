import { useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { usePendencias } from '../lib/pendencias'
import { carregarBncc } from '../lib/bncc'

const quando = (d) => d && new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')
const FUNCAO = { professor: 'Professor(a)', pedagogo: 'Pedagogo(a)' }

// Observações prontas: um clique acrescenta o texto, que pode ser ajustado antes de enviar
const PRONTAS = ['Plano claro e alinhado ao currículo.', 'Indique as habilidades do Currículo do ES.', 'Detalhe a metodologia e os recursos.', 'Revise a distribuição dos pontos das avaliações.', 'Inclua adaptações para os estudantes do PEI.']
function Prontas({ valor, mudar }) {
  return <div className="obs-prontas">{PRONTAS.map((t) => <button key={t} type="button" onClick={() => mudar(valor?.includes(t) ? valor : [valor, t].filter(Boolean).join(' '))}>{t}</button>)}</div>
}

const CAMPOS = [['objetivo', 'Objetivo'], ['estrategia', 'Estratégia'], ['atividade', 'Atividade'], ['recursos', 'Recursos'], ['verificacao', 'Como verificar novamente']]
// Plano de recomposição enviado: o pedagogo lê aqui mesmo, aprova ou devolve
function Recomposicao({ r, setMsg, recarregar }) {
  const [obs, setObs] = useState('')
  const [habs, setHabs] = useState(null)
  const codigos = r.habilidades?.length ? r.habilidades : [r.habilidade]
  const abrir = async (e) => { if (!e.target.open || habs) return; const cur = await carregarBncc(r.componentes?.codigo); setHabs(codigos.map((c) => ({ c, t: cur.find((h) => h.c === c)?.t || '' }))) }
  async function decidir(envio) {
    if (envio === 'devolvido' && !obs.trim()) return setMsg('Escreva a observação antes de devolver.')
    const { error } = await supabase.from('intervencoes').update({ envio, obs_pedagogo: obs.trim() || null }).eq('id', r.id)
    setMsg(error ? 'Erro: ' + error.message : envio === 'aprovado' ? 'Plano de recomposição aprovado.' : 'Plano de recomposição devolvido com a observação.'); recarregar()
  }
  return (
    <div className="pend pend-env">
      <span>📨 <b>Plano de recomposição</b> · {r.componentes?.nome} · {r.turmas?.nome} · {r.perfis?.nome} · enviado {quando(r.enviado_em)}<br /><small className="dica">{r.titulo} · {r.alunos?.length ? `${r.alunos.length} aluno(s)` : 'turma toda'}</small></span>
      <details className="pend-plano" onToggle={abrir}><summary>Ler o plano</summary>
        <div className="tabela-rolagem"><table className="apr-cob em-cartoes"><thead><tr><th>Código</th><th>Descrição da habilidade</th></tr></thead>
          <tbody>{(habs || codigos.map((c) => ({ c, t: '' }))).map((h) => <tr key={h.c}><td><b>{h.c}</b></td><td>{h.t || '—'}</td></tr>)}</tbody></table></div>
        {CAMPOS.map(([k, nome]) => <p key={k}><b>{nome}:</b> {r[k] || '—'}</p>)}
      </details>
      <input placeholder="Observação ao professor" title="Obrigatória para devolver o plano" value={obs} onChange={(e) => setObs(e.target.value)} />
      <button onClick={() => decidir('aprovado')}>✓ Aprovar</button>
      <button className="devolver" onClick={() => decidir('devolvido')}>↩ Devolver</button>
      <Prontas valor={obs} mudar={setObs} />
    </div>
  )
}

// Pendências com ações diretas: autorizar cadastro, aprovar ou devolver plano
export default function ListaPendencias({ so }) {
  const { cadastros, paraAprovar, devolvidos, recomposicoes, recarregar } = usePendencias()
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

  const recomp = recomposicoes.filter((r) => (r.envio === 'enviado' ? !so || so === 'planos' : !so))
  const nada = !cadastros.length && !paraAprovar.length && !devolvidos.length && !recomp.length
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
          <Prontas valor={obs[p.id]} mudar={(v) => setObs({ ...obs, [p.id]: v })} />
        </div>
      ))}
      {recomp.map((r) => (r.envio === 'enviado'
        ? <Recomposicao key={r.id} r={r} setMsg={setMsg} recarregar={recarregar} />
        : <div key={r.id} className="pend pend-dev"><span>↩ Seu plano de recomposição de <b>{r.componentes?.nome}</b> · {r.turmas?.nome} foi devolvido: {r.obs_pedagogo}</span><Link to={`/aprendizagem?turma=${r.turma_id}&comp=${r.componente_id}`}>Ajustar</Link></div>))}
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
