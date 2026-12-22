// Uso do plano gratuito (banco e arquivos): aviso a partir de 70% do limite.
const mb = (b) => Math.round(b / 1048576)
export const pertoDoLimite = (u) => u.bytes > u.limite * 0.7 || (u.arquivos || 0) > (u.limite_arquivos || Infinity) * 0.7
export const textoDoUso = (u) => `Espaço do banco: ${mb(u.bytes)} MB de ${mb(u.limite)} MB` + (u.limite_arquivos ? ` · arquivos: ${mb(u.arquivos)} MB de ${mb(u.limite_arquivos)} MB` : '') + ' (plano gratuito)'
