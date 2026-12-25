import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { brasil, roteiro } from '../src/lib/galerias.js'
import { itens } from '../src/lib/retomada.js'
import { registrosDaFeira } from '../src/lib/aprendizagemJogos.js'

const curriculo = JSON.parse(fs.readFileSync(new URL('../public/curriculo/AR.json', import.meta.url)))

test('Galerias: 10 missões, habilidades do ano no currículo, imagem com crédito', () => {
  for (const [nome, a, n] of [['brasil', brasil, 6], ['roteiro', roteiro, 4]]) {
    assert.equal(a.galerias.length, n)
    for (const ano of [6, 7, 8, 9]) for (const [g] of a.galerias) {
      const banco = a.BANCO[`${ano}-${g}`]
      assert.equal(banco.length, 10, `${nome} ${g}`)
      assert.equal(new Set(a.salaDe(ano, g).obras).size, 5)
      for (const p of banco) {
        assert.ok(curriculo.some((x) => x.c === p[0] + '/ES' && x.a.includes(ano)), p[0])
        assert.ok(p.every((x, i) => i === 1 || x), p[3])
        assert.equal(new Set(p.slice(4, 8)).size, 4, p[3])
      }
      for (const id of a.salaDe(ano, g).obras) { const o = a.obraDe(id); assert.ok(/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(o.src) && o.credito, id) }
    }
  }
})

test('Galerias: o tamanho da alternativa não entrega a resposta', () => {
  const todas = [brasil, roteiro].flatMap((a) => a.galerias.flatMap(([g]) => a.BANCO[`6-${g}`]))
  const maior = todas.filter((p) => p[4].length > Math.max(...p.slice(5, 8).map((x) => x.length)) + 6)
  const menor = todas.filter((p) => p[4].length < Math.min(...p.slice(5, 8).map((x) => x.length)) - 8)
  assert.deepEqual([...maior, ...menor].map((p) => p[3]), [])
  assert.ok(todas.filter((p) => p[4].length > Math.max(...p.slice(5, 8).map((x) => x.length))).length / todas.length < 0.34)
})

test('Galerias: retomada e Aprendizagem', () => {
  const erradas = '0'.repeat(10)
  const volta = itens('brasil', 7, 4, 'x', erradas)
  assert.equal(volta.length, 5)
  assert.ok(volta.every((m) => brasil.obraDe(m.obra)))
  const r = registrosDaFeira([{ id: 's', jogo: 'roteiro', ano: 8, tri: 4, criado_em: '2026-12-25', feira_participantes: [{ aluno_id: 'a', feitas: erradas }] }])
  assert.ok(r.length && r.every((x) => x.habilidade.includes('-08')))
})
