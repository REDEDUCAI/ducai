import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { OBRAS, SALAS } from '../src/lib/museuSalas.js'
import { BANCO, missoesDe, resultado } from '../src/lib/museu.js'
import { itens } from '../src/lib/retomada.js'
import { registrosDaFeira } from '../src/lib/aprendizagemJogos.js'

const curriculo = JSON.parse(fs.readFileSync(new URL('../public/curriculo/AR.json', import.meta.url)))
const chaves = [6, 7, 8, 9].flatMap((a) => [1, 2, 3].map((t) => [a, t]))

test('Museu: 12 museus, 5 obras com imagem e 10 missões, habilidades do currículo', () => {
  for (const [ano, tri] of chaves) {
    const banco = BANCO[`${ano}-${tri}`]
    assert.equal(banco.length, 10)
    assert.equal(new Set(SALAS[`${ano}-${tri}`][2].map((o) => o[0])).size, 5)
    for (const p of banco) {
      assert.ok(curriculo.some((x) => x.c === p[0] + '/ES' && x.a.includes(ano) && x.tri.includes(tri)), `${ano}-${tri} ${p[0]}`)
      assert.equal(p.length, 11, p[3])
      assert.ok(p.every((x, i) => i === 1 || x), p[3])
      assert.equal(new Set(p.slice(4, 8)).size, 4, p[3])
    }
  }
  for (const id of Object.keys(OBRAS)) assert.ok(fs.existsSync(new URL(`../public/museu/${id}.webp`, import.meta.url)), id)
})

test('Museu: o tamanho da alternativa não entrega a resposta', () => {
  const todas = Object.values(BANCO).flat(), ruins = []
  let maior = 0, menor = 0
  for (const p of todas) {
    const c = p[4].length, e = p.slice(5, 8).map((x) => x.length)
    if (c > Math.max(...e)) { maior++; if (c > Math.max(...e) + 6) ruins.push(`${p[0]} +${c - Math.max(...e)} ${p[4]}`) }
    if (c < Math.min(...e)) { menor++; if (c < Math.min(...e) - 8) ruins.push(`${p[0]} -${Math.min(...e) - c} ${p[4]}`) }
  }
  assert.deepEqual(ruins, [])
  assert.ok(maior / todas.length < 0.34 && menor / todas.length < 0.34, `maior ${maior}, menor ${menor}`)
})

test('Museu: registro, retomada e Aprendizagem', () => {
  assert.deepEqual(missoesDe(6, 1, 'a'), missoesDe(6, 1, 'a'))
  assert.equal(resultado(6, 1, '1---------').habilidades['EF69AR02-06/ES'].certas, 1)
  const volta = itens('museu', 6, 1, 'a', '0111111111')
  assert.equal(volta.length, 1)
  assert.ok(volta[0].obra && volta[0].dica && volta[0].id === 1)
  const r = registrosDaFeira([{ id: 's', jogo: 'museu', ano: 6, tri: 1, criado_em: '2027-03-01', feira_participantes: [{ aluno_id: 'a', feitas: '0---------' }] }])
  assert.deepEqual(r.map((x) => [x.habilidade, x.nivel]), [['EF69AR02-06/ES', 'retomar']])
})
