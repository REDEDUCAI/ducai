// Museu Brasileiro e Roteiro Cultural do ES: galerias (no lugar do trimestre), com as habilidades do ano do estudante.
import { montar, ANOS, obraDe as obraDoMet } from './museu.js'
import { OBRAS } from './museuSalas.js'
import { BRASIL, ROTEIRO } from './galeriasSalas.js'
import { OBRAS_GALERIAS } from './galeriasObras.js'
import { TIPOS } from './tiposSalas.js'
import { SOBRE, EXTRAS } from './galeriasSobre.js'
import { local } from './imagensLivres.js'

// As galerias usam imagens do Wikimedia Commons e, em Tipos de Arte, também o acervo do Met que já está no site
const obraDe = (id) => {
  if (OBRAS[id]) return { ...obraDoMet(id), sobre: SOBRE[id] }
  const [titulo, autor, data, som, relevo, src, credito] = OBRAS_GALERIAS[id]
  return { id, titulo, autor, data, som, relevo, src: local(src), credito: credito + ' · Wikimedia Commons', sobre: SOBRE[id] }
}
const porAno = (salas) => Object.fromEntries(ANOS.flatMap((ano) => Object.entries(salas).map(([n, s]) => [`${ano}-${n}`, s])))
const nomes = (salas) => Object.entries(salas).map(([n, s]) => [Number(n), s[0]])

// Acrescenta às salas as obras que são só para apreciar (sem missões)
const fazer = (jogo, salas) => {
  const a = montar(jogo, porAno(salas), obraDe), base = a.salaDe
  return { ...a, galerias: nomes(salas), salaDe: (ano, tri) => { const s = base(ano, tri); return { ...s, obras: [...s.obras, ...(EXTRAS[jogo][tri] || [])] } } }
}
export const brasil = fazer('brasil', BRASIL)
export const roteiro = fazer('roteiro', ROTEIRO)
export const tipos = fazer('tipos', TIPOS)
