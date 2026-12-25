import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { ANOS, JOGOS, missoesDe, revisaoDe } from '../src/lib/expedicao.js'

const ler = (f) => JSON.parse(fs.readFileSync(new URL('../public/expedicao/' + f, import.meta.url))).features.map((x) => x.properties.c)
const CODIGOS = { br: ler('brasil-estados.json'), mu: ler('mundo.json') }

test('Expedição: 10 missões válidas em cada ano e trimestre', () => {
  for (const ano of ANOS) for (const tri of [1, 2, 3, 4]) {
    const l = missoesDe(ano, tri)
    assert.equal(l.length, 10, `${ano}º ano, ${tri}º tri`)
    for (const m of l) {
      assert.ok(m.texto && m.porque && m.hab, m.texto)
      if (m.opcoes) assert.ok(m.opcoes.includes(m.ok) && new Set(m.opcoes).size === 4, m.texto)
      if (m.toque) assert.ok(CODIGOS[m.toque.camada].includes(m.toque.codigo), m.texto)
    }
  }
})

test('Expedição: os 3 jogos de revisão têm perguntas em todo ano e trimestre', () => {
  for (const ano of ANOS) for (const tri of [1, 2, 3, 4]) for (const j of JOGOS) {
    const n = revisaoDe(ano, tri, j.chave).length
    assert.ok(n >= 5 && n <= 10, `${ano}º ${tri}º ${j.chave}: ${n}`)
  }
})
