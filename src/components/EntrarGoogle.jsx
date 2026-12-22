import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

// Volta do Google com erro (ex.: a pessoa cancelou): lido ao abrir a tela, antes de o endereço ser limpo
const volta = new URLSearchParams(location.hash.slice(1) || location.search)
export const erroGoogle = !volta.get('error') || /otp|expired/.test(volta.get('error_code') || '') ? ''
  : volta.get('error') === 'access_denied' ? 'A entrada com o Google foi cancelada. Tente de novo ou use e-mail e senha.'
  : 'Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.' + (volta.get('error_code') || volta.get('error') ? ` (código: ${volta.get('error_code') || volta.get('error')})` : '')

// O botão só aparece quando o Google está ligado no painel do Supabase: não há nada a mudar no código ao ligar ou desligar
let ligado
export default function EntrarGoogle({ criar, onErro }) {
  const [ok, setOk] = useState(ligado)
  useEffect(() => {
    if (ligado !== undefined) return
    fetch(import.meta.env.VITE_SUPABASE_URL + '/auth/v1/settings', { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY } })
      .then((r) => r.json()).then((d) => { ligado = d.external?.google === true; setOk(ligado) }).catch(() => {})
  }, [])
  if (!ok) return null
  async function entrar() {
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/entrar', queryParams: { prompt: 'select_account' } } })
    if (error) onErro('Não foi possível entrar com o Google. Tente de novo ou use e-mail e senha.')
  }
  return (
    <div className="entrar-google">
      <span className="ou">ou</span>
      <button type="button" className="botao-google" onClick={entrar}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>
        Continuar com o Google
      </button>
      <small className="dica">{criar ? 'Cria a sua Conta Pessoal de professor(a) com o nome e o e-mail do Google.' : 'Já tem conta? Use o Google com o mesmo e-mail do seu cadastro na DUCAI.'}</small>
    </div>
  )
}
