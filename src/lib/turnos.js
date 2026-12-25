import { ANO_LETIVO } from './ano'
import { supabase } from './supabase'
import { redeDoContexto } from './modo'

export const TURNOS = ['Matutino', 'Vespertino', 'Noturno', 'Integral']

// Trimestre de referência: o que está em curso hoje, ou o próximo
export function trimestreAtual(trimestres) {
  const hoje = new Date().toISOString().slice(0, 10)
  return trimestres.find((t) => hoje <= t.fim) || trimestres[trimestres.length - 1]
}

// Estado de cada trimestre (aguardando, aberto, encerramento, fechado) para escola + turno
export const estadosTrimestre = (escola, turno, ano = ANO_LETIVO) =>
  supabase.rpc('estados_trimestre', { p_escola: escola, p_ano: ano, p_turno: turno || 'Matutino' })

// O painel mostra o primeiro trimestre que ainda não fechou
export const trimestreDoPainel = (estados) => estados.find((e) => e.estado !== 'fechado') || estados[estados.length - 1]

export const NOME_ESTADO = { aguardando: 'Aguardando abertura', aberto: 'Aberto', encerramento: 'Em encerramento', fechado: 'Fechado' }

// Turma própria (conta autônoma): vale o calendário da rede da escola da turma; pode não haver nenhum
export const trimestresDaTurma = (perfil, turma) => (!turma?.dono_id ? trimestresDaRede(perfil)
  : turma.escolas?.rede_id ? supabase.from('trimestres').select('*').eq('rede_id', turma.escolas.rede_id).eq('ano_letivo', ANO_LETIVO).order('numero') : Promise.resolve({ data: [] }))

// Trimestres do calendário da rede do usuário (configurado em Configuração da rede)
export const trimestresDaRede = (perfil, ano = ANO_LETIVO) =>
  (redeDoContexto(perfil) ? supabase.from('trimestres').select('*').eq('rede_id', redeDoContexto(perfil)).eq('ano_letivo', ano).order('numero') : Promise.resolve({ data: [] }))
