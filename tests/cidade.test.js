import test from 'node:test'
import assert from 'node:assert/strict'
import { MISSOES, PLACAS, LIXO, pontuar } from '../src/lib/cidade.js'

test('nível 1 vale no máximo 1000', () => {
  const m = Object.fromEntries(MISSOES.map((x) => [x.id, { a: true, d: false }]))
  assert.equal(pontuar(m, PLACAS.map((_, i) => i + 1), LIXO.map((_, i) => i + 1)).total, 1000)
  assert.equal(pontuar(m, [1, 1, 99], []).exp, 20)
  assert.equal(MISSOES.length, 10)
  for (const x of MISSOES) assert.ok(x.opcoes[x.ok] && x.fonte && x.porque)
})
