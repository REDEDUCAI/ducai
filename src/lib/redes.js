// Rede que abre marcada nas telas de administração: a da escola de quem está usando; sem escola, a rede municipal de Guarapari
export const redePadrao = (redes, perfil) => redes.find((r) => r.id === perfil?.escolas?.rede_id)
  || redes.find((r) => r.municipio === 'Guarapari' && r.tipo !== 'estadual') || redes[0]
