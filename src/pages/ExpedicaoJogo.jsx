import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import Verificacao from '../components/Verificacao'
import { aparelho, sairDaAtividade } from '../lib/aparelho'
import Jogo from '../components/expedicao/Jogo'
import '../components/expedicao/expedicao.css'

const guardar = (k, v) => { try { if (v !== undefined) sessionStorage.setItem(k, v); return sessionStorage.getItem(k) } catch { return null } }

// Tela pública do aluno (/expedicao/<código>). "teste" abre sem gravar nada. Não usa GPS nem localização.
export default function ExpedicaoJogo() {
  const codigo = useLocation().pathname.split('/')[2] || ''
  const teste = codigo === 'teste'
  const chave = 'ducai-expedicao-' + codigo
  const [sessao, setSessao] = useState(undefined)
  const [aluno, setAluno] = useState(teste ? { missoes: {}, situacao: 'ativa', ano: Number(new URLSearchParams(location.search).get('ano')) || 6, tri: Number(new URLSearchParams(location.search).get('tri')) || 2 } : null)
  const [codAluno, setCodAluno] = useState('')
  const [verif, setVerif] = useState(null)
  const [msg, setMsg] = useState('')
  const [indo, setIndo] = useState(false)
  const enviar = (token, missoes) => supabase.rpc('expedicao_salvar', { p_token: token, p_missoes: missoes })

  useEffect(() => {
    document.title = 'DUCAI Expedição'
    if (teste) return
    ;(async () => {
      const { data, error } = await supabase.rpc('expedicao_sessao', { p_codigo: codigo })
      if (error) return setSessao(null)
      const token = location.hash.slice(1) || guardar(chave)
      if (token && data?.aberta) { const r = await enviar(token, {}); if (r.data) { guardar(chave, token); setAluno(r.data) } }
      setSessao(data)
    })()
  }, [])
  // A cada 30 s: reenvia o que ainda não chegou e vê se o professor pausou
  useEffect(() => {
    if (teste || !aluno?.token) return
    const t = setInterval(() => enviar(aluno.token, aluno.missoes).then(({ data }) => data && setAluno((a) => ({ ...data, missoes: { ...a.missoes, ...data.missoes }, extras: { ...data.extras, ...a.extras } }))), 30000)
    return () => clearInterval(t)
  }, [aluno])

  async function entrar(e, respostas = null) {
    e?.preventDefault(); setMsg(''); setIndo(true)
    const { data, error } = await supabase.rpc('expedicao_entrar_codigo', { p_codigo: codigo, p_aluno: codAluno, p_aparelho: aparelho(), p_respostas: respostas })
    setIndo(false)
    if (data?.perguntas) return setVerif({ perguntas: data.perguntas, erro: data.erro })
    setVerif(null)
    if (error || data.erro) return setMsg(error?.message || data.erro)
    guardar(chave, data.token); setAluno(data)
  }
  function salvar(id, r) {
    setAluno((a) => ({ ...a, missoes: { ...a.missoes, [id]: r } }))
    if (!teste) enviar(aluno.token, { ...aluno.missoes, [id]: r }).then(({ error }) => error && setMsg('Sem conexão. Vamos tentar gravar de novo.'))
  }

  async function sair() {
    const { error } = await enviar(aluno.token, aluno.missoes)
    sairDaAtividade('expedicao', aluno.token, [chave], !!error)
  }

  async function gravar(chave, valor) {
    setAluno((a) => ({ ...a, extras: { ...a.extras, [chave]: valor } }))
    if (teste) return
    const { error } = await supabase.rpc('expedicao_extra', { p_token: aluno.token, p_chave: chave, p_valor: valor })
    if (error) return 'Não foi possível salvar. Confira a internet e tente de novo.'
  }

  if (aluno) return <div className="ex-pagina">{!teste && <p className="sair-aluno"><button className="ex-sec" onClick={sair}>Sair / próximo aluno</button></p>}{msg && <p className="ex-errado" role="status">{msg}</p>}<Jogo caca={aluno.caca} extras={aluno.extras} gravar={gravar} ano={aluno.ano} tri={aluno.tri} missoes={aluno.missoes} salvar={salvar} pausado={aluno.situacao !== 'ativa'} /></div>
  return (
    <div className="ex-pagina">
      {verif && <Verificacao key={verif.erro} perguntas={verif.perguntas} erro={verif.erro} enviar={(r) => entrar(null, r)} voltar={() => { setVerif(null); setCodAluno('') }} />}
      <form className="ex-entrada" onSubmit={entrar}>
        <h1>🧭 DUCAI Expedição</h1>
        {sessao === undefined ? <p>Carregando...</p> : !sessao?.aberta ? <p>Esta sessão não está aberta. Fale com o professor.</p> : <>
          <p>Turma {sessao.turma}</p>
          <input placeholder="Seu código (ex.: M12S-K7)" aria-label="Seu código de aluno" autoComplete="off" maxLength={10} required value={codAluno} onChange={(e) => setCodAluno(e.target.value.toUpperCase())} />
          <button disabled={indo}>Começar</button>
          {msg && <p className="ex-errado" role="status">{msg}</p>}
        </>}
      </form>
    </div>)
}
