import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { Link } from 'react-router-dom'
import { formatarCpf, cpfValido, soDigitos, UFS, MSG_CADASTRO } from '../lib/cpf'
import CampoCidade from '../components/CampoCidade'
import Turnstile, { temCaptcha } from '../components/Turnstile'

const ESTADOS = [['AC', 'Acre'], ['AL', 'Alagoas'], ['AP', 'Amapá'], ['AM', 'Amazonas'], ['BA', 'Bahia'], ['CE', 'Ceará'], ['DF', 'Distrito Federal'], ['ES', 'Espírito Santo'], ['GO', 'Goiás'], ['MA', 'Maranhão'], ['MT', 'Mato Grosso'], ['MS', 'Mato Grosso do Sul'], ['MG', 'Minas Gerais'], ['PA', 'Pará'], ['PB', 'Paraíba'], ['PR', 'Paraná'], ['PE', 'Pernambuco'], ['PI', 'Piauí'], ['RJ', 'Rio de Janeiro'], ['RN', 'Rio Grande do Norte'], ['RS', 'Rio Grande do Sul'], ['RO', 'Rondônia'], ['RR', 'Roraima'], ['SC', 'Santa Catarina'], ['SP', 'São Paulo'], ['SE', 'Sergipe'], ['TO', 'Tocantins']]

export default function Login() {
  const [modo, setModo] = useState(new URLSearchParams(location.search).has('cadastro') ? 'criar' : 'entrar')
  const [f, setF] = useState({ nome: '', email: '', senha: '', funcao: '', escola: '', componentes: [], cpf: '', nascimento: '', cpf_uf: '', mensagem: '' })
  const [token, setToken] = useState('')
  const [giro, setGiro] = useState(0)
  const [existe, setExiste] = useState(false)
  const recomeca = () => { setToken(''); setGiro(giro + 1) }
  const [comps, setComps] = useState([])
  const [msg, setMsg] = useState('')
  const [enviado, setEnviado] = useState(null)
  const muda = (k) => (e) => setF({ ...f, [k]: e.target.value })
  // Escola em etapas a partir do catálogo do Censo Escolar (INEP): Estado › Cidade › Rede › Escola
  const [loc, setLoc] = useState({ uf: '', cidade: '', rede: '' })
  const [cidades, setCidades] = useState([])
  const [escolasR, setEscolasR] = useState([])
  const escolhe = (k) => (e) => {
    const v = e.target.value
    const n = k === 'uf' ? { uf: v, cidade: '', rede: '' } : k === 'cidade' ? { ...loc, cidade: v, rede: '' } : { ...loc, rede: v }
    setLoc(n); setF({ ...f, escola: '' })
    if (k === 'uf') { setCidades([]); if (v) supabase.rpc('catalogo_municipios', { p_uf: v }).then(({ data }) => setCidades((data || []).map((x) => x.municipio))) }
    if (k === 'rede') { setEscolasR([]); if (v) supabase.from('catalogo_escolas').select('inep,nome').eq('uf', n.uf).eq('municipio', n.cidade).eq('dependencia', v).order('nome').limit(1000).then(({ data }) => setEscolasR(data || [])) }
  }

  useEffect(() => {
    if (modo !== "criar" || comps.length) return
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
      if (error) return setMsg('Não foi possível enviar: ' + error.message)
      return setEnviado({ titulo: 'Verifique seu e-mail', texto: `Se ${f.email} estiver cadastrado na DUCAI, você vai receber em instantes um e-mail com o link para criar uma nova senha. O link vale por 1 hora. Confira também a caixa de spam e as abas Promoções ou Atualizações.` })
    }
    setExiste(false)
    if (modo === 'criar') {
      if (['professor', 'individual'].includes(f.funcao) && !f.componentes.length) return setMsg('Marque pelo menos um componente curricular.')
    }
    const r = modo === 'entrar'
      ? await supabase.auth.signInWithPassword({ email: f.email, password: f.senha, options: { captchaToken: token || undefined } })
      : await supabase.auth.signUp({
          email: f.email, password: f.senha,
          options: { emailRedirectTo: location.origin + '/entrar', captchaToken: token || undefined, data: { nome: f.nome, funcao: f.funcao, escola_inep: f.escola, componentes: f.funcao !== 'pedagogo' ? f.componentes : [] } },
        })
    recomeca()
    if (r.error) setMsg('Não foi possível concluir: ' + (/Database error/i.test(r.error.message) ? 'cadastro recusado. Use um e-mail pessoal válido (e-mails temporários não são aceitos).' : r.error.message))
    else if (modo === 'criar') setEnviado({ titulo: 'Cadastro recebido', texto: `Enviamos um e-mail para ${f.email} com o link de confirmação. Depois de confirmar, você já pode entrar e conhecer a DUCAI no modo demonstração enquanto o administrador autoriza o seu acesso. Você terá 7 dias para informar CPF, data de nascimento e Estado.` })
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
          {f.funcao !== 'individual' && <>
            <select value={loc.uf} onChange={escolhe('uf')} required><option value="">Estado</option>{ESTADOS.map(([u, n]) => <option key={u} value={u}>{n}</option>)}</select>
            {loc.uf && <CampoCidade cidades={cidades} valor={loc.cidade} onChange={(v) => escolhe('cidade')({ target: { value: v } })} required />}
            {loc.cidade && <select value={loc.rede} onChange={escolhe('rede')} required><option value="">Rede</option><option value="Municipal">Rede municipal de {loc.cidade}</option><option value="Estadual">Rede estadual ({loc.uf})</option></select>}
            {loc.rede && <select value={f.escola} onChange={muda('escola')} required><option value="">Sua escola</option>{escolasR.map((x) => <option key={x.inep} value={x.inep}>{x.nome}</option>)}</select>}
            {loc.rede && !escolasR.length && <p className="dica">Carregando as escolas…</p>}
          </>}
          <p className="dica">🔒 Depois de entrar, você terá 7 dias para informar CPF, data de nascimento e Estado (uma conta por pessoa).</p>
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
      <a href="/privacidade" className="link-voltar">Política de Privacidade</a>
      {msg && <p className="aviso">{msg}</p>}
    </form>
  )
}
