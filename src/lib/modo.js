import { supabase } from './supabase'

// Rede: trabalha na escola vinculada, com acompanhamento. Autônomo: minhas escolas e turmas, sem vínculo de rede.
// Administrador não usa Conta Pessoal: fica sempre no modo rede, mesmo sem escola vinculada (a retaguarda depende disso)
export const modoDe = (perfil) => (perfil?.papel === 'admin' || ((perfil?.escola_id || perfil?.semed?.length) && perfil.modo_trabalho !== 'autonomo' && perfil.escolas?.modo !== 'avulsa') ? 'rede' : 'autonomo')
// Uso autônomo é só do professor (inclui quem é professor e também tem função pedagógica): regra do usuário, 21/12/2026
export const podeAutonomo = (perfil) => (perfil?.papel_real || perfil?.papel) === 'professor'
// DUCAI Sala: aberta na Conta Pessoal e nas redes (regra do usuário, 22/12: o que há na Conta Pessoal vai para a rede)
export const temSala = () => true
export const podeRede = (perfil) => !!perfil?.semed?.length || (!!perfil?.escola_id && perfil.escolas?.modo !== 'avulsa')
// Equipe da rede: entra em uma escola por vez; nivelRede só existe enquanto ela está em uma escola (migration 0327)
export const semEscola = (perfil) => perfil?.papel !== 'admin' && modoDe(perfil) === 'rede' && !!perfil?.semed?.length && !perfil.escola_id
export const entrarEscolaRede = (escola) => supabase.rpc('entrar_escola_rede', { p_escola: escola || null })
// Administrador abre qualquer escola institucional com as funções de Gestão (migration 0330)
export async function administrarEscola(escola, destino = '/areadetrabalho') {
  const { error } = await entrarEscolaRede(escola)
  if (error) return 'Erro: ' + error.message
  localStorage.removeItem('ducai-ano'); sessionStorage.setItem('ducai-escola', '1')
  location.assign(destino)
  return ''
}
export const NIVEL_REDE = { gestao: 'Gestão', pedagogico: 'Pedagógico' }
// Faz o papel de supervisor da turma: o pedagogo definido nela ou a equipe da rede que está na escola
export const supervisiona = (perfil, turma) => !!turma && (turma.pedagogo_id === perfil.id || !!perfil.nivelRede)
export const trocarModo = (m) => supabase.rpc('definir_modo_trabalho', { p_modo: m })

// Escolas em que o professor pode criar turmas próprias: a vinculada + as de atuação autônoma
export async function minhasEscolas(perfil) {
  const { data } = await supabase.from('atuacoes').select('escolas(id,nome,inep,municipio,uf,rede_id,redes(nome,municipio,tipo))').eq('perfil_id', perfil.id)
  const lista = (data || []).map((a) => a.escolas).filter(Boolean)
  if (perfil.escola_id && !perfil.nivelRede && !lista.find((e) => e.id === perfil.escola_id)) lista.unshift({ id: perfil.escola_id, nome: perfil.escolas?.nome, redes: perfil.escolas?.redes, vinculada: true })
  return lista
}

// TROCAR VÍNCULO: rede (escola vinculada) ou autônomo numa das minhas escolas
export const selecionarVinculo = (modo, escola) => supabase.rpc('selecionar_vinculo', { p_modo: modo, p_escola: escola || null })
// Escola em que o autônomo está trabalhando agora (null = todas)
export const escolaAtiva = (perfil) => (modoDe(perfil) === 'autonomo' ? perfil?.escola_ativa_id || null : null)
// Escola de trabalho atual (contexto do planner e dos materiais) e a rede dela: o calendário vem sempre da rede da escola
export const escolaDoContexto = (perfil) => (modoDe(perfil) === 'autonomo' ? perfil?.escola_ativa_id || null : perfil?.escola_id || null)
export const municipioDoContexto = (perfil) => (modoDe(perfil) === 'autonomo' ? perfil?.ativa?.municipio : perfil?.escolas?.municipio) || null
export const redeDoContexto = (perfil) => (modoDe(perfil) === 'autonomo' ? perfil?.ativa?.rede_id || null : perfil?.escolas?.rede_id || perfil?.semed?.[0]?.rede_id || null)

// Padrão de exibição (decisão do usuário): Rede Municipal Cidade - Escola
export const rotuloRede = (r) => (r?.tipo === 'municipal' && r.municipio ? `Rede Municipal ${r.municipio}` : r?.nome) || 'Rede'
export const rotuloVinculo = (escola) => escola ? `${rotuloRede(escola.redes)} - ${escola.nome}` : ''

// Hierarquia da rede estadual do ES (pedido do usuário, 22/12/2026): Estado › SEDU › Superintendência › Escola
const mesmaCidade = (a, b) => (a || '').localeCompare(b || '', 'pt', { sensitivity: 'base' }) === 0
export const sreDe = (sres, municipio) => sres.find((s) => s.municipios.some((x) => mesmaCidade(x, municipio)))
export function trilhaEstadual(escola, sres) {
  if (escola?.redes?.tipo !== 'estadual' || escola.uf !== 'ES') return ''
  const sre = sreDe(sres, escola.municipio)
  return ['Estado do Espírito Santo', 'SEDU', sre?.nome, escola.nome].filter(Boolean).join(' › ')
}
