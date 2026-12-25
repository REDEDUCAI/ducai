// Segunda etapa do login (aplicativo autenticador). Só pede o código de quem já ativou; o banco confere de novo (eh_admin).
export function nivelDoToken(token) {
  try { return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal || 'aal1' } catch { return 'aal1' }
}
export const fatorAtivo = (usuario) => usuario?.factors?.find((f) => f.factor_type === 'totp' && f.status === 'verified')
export const precisaCodigo = (sessao) => !!fatorAtivo(sessao?.user) && nivelDoToken(sessao.access_token) !== 'aal2'
export const soDigitos = (v) => v.replace(/\D/g, '').slice(0, 6)
