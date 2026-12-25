// Ferramentas de aprendizagem (pedido do usuário, 22/12/2026). Tudo aqui é cálculo puro, por regras, sem IA.
// Quatro dimensões que não se confundem: planejada (está no plano), trabalhada (a aula aconteceu),
// avaliada (caiu em prova corrigida) e evidenciada (há evidência registrada).

export const SITUACAO = {
  sem: { nome: 'Sem evidência', curto: 'Sem registro', icone: '–', dica: 'Ainda não há prova corrigida nem evidência deste aluno nesta habilidade.' },
  inicial: { nome: 'Evidência inicial', curto: 'Inicial', icone: '•', dica: 'Há evidência registrada, ainda sem classificação ou classificada como inicial.' },
  desenvolvimento: { nome: 'Em desenvolvimento', curto: 'Desenvolvendo', icone: '••', dica: 'O registro mais recente é uma evidência parcial ou uma prova com 60% ou mais de acerto.' },
  consistente: { nome: 'Evidência consistente', curto: 'Consistente', icone: '✓', dica: 'O registro mais recente é uma evidência consistente, ou uma prova com 60% ou mais depois de outro registro positivo.' },
  retomar: { nome: 'Precisa de retomada', curto: 'Retomar', icone: '↻', dica: 'O registro mais recente pede retomada ou é uma prova com menos de 60% de acerto na habilidade.' },
}
export const NIVEIS = { inicial: 'Inicial', parcial: 'Parcial', consistente: 'Consistente', retomar: 'Precisa retomar' }
export const TIPOS_EVIDENCIA = { observacao: 'Observação', producao: 'Produção do aluno', atividade: 'Atividade', avaliacao: 'Avaliação', outro: 'Outro' }
export const STATUS_INTERV = { planejada: 'Rascunho', andamento: 'Em andamento', concluida: 'Concluída', cancelada: 'Cancelada' }
export const REFERENCIA = 60 // % de acerto: mesma referência usada nos resultados das provas

const maisDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
export const dataBr = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '')
const RE_COD = /\bE[FM][A-Z0-9]+[a-z]?(?:-\d+)?(?:\/[A-Z]+)*/g // inclui Ensino Médio, itinerários e EJA; código desconhecido é ignorado

// Encontra a habilidade pelo código exato ou, se for única, pelo código sem o sufixo /ES
export function indice(curriculo) {
  const exato = new Map(), base = new Map()
  for (const h of curriculo) {
    if (!exato.has(h.c)) exato.set(h.c, h)
    const b = h.c.split('/')[0]
    base.set(b, base.has(b) && base.get(b)?.c !== h.c ? null : h)
  }
  return (c) => (c ? exato.get(c) || base.get(c.split('/')[0]) || null : null)
}

// Valor da resposta: objetiva e V/F valem 1 ou 0; aberta vale 1, 0,5 ou 0 (marcação do professor). null = ainda não corrigida
export function pontoQuestao(q, resposta) {
  if (!q) return null
  if (q.formato === 'aberta') return resposta == null ? null : [1, 0.5, 0][resposta] ?? null
  return q.correta == null ? null : resposta != null && resposta === q.correta ? 1 : 0
}

// Situação do aluno na habilidade a partir dos registros em ordem de data (vale o mais recente)
export function situacaoAluno(registros) {
  const l = [...registros].sort((a, b) => a.data.localeCompare(b.data))
  const u = l[l.length - 1]
  if (!u) return 'sem'
  const positivo = (r) => (r.tipo === 'prova' ? r.pct >= REFERENCIA : ['parcial', 'consistente'].includes(r.nivel))
  if (u.tipo === 'prova') return u.pct < REFERENCIA ? 'retomar' : l.slice(0, -1).some(positivo) ? 'consistente' : 'desenvolvimento'
  return { retomar: 'retomar', consistente: 'consistente', parcial: 'desenvolvimento' }[u.nivel] || 'inicial'
}

// Dificuldade da turma: alunos a retomar entre os que têm registro na habilidade (50% ou mais = problema da turma)
export const CORTE_TURMA = 50
export function dificuldadeTurma(l) {
  const com = Object.entries(l?.contagem || {}).reduce((s, [k, n]) => s + (k === 'sem' ? 0 : n), 0)
  const n = l?.retomar?.length || 0
  const pct = com ? Math.round((n / com) * 100) : 0
  return { n, com, pct, turma: com > 0 && n * 100 >= com * CORTE_TURMA, texto: `${n} de ${com} ${com === 1 ? 'aluno' : 'alunos'} com registro (${pct}%)` }
}

