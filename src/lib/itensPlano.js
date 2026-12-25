// Itens dos cartões de /precos, montados a partir da tabela de planos (vazio = sem limite; 0 = não incluído).
// Cada cartão mostra só o que muda em relação ao plano anterior.
const EM_TODOS = ['Correção das provas pelo celular', 'Plano trimestral e semanal', 'Frequência, conteúdos e notas']
// Ordem de leitura nos cartões; recurso novo entra no fim
const ORDEM = ['resultado_habilidade', 'copiar_plano', 'boletim_pdf', 'conquistas', 'google_agenda', 'mapa_aprendizagem', 'cobertura_curricular', 'evidencias', 'recomposicao', 'coerencia', 'documentos', 'compartilhar', 'jornada', 'sala_modelos', 'erer_fichas']
const ordem = (l) => (ORDEM.indexOf(l.recurso) + 1) || 99
const qtd = (v, um, varios) => `${v} ${v === 1 ? um : varios}`
const lista = (x) => (x.length > 1 ? x.slice(0, -1).join(', ') + ' e ' + x.at(-1) : x[0])
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1)

export function itensPlano(linhas, plano) {
  const antes = { pago: 'gratis', premium: 'pago' }[plano]
  const de = Object.fromEntries(linhas.map((l) => [l.recurso, l]))
  const mudou = (r) => de[r] && de[r][plano] !== 0 && (!antes || de[r][plano] !== de[r][antes])
  const itens = []
  const partes = [['escolas', 'escola', 'escolas'], ['turmas', 'turma ativa', 'turmas ativas']].filter(([r]) => mudou(r))
  const limitadas = partes.filter(([r]) => de[r][plano] !== null)
  const livres = partes.filter(([r]) => de[r][plano] === null).map(([r, , varios]) => (r === 'turmas' ? 'turmas' : varios))
  if (limitadas.length) itens.push('Até ' + lista(limitadas.map(([r, um, varios]) => qtd(de[r][plano], um, varios))))
  if (mudou('sala_atividades') && de.sala_atividades[plano] === null) livres.push('atividades')
  if (livres.length) itens.push(maiuscula(lista(livres)) + ' sem limite')
  if (mudou('provas_turma_trimestre')) {
    const v = de.provas_turma_trimestre[plano]
    itens.push(v === null ? 'Provas sem limite' : qtd(v, 'prova', 'provas') + ' por turma em cada trimestre')
  }
  if (!antes) itens.push(...EM_TODOS)
  itens.push(...linhas.filter((l) => !l.quantidade && mudou(l.recurso)).sort((a, b) => ordem(a) - ordem(b)).map((l) => l.nome))
  if (mudou('sala_atividades') && de.sala_atividades[plano] !== null) itens.push(qtd(de.sala_atividades[plano], 'atividade salva', 'atividades salvas') + ' na DUCAI Sala')
  return itens
}
