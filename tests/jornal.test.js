import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { PAUTAS } from '../src/lib/jornalPautas.js'
import { pautasDe, resultado } from '../src/lib/jornal.js'
import { registrosDaFeira } from '../src/lib/aprendizagemJogos.js'

const curriculo = JSON.parse(fs.readFileSync(new URL('../public/curriculo/LP.json', import.meta.url)))
const chaves = [6, 7, 8, 9].flatMap((a) => [1, 2, 3].map((t) => [a, t]))

test('Jornal: 10 pautas por trimestre, habilidade e descritor tirados do currículo', () => {
  for (const [ano, tri] of chaves) {
    assert.equal(PAUTAS[`${ano}-${tri}`].length, 10)
    for (const p of PAUTAS[`${ano}-${tri}`]) {
      const [h, d] = p, c = curriculo.filter((x) => x.c === h && x.a.includes(ano) && x.tri.includes(tri))
      assert.ok(c.length, `${ano}-${tri} ${h}`)
      if (d) assert.ok(c.some((x) => x.d.includes(`D${d}_P`)), `${ano}-${tri} ${h} D${d}`)
      assert.equal(p.length, 9, p[3])
      assert.equal(new Set(p.slice(4, 8)).size, 4, p[3])
    }
  }
})

test('Jornal: o tamanho da alternativa não entrega a resposta', () => {
  const todas = Object.values(PAUTAS).flat(), ruins = []
  let maior = 0, menor = 0
  for (const p of todas) {
    const c = p[4].length, e = p.slice(5, 8).map((x) => x.length)
    if (c > Math.max(...e)) { maior++; if (c > Math.max(...e) + 4) ruins.push(`${p[0]} +${c - Math.max(...e)} ${p[4]}`) }
    if (c < Math.min(...e)) { menor++; if (c < Math.min(...e) - 6) ruins.push(`${p[0]} -${Math.min(...e) - c} ${p[4]}`) }
  }
  assert.deepEqual(ruins, [])
  assert.ok(maior / todas.length < 0.3 && menor / todas.length < 0.3, `maior ${maior}, menor ${menor}`)
})

test('Jornal: ordem sorteada por aluno; o registro segue a posição da pauta', () => {
  assert.deepEqual(pautasDe(6, 1, 'a'), pautasDe(6, 1, 'a'))
  assert.notDeepEqual(pautasDe(6, 1, 'a'), pautasDe(6, 1, 'b'))
  const posicoes = new Set()
  for (let s = 0; s < 50; s++) for (const m of pautasDe(6, 1, 's' + s)) posicoes.add(m.opcoes.indexOf(m.ok))
  assert.equal(posicoes.size, 4)
  assert.deepEqual(resultado(6, 1, '10--------').habilidades['EF06LP01/ES'], { certas: 1, feitas: 1 })
  const r = registrosDaFeira([{ id: 's', jogo: 'jornal', ano: 6, tri: 1, criado_em: '2027-03-01', feira_participantes: [{ aluno_id: 'a', feitas: '10--------' }] }])
  assert.deepEqual(r.map((x) => [x.habilidade, x.nivel]), [['EF06LP01/ES', 'parcial'], ['EF06LP03/ES', 'retomar']])
  assert.match(r[0].texto, /Redação do Jornal/)
})