// Habilidades de um plano de intervenção (registros antigos têm só uma)
export const codigosDe = (i) => (i.habilidades?.length ? i.habilidades : [i.habilidade])

// Rascunho: plano ainda não efetivado. Não conta como tratado e a habilidade continua na Coerência.
export const rascunho = (i) => i.status === 'planejada'
// Mínimo para efetivar o plano
export const faltaParaEfetivar = (i) => [['objetivo', 'Objetivo'], ['estrategia', 'Estratégia']].filter(([k]) => !i[k]?.trim()).map(([, nome]) => nome)

export function calcularMapa({ curriculo, ano, hoje, trimestrais = [], semanais = [], diario = [], provas = [], questoes = [], evidencias = [], intervencoes = [], alunos = [], jogos = [] }) {
  // O mesmo código pode existir em mais de um ano: o da turma vem primeiro
  const doAno = curriculo.filter((h) => h.a?.includes(ano))
  const achar = indice([...doAno, ...curriculo.filter((h) => !h.a?.includes(ano))])
  const linhas = new Map()
  const linha = (c) => {
    const h = achar(c) || (c ? { c, t: '', u: 'Outras', tri: [], a: [] } : null)
    if (!h) return null
    if (!linhas.has(h.c)) linhas.set(h.c, { h, planejada: [], trabalhada: [], avaliada: [], evidencias: [], intervencoes: [], confirmar: [], alunos: {}, tris: new Set() })
    return linhas.get(h.c)
  }
  for (const h of doAno) linha(h.c)

  for (const p of trimestrais) for (const c of p.habilidades || []) {
    const l = linha(c); if (!l) continue
    l.planejada.push({ texto: `Plano do ${p.trimestre}º trimestre`, tri: p.trimestre }); l.tris.add(p.trimestre)
  }
  const aulasDia = new Set(diario.map((d) => d.data))
  for (const p of semanais) {
    const sit = p.aplicacao
    for (const c of new Set([...(p.habilidades || []), ...(p.nivelamento || [])])) {
      const l = linha(c); if (!l) continue
      const semana = `semana de ${dataBr(p.semana_inicio)}`
      l.planejada.push({ texto: `Plano semanal, ${semana}`, data: p.semana_inicio })
      const aulas = (p.aulas || []).filter((a) => a.data && (a.habilidades || []).includes(c))
      const dadas = aulas.filter((a) => a.situacao === 'aplicada' || (a.situacao !== 'nao_aplicada' && sit !== 'nao_aplicado' && a.data <= hoje && aulasDia.has(a.data)))
      if (dadas.length) dadas.forEach((a) => l.trabalhada.push({ texto: `Aula de ${dataBr(a.data)}`, data: a.data }))
      else if (sit === 'aplicado' || sit === 'parcial' || (p.cumprido_em && !sit)) {
        if (!aulas.length || aulas.some((a) => a.situacao !== 'nao_aplicada')) l.trabalhada.push({ texto: `Plano da ${semana}${sit === 'parcial' ? ' (aplicado em parte)' : ''}`, data: p.semana_inicio, parcial: sit === 'parcial' })
      } else if (!sit && maisDias(p.semana_inicio, 5) <= hoje && !(aulas.length && aulas.every((a) => a.situacao === 'nao_aplicada'))) l.confirmar.push(p.id)
    }
  }
  // Diário: o conteúdo registrado cita o código da habilidade
  for (const d of diario) for (const c of new Set((d.conteudo || '').match(RE_COD) || [])) {
    if (!achar(c)) continue
    const l = linha(c)
    if (!l.trabalhada.some((t) => t.data === d.data)) l.trabalhada.push({ texto: `Diário de ${dataBr(d.data)}`, data: d.data })
  }

  const ativos = new Set(alunos.map((a) => a.id))
  const regAluno = (l, id, r) => { if (ativos.has(id)) (l.alunos[id] ||= { registros: [] }).registros.push(r) }
  const q = Object.fromEntries(questoes.map((x) => [x.id, x]))
  for (const p of provas) {
    const porHab = {}
    for (const pa of p.provas_alunos || []) {
      if (!pa.corrigido_em) continue
      const dele = {}
      ;(pa.ordem || []).forEach((o, i) => {
        const qq = q[p.questoes[o - 1]], v = pontoQuestao(qq, pa.respostas?.[i])
        const l = v == null ? null : linha(qq.habilidade); if (!l) return
        const x = (dele[l.h.c] ||= { certo: 0, total: 0 }); x.certo += v; x.total++
      })
      for (const [c, x] of Object.entries(dele)) {
        const data = (p.data || pa.corrigido_em).slice(0, 10)
        const s = (porHab[c] ||= { certo: 0, total: 0, alunos: 0, data }); s.certo += x.certo; s.total += x.total; s.alunos++
        regAluno(linhas.get(c), pa.aluno_id, { tipo: 'prova', data, pct: Math.round((x.certo / x.total) * 100), certo: x.certo, total: x.total, texto: p.titulo, prova: p.id })
      }
    }
    for (const [c, s] of Object.entries(porHab)) linhas.get(c).avaliada.push({ texto: p.titulo, data: s.data, prova: p.id, tipo: p.tipo, pct: Math.round((s.certo / s.total) * 100), alunos: s.alunos })
  }
  for (const e of evidencias) {
    const l = linha(e.habilidade); if (!l) continue
    l.evidencias.push(e)
    for (const id of e.alunos || []) regAluno(l, id, { tipo: 'evidencia', data: e.data, nivel: e.nivel, texto: e.texto, id: e.id })
  }
  // Jogos (DUCAI Expedição): só entram habilidades do currículo deste componente; contam como trabalhada e evidenciada
  for (const e of jogos) {
    if (!achar(e.habilidade)) continue
    const l = linha(e.habilidade)
    if (!l.trabalhada.some((t) => t.data === e.data)) l.trabalhada.push({ texto: `DUCAI Expedição, ${dataBr(e.data)}`, data: e.data })
    l.evidencias.push(e)
    for (const id of e.alunos) regAluno(l, id, { tipo: 'evidencia', data: e.data, nivel: e.nivel, texto: e.texto, id: e.id })
  }
  for (const i of intervencoes) for (const c of new Set(codigosDe(i).map(linha))) c?.intervencoes.push(i)

  const cont = () => ({ sem: 0, inicial: 0, desenvolvimento: 0, consistente: 0, retomar: 0 })
  return [...linhas.values()].map((l) => {
    const contagem = cont()
    for (const a of alunos) { const x = (l.alunos[a.id] ||= { registros: [] }); x.registros.sort((m, n) => m.data.localeCompare(n.data)); x.situacao = situacaoAluno(x.registros); contagem[x.situacao]++ }
    const ord = (v) => v.sort((a, b) => (a.data || '').localeCompare(b.data || ''))
    ord(l.trabalhada); ord(l.avaliada); ord(l.evidencias)
    const retomar = alunos.filter((a) => l.alunos[a.id].situacao === 'retomar').map((a) => a.id)
    return { ...l, tris: [...new Set([...(l.h.tri || []), ...l.tris])], contagem, retomar, abertas: l.intervencoes.filter((i) => ['planejada', 'andamento'].includes(i.status) && !rascunho(i)),
      temRegistro: l.planejada.length + l.trabalhada.length + l.avaliada.length + l.evidencias.length + l.intervencoes.length > 0 }
  }).sort((a, b) => a.h.c.localeCompare(b.h.c))
}

