// Disciplinas por série/etapa: matrizes da SEDU-ES (Guia das Organizações Curriculares 2026, vigente a partir de 2026)
import { nivelDaTurma } from './ano.js'

const FUND = ['LP', 'MA', 'CI', 'HI', 'GE', 'EF', 'AR', 'LI']
const MEDIO = ['LP', 'LI', 'EF', 'AR', 'BI', 'FS', 'QU', 'MA', 'FL', 'GE', 'HI', 'SO']
const DIURNO = [...MEDIO, 'XLP', 'XLI', 'XES', 'XEF', 'XAR', 'XMA', 'XBI', 'XFS', 'XQU', 'XFL', 'XGE', 'XHI', 'XSO']
const INTEGRAL = ['PV', 'EO', 'EL', 'CD']
const EJA = ['LP', 'BI', 'FS', 'QU', 'MA', 'GE', 'HI', 'CD']

export function disciplinasDaTurma(t) {
  const n = nivelDaTurma(t)
  const mais = t.turno === 'Integral' ? INTEGRAL : []
  if (!n || n < 10) return FUND
  if (n === 10) return [...MEDIO, 'ES', ...mais] // Espanhol: opcional, só na 1ª série e onde a escola oferta
  if (n < 13) return [...DIURNO, ...mais]
  if (n === 13) return [...MEDIO, 'XLP', 'XLI', 'XEF', 'XAR']
  if (n === 14) return [...MEDIO, 'XFL', 'XGE', 'XHI', 'XSO']
  if (n === 15) return [...MEDIO, 'XMA', 'XBI', 'XFS', 'XQU']
  if (n >= 30) return [...FUND, 'ER', 'CD']
  // EJA Médio noturno: Arte só na 1ª etapa; Filosofia e Sociologia na 1ª e na 2ª; Inglês e Educação Física só na 3ª
  if (t.turno === 'Noturno') return [...EJA, ...(n === 21 ? ['AR'] : []), ...(n < 23 ? ['FL', 'SO'] : ['LI', 'EF'])]
  return [...EJA, 'LI', 'EF', 'AR', 'FL', 'SO']
}
