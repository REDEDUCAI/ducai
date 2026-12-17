export const iso = (d) => d.toISOString().slice(0, 10)
// Segunda-feira da semana de uma data
export function segundaDe(d = new Date()) { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x }
// Relatório gerado na segunda: da segunda anterior até o domingo (véspera)
export function semanaDoRelatorio(hoje = new Date()) { const fim = segundaDe(hoje); fim.setDate(fim.getDate() - 1); const ini = new Date(fim); ini.setDate(ini.getDate() - 6); return [iso(ini), iso(fim)] }

