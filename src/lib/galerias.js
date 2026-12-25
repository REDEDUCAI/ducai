// Museu Brasileiro e Roteiro Cultural do ES: galerias (no lugar do trimestre), com as habilidades do ano do estudante.
import { montar, ANOS } from './museu.js'
import { BRASIL, ROTEIRO } from './galeriasSalas.js'
import { OBRAS_GALERIAS } from './galeriasObras.js'

const obraDe = (id) => { const [titulo, autor, data, som, relevo, src, credito] = OBRAS_GALERIAS[id]; return { id, titulo, autor, data, som, relevo, src, credito: credito + ' · Wikimedia Commons' } }
const porAno = (salas) => Object.fromEntries(ANOS.flatMap((ano) => Object.entries(salas).map(([n, s]) => [`${ano}-${n}`, s])))
const nomes = (salas) => Object.entries(salas).map(([n, s]) => [Number(n), s[0]])

export const brasil = { ...montar('brasil', porAno(BRASIL), obraDe), galerias: nomes(BRASIL) }
export const roteiro = { ...montar('roteiro', porAno(ROTEIRO), obraDe), galerias: nomes(ROTEIRO) }
