import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { fatorAtivo, soDigitos } from '../lib/segundaEtapa'

const erroCodigo = 'Código não aceito. Confira o relógio do celular e digite o código que está aparecendo agora.'

// Formulário do código de 6 números, usado na entrada e na ativação
function Codigo({ fator, rotulo, aoConfirmar, children }) {
  const [codigo, setCodigo] = useState('')
  const [msg, setMsg] = useState('')
  const [indo, setIndo] = useState(false)
  async function enviar(e) {
    e.preventDefault(); setIndo(true); setMsg('')
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: fator, code: codigo })
    setIndo(false); setCodigo('')
    if (error) return setMsg(erroCodigo)
    aoConfirmar?.()
  }
  return (
    <form onSubmit={enviar}>
      <label className="campo">Código de 6 números do aplicativo
        <input inputMode="numeric" autoComplete="one-time-code" autoFocus value={codigo} onChange={(e) => setCodigo(soDigitos(e.target.value))} required />
      </label>
      {msg && <p className="aviso">{msg}</p>}
      <div className="linha acoes-etapa"><button disabled={indo || codigo.length !== 6}>{rotulo}</button>{children}</div>
    </form>
  )
}

// Tela mostrada depois da senha (ou do Google), antes de qualquer outra
export function PedirCodigo({ usuario }) {
  return (
    <div className="cartao centro segunda-etapa">
      <img src="/logo-assinatura.jpg" alt="DUCAI" className="logo-login" />
      <h2>Segunda etapa</h2>
      <p>Abra o aplicativo autenticador no celular e digite o código da DUCAI.</p>
      <Codigo fator={fatorAtivo(usuario).id} rotulo="Confirmar" />
      <p className="dica">Sem o celular? A segunda etapa é removida pelo painel do Supabase.</p>
      <button type="button" className="link" onClick={() => supabase.auth.signOut()}>Sair</button>
    </div>
  )
}

// Retaguarda: ativar ou desativar. O QR Code e a chave ficam só nesta tela.
export function ConfigurarSegundaEtapa({ usuario }) {
  const [novo, setNovo] = useState(null)
  const [msg, setMsg] = useState('')
  const [ativo, setAtivo] = useState(!!fatorAtivo(usuario))
  useEffect(() => { supabase.auth.mfa.listFactors().then(({ data }) => data && setAtivo(data.totp.length > 0)) }, [])
  async function comecar() {
    setMsg('')
    // Tentativa anterior não concluída é descartada
    const { data: f } = await supabase.auth.mfa.listFactors()
    for (const x of f?.all || []) if (x.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: x.id })
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', issuer: 'DUCAI', friendlyName: 'DUCAI ' + Date.now() })
    if (error) return setMsg('Erro: ' + error.message)
    setNovo(data)
  }
  async function cancelar() {
    await supabase.auth.mfa.unenroll({ factorId: novo.id }); setNovo(null)
  }
  async function desativar() {
    if (!window.confirm('Desativar a segunda etapa? O login volta a pedir só a senha.')) return
    const { data: f } = await supabase.auth.mfa.listFactors()
    for (const x of f?.totp || []) {
      const { error } = await supabase.auth.mfa.unenroll({ factorId: x.id })
      if (error) return setMsg('Erro: ' + error.message)
    }
    await supabase.auth.refreshSession(); setAtivo(false); setMsg('Segunda etapa desativada.')
  }
  return (
    <div className="cartao segunda-etapa">
      <h3>Segunda etapa do login <span className={'selo ' + (ativo ? 'ok' : 'alerta')}>{ativo ? 'ativada' : 'desativada'}</span></h3>
      {msg && <p className="aviso">{msg}</p>}
      {novo ? <>
        <p>1. No celular, abra um aplicativo autenticador gratuito (Google Authenticator ou Microsoft Authenticator) e escaneie o QR Code. Se tiver um segundo aparelho, escaneie nele também.</p>
        <img className="qr-etapa" src={novo.totp.qr_code} alt="QR Code para o aplicativo autenticador" />
        <details><summary>Não consigo escanear</summary><p>Digite esta chave no aplicativo: <code>{novo.totp.secret}</code></p></details>
        <p>2. Digite o código que o aplicativo mostrar. A segunda etapa só passa a valer depois disso.</p>
        <Codigo fator={novo.id} rotulo="Ativar" aoConfirmar={() => { setNovo(null); setAtivo(true); setMsg('Segunda etapa ativada. Ela será pedida nos próximos acessos.') }}>
          <button type="button" className="link" onClick={cancelar}>Cancelar</button>
        </Codigo>
      </> : <>
        <p>{ativo ? 'Depois da senha, o login pede o código do aplicativo autenticador.' : 'Além da senha, o login passa a pedir um código do aplicativo autenticador do seu celular. É gratuito.'}</p>
        <p className="dica">Se perder o celular, remova a segunda etapa pelo painel do Supabase (Authentication, Users, sua conta).</p>
        <div className="linha">{ativo ? <button type="button" className="link" onClick={desativar}>Desativar</button> : <button type="button" onClick={comecar}>Ativar</button>}</div>
      </>}
    </div>
  )
}
