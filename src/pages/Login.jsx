import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Link } from 'react-router-dom'
import { formatarCpf, cpfValido, soDigitos, UFS, MSG_CADASTRO } from '../lib/cpf'
import Turnstile, { temCaptcha } from '../components/Turnstile'
import EntrarGoogle, { erroGoogle } from '../components/EntrarGoogle'


export default function Login() {
  // Convite: o Passe fica guardado neste aparelho até a ativação em Meu perfil
  const passe = new URLSearchParams(location.search).get('passe')
  if (passe) localStorage.setItem('ducai-passe', passe.slice(0, 20))
  const [modo, setModo] = useState(new URLSearchParams(location.search).has('cadastro') ? 'criar' : 'entrar')
  const [f, setF] = useState({ nome: '', email: '', senha: '', componentes: [], cpf: '', nascimento: '', cpf_uf: '', mensagem: '' })
  const [token, setToken] = useState('')
  const [falta, setFalta] = useState('') // aviso junto da caixa de verificação
  const [giro, setGiro] = useState(0)
  const [pessoa, setPessoa] = useState(false) // a verificação só começa quando a pessoa marca a caixa
  const [falhaComps, setFalhaComps] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [existe, setExiste] = useState(false)
  const recomeca = () => { setToken(''); setPessoa(false); setGiro(giro + 1) }
  const [comps, setComps] = useState([])
  const [msg, setMsg] = useState(erroGoogle)
  const [enviado, setEnviado] = useState(null)
  const muda = (k) => (e) => setF({ ...f, [k]: e.target.value })
  useEffect(() => {
    if (modo !== 'criar' || comps.length) return
    let vivo = true, espera
    setFalhaComps(false)
    // Se a conexão oscilar, tenta mais duas vezes antes de avisar
    const carregar = (n) => supabase.from('componentes').select('codigo,nome').order('nome').then(({ data }) => {
      if (!vivo) return
      if (data?.length) return setComps(data.filter((c) => !c.codigo.startsWith('X') && !['PV', 'EO', 'EL', 'CD'].includes(c.codigo)))
      if (n < 3) espera = setTimeout(() => carregar(n + 1), n * 1000)
      else setFalhaComps(true)
    })
    carregar(1)
    return () => { vivo = false; clearTimeout(espera) }
  }, [modo, tentativa])

  const marca = (cod) => setF({ ...f, componentes: f.componentes.includes(cod) ? f.componentes.filter((c) => c !== cod) : [...f.componentes, cod] })

  async function enviar(e) {
    e.preventDefault()
    setMsg(''); setFalta('')
    if (temCaptcha && modo !== 'contestar' && !token) return setFalta(pessoa ? 'Aguarde a verificação de segurança terminar e tente de novo.' : 'Marque a caixa "Sou uma pessoa" para fazer a verificação de segurança.')
    if (modo === 'contestar') {
      const { data, error } = await supabase.rpc('contestar_cpf', { p_cpf: f.cpf, p_nome: f.nome, p_email: f.email, p_mensagem: f.mensagem })
      if (error || data !== 'ok') return setMsg(error ? 'Erro: ' + error.message : { cpf_invalido: MSG_CADASTRO.cpf_invalido, dados: 'Informe seu nome completo e um e-mail válido.', limite: 'Este CPF já recebeu contestações hoje. Aguarde a análise.' }[data])
      setModo('entrar'); return setMsg('Contestação enviada. O administrador vai analisar e responder pelo e-mail informado.')
    }
    if (modo === 'recuperar') {
      const { error } = await supabase.auth.resetPasswordForEmail(f.email, { redirectTo: location.origin + '/nova-senha', captchaToken: token || undefined })
      recomeca()
      if (error) return setMsg('Não foi possível enviar: ' + error.message)
      return setEnviado({ titulo: 'Verifique seu e-mail', texto: `Se ${f.email} estiver cadastrado na DUCAI, você vai receber em instantes um e-mail com o link para criar uma nova senha. O link vale por 1 hora. Confira também a caixa de spam e as abas Promoções ou Atualizações.` })
    }
    setExiste(false)
    if (modo === 'criar') {
      if (!f.componentes.length) return setMsg('Marque pelo menos um componente curricular.')
    }
    const r = modo === 'entrar'
      ? await supabase.auth.signInWithPassword({ email: f.email, password: f.senha, options: { captchaToken: token || undefined } })
      : await supabase.auth.signUp({
          email: f.email, password: f.senha,
          options: { emailRedirectTo: location.origin + '/entrar', captchaToken: token || undefined, data: { nome: f.nome, funcao: 'individual', componentes: f.componentes } },
        })
    recomeca()
    if (r.error) setMsg('Não foi possível concluir: ' + (/Database error/i.test(r.error.message) ? 'cadastro recusado. Use um e-mail pessoal válido (e-mails temporários não são aceitos).' : r.error.message))
    else if (modo === 'criar') setEnviado({ titulo: 'Cadastro recebido', texto: `Enviamos um e-mail para ${f.email} com o link de confirmação. Depois de confirmar, você já pode entrar e conhecer a DUCAI no modo demonstração. Para liberar a sua conta na hora, aceite o termo de proteção de dados e informe CPF, data de nascimento e Estado (prazo de 7 dias).` })
  }

  if (enviado) return (
    <div className="cartao centro login-enviado">
      <Link to="/" title="Página inicial"><img src="/logo-assinatura.jpg" alt="DUCAI" className="logo-login" /></Link>
      <div className="enviado-icone">✉️</div>
      <h2>{enviado.titulo}</h2>
      <p>{enviado.texto}</p>
      <button type="button" onClick={() => { setEnviado(null); setModo('entrar'); setMsg(''); recomeca() }}>Voltar para entrar</button>
      <Link to="/" className="link-voltar">← Página inicial</Link>
    </div>
  )

  return (
    <form className="cartao centro" onSubmit={enviar}>
      {modo === 'entrar' && <Link to="/sala-offline" className="baixar-sala">⬇ Baixar a DUCAI Sala para usar sem internet</Link>}
      <Link to="/" title="Página inicial"><img src="/logo-assinatura.jpg" alt="DUCAI: uma rede de inteligência humanizada para a educação" className="logo-login" /></Link>
      {modo === 'criar' && (
        <>
          <input placeholder="Nome completo" value={f.nome} onChange={muda('nome')} required />
          <p className="dica"><b>Conta Pessoal do(a) professor(a).</b> Você cadastra as escolas onde atua e as suas turmas, e planeja com autonomia. Pedagogos e professores de uma rede ou escola que usa a DUCAI recebem o acesso pelo cadastro da própria escola.</p>
          {passe && <p className="aviso">Você recebeu um Passe: <b>{passe}</b>. Depois de entrar e completar o cadastro, ative em Meu perfil.</p>}
          <p className="dica">🔒 Depois de entrar, você terá 7 dias para informar CPF, data de nascimento e Estado (uma conta por pessoa).</p>
          {(
            <fieldset className="opcoes">
              <legend>Componentes curriculares que leciona</legend>
              {!comps.length && (falhaComps
                ? <p className="aviso">A lista não carregou. <button type="button" onClick={() => setTentativa(tentativa + 1)}>Tentar de novo</button></p>
                : <p className="dica">Carregando a lista…</p>)}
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
      {modo !== 'contestar' && temCaptcha && <>
        <label className={falta && !token ? 'falta-verificar' : undefined}><input type="checkbox" checked={pessoa} onChange={(e) => { setPessoa(e.target.checked); setToken(''); setMsg(''); setFalta('') }} /> Sou uma pessoa (fazer a verificação de segurança)</label>
        {pessoa && <Turnstile onToken={setToken} reinicio={giro} />}
        {falta && !token && <p className="aviso-verificar" role="alert">⚠️ {falta}</p>}
      </>}
      <button type="submit">{{ entrar: 'Entrar', criar: 'Enviar cadastro', recuperar: 'Enviar link de recuperação', contestar: 'Enviar contestação' }[modo]}</button>
      {(modo === 'entrar' || modo === 'criar') && <EntrarGoogle criar={modo === 'criar'} onErro={setMsg} />}
      {existe && <button type="button" className="link" onClick={() => { setModo('contestar'); setMsg('') }}>Este CPF é meu e não fui eu: contestar</button>}
      {modo === 'entrar' && <button type="button" className="link" onClick={() => { setModo('recuperar'); setMsg(''); recomeca() }}>Esqueci minha senha</button>}
      <button type="button" className="link" onClick={() => { setModo(modo === 'entrar' ? 'criar' : 'entrar'); setMsg(''); setExiste(false); recomeca() }}>
        {modo === 'entrar' ? 'Primeiro acesso? Cadastre-se' : 'Voltar para entrar'}
      </button>
      <Link to="/" className="link-voltar">← Página inicial</Link>
      <a href="/privacidade" className="link-voltar">Política de Privacidade</a>
      {msg && <p className="aviso">{msg}</p>}
    </form>
  )
}
