// Trilha de Retomada: depois da atividade, uma rodada curta (cerca de 5 minutos, até 5 questões) com as habilidades que o
// estudante errou. O resultado fica na posição da questão original, por isso habilidade e descritor saem das mesmas contas.
import { sorteio, missoesDe, habilidadesDe } from './feira.js'
import { PAUTAS } from './jornalPautas.js'
import { VIAGENS } from './maquinaViagens.js'
import { EXPERIENCIAS } from './laboratorioExperiencias.js'
import { BANCO as MUSEU } from './museu.js'
import { brasil, roteiro, tipos } from './galerias.js'
import { passeio } from './passeio.js'
import { CONTEUDOS, missoesDe as missoesExpedicao } from './expedicao.js'

export const MAXIMO = 5
const BANCOS = { jornal: PAUTAS, maquina: VIAGENS, laboratorio: EXPERIENCIAS, museu: MUSEU, brasil: brasil.BANCO, roteiro: roteiro.BANCO, tipos: tipos.BANCO, passeio: passeio.BANCO }

// Das posições erradas: primeiro uma de cada habilidade, depois as outras, até o máximo
const escolher = (erradas, hab) => {
  const primeiras = erradas.filter((i, n) => erradas.findIndex((k) => hab(k) === hab(i)) === n)
  return [...primeiras, ...erradas.filter((i) => !primeiras.includes(i))].slice(0, MAXIMO).sort((a, b) => a - b)
}
export const posicoes = (jogo, ano, tri, feitas) => {
  const habs = jogo === 'feira' || !BANCOS[jogo] ? habilidadesDe(ano, tri) : BANCOS[jogo][`${ano}-${tri}`].map((p) => p[0])
  return escolher([...feitas].flatMap((c, i) => (c === '0' ? [i] : [])), (i) => habs[i])
}
// Questões da mesma habilidade (e descritor) que não estavam nesta sessão
const outras = (banco, chave, [hab, desc, texto]) => Object.entries(banco).flatMap(([k, l]) => (k === chave ? [] : l.filter((p) => p[0] === hab && p[1] === desc && p[2] !== texto)))
export const temOutra = (jogo, ano, tri, i) => !BANCOS[jogo] || outras(BANCOS[jogo], `${ano}-${tri}`, BANCOS[jogo][`${ano}-${tri}`][i]).length > 0

export function itens(jogo, ano, tri, semente, feitas) {
  const lista = posicoes(jogo, ano, tri, feitas)
  if (!BANCOS[jogo]) { // Feira: mesma habilidade, com números novos
    const novas = missoesDe(ano, tri, `${semente}|retomada`)
    return lista.map((i) => novas[i])
  }
  const banco = BANCOS[jogo], chave = `${ano}-${tri}`, usadas = new Set()
  return lista.map((i) => {
    const r = sorteio(`${semente}|retomada|${chave}|${i}`), original = banco[chave][i]
    const opcoes = outras(banco, chave, original).filter((p) => !usadas.has(p))
    const p = opcoes.length ? r.de(opcoes) : original
    usadas.add(p)
    const [hab, , texto, pergunta, ok, e1, e2, e3, porque, obra, dica] = p
    return { id: i + 1, hab, texto, pergunta, ok, opcoes: r.mistura([ok, e1, e2, e3]), porque, ...(obra && { obra, dica }) }
  })
}

export function itensExpedicao(ano, tri, missoes) {
  const sessao = missoesExpedicao(ano, tri)
  const erradas = sessao.filter((m) => missoes[m.id] && !missoes[m.id].a)
  const banco = CONTEUDOS.flatMap((t) => missoesExpedicao(ano, t))
  const usadas = new Set(sessao.map((m) => m.texto))
  return escolher(erradas.map((m) => m.id - 1), (i) => sessao[i].hab).map((i) => {
    const m = sessao[i], outra = banco.find((x) => x.hab === m.hab && !usadas.has(x.texto))
    if (outra) usadas.add(outra.texto)
    return { ...(outra || m), id: m.id, repetida: !outra }
  })
}
