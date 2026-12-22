import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { datasErer, doPeriodo, fichasDe, temErer } from '../src/lib/erer.js'

const ler = (f) => JSON.parse(readFileSync(new URL('../public/' + f, import.meta.url)))
const fichas = ler('erer.json')

test('fichas: uma por ano (6º ao 9º) em cada disciplina, completas e com habilidade do currículo daquele ano', () => {
  assert.equal(fichas.length, 32)
  assert.equal(new Set(fichas.map((f) => f.id)).size, 32)
  for (const c of ['LP', 'AR', 'EF', 'LI', 'MA', 'CI', 'GE', 'HI']) {
    const cur = ler(`curriculo/${c}.json`)
    for (const ano of [6, 7, 8, 9]) {
      const [f, ...mais] = fichasDe(fichas, cur, c, ano, 1)
      assert.ok(f && !mais.length, c + ano)
      for (const k of ['tema', 'atividade', 'material', 'avaliacao', 'fonte']) assert.ok(f[k]?.trim(), `${c}${ano} sem ${k}`)
      for (const h of f.habilidades) assert.ok(cur.some((x) => x.c === h && x.a.includes(ano)), `${h} não é do ${ano}º ano`)
    }
  }
})

test('habilidade só entra no plano quando o currículo a prevê para o trimestre', () => {
  const cur = ler('curriculo/HI.json'), f = fichas.find((x) => x.id === 'HI8')
  assert.deepEqual(doPeriodo(f, cur, 8, 3), ['EF08HI20/ES'])
  assert.deepEqual(doPeriodo(f, cur, 8, 1), [])
})

test('datas: período, semana de 2027 e datas estaduais só no ES', () => {
  assert.deepEqual(datasErer('2027-11-15', '2027-11-21', 'ES').map((d) => d.inicio), ['2027-11-15', '2027-11-20'])
  assert.equal(datasErer('2027-05-10', '2027-05-16', 'MG').length, 0)
  assert.equal(datasErer('2027-05-10', '2027-05-16', 'ES').length, 1)
  assert.equal(datasErer('2027-02-01', '2027-02-28', 'ES').length, 0)
})

test('plano só conta com ERER quando a proposta tem tema', () => {
  assert.equal(temErer({ erer: [{ id: 'p1', tema: ' ' }] }), false)
  assert.equal(temErer({ erer: [{ id: 'p1', tema: 'Capoeira' }] }), true)
  assert.equal(temErer({}), false)
})
