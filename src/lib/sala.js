// DUCAI Sala: regras dos jogos (sem IA e sem serviço externo). Funções puras, testadas em tests/sala.test.js
export const JOGOS = {
  quiz: { nome: 'Quiz', icone: '❓', desc: 'Perguntas do banco e das dicas' },
  forca: { nome: 'Forca', icone: '🎈', desc: 'Descobrir a palavra sem estourar os balões' },
  cruzadinha: { nome: 'Cruzadinha', icone: '✏️', desc: 'Na tela ou impressa' },
  roleta: { nome: 'Roleta de Palavras', icone: '🎡', desc: 'Girar, revelar letras e ganhar dicas' },
}
export const NIVEIS = {
  facil: { nome: 'Fácil', erros: 8, dicas: 2, alternativas: 3 },
  medio: { nome: 'Médio', erros: 6, dicas: 1, alternativas: 4 },
  dificil: { nome: 'Difícil', erros: 4, dicas: 1, alternativas: 5 },
}
export const semAcento = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
export const soLetras = (s) => semAcento(s).replace(/[^A-Z]/g, '')
export const letrasDe = (s) => [...new Set(soLetras(s))]
export const sortear = (l) => l[Math.floor(Math.random() * l.length)]
export function embaralhar(l) {
  const v = [...l]
  for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [v[i], v[j]] = [v[j], v[i]] }
  return v
}

// Palavras prontas para jogar (sem linhas em branco)
export const palavrasValidas = (l) => (l || []).map((p) => ({ palavra: (p.palavra || '').trim(), dicas: (p.dicas || []).map((d) => d.trim()).filter(Boolean) })).filter((p) => soLetras(p.palavra).length > 1)
// Cruzadinha: de 2 a 15 letras, uma palavra só e com dica
export const palavrasCruzada = (l) => {
  const vistas = new Set()
  return palavrasValidas(l).filter((p) => { const s = soLetras(p.palavra); if (/\s/.test(p.palavra) || s.length > 15 || !p.dicas.length || vistas.has(s)) return false; vistas.add(s); return true })
}
// Quantidade mínima para cada jogo abrir
export function podeJogar(atividade, jogo) {
  const n = palavrasValidas(atividade?.palavras).length
  if (jogo === 'quiz') return (atividade?.questoes || []).length > 0 || comDica(atividade?.palavras).length >= 3
  if (jogo === 'cruzadinha') return palavrasCruzada(atividade?.palavras).length >= 3
  return n >= 1
}
const comDica = (l) => palavrasValidas(l).filter((p) => p.dicas.length)

// Resposta certa de uma questão do banco vira palavra; a dica é a pergunta (última frase do enunciado), que o professor pode ajustar
export function palavraDaQuestao(q) {
  const palavra = (q.alternativas?.[q.correta] || '').trim().replace(/[.;,]+$/, '')
  if (!/^[A-Za-zÀ-ÿ]+(?:[ -][A-Za-zÀ-ÿ]+)?$/.test(palavra) || palavra.length < 3 || palavra.length > 28) return null
  const texto = (q.enunciado || '').replace(/\s+/g, ' ').trim()
  const frases = texto.split(/(?<=[.!?])\s+/)
  return { palavra, dicas: [(frases[frases.length - 1] || texto).slice(-220)] }
}

// Perguntas do quiz: questões do banco + "qual palavra corresponde à dica?" feita com as palavras da atividade
const VF = /^(verdadeiro|falso|v|f|certo|errado)\.?$/i
export function montarQuiz(atividade, questoes, nivel = 'medio') {
  const doBanco = (questoes || []).filter((q) => q.alternativas?.length > 1 && q.alternativas[q.correta] != null).map((q) => {
    // Quando a imagem traz a questão inteira, as letras precisam ficar na ordem original
    const inteira = /^\/itens\/encceja-20/.test(q.imagem || '')
    const alts = q.alternativas.map((texto, i) => ({ texto, certa: i === q.correta }))
    return { texto: inteira ? '' : q.enunciado, imagem: q.imagem, fonte: q.fonte, habilidade: q.habilidade, alternativas: inteira || q.alternativas.every((a) => VF.test(a.trim())) ? alts : embaralhar(alts) }
  })
  const pares = comDica(atividade.palavras)
  const dasDicas = pares.length < 3 ? [] : pares.map((p) => {
    const outras = embaralhar(pares.filter((x) => soLetras(x.palavra) !== soLetras(p.palavra))).slice(0, NIVEIS[nivel].alternativas - 1)
    return { texto: p.dicas[0], alternativas: embaralhar([{ texto: p.palavra, certa: true }, ...outras.map((x) => ({ texto: x.palavra, certa: false }))]) }
  })
  return embaralhar([...doBanco, ...dasDicas])
}

// O que o quiz pode registrar na Aprendizagem: habilidades das questões do banco em que a turma errou.
// res[k]: true acertou, false errou, null = o professor não marcou resposta (não conta)
export function errosPorHabilidade(lista, res) {
  const h = {}
  lista.forEach((q, k) => { if (!q.habilidade || res[k] == null) return; const x = (h[q.habilidade] ||= { habilidade: q.habilidade, erros: 0, total: 0 }); x.total++; if (!res[k]) x.erros++ })
  return Object.values(h).filter((x) => x.erros).map((x) => ({ ...x, nivel: (x.total - x.erros) / x.total >= 0.6 ? 'parcial' : 'retomar' }))
}

