import { supabase } from './supabase'

// Datas locais (America/Sao_Paulo no navegador) no formato AAAA-MM-DD
export const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const deIso = (s) => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d) }
export const soma = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
export const segunda = (d) => soma(d, -((d.getDay() + 6) % 7))
export const inicioMes = (d) => new Date(d.getFullYear(), d.getMonth(), 1)
export const fimMes = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0)
export const hora = (t) => new Date(t).toTimeString().slice(0, 5)
export const DIAS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom']
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
export const PRIORIDADES = [
  { id: 'alta', nome: 'Alta', cor: 'alta' },
  { id: 'media', nome: 'Média', cor: 'media' },
  { id: 'baixa', nome: 'Baixa', cor: 'baixa' },
]
export const SITUACOES = { pendente: 'Pendente', cumprido: 'Cumprido', nao_cumprido: 'Não cumprido', cancelado: 'Cancelado' }
export const TIPOS_EVENTO = { feriado: 'Feriado', recesso: 'Recesso', ferias: 'Férias', marco: 'Marco do ano letivo', conselho: 'Conselho de classe', recuperacao: 'Recuperação', planejamento: 'Planejamento', avaliacao: 'Avaliação', reuniao: 'Reunião', outro: 'Outro' }

// Período exibido
export function periodo(vista, ref) {
  if (vista === 'dia') return [ref, ref]
  if (vista === 'semana') { const s = segunda(ref); return [s, soma(s, 6)] }
  return [inicioMes(ref), fimMes(ref)]
}

// Compromissos e notas do contexto (escola de trabalho; null = pessoal)
const doContexto = (q, escola) => (escola ? q.eq('escola_id', escola) : q.is('escola_id', null))
export const carregarCompromissos = (perfil, escola, de, ate) =>
  doContexto(supabase.from('compromissos').select('*').eq('perfil_id', perfil.id), escola)
    .gte('inicio', new Date(`${iso(de)}T00:00`).toISOString()).lt('inicio', new Date(`${iso(soma(ate, 1))}T00:00`).toISOString()).order('inicio')
export const carregarNotas = (perfil, escola, de, ate) =>
  doContexto(supabase.from('notas_dia').select('*').eq('perfil_id', perfil.id), escola).gte('data', iso(de)).lte('data', iso(ate)).order('criado_em')

// Calendário oficial publicado da rede (sobreposto ao planner, sem copiar para cada pessoa)
// Datas locais (municipio preenchido) valem só para escolas daquele município
export async function eventosDaRede(rede, de, ate, municipio) {
  if (!rede) return []
  const { data: cals } = await supabase.from('calendarios').select('ano_letivo').eq('rede_id', rede).eq('situacao', 'publicado')
  const anos = (cals || []).map((c) => c.ano_letivo)
  if (!anos.length) return []
  const { data } = await supabase.from('calendario_eventos').select('*').eq('rede_id', rede).in('ano_letivo', anos).lte('inicio', iso(ate)).gte('fim', iso(de)).order('inicio')
  return (data || []).filter((e) => !e.municipio || e.municipio.toLowerCase() === (municipio || '').toLowerCase())
}
export const noDia = (lista, dia) => lista.filter((e) => e.inicio <= dia && e.fim >= dia)

// Horário passou sem confirmação: não vira "não cumprido" automaticamente
export const encerradoSemInfo = (c) => c.situacao === 'pendente' && new Date(c.fim) < new Date()
