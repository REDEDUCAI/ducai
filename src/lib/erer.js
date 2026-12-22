// Educação para as Relações Étnico-Raciais (ERER): fichas (public/erer.json), datas e base legal.
export const NOME_ERER = 'Educação para as Relações Étnico-Raciais'
export const BASE_LEGAL = 'LDB (Lei 9.394/1996), art. 26-A, com redação da Lei 11.645/2008; Lei 10.639/2003; Resolução CNE/CP 1/2004.'

let cache
export const carregarErer = () => (cache ||= fetch('/erer.json?v=1').then((r) => r.json()).catch(() => { cache = null; return [] }))

// Fichas da disciplina e do ano. "agora" = alguma habilidade da ficha está prevista para o trimestre no currículo
export const fichasDe = (fichas, bncc, comp, ano, tri) => fichas.filter((f) => f.comp === comp && f.ano === ano)
  .map((f) => ({ ...f, agora: doPeriodo(f, bncc, ano, tri).length > 0 }))
export const doPeriodo = (f, bncc, ano, tri) => f.habilidades.filter((c) => bncc.some((h) => h.c === c && h.a.includes(ano) && (h.tri || []).includes(tri)))
export const itemDaFicha = ({ id, tema, habilidades, atividade, material, avaliacao, fonte }) => ({ id, tema, habilidades, atividade, material, avaliacao, fonte })
export const temErer = (p) => (p?.erer || []).some((x) => x.tema?.trim())

// Datas de cada ano: mês-dia. A Semana Estadual segue o Calendário SEDU do ano; por isso só entra no ano conferido.
const DATAS = [
  ['03-21', 'Dia Nacional das Tradições das Raízes de Matrizes Africanas e Nações do Candomblé', 'Lei 14.519/2023'],
  ['04-19', 'Dia dos Povos Indígenas', 'Lei 14.402/2022'],
  ['05-13', 'Dia Estadual da Promoção de Igualdade Racial', 'Lei Estadual 11.212/2020', 'ES'],
  ['11-20', 'Dia Nacional de Zumbi e da Consciência Negra', 'Lei 14.759/2023'],
]
const SEMANAS = [['2027-11-15', '2027-11-19', 'Semana Estadual da Consciência Negra', 'Lei Estadual 11.212/2020', 'ES']]
// Datas entre "de" e "ate" (AAAA-MM-DD). As estaduais só aparecem para escolas do ES (ou sem escola definida)
export function datasErer(de, ate, uf) {
  const vale = (u) => !u || !uf || u === uf
  const anos = []; for (let a = +de.slice(0, 4); a <= +ate.slice(0, 4); a++) anos.push(a)
  const l = anos.flatMap((a) => DATAS.filter((d) => vale(d[3])).map(([md, titulo, base]) => ({ inicio: `${a}-${md}`, fim: `${a}-${md}`, titulo, base })))
  l.push(...SEMANAS.filter((s) => vale(s[4])).map(([inicio, fim, titulo, base]) => ({ inicio, fim, titulo, base })))
  return l.filter((d) => d.inicio <= ate && d.fim >= de).sort((a, b) => a.inicio.localeCompare(b.inicio))
}
