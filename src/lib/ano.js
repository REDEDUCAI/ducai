// Ano letivo em uso na sessão (ano ativo da rede, ou um ano do arquivo escolhido para consulta)
export let ANO_LETIVO = 2027
export const definirAno = (a) => { ANO_LETIVO = a }

// Anos do Ensino Fundamental atendidos (habilidades do 1º ao 9º ano)
export const ANOS_EF = [1, 2, 3, 4, 5, 6, 7, 8, 9]

// Níveis do Ensino Médio e da EJA (rede estadual do ES). O número é só um código interno, usado no campo "a" das habilidades:
// 10-12 = 1ª a 3ª série (diurno e integral) · 13-15 = 1ª a 3ª série (noturno) · 21-23 = 1ª a 3ª etapa da EJA Médio · 35-38 = 5ª a 8ª etapa da EJA Fundamental
export const NIVEIS_MEDIO_EJA = [10, 11, 12, 13, 14, 15, 21, 22, 23, 35, 36, 37, 38]
export const SERIES_MEDIO = ['1ª série', '2ª série', '3ª série']
export const ETAPAS_EJA = [...['EJA Médio', 'EJA Profissional'].flatMap((m) => [1, 2, 3].map((n) => `${n}ª etapa (${m})`)), ...[5, 6, 7, 8].map((n) => `${n}ª etapa (EJA Fundamental)`)]
export const ehEja = (n) => n >= 21

export function nivelDaTurma(t) {
  const s = t?.serie || t?.nome || ''
  const n = parseInt(s, 10)
  if (!n) return null
  if (/s[ée]rie/i.test(s) && n <= 3) return n + (t.turno === 'Noturno' ? 12 : 9)
  if (/etapa/i.test(s)) return n <= 3 ? 20 + n : n >= 5 && n <= 8 ? 30 + n : null
  return n
}
export function rotuloAno(n) {
  if (!n) return ''
  if (n < 10) return `${n}º ano`
  if (n < 13) return `${n - 9}ª série`
  if (n < 16) return `${n - 12}ª série (noturno)`
  return n < 30 ? `${n - 20}ª etapa (EJA Médio)` : `${n - 30}ª etapa (EJA Fundamental)`
}
// Etapa/modalidade de ensino como sai nos documentos
export function etapaDaTurma(t) {
  const n = nivelDaTurma(t)
  if (n >= 30) return 'Educação de Jovens e Adultos (EJA) - Ensino Fundamental'
  if (n >= 20) return /profissional/i.test(t.serie || '') ? 'Educação de Jovens e Adultos (EJA) - Ensino Médio integrado à Educação Profissional' : 'Educação de Jovens e Adultos (EJA) - Ensino Médio'
  if (n >= 10) return t.turno === 'Integral' ? 'Ensino Médio - Tempo Integral' : 'Ensino Médio Regular'
  return `Ensino Fundamental - ${n && n <= 5 ? 'Anos Iniciais' : 'Anos Finais'}`
}

// Rede estadual do ES (modo Rede): as telas passam a usar as disciplinas e séries do Ensino Médio; as redes municipais, as do Fundamental.
export let REDE_ESTADUAL = false
export const definirRedeEstadual = (v) => { REDE_ESTADUAL = !!v }
export const colunaComps = () => (REDE_ESTADUAL ? 'medio' : 'fundamental')
export const anosDaRede = () => (REDE_ESTADUAL ? [10, 11, 12] : ANOS_EF)
