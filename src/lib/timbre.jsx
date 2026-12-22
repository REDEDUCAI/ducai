// Cabeçalho dos documentos da turma própria (conta autônoma): sai com a logo da rede da escola que o professor escolheu,
// a menos que ele desmarque em Minhas turmas ou que a rede não tenha logo (pedido do usuário, 22/12/2026).
export const usaTimbre = (turma) => !turma?.dono_id || (turma.timbre_rede !== false && !!turma.escolas?.redes?.logo)

// Só a rede municipal leva "Prefeitura Municipal"; as demais, o próprio nome
export const linhasDaRede = (rede) => (!rede?.tipo || rede.tipo === 'municipal'
  ? [`PREFEITURA MUNICIPAL DE ${(rede?.municipio || 'Guarapari').toUpperCase()}`, 'SECRETARIA MUNICIPAL DE EDUCAÇÃO']
  : rede.tipo === 'estadual' && rede.uf === 'ES' ? ['GOVERNO DO ESTADO DO ESPÍRITO SANTO', 'SECRETARIA DE ESTADO DA EDUCAÇÃO']
    : [(rede.nome || '').toUpperCase()])

export const NOTA_AUTONOMO = 'Documento elaborado pelo(a) professor(a) em Conta Pessoal da DUCAI.'
