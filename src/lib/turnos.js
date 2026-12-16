import { supabase } from './supabase'

export const TURNOS = ['Matutino', 'Vespertino', 'Noturno', 'Integral']

// Trimestre de referência: o que está em curso hoje, ou o próximo
export function trimestreAtual(trimestres) {
  const hoje = new Date().toISOString().slice(0, 10)
  return trimestres.find((t) => hoje <= t.fim) || trimestres[trimestres.length - 1]
}

// Trimestres do calendário da rede do usuário (configurado em Configuração da rede)
export const trimestresDaRede = (perfil, ano = 2027) =>
  supabase.from('trimestres').select('*').eq('rede_id', perfil.escolas?.rede_id).eq('ano_letivo', ano).order('numero')
