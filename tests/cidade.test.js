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

test('5 níveis: 10 missões, 10 placas, respostas válidas e nada sobreposto', async () => {
  const { NIVEIS } = await import('../src/lib/cidadeNiveis.js')
  assert.deepEqual(Object.keys(NIVEIS), ['1', '2', '3', '4', '5'])
  for (const n of Object.values(NIVEIS)) {
    assert.equal(n.missoes.length, 10); assert.equal(n.placas.length, 10)
    n.missoes.forEach((m, i) => {
      assert.equal(m.id, i + 1); assert.equal(m.opcoes.length, 3); assert.ok(m.opcoes[m.ok] && m.porque && m.fonte && m.dica)
      const outros = [...n.missoes.filter((o) => o !== m).map((o) => [o.x, o.z]), ...n.placas]
      assert.ok(outros.every(([x, z]) => Math.hypot(x - m.x, z - m.z) >= 1.4), `${n.nome}: ${m.nome} sobreposta`)
    })
  }
})
