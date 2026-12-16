import { supabase } from './supabase'

// Rede: trabalha na escola vinculada, com acompanhamento. Autônomo: minhas escolas e turmas, sem vínculo de rede.
export const modoDe = (perfil) => (perfil?.escola_id && perfil.modo_trabalho !== 'autonomo' && perfil.escolas?.modo !== 'avulsa' ? 'rede' : 'autonomo')
export const podeRede = (perfil) => !!perfil?.escola_id && perfil.escolas?.modo !== 'avulsa'
export const trocarModo = (m) => supabase.rpc('definir_modo_trabalho', { p_modo: m })

// Escolas em que o professor pode criar turmas próprias: a vinculada + as de atuação autônoma
export async function minhasEscolas(perfil) {
  const { data } = await supabase.from('atuacoes').select('escolas(id,nome,inep,municipio,uf,rede_id)').eq('perfil_id', perfil.id)
  const lista = (data || []).map((a) => a.escolas).filter(Boolean)
  if (perfil.escola_id && !lista.find((e) => e.id === perfil.escola_id)) lista.unshift({ id: perfil.escola_id, nome: perfil.escolas?.nome, vinculada: true })
  return lista
}
