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

test('Expedição: respostas viram registro por habilidade na Aprendizagem', async () => {
  const { registrosDaExpedicao } = await import('../src/lib/aprendizagemJogos.js')
  const { calcularMapa } = await import('../src/lib/aprendizagem.js')
  const jogos = registrosDaExpedicao([{ id: 's', ano: 6, tri: 2, criado_em: '2027-03-01T10:00:00Z', expedicao_participantes: [
    { aluno_id: 'a', missoes: { 1: { a: true }, 2: { a: true }, 4: { a: false } }, extras: { rev1: { certas: 0, total: 1, hab: { EF06GE09: [0, 1] } } } }] }])
  const curriculo = ['EF06GE08A/ES', 'EF06GE08B/ES', 'EF06GE09/ES'].map((c) => ({ c, a: [6], t: '' }))
  const l = calcularMapa({ curriculo, ano: 6, hoje: '2027-03-02', alunos: [{ id: 'a' }], jogos })
  assert.deepEqual(l.map((x) => x.alunos.a.situacao), ['desenvolvimento', 'retomar', 'retomar'])
  assert.ok(l.every((x) => x.trabalhada.length === 1))
})

test('Expedição: com o reforço, toda habilidade de Geografia tem pelo menos 3 missões', () => {
  for (const ano of ANOS) {
    const conta = {}
    for (const tri of [1, 2, 3, 5, 6, 7]) {
      const l = missoesDe(ano, tri)
      assert.ok(l.length >= 1 && l.length <= 20, `${ano}º ${tri}`)
      for (const m of l) {
        conta[m.hab] = (conta[m.hab] || 0) + 1
        if (m.opcoes) assert.ok(m.opcoes.includes(m.ok) && new Set(m.opcoes).size === 4, m.texto)
        if (m.toque) assert.ok(CODIGOS[m.toque.camada].includes(m.toque.codigo), m.texto)
      }
    }
    for (const [h, n] of Object.entries(conta)) assert.ok(n >= 3, `${ano}º ${h}: ${n}`)
  }
})
