import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { passeio, PONTOS, distancias, longe, tempo, meio } from '../src/lib/passeio.js'
import { itens } from '../src/lib/retomada.js'
import { registrosDaFeira } from '../src/lib/aprendizagemJogos.js'

const ler = (f) => JSON.parse(fs.readFileSync(new URL(`../public/${f}`, import.meta.url)))
const curriculo = ler('curriculo/AR.json')

test('Passeio: 10 missões, habilidades no currículo e alternativas equilibradas', () => {
  for (const ano of [6, 7, 8, 9]) {
    const banco = passeio.BANCO[`${ano}-1`]
    assert.equal(banco.length, 10)
    for (const p of banco) {
      assert.ok(curriculo.some((x) => x.c === p[0] + '/ES' && x.a.includes(ano)), p[0])
      assert.equal(new Set(p.slice(4, 8)).size, 4, p[3])
      assert.ok(p[4].length <= Math.max(...p.slice(5, 8).map((x) => x.length)) + 6, p[3])
    }
  }
})

test('Passeio: mapa, pontos, retomada e Aprendizagem', () => {
  const cidade = ler('passeio/guarapari.json')
  assert.equal(cidade.poi.length, passeio.salaDe(6, 1).obras.length)
  assert.equal(cidade.rota.length, cidade.poi.length - 1)
  assert.equal(ler('passeio/es.json').mun.length, 78)
  assert.equal(itens('passeio', 7, 1, 'x', '0'.repeat(10)).length, 5)
  const r = registrosDaFeira([{ id: 's', jogo: 'passeio', ano: 7, tri: 1, criado_em: '2027-03-01', feira_participantes: [{ aluno_id: 'a', feitas: '1'.repeat(10) }] }])
  assert.ok(r.length > 0 && r.every((x) => x.texto.startsWith('Passeio Capixaba')))
})

test('cada ponto tem história com fonte e fotos com crédito', () => {
  for (const p of PONTOS) {
    assert.ok(p.historia.length >= 2 && p.fonte, p.id)
    for (const f of p.fotos) assert.match(f.src.replace(/^\/passeio\/fotos\//, 'https://local/') + f.credito, /^(\/livres\/[0-9a-f]{12}\.webpFoto: .+CC BY-SA)|^https:\/\/(local\/.+Capixaba História|www\.ipatrimonio\.org\/.+\.jpg(Imagem: Secult-ES|Foto: SECTUR)|www\.ipatrimonio\.org\/.+\.jpgFoto: Câmara|es\.senac\.br\/.+\.jpegFoto: Senac-ES|www\.morrodomoreno\.com\.br\/.+\.jpgMorro do Moreno|grafittinews\.com\.br\/.+\.jpgGrafitti News|files\.ndeal\.app\/.+\.jpgReprodução: A Gazeta|www\.(guaraparivirtual|portal27)\.com\.br\/.+Reprodução: |(redezitta|cdn\.esbrasil)\.com\.br\/.+Reprodução: |biblioteca\.ibge\.gov\.br\/.+\.jpgAcervo da Biblioteca do IBGE)/)
  }
})

test('nenhuma foto se repete nos carrosséis', () => {
  const todas = PONTOS.flatMap((p) => p.fotos.map((f) => decodeURIComponent(f.src).split('/').pop().replace(/^\d+px-/, '')))
  assert.equal(new Set(todas).size, todas.length)
})

const ciGe = [...ler('curriculo/CI.json'), ...ler('curriculo/GE.json')]

test('Passeio: nenhuma foto se repete entre as duas trilhas', () => {
  const todas = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((t) => passeio.salaDe(6, t).obras.flatMap((id) => passeio.obraDe(id).fotos.map((f) => decodeURIComponent(f.src).split('/').pop().replace(/^\d+px-/, ''))))
  assert.equal(new Set(todas).size, todas.length)
})

test('Passeio Natureza e Praias: pontos no mapa, 10 missões e história com fonte', () => {
  for (const [tri, nome] of [[2, 'natureza'], [3, 'praias-sul'], [4, 'praias-centro'], [5, 'praias-pescaria'], [6, 'praias-norte'], [7, 'praias-setiba'], [9, 'montanhas']]) {
  const cidade = ler(`passeio/guarapari-${nome}.json`)
  for (const ano of [6, 7, 8, 9]) {
    assert.equal(passeio.BANCO[`${ano}-${tri}`].length, 10)
    const sala = passeio.salaDe(ano, tri)
    for (const h of passeio.habilidadesDe(ano, tri)) assert.ok(ciGe.some((x) => x.c === h && x.a.includes(ano)), `${h} ${ano}`)
    assert.equal(cidade.poi.length, sala.obras.length)
    assert.equal(cidade.rota.length, cidade.poi.length - 1)
    for (const p of sala.obras.map(passeio.obraDe)) assert.ok(p.historia.length === 2 && p.fonte)
    for (const p of passeio.BANCO[`${ano}-${tri}`]) {
      assert.equal(new Set(p.slice(4, 8)).size, 4, p[3])
      assert.ok(p[4].length <= Math.max(...p.slice(5, 8).map((x) => x.length)) + 6, p[3])
    }
  }
  }
})

test('distâncias entre os pontos saem da escala do mapa', () => {
  assert.equal(distancias({ poi: [[0, 0], [30, 40]], rota: [[[0, 0], [30, 40]]] })[1], 50)
  assert.equal(distancias({ poi: [[0, 0], [30, 40]], areas: [], rota: [[[0, 0], [30, 0], [30, 40]]] })[1], 560)
  assert.equal(longe(170), '150 m')
  assert.equal(longe(1240), '1,2 km')
  assert.equal(tempo(400), '5 min a pé')
  assert.equal(tempo(4000), '6 min de carro')
  assert.equal(tempo(4000, meio({ porto: [0, 0], embarque: 1 }, 0, 1)), 'carro até Perocão e barco')
  assert.equal(meio({ porto: [0, 0], embarque: 1 }, 1, 2), 'de barco')
})

test('Passeio Quilombos: Arte, três comunidades no mapa e 10 missões', () => {
  const cidade = ler('passeio/guarapari-quilombos.json')
  for (const ano of [6, 7, 8, 9]) {
    assert.equal(passeio.BANCO[`${ano}-8`].length, 10)
    for (const h of passeio.habilidadesDe(ano, 8)) assert.ok(curriculo.some((x) => x.c === h && x.a.includes(ano)), `${h} ${ano}`)
    assert.equal(cidade.poi.length, passeio.salaDe(ano, 8).obras.length)
    for (const p of passeio.BANCO[`${ano}-8`]) assert.ok(new Set(p.slice(4, 8)).size === 4 && p[4].length <= Math.max(...p.slice(5, 8).map((x) => x.length)) + 6, p[3])
  }
  assert.equal(cidade.rota.length, cidade.poi.length - 1)
})