// Cruzadinha: encaixa cada palavra onde ela mais cruza com as outras. Mesma lista = mesmo diagrama.
export function gerarCruzadinha(lista) {
  const itens = palavrasCruzada(lista).map((p) => ({ ...p, letras: soLetras(p.palavra) })).sort((a, b) => b.letras.length - a.letras.length || a.letras.localeCompare(b.letras))
  let melhor = null
  for (let inicio = 0; inicio < Math.min(itens.length, 6); inicio++) {
    const r = encaixar([itens[inicio], ...itens.filter((_, i) => i !== inicio)])
    if (!melhor || r.postas.length > melhor.postas.length || (r.postas.length === melhor.postas.length && r.area < melhor.area)) melhor = r
  }
  if (!melhor) return { linhas: 0, colunas: 0, casas: {}, palavras: [], fora: [] }
  const minL = Math.min(...melhor.postas.map((p) => p.l)), minC = Math.min(...melhor.postas.map((p) => p.c))
  const postas = melhor.postas.map((p) => ({ ...p, l: p.l - minL, c: p.c - minC })).sort((a, b) => a.l - b.l || a.c - b.c)
  const numeros = {}, casas = {}
  let n = 0
  for (const p of postas) {
    const k = p.l + ',' + p.c
    p.numero = numeros[k] ||= ++n
    p.casas = [...p.letras].map((x, i) => { const q = p.horizontal ? `${p.l},${p.c + i}` : `${p.l + i},${p.c}`; casas[q] = { letra: x, numero: casas[q]?.numero }; return q })
    casas[k].numero = p.numero
  }
  return {
    linhas: Math.max(...Object.keys(casas).map((k) => +k.split(',')[0])) + 1, colunas: Math.max(...Object.keys(casas).map((k) => +k.split(',')[1])) + 1,
    casas, palavras: postas, fora: melhor.fora.map((p) => p.palavra),
  }
}
function encaixar(itens) {
  const g = new Map(), postas = []
  const pos = (l, c, h, i) => (h ? [l, c + i] : [l + i, c])
  const em = (l, c) => g.get(l + ',' + c)
  const por = (p, l, c, horizontal) => { [...p.letras].forEach((x, i) => g.set(pos(l, c, horizontal, i).join(), x)); postas.push({ ...p, l, c, horizontal }) }
  const caixa = (extra = []) => {
    const ks = [...g.keys()].map((k) => k.split(',').map(Number)).concat(extra)
    const ls = ks.map((k) => k[0]), cs = ks.map((k) => k[1])
    return (Math.max(...ls) - Math.min(...ls) + 1) * (Math.max(...cs) - Math.min(...cs) + 1)
  }
  // Retorna quantos cruzamentos a posição tem, ou 0 se não couber
  const cruza = (s, l, c, h) => {
    const n = s.length, antes = pos(l, c, h, -1), depois = pos(l, c, h, n)
    if (em(...antes) || em(...depois)) return 0
    let x = 0
    for (let i = 0; i < n; i++) {
      const [a, b] = pos(l, c, h, i), atual = em(a, b)
      if (atual) { if (atual !== s[i]) return 0; x++ } else if (h ? em(a - 1, b) || em(a + 1, b) : em(a, b - 1) || em(a, b + 1)) return 0
    }
    return x === n ? 0 : x
  }
  por(itens[0], 0, 0, true)
  let resto = itens.slice(1), mudou = true
  while (resto.length && mudou) {
    mudou = false
    for (const p of [...resto]) {
      let m = null
      for (const [k, letra] of [...g]) {
        const [a, b] = k.split(',').map(Number)
        for (let i = 0; i < p.letras.length; i++) if (p.letras[i] === letra) for (const h of [true, false]) {
          const l = h ? a : a - i, c = h ? b - i : b, x = cruza(p.letras, l, c, h)
          if (!x) continue
          const area = caixa([[l, c], pos(l, c, h, p.letras.length - 1)])
          if (!m || x > m.x || (x === m.x && area < m.area)) m = { l, c, h, x, area }
        }
      }
      if (m) { por(p, m.l, m.c, m.h); resto = resto.filter((r) => r !== p); mudou = true }
    }
  }
  return { postas, fora: resto, area: caixa() }
}

// Equipes equilibradas: a diferença entre elas é de no máximo 1 aluno
export const CORES = ['#1f6fb2', '#c0392b', '#2e7d4f', '#b7791f', '#6b46c1', '#0e7c7b', '#b83280', '#4a5568']
export function sortearEquipes(ids, n) {
  const eqs = Array.from({ length: n }, (_, i) => ({ nome: 'Equipe ' + 'ABCDEFGH'[i], pontos: 0, alunos: [] }))
  embaralhar(ids).forEach((id, i) => eqs[i % n].alunos.push(id))
  return eqs
}
// Nome curto para a roleta: primeiro nome e a inicial do último
export const nomeCurto = (n) => { const p = (n || '').trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0] }
