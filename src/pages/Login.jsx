import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Link } from 'react-router-dom'
import { formatarCpf, cpfValido, soDigitos, UFS, MSG_CADASTRO } from '../lib/cpf'
import Turnstile, { temCaptcha } from '../components/Turnstile'

export default function Login() {
  const [modo, setModo] = useState(new URLSearchParams(location.search).has('cadastro') ? 'criar' : 'entrar')
  const [f, setF] = useState({ nome: '', email: '', senha: '', funcao: '', escola: '', componentes: [], cpf: '', nascimento: '', cpf_uf: '', mensagem: '' })
  const [token, setToken] = useState('')
  const [giro, setGiro] = useState(0)
  const [existe, setExiste] = useState(false)
  const recomeca = () => { setToken(''); setGiro(giro + 1) }
  const [escolas, setEscolas] = useState([])
  const [comps, setComps] = useState([])
  const [msg, setMsg] = useState('')
  const muda = (k) => (e) => setF({ ...f, [k]: e.target.value })

  useEffect(() => {
    if (modo !== 'criar' || escolas.length) return
    supabase.from('escolas').select('id,nome').order('nome').then(({ data }) => setEscolas(data || []))
    supabase.from('componentes').select('codigo,nome').order('nome').then(({ data }) => setComps(data || []))
  }, [modo])

  const marca = (cod) => setF({ ...f, componentes: f.componentes.includes(cod) ? f.componentes.filter((c) => c !== cod) : [...f.componentes, cod] })

  async function enviar(e) {
    e.preventDefault()
    setMsg('')
    if (temCaptcha && modo !== 'contestar' && !token) return setMsg('Aguarde a verificação de segurança (não sou robô) e tente de novo.')
    if (modo === 'contestar') {
      const { data, error } = await supabase.rpc('contestar_cpf', { p_cpf: f.cpf, p_nome: f.nome, p_email: f.email, p_mensagem: f.mensagem })
      if (error || data !== 'ok') return setMsg(error ? 'Erro: ' + error.message : { cpf_invalido: MSG_CADASTRO.cpf_invalido, dados: 'Informe seu nome completo e um e-mail válido.', limite: 'Este CPF já recebeu contestações hoje. Aguarde a análise.' }[data])
      setModo('entrar'); return setMsg('Contestação enviada. O administrador vai analisar e responder pelo e-mail informado.')
    }
    if (modo === 'recuperar') {
      const { error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: location.origin + '/nova-senha', captchaToken: token || undefined })
      recomeca()
      return setMsg(error ? 'Não foi possível enviar: ' + error.message : 'Se este e-mail estiver cadastrado, você vai receber um link para criar uma nova senha. Confira também a caixa de spam.')
    }
    setExiste(false)
    if (modo === 'criar') {
      if (['professor', 'individual'].includes(f.funcao) && !f.componentes.length) return setMsg('Marque pelo menos um componente curricular.')
      if (!cpfValido(f.cpf)) return setMsg(MSG_CADASTRO.cpf_invalido)
      if (!f.cpf_uf) return setMsg('Informe o Estado do primeiro cadastro do seu CPF ou marque "Não sei / não lembro".')
      const v = await supabase.rpc('verificar_cadastro', { p_cpf: f.cpf, p_email: f.email, p_uf: f.cpf_uf, p_nascimento: f.nascimento || null })
      if (v.error) return setMsg('Erro: ' + v.error.message)
      if (v.data !== 'ok') { setExiste(v.data === 'cpf_existe'); return setMsg(MSG_CADASTRO[v.data] || v.data) }
    }
    const r = modo === 'entrar'
      ? await supabase.auth.signInWithPassword({ email: f.email, password: f.senha, options: { captchaToken: token || undefined } })
      : await supabase.auth.signUp({
          email: f.email, password: f.senha,
          options: { captchaToken: token || undefined, data: { nome: f.nome, funcao: f.funcao, escola: f.escola, componentes: f.funcao !== 'pedagogo' ? f.componentes : [], cpf: soDigitos(f.cpf), nascimento: f.nascimento, cpf_uf: f.cpf_uf } },
        })
    recomeca()
    if (r.error) setMsg('Não foi possível concluir: ' + (/Database error/i.test(r.error.message) ? 'cadastro recusado na conferência dos dados. Confira CPF, data de nascimento e e-mail.' : r.error.message))
    else if (modo === 'criar') setMsg('Cadastro enviado. Confirme seu e-mail, se for pedido, e aguarde a autorização do administrador.')
  }

  return (
    <form className="cartao centro" onSubmit={enviar}>
      <Link to="/" title="Página inicial"><img src="/logo-assinatura.jpg" alt="DUCAI: uma rede de inteligência humanizada para a educação" className="logo-login" /></Link>
      {modo === 'criar' && (
        <>
          <input placeholder="Nome completo" value={f.nome} onChange={muda('nome')} required />
          <select value={f.funcao} onChange={muda('funcao')} required>
            <option value="">Sua função</option>
            <option value="professor">Professor(a)</option>
            <option value="pedagogo">Pedagogo(a)</option>
            <option value="individual">Professor(a) em uso individual (sem vínculo com rede)</option>
          </select>
          {f.funcao !== 'individual' && <select value={f.escola} onChange={muda('escola')} required>
            <option value="">Sua escola</option>
            {escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>}
          <input placeholder="CPF" inputMode="numeric" value={f.cpf} onChange={(e) => setF({ ...f, cpf: formatarCpf(e.target.value) })} required />
          <label className="campo-rotulo">Data de nascimento<input type="date" value={f.nascimento} onChange={muda('nascimento')} required /></label>
          <label className="campo-rotulo">Em qual Estado estava o seu endereço quando o CPF foi cadastrado pela primeira vez?
            <select value={f.cpf_uf} onChange={muda('cpf_uf')} required><option value="">Escolha</option>{UFS.map((u) => <option key={u}>{u}</option>)}<option value="NS">Não sei / não lembro</option></select></label>
          <p className="dica">🔒 Uma conta por pessoa. O CPF não fica visível para ninguém: guardamos só um código protegido para impedir contas duplicadas (LGPD).</p>
          {f.funcao === 'individual' && <p className="dica">No uso individual você cadastra as escolas onde atua e as suas turmas, e planeja com autonomia.</p>}
          {(f.funcao === 'professor' || f.funcao === 'individual') && (
            <fieldset className="opcoes">
              <legend>Componentes curriculares que leciona</legend>
              {comps.map((c) => (
                <label key={c.codigo}><input type="checkbox" checked={f.componentes.includes(c.codigo)} onChange={() => marca(c.codigo)} /> {c.nome}</label>
              ))}
            </fieldset>
          )}
        </>
      )}
      {modo === 'contestar' && <>
        <h3>Contestar uso do meu CPF</h3>
        <p className="dica">Se o seu CPF foi usado por outra pessoa, informe os dados abaixo. O administrador vai analisar e, confirmado o problema, liberar o CPF para a sua conta.</p>
        <input placeholder="Nome completo" value={f.nome} onChange={muda('nome')} required />
        <input placeholder="CPF" inputMode="numeric" value={f.cpf} onChange={(e) => setF({ ...f, cpf: formatarCpf(e.target.value) })} required />
        <textarea placeholder="Conte o que aconteceu (opcional)" value={f.mensagem} onChange={muda('mensagem')} rows={3} />
      </>}
      <input type="email" placeholder={modo === 'contestar' ? 'Seu e-mail para resposta' : 'E-mail'} value={f.email} onChange={muda('email')} required />
      {modo === 'contestar' ? null : modo === 'recuperar'
        ? <p className="dica">Informe o e-mail do seu cadastro. Enviaremos um link para você criar uma nova senha.</p>
        : <input type="password" placeholder="Senha (mínimo 8 caracteres)" minLength={8} value={f.senha} onChange={muda('senha')} required />}
      {modo !== 'contestar' && <Turnstile onToken={setToken} reinicio={giro} />}
      <button type="submit">{{ entrar: 'Entrar', criar: 'Enviar cadastro', recuperar: 'Enviar link de recuperação', contestar: 'Enviar contestação' }[modo]}</button>
      {existe && <button type="button" className="link" onClick={() => { setModo('contestar'); setMsg('') }}>Este CPF é meu e não fui eu: contestar</button>}
      {modo === 'entrar' && <button type="button" className="link" onClick={() => { setModo('recuperar'); setMsg(''); recomeca() }}>Esqueci minha senha</button>}
      <button type="button" className="link" onClick={() => { setModo(modo === 'entrar' ? 'criar' : 'entrar'); setMsg(''); setExiste(false); recomeca() }}>
        {modo === 'entrar' ? 'Primeiro acesso? Cadastre-se' : 'Voltar para entrar'}
      </button>
      <Link to="/" className="link-voltar">← Página inicial</Link>
      {msg && <p className="aviso">{msg}</p>}
    </form>
  )
}