export const resumo = (linhas) => ({
  total: linhas.length,
  planejada: linhas.filter((l) => l.planejada.length).length,
  trabalhada: linhas.filter((l) => l.trabalhada.length).length,
  avaliada: linhas.filter((l) => l.avaliada.length).length,
  evidenciada: linhas.filter((l) => l.evidencias.length).length,
})

// ===== Assistente de coerência =====
// Verbos agrupados pelo que pedem do aluno, do reconhecimento à criação (Taxonomia de Bloom revisada).
export const VERBOS = [
  [1, 'reconhecer e lembrar', /\b(copi\w*|reconhec\w*|identific\w*|list(ar|em|agem)|nomear|localiz\w*|memoriz\w*|citar|transcr\w*|repeti\w*|definic\w*|definir|conhecer|ler|leitura)\b/g],
  [2, 'compreender', /\b(explic\w*|descrev\w*|descric\w*|compar\w*|classific\w*|relacion\w*|interpret\w*|resum\w*|exemplific\w*|associ(ar|e|em|acao)|diferenci\w*|distingu\w*|compreend\w*|perceber|observ(ar|em|acao))\b/g],
  [3, 'aplicar', /\b(resolv\w*|resoluc\w*|calcul\w*|aplic(ar|em|acao)|utiliz\w*|usar|experiment\w*|pratic(ar|a|as)|constru\w*|demonstr\w*|medi(r|cao|coes)|represent(ar|acao)|exercit\w*|realizar|jogos?|simulac\w*|modelagem)\b/g],
  [4, 'analisar', /\b(analis\w*|investig\w*|inferi\w*|examin\w*|discut\w*|discuss\w*|debat\w*|pesquis\w*|estudo de casos?)\b/g],
  [5, 'avaliar e argumentar', /\b(avaliar|argument\w*|justific\w*|critic\w*|posicionar\w*|juri simulado)\b/g],
  [6, 'criar', /\b(criar|criac\w*|elabor\w*|produz\w*|produc\w*|planejar|projet\w*|propor|compor|invent\w*|formul(ar|acao))\b/g],
]
const semAcento = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function verbos(texto) {
  const t = semAcento(texto)
  return VERBOS.flatMap(([nivel, nome, re]) => [...t.matchAll(re)].map((m) => ({ nivel, nome, palavra: m[0], pos: m.index }))).sort((a, b) => a.pos - b.pos)
}
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`
const lista = (cs) => cs.slice(0, 8).join(', ') + (cs.length > 8 ? ` e mais ${cs.length - 8}` : '')

// Cada aviso: chave (para lembrar a decisão do professor), nivel (info | revisar | divergencia), titulo, texto, porque e ação
export function verificarCoerencia({ linhas, trimestrais = [], semanais = [], provas = [], tris = [], hoje, alunos = [] }) {
  const av = []
  const por = new Map(linhas.map((l) => [l.h.c, l]))
  const achar = indice(linhas.map((l) => l.h))
  const cod = (c) => achar(c)?.c || c
  const triDe = (d) => tris.find((t) => d >= maisDias(t.inicio, -6) && d <= t.fim)?.numero

  for (const p of trimestrais) {
    const t = tris.find((x) => x.numero === p.trimestre)
    if (t && t.inicio > hoje) continue
    const nas = new Set(semanais.flatMap((s) => [...(s.habilidades || []), ...(s.nivelamento || [])]).map(cod))
    const faltam = (p.habilidades || []).map(cod).filter((c) => !nas.has(c))
    if (faltam.length) av.push({ chave: `distribuir:${p.trimestre}:${faltam.length}`, nivel: t && t.fim < hoje ? 'revisar' : 'info', habilidades: faltam,
      titulo: `${plural(faltam.length, 'habilidade do', 'habilidades do')} ${p.trimestre}º trimestre ainda fora dos planos semanais`,
      texto: `${lista(faltam)}. Verifique se deseja distribuir nas próximas semanas.`, porque: 'Estão no plano trimestral, mas não aparecem em nenhum plano semanal desta turma.', acao: { rotulo: 'Abrir plano semanal', para: '/plano-semanal' } })
  }

  const semVerificar = []
  for (const s of semanais) {
    const codigos = [...new Set((s.habilidades || []).map(cod))]
    const tri = triDe(s.semana_inicio), pt = trimestrais.find((p) => p.trimestre === tri)
    const doTri = new Set((pt?.habilidades || []).map(cod))
    const fora = pt ? codigos.filter((c) => !doTri.has(c)) : []
    if (fora.length) av.push({ chave: `fora:${s.semana_inicio}:${fora.join('+')}`.slice(0, 200), nivel: 'revisar', habilidades: fora, titulo: `Semana de ${dataBr(s.semana_inicio)}: habilidade fora do plano trimestral`,
      texto: `${lista(fora)}. Se for retomada, o lugar dela é o bloco de nivelamento; se for conteúdo novo, vale incluir no plano do trimestre.`, porque: `O plano do ${tri}º trimestre não traz ${fora.length === 1 ? 'esta habilidade' : 'estas habilidades'}.`, acao: { rotulo: 'Abrir plano semanal', para: '/plano-semanal' } })
    const temVerif = s.avaliacao?.trim() || (s.aulas || []).some((a) => a.avaliacao?.trim() || a.marca) || (s.quadro || []).some((q) => q.marca)
    if (codigos.length && !temVerif) semVerificar.push(s)
    // Habilidade × atividade, pelo verbo principal da habilidade
    for (const c of codigos) {
      const h = achar(c), alvo = verbos(h?.t)[0]
      if (!alvo || alvo.nivel < 3) continue
      const q = (s.quadro || []).find((x) => cod(x.c) === c) || {}
      const partes = [q.conteudo, q.metodologia, q.observacao, s.atividades, ...(s.aulas || []).filter((a) => (a.habilidades || []).map(cod).includes(c)).flatMap((a) => [a.conteudo, a.metodologia])]
      const achados = verbos(partes.filter(Boolean).join(' . '))
      if (!achados.length) continue
      const maior = achados.reduce((m, v) => (v.nivel > m.nivel ? v : m))
      if (alvo.nivel - maior.nivel >= 2) av.push({ chave: `verbo:${s.id}:${c}`, nivel: 'revisar', habilidades: [c], titulo: `${c}: a atividade pode pedir menos do que a habilidade`,
        texto: `Na semana de ${dataBr(s.semana_inicio)}, a atividade registrada fala em “${maior.palavra}”. Verifique se deseja incluir um momento para o aluno ${alvo.nome}.`,
        porque: `A habilidade usa o verbo “${alvo.palavra}” (${alvo.nome}); no plano, o que aparece é “${maior.palavra}” (${maior.nome}).`, acao: { rotulo: 'Abrir plano semanal', para: '/plano-semanal' } })
    }
  }
  if (semVerificar.length) av.push({ chave: `verificacao:${semVerificar.length}`, nivel: 'info', habilidades: [], titulo: `${plural(semVerificar.length, 'plano semanal sem', 'planos semanais sem')} forma de verificação`,
    texto: `Semanas de ${semVerificar.slice(-6).map((s) => dataBr(s.semana_inicio).slice(0, 5)).join(', ')}. Indicar como a aprendizagem será observada ajuda a registrar a evidência depois.`, porque: 'O campo “Avaliação / verificação” está vazio e nenhuma aula foi marcada como avaliação.', acao: { rotulo: 'Abrir plano semanal', para: '/plano-semanal' } })

  for (const p of provas) {
    if (p.tipo === 'diagnostica') continue
    const cs = linhas.filter((l) => l.avaliada.some((a) => a.prova === p.id) && !l.trabalhada.length).map((l) => l.h.c)
    if (cs.length) av.push({ chave: `prova:${p.id}:${cs.length}`, nivel: 'divergencia', habilidades: cs, titulo: `“${p.titulo}” avaliou habilidade sem aula registrada`,
      texto: `${lista(cs)}. Confirme se a aula aconteceu ou se a habilidade ainda será trabalhada.`, porque: 'A prova foi corrigida, mas nem os planos semanais nem o diário mostram aula desta habilidade.', acao: { rotulo: 'Ver cobertura', aba: 'cobertura' } })
  }

  const semRetorno = linhas.filter((l) => l.trabalhada.length && !l.avaliada.length && !l.evidencias.length).map((l) => l.h.c)
  if (semRetorno.length) av.push({ chave: `evidencia:${semRetorno.length}`, nivel: 'info', habilidades: semRetorno, titulo: `${plural(semRetorno.length, 'habilidade trabalhada', 'habilidades trabalhadas')} sem avaliação e sem evidência`,
    texto: `${lista(semRetorno)}. Uma observação rápida já ajuda a saber como a turma está.`, porque: 'Há aula registrada, mas nenhuma prova corrigida nem evidência.', acao: { rotulo: 'Registrar evidência', evidencia: semRetorno[0] } })

  for (const l of linhas) {
    const cobertos = new Set(l.abertas.flatMap((i) => (i.alunos?.length ? i.alunos : alunos.map((a) => a.id))))
    const faltam = l.retomar.filter((id) => !cobertos.has(id))
    const t = dificuldadeTurma(l)
    if (faltam.length) av.push({ chave: `retomada:${l.h.c}:${faltam.length}:${l.avaliada.at(-1)?.data || l.evidencias.at(-1)?.data || ''}`, nivel: 'revisar', habilidades: [l.h.c], titulo: t.turma ? `${l.h.c}: problema da turma, ${t.pct}% com dificuldade` : `${l.h.c}: ${plural(faltam.length, 'aluno pode', 'alunos podem')} precisar de retomada`,
      texto: t.turma ? `Dificuldade em ${t.texto} na habilidade. Sugestão: retomar com a turma toda. Deseja criar um plano de recomposição?` : `Foram registradas dificuldades nesta habilidade (${t.texto}). Deseja criar um plano de recomposição?`, porque: `O registro mais recente ${faltam.length === 1 ? 'deste aluno' : 'destes alunos'} é uma prova com menos de ${REFERENCIA}% de acerto ou uma evidência marcada como “precisa retomar”, e não há plano de recomposição aberto.`, acao: l.intervencoes.some(rascunho) ? { rotulo: 'Continuar o rascunho', aba: 'recomposicao' } : { rotulo: 'Criar plano de recomposição', intervencao: l.h.c } })
    // Evidência da turma toda marcada como "precisa retomar" (a mais recente da turma)
    const daTurma = l.evidencias.filter((e) => !e.alunos?.length).at(-1)
    if (!faltam.length && daTurma?.nivel === 'retomar' && !l.abertas.length && !l.intervencoes.some((i) => novasDepois(l, i).length && (i.inicio || '') >= daTurma.data)) av.push({ chave: `retomada-turma:${l.h.c}:${daTurma.data}`, nivel: 'revisar', habilidades: [l.h.c], titulo: `${l.h.c}: a turma pode precisar de retomada`,
      texto: 'Deseja criar um plano de recomposição com a turma toda?', porque: `A evidência de ${dataBr(daTurma.data)}, da turma toda, foi marcada como “precisa retomar”.`, acao: l.intervencoes.some(rascunho) ? { rotulo: 'Continuar o rascunho', aba: 'recomposicao' } : { rotulo: 'Criar plano de recomposição', intervencao: l.h.c } })
    for (const i of l.intervencoes) {
      if (i.status === 'concluida' && !novasDepois(l, i).length) av.push({ chave: `reavaliar:${i.id}`, nivel: 'info', habilidades: [l.h.c], titulo: `“${i.titulo}” foi concluída sem nova evidência`,
        texto: 'Registre como os alunos estão agora para fechar o ciclo.', porque: 'Depois do início da recomposição não há prova corrigida nem evidência desta habilidade.', acao: { rotulo: 'Registrar evidência', evidencia: l.h.c, intervencao_id: i.id } })
      if (['planejada', 'andamento'].includes(i.status) && i.revisao && i.revisao < hoje) av.push({ chave: `revisao:${i.id}:${i.revisao}`, nivel: 'revisar', habilidades: [l.h.c], titulo: `“${i.titulo}” passou da data de revisão`,
        texto: `A revisão estava prevista para ${dataBr(i.revisao)}. Conclua ou marque uma nova data.`, porque: 'A recomposição continua aberta depois da data prevista de revisão.', acao: { rotulo: 'Abrir plano', aba: 'recomposicao' } })
    }
  }
  const ordem = { divergencia: 0, revisar: 1, info: 2 }
  // Um plano com várias habilidades gera o mesmo aviso em cada uma: fica só o primeiro
  return [...new Map(av.reverse().map((a) => [a.chave, a])).values()].reverse().sort((a, b) => ordem[a.nivel] - ordem[b.nivel])
}

// Registros da habilidade feitos depois do início da intervenção (não afirma causa, só mostra o que veio depois)
export function novasDepois(l, i) {
  if (!l) return []
  const ini = i.inicio || (i.criado_em || '').slice(0, 10)
  const grupo = new Set(i.alunos || [])
  const doGrupo = (ids) => !grupo.size || !ids?.length || ids.some((x) => grupo.has(x))
  return [...l.evidencias.filter((e) => e.intervencao_id === i.id || (e.data > ini && doGrupo(e.alunos))).map((e) => ({ data: e.data, texto: e.texto, nivel: e.nivel })),
    ...l.avaliada.filter((a) => a.data > ini).map((a) => ({ data: a.data, texto: `${a.texto} (${a.pct}% de acerto da turma)` }))].sort((a, b) => a.data.localeCompare(b.data))
}
