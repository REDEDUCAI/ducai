import { supabase } from './supabase'

// Convite por e-mail feito pela administração (função convidar-profissional). Devolve '' ou a mensagem de erro.
export async function convidar(email, nome) {
  const { data, error } = await supabase.functions.invoke('convidar-profissional', { body: { email: email.trim(), nome: nome.trim() } })
  if (!error) return data?.erro || ''
  const r = await error.context?.json?.().catch(() => null)
  return r?.erro || 'Não foi possível enviar o convite.'
}
