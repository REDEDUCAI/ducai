// Só o professor encaminha; o pedagógico (pedagogo, coordenação, admin) recebe, atende e reencaminha (usuário, 23/12/2026)
export const podeEncaminhar = (perfil) => perfil.papel === 'professor' && !perfil.coordenacao && !perfil.secretaria
export const TIPOS_ENCAMINHAMENTO = { pedagogico: 'Pedagógico', disciplinar: 'Disciplinar' }
export const recebeEncaminhamento = (perfil) => perfil.papel === 'admin' || perfil.papel === 'pedagogo' || !!perfil.coordenacao
