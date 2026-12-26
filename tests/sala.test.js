import test from 'node:test'
import assert from 'node:assert/strict'
import { gerarCruzadinha, montarQuiz, palavraDaQuestao, sortearEquipes, podeJogar, soLetras, palavrasValidas , errosPorHabilidade } from '../src/lib/sala.js'

const P = ['Mercúrio', 'Vênus', 'Terra', 'Marte', 'Júpiter', 'Saturno', 'Urano', 'Netuno', 'Cometa', 'Órbita'].map((palavra) => ({ palavra, dicas: ['Dica de ' + palavra] }))

test('cruzadinha: encaixa as palavras, sem conflito e sem palavra colada', () => {
  const c = gerarCruzadinha(P)
  assert.equal(c.palavras.length + c.fora.length, 10)
  assert.ok(c.palavras.length >= 9, 'fora: ' + c.fora)
  for (const p of c.palavras) assert.equal(p.casas.map((k) => c.casas[k].letra).join(''), soLetras(p.palavra))
  // Toda sequência de 2 ou mais letras no diagrama é uma palavra da lista
  const lista = new Set(c.palavras.map((p) => p.letras))
  const linha = (f, n, m) => { for (let i = 0; i < n; i++) { const t = Array.from({ length: m }, (_, j) => c.casas[f(i, j)]?.letra || ' ').join(''); for (const w of t.split(' ')) if (w.length > 1) assert.ok(lista.has(w), 'sequência inválida: ' + w) } }
  linha((i, j) => `${i},${j}`, c.linhas, c.colunas); linha((i, j) => `${j},${i}`, c.colunas, c.linhas)
})
test('cruzadinha: mesma lista gera o mesmo diagrama', () => assert.deepEqual(gerarCruzadinha(P), gerarCruzadinha(P)))
test('cruzadinha: ignora frase, palavra sem dica e repetida', () => {
  const c = gerarCruzadinha([...P.slice(0, 3), { palavra: 'Via Láctea', dicas: ['x'] }, { palavra: 'Sol', dicas: [] }, { palavra: 'terra', dicas: ['x'] }])
  assert.equal(c.palavras.length + c.fora.length, 3)
})
test('quiz: uma alternativa certa em cada pergunta e V/F fora de sorteio', () => {
  const qs = [{ enunciado: 'a', alternativas: ['Verdadeiro', 'Falso'], correta: 1 }, { enunciado: 'aberta', alternativas: [], correta: null }]
  const quiz = montarQuiz({ palavras: P }, qs)
  assert.equal(quiz.length, 11)
  for (const q of quiz) assert.equal(q.alternativas.filter((a) => a.certa).length, 1)
  assert.deepEqual(quiz.find((q) => q.texto === 'a').alternativas.map((a) => a.texto), ['Verdadeiro', 'Falso'])
})
test('questão do banco vira palavra só quando a resposta é curta', () => {
  assert.deepEqual(palavraDaQuestao({ enunciado: 'Texto. Qual gás aquece?', alternativas: ['metano.', 'x'], correta: 0 }), { palavra: 'metano', dicas: ['Qual gás aquece?'] })
  assert.equal(palavraDaQuestao({ enunciado: 'x', alternativas: ['4,7.'], correta: 0 }), null)
  assert.equal(palavraDaQuestao({ enunciado: 'x', alternativas: null, correta: null }), null)
})
test('equipes: ninguém fica de fora e a diferença é de no máximo 1', () => {
  const ids = Array.from({ length: 25 }, (_, i) => i), e = sortearEquipes(ids, 4)
  assert.deepEqual(e.flatMap((x) => x.alunos).sort((a, b) => a - b), ids)
  const t = e.map((x) => x.alunos.length); assert.ok(Math.max(...t) - Math.min(...t) <= 1)
})
test('jogos só abrem com conteúdo suficiente', () => {
  assert.equal(podeJogar({ palavras: [], questoes: [] }, 'quiz'), false)
  assert.equal(podeJogar({ palavras: [], questoes: ['x'] }, 'quiz'), true)
  assert.equal(podeJogar({ palavras: P.slice(0, 2) }, 'cruzadinha'), false)
  assert.equal(podeJogar({ palavras: P.slice(0, 1) }, 'forca'), true)
  assert.equal(palavrasValidas([{ palavra: ' ' }, {}]).length, 0)
})

test('quiz registra só as habilidades erradas, sem contar pergunta não marcada', () => {
  const l = [{ habilidade: 'A' }, { habilidade: 'A' }, { habilidade: 'B' }, { habilidade: 'C' }, {}]
  assert.deepEqual(errosPorHabilidade(l, [true, false, true, null, false]), [{ habilidade: 'A', erros: 1, total: 2, nivel: 'retomar' }])
})
