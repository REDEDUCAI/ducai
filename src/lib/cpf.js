// CPF: máscara e conferência dos dígitos verificadores (algoritmo oficial). A conferência final é feita no banco.
export const soDigitos = (v) => (v || '').replace(/\D/g, '').slice(0, 11)
export const formatarCpf = (v) => {
  const d = soDigitos(v)
  return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2')
}
export function cpfValido(v) {
  const c = soDigitos(v)
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const d = (s * 10) % 11; return d === 10 ? 0 : d }
  return dv(9) === +c[9] && dv(10) === +c[10]
}
export const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO']
export const MSG_CADASTRO = {
  cpf_invalido: 'CPF inválido. Confira os números digitados.',
  nascimento: 'Data de nascimento inválida (é preciso ter pelo menos 16 anos).',
  regiao: 'O Estado informado não corresponde à região fiscal deste CPF. Confira o Estado ou marque "Não sei / não lembro".',
  email_descartavel: 'Este e-mail é de um serviço temporário (descartável). Use um e-mail pessoal ou institucional.',
  cpf_existe: 'Este CPF já tem uma conta na DUCAI. Cada pessoa pode ter apenas uma conta.',
  ja_tem: 'Seu CPF já está registrado.',
}
