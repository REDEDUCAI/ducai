// Regras do mapa da aprendizagem, da cobertura e do assistente de coerência, com dados fictícios.
import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularMapa, verificarCoerencia, situacaoAluno, pontoQuestao, resumo, verbos, novasDepois, indice, dificuldadeTurma } from '../src/lib/aprendizagem.js'

const curriculo = [
  { c: 'EF06MA02/ES', a: [6], tri: [1], t: 'Reconhecer o sistema de numeração decimal', u: 'Números' },
  { c: 'EF06MA03', a: [6], tri: [1], t: 'Resolver e elaborar problemas com números naturais', u: 'Números' },
  { c: 'EF06MA32', a: [6], tri: [3], t: 'Interpretar e resolver situações com dados', u: 'Estatística' },
  { c: 'EF07MA01', a: [7], tri: [1], t: 'Resolver problemas com múltiplos', u: 'Números' },
]
const alunos = [{ id: 'a' }, { id: 'b' }]
const tris = [{ numero: 1, inicio: '2027-02-03', fim: '2027-05-15' }, { numero: 2, inicio: '2027-05-18', fim: '2027-08-30' }]
const base = { curriculo, ano: 6, hoje: '2027-04-01', alunos, trimestrais: [{ trimestre: 1, habilidades: ['EF06MA02/ES', 'EF06MA03'] }] }
const semana = (x = {}) => ({ id: 's1', semana_inicio: '2027-02-08', habilidades: ['EF06MA03'], nivelamento: [], aulas: [], quadro: [], ...x })
const prova = { id: 'p', titulo: 'Prova 1', tipo: 'avaliacao', data: '2027-03-10', questoes: ['q1', 'q2'], provas_alunos: [
  { aluno_id: 'a', ordem: [2, 1], respostas: [0, 1], corrigido_em: '2027-03-11' }, { aluno_id: 'b', ordem: [1, 2], respostas: [0, null], corrigido_em: '2027-03-11' }] }
const questoes = [{ id: 'q1', habilidade: 'EF06MA03', correta: 1 }, { id: 'q2', habilidade: 'EF06MA02', correta: 0 }]
const l = (m, c) => m.find((x) => x.h.c === c)

