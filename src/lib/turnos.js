export const TURNOS = ['Matutino', 'Vespertino', 'Noturno', 'Integral']

// Trimestre de referência: o que está em curso hoje, ou o próximo
export function trimestreAtual(trimestres) {
  const hoje = new Date().toISOString().slice(0, 10)
  return trimestres.find((t) => hoje <= t.fim) || trimestres[trimestres.length - 1]
}
