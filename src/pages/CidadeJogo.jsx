import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Jogo from '../components/cidade/Jogo'
import '../components/cidade/cidade.css'

const guardar = (k, v) => { try { if (v === null) sessionStorage.removeItem(k); else if (v !== undefined) sessionStorage.setItem(k, v); return sessionStorage.getItem(k) } catch { return null } }

// Tela pública do aluno (/cidade/<código>). "teste" abre o jogo sem gravar nada.
export default function CidadeJogo() {
  const codigo = useLocation().pathname.split('/')[2] || ''
  const nav = useNavigate()
  const teste = codigo === 'teste'
  const individual = location.hash.slice(1)
  const chave = 'ducai-cidade-' + codigo
  const [sessao, setSessao] = useState(undefined)
  const [aluno, setAluno] = useState(null)
  const [nome, setNome] = useState({ primeiro: '', ultimo: '' })
  const [msg, setMsg] = useState('')
  const [indo, setIndo] = useState(false)

  useEffect(() => {
    document.title = 'Cidade Cidadã · DUCAI'
    if (teste) return
    ;(async () => {
      const { data, error } = await supabase.rpc('cidade_sessao', { p_codigo: codigo })
      if (error) return setSessao(null)
      const token = individual || guardar(chave)
      if (token && data?.aberta) { const r = await supabase.rpc('cidade_salvar', { p_token: token }); if (r.data) setAluno(r.data); else guardar(chave, null) }
      setSessao(data)
    })()
  }, [codigo])
  const salvar = useCallback(async (p) => {
    const { data } = await supabase.rpc('cidade_salvar', { p_token: aluno?.token, p_missoes: p.missoes || {}, p_descobertas: p.descobertas || [], p_lixo: p.lixo || [] })
    return data
  }, [aluno?.token])

  async function entrar(e) {
    e.preventDefault(); setMsg(''); setIndo(true)
    const { data, error } = await supabase.rpc('cidade_entrar', { p_codigo: codigo, p_primeiro: nome.primeiro, p_ultimo: nome.ultimo })
    setIndo(false)
    if (error) return setMsg(error.message)
    guardar(chave, data.token); setAluno(data)
  }

  const n = Number(new URLSearchParams(useLocation().search).get('nivel')) || 1
  if (teste) return <Jogo nivel={n} aoSair={() => nav('/sala/cidade')} />
  if (aluno) return <Jogo nivel={aluno.nivel || sessao?.nivel || 1} inicial={aluno} salvar={salvar} aoSair={() => { guardar(chave, null); setAluno(null); if (individual) history.replaceState(null, '', location.pathname) }} />
  return (
    <main className="cc-entrada">
      <svg viewBox="0 0 400 100" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        {[[0, 45, '#d98a5f'], [34, 70, '#7d8fb3'], [68, 38, '#e3a857'], [102, 88, '#b4655a'], [136, 55, '#6f9d8c'], [170, 40, '#e7dfc9'], [204, 76, '#9a7aa0'], [238, 50, '#8fa86f'], [272, 92, '#6c7fa8'], [306, 44, '#d4766b'], [340, 66, '#c9a227'], [374, 52, '#7d8fb3']].map(([x, h, c]) => <g key={x}><rect x={x} y={100 - h} width="30" height={h} fill={c} />{Array.from({ length: Math.floor(h / 16) }, (_, i) => <path key={i} d={`M${x + 5} ${106 - h + i * 15}h7v8h-7zM${x + 18} ${106 - h + i * 15}h7v8h-7z`} fill="#eaf6ff" />)}</g>)}
      </svg>
      {sessao === undefined ? <div className="cc-cartao">Carregando...</div>
      : !sessao?.aberta ? <div className="cc-cartao"><h1>DUCAI Cidade Cidadã</h1><p>Esta sessão não está aberta. Peça um novo link ao professor.</p></div>
      : <form onSubmit={entrar}>
        <h1>DUCAI<br />Missão Cidadania</h1>
        <p>Explore. Escolha. Aprenda. Transforme sua cidade.</p>
        <p><b>{sessao.turma} · Nível {sessao.nivel || 1}</b></p>
        <input placeholder="Primeiro nome" aria-label="Primeiro nome" autoComplete="off" required value={nome.primeiro} onChange={(e) => setNome({ ...nome, primeiro: e.target.value })} />
        <input placeholder="Último nome" aria-label="Último nome" autoComplete="off" required value={nome.ultimo} onChange={(e) => setNome({ ...nome, ultimo: e.target.value })} />
        <button disabled={indo}>{indo ? 'Entrando...' : 'Entrar na cidade'}</button>
        {msg && <p role="alert" style={{ color: '#b91c1c' }}>{msg}</p>}
      </form>}
    </main>)
}