test('só planejada: não conta como trabalhada, avaliada nem evidenciada', () => {
  const x = l(calcularMapa(base), 'EF06MA03')
  assert.deepEqual([x.planejada.length, x.trabalhada.length, x.avaliada.length, x.evidencias.length], [1, 0, 0, 0])
  assert.equal(calcularMapa(base).some((y) => y.h.c === 'EF07MA01'), false) // só o ano da turma
})
test('trabalhada: diário no dia da aula, aula confirmada, plano cumprido ou aplicação registrada', () => {
  const aula = { data: '2027-02-09', habilidades: ['EF06MA03'] }
  const t = (s, diario) => l(calcularMapa({ ...base, semanais: [semana(s)], diario }), 'EF06MA03')
  assert.equal(t({ aulas: [aula] }, [{ data: '2027-02-09' }]).trabalhada.length, 1)
  assert.equal(t({ aulas: [{ ...aula, situacao: 'nao_aplicada' }] }, [{ data: '2027-02-09' }]).trabalhada.length, 0)
  assert.equal(t({ cumprido_em: 'x' }).trabalhada.length, 1)
  assert.equal(t({ aplicacao: 'parcial' }).trabalhada[0].parcial, true)
  assert.equal(t({ aplicacao: 'nao_aplicado', aulas: [aula] }, [{ data: '2027-02-09' }]).trabalhada.length, 0)
  assert.deepEqual(t({}).confirmar, ['s1']) // semana passada sem confirmação: pergunta
  assert.equal(t({ semana_inicio: '2027-03-29' }).confirmar.length, 0) // semana em curso: não pergunta
  assert.equal(l(calcularMapa({ ...base, diario: [{ data: '2027-02-09', conteudo: 'EF06MA02 – sistema decimal' }] }), 'EF06MA02/ES').trabalhada.length, 1)
})
test('avaliada: respeita a ordem embaralhada de cada aluno e o código sem /ES', () => {
  const m = calcularMapa({ ...base, provas: [prova], questoes })
  assert.equal(l(m, 'EF06MA03').avaliada[0].pct, 50)
  assert.equal(l(m, 'EF06MA03').alunos.a.situacao, 'desenvolvimento')
  assert.equal(l(m, 'EF06MA03').alunos.b.situacao, 'retomar')
  assert.equal(l(m, 'EF06MA02/ES').avaliada.length, 1)
  assert.deepEqual(resumo(m), { total: 3, planejada: 2, trabalhada: 0, avaliada: 2, evidenciada: 0 })
  assert.equal(indice([{ c: 'X1/ES' }, { c: 'X1' }])('X1').c, 'X1')
})
test('questão aberta vale 1, 0,5 ou 0; sem correção não entra', () => {
  const q = { formato: 'aberta', correta: 0 }
  assert.deepEqual([0, 1, 2, null].map((r) => pontoQuestao(q, r)), [1, 0.5, 0, null])
  assert.equal(pontoQuestao({ correta: 0 }, null), 0)
})
test('situação do aluno: vale o registro mais recente', () => {
  const p = (data, pct) => ({ tipo: 'prova', data, pct }), e = (data, nivel) => ({ tipo: 'evidencia', data, nivel })
  assert.equal(situacaoAluno([]), 'sem')
  assert.equal(situacaoAluno([e('2027-03-01', null)]), 'inicial')
  assert.equal(situacaoAluno([p('2027-03-01', 40), e('2027-03-20', 'parcial')]), 'desenvolvimento')
  assert.equal(situacaoAluno([p('2027-03-20', 80), p('2027-03-01', 70)]), 'consistente')
  assert.equal(situacaoAluno([e('2027-03-01', 'consistente'), p('2027-03-20', 50)]), 'retomar')
})
test('evidência de grupo vale para cada aluno marcado; a da turma toda não classifica ninguém', () => {
  const m = calcularMapa({ ...base, evidencias: [{ id: 1, habilidade: 'EF06MA03', data: '2027-03-01', alunos: ['a', 'b'], nivel: 'retomar', texto: 'x' }, { id: 2, habilidade: 'EF06MA02/ES', data: '2027-03-01', alunos: [], nivel: 'consistente', texto: 'y' }] })
  assert.deepEqual(l(m, 'EF06MA03').retomar, ['a', 'b'])
  assert.equal(l(m, 'EF06MA02/ES').contagem.sem, 2)
  assert.equal(l(m, 'EF06MA02/ES').evidencias.length, 1)
})
const coerencia = (x) => { const d = { ...base, ...x }; const linhas = calcularMapa(d); return { linhas, av: verificarCoerencia({ ...d, linhas, tris }) } }
const tem = (r, k) => r.av.filter((a) => a.chave.startsWith(k))
test('coerência: resolver problemas com atividade de copiar definição gera sugestão explicada', () => {
  const r = coerencia({ semanais: [semana({ quadro: [{ c: 'EF06MA03', conteudo: 'Copiar a definição de fração' }] })] })
  assert.equal(tem(r, 'verbo:').length, 1)
  assert.equal(tem(r, 'verbo:')[0].nivel, 'revisar')
  assert.match(tem(r, 'verbo:')[0].porque, /resolver/)
  assert.equal(tem(coerencia({ semanais: [semana({ quadro: [{ c: 'EF06MA03', metodologia: 'Resolução de Problemas' }] })] }), 'verbo:').length, 0)
  assert.equal(tem(coerencia({ semanais: [semana({ quadro: [{ c: 'EF06MA03', conteudo: 'Adição' }] })] }), 'verbo:').length, 0) // sem verbo não opina
  assert.equal(verbos('Avaliação')[0], undefined)
})
test('coerência: distribuição, avaliação sem aula, retomada sem intervenção', () => {
  const r = coerencia({ provas: [prova], questoes, semanais: [semana()] })
  assert.deepEqual(tem(r, 'distribuir:')[0].habilidades, ['EF06MA02/ES'])
  assert.equal(tem(r, 'prova:')[0].nivel, 'divergencia')
  assert.equal(tem(r, 'retomada:').length, 2)
  const c = coerencia({ provas: [prova], questoes, intervencoes: [{ id: 'i', habilidade: 'EF06MA03', titulo: 'R', status: 'andamento', alunos: ['b'], inicio: '2027-03-12' }] })
  assert.equal(tem(c, 'retomada:EF06MA03').length, 0)
  assert.equal(tem(coerencia({ provas: [{ ...prova, tipo: 'diagnostica' }], questoes }), 'prova:').length, 0)
})
test('ciclo: intervenção concluída pede nova evidência e some quando ela chega', () => {
  const i = { id: 'i', habilidade: 'EF06MA03', titulo: 'R', status: 'concluida', alunos: ['b'], inicio: '2027-03-12' }
  const e = { id: 'e', habilidade: 'EF06MA03', data: '2027-03-20', alunos: ['b'], nivel: 'parcial', texto: 'Resolveu sozinho' }
  assert.equal(tem(coerencia({ intervencoes: [i] }), 'reavaliar:').length, 1)
  const r = coerencia({ intervencoes: [i], evidencias: [e] })
  assert.equal(tem(r, 'reavaliar:').length, 0)
  assert.equal(novasDepois(l(r.linhas, 'EF06MA03'), i).length, 1)
})

test('rascunho não tira a habilidade da coerência; efetivado tira', () => {
  const i = { id: 'r', habilidade: 'EF06MA03', titulo: 'R', status: 'planejada', alunos: [], inicio: '2027-03-12' }
  const conta = (x) => tem(coerencia({ provas: [prova], questoes, intervencoes: [x] }), 'retomada:EF06MA03')
  assert.equal(conta(i).length, 1)
  assert.equal(conta(i)[0].acao.rotulo, 'Continuar o rascunho')
  assert.equal(conta({ ...i, estrategia: 'Em duplas' }).length, 1)
  assert.equal(conta({ ...i, status: 'andamento' }).length, 0)
})

test('um plano de intervenção com várias habilidades aparece em cada uma', () => {
  const i = { id: 'v', habilidade: 'EF06MA03', habilidades: ['EF06MA03', 'EF06MA05'], titulo: 'R', status: 'concluida', alunos: [], inicio: '2027-03-12' }
  const l = calcularMapa({ curriculo: [], ano: 6, hoje: '2027-03-20', intervencoes: [i] })
  assert.deepEqual(l.map((x) => [x.h.c, x.abertas.length, x.intervencoes.length]), [['EF06MA03', 0, 1], ['EF06MA05', 0, 1]])
  assert.equal(verificarCoerencia({ linhas: l, alunos: [], semanais: [], trimestrais: [], diario: [], decisoes: [], evidencias: [], intervencoes: [i], hoje: '2027-03-20', tris: [] }).filter((a) => a.chave === 'reavaliar:v').length, 1)
})

test('problema da turma: 50% ou mais dos alunos com registro', () => {
  assert.equal(dificuldadeTurma({ retomar: [1], contagem: { sem: 5, retomar: 1, consistente: 1 } }).turma, true)
  assert.equal(dificuldadeTurma({ retomar: [1], contagem: { retomar: 1, consistente: 2 } }).turma, false)
  assert.equal(dificuldadeTurma({ retomar: [], contagem: { sem: 3 } }).turma, false)
})
