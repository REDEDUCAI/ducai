// Feira da Cidade: missões de Matemática do 6º ao 9º ano, 10 por trimestre, com as habilidades das Orientações Curriculares 2026 da SEDU-ES.
// Os números saem de um sorteio com semente (código do aluno + missão): cada estudante recebe os seus, e ao reabrir a questão é a mesma.
// tipo: 'n' = digitar número; 'o' = escolher; 't' = montar o valor com cédulas e moedas.

export function sorteio(semente) {
  let h = 2166136261
  for (const c of String(semente)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const r = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  r.int = (a, b) => a + Math.floor(r() * (b - a + 1))
  r.de = (l) => l[r.int(0, l.length - 1)]
  r.mistura = (l) => l.map((v) => [r(), v]).sort((a, b) => a[0] - b[0]).map((x) => x[1])
  r.varios = (n, a, b) => r.mistura(Array.from({ length: b - a + 1 }, (_, i) => a + i)).slice(0, n)
  return r
}

export const br = (v) => (Math.round(v * 100) / 100).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
const rs = (v) => 'R$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const lerNumero = (t) => {
  let s = String(t).replace(/R\$|\s|%/g, '').replace('−', '-')
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.')
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : null
}
export const acertou = (m, resposta) => {
  if (m.tipo === 'o') return resposta === m.ok
  const v = typeof resposta === 'number' ? resposta : lerNumero(resposta)
  return v !== null && Math.abs(v - m.ok) < (m.folga || 0.005)
}

const N = (texto, ok, porque, mais) => ({ tipo: 'n', texto, ok: Math.round(ok * 1e6) / 1e6, porque, ...mais })
const O = (r, texto, certa, erradas, porque, mais) => ({ tipo: 'o', texto, ok: certa, opcoes: r.mistura([certa, ...erradas]), porque, ...mais })
const T = (texto, ok, porque, mais) => ({ tipo: 't', texto, ok: Math.round(ok * 100) / 100, porque, ...mais })
const grafico = (tipo, titulo, dados) => ({ grafico: { tipo, titulo, dados } })
const tabela = (cab, linhas) => ({ tabela: { cab, linhas } })
const FRUTAS = ['banana', 'laranja', 'manga', 'abacaxi', 'goiaba', 'mamão']
const mdc = (a, b) => (b ? mdc(b, a % b) : a)

// ---------- números e operações ----------
const posicional = (r) => { const [a, b, c, d] = r.varios(4, 1, 9); const n = a * 10000 + b * 1000 + c * 100 + d * 10; return N(`O caixa da feira registrou R$ ${br(n)} no mês. Quanto vale o algarismo ${b} nesse número?`, b * 1000, `O ${b} está na unidade de milhar: ${br(b * 1000)}.`) }
const compraTroco = (r) => { const q = r.int(3, 8), p = r.int(5, 19) / 2, nota = r.de([100, 200]); return T(`Você comprou ${q} caixas de ${r.de(FRUTAS)} a ${rs(p)} cada e pagou com ${rs(nota)}. Monte o troco.`, nota - q * p, `${q} × ${br(p)} = ${br(q * p)}; ${nota} − ${br(q * p)} = ${br(nota - q * p)}.`) }
const divisao = (r) => { const cx = r.int(12, 24), n = r.int(15, 40), sobra = r.int(1, cx - 1); return N(`O feirante tem ${cx * n + sobra} ovos e vai arrumar em bandejas de ${cx}. Quantas bandejas ficam completas?`, n, `${cx * n + sobra} ÷ ${cx} = ${n} e sobram ${sobra}.`) }
const primo = (r) => { const p = r.de([13, 17, 19, 23, 29, 31, 37, 41, 43, 47]); const comp = r.mistura([15, 21, 25, 27, 33, 35, 39, 45, 49, 51]).slice(0, 3); return O(r, 'Qual destas quantidades de laranjas NÃO pode ser dividida em sacos com a mesma quantidade (mais de 1 laranja por saco e mais de 1 saco)?', String(p), comp.map(String), `${p} é número primo: só se divide por 1 e por ele mesmo.`) }
const mmc = (r) => { const [a, b] = r.de([[4, 6], [6, 8], [6, 9], [8, 12], [10, 15], [9, 12]]); return N(`A barraca de pastel repõe o estoque a cada ${a} dias e a de caldo de cana a cada ${b} dias. As duas repuseram hoje. Daqui a quantos dias vão repor juntas de novo?`, a * b / mdc(a, b), `É o menor múltiplo comum de ${a} e ${b}: ${a * b / mdc(a, b)}.`) }
const mdcKits = (r) => { const d = r.de([6, 8, 9, 12]), [a, b] = r.de([[3, 4], [4, 5], [2, 5], [3, 5]]); return N(`Há ${a * d} maçãs e ${b * d} peras para montar sacolas iguais, sem sobras. Qual é o maior número de sacolas possível?`, d, `É o máximo divisor comum de ${a * d} e ${b * d}: ${d}.`) }
const estimativa = (r) => { const m = r.de([100, 1000]), n = r.int(11, 98) * 100 + r.int(1, 99); return N(`A feira recebeu ${br(n)} visitantes. Aproxime esse número para o múltiplo de ${br(m)} mais próximo.`, Math.round(n / m) * m, 'Olhe o que vem depois da ordem pedida para saber se arredonda para cima ou para baixo.') }
const balanca = (r) => { const x = r.int(2, 9) * 50, a = r.int(2, 4), b = r.int(1, 5) * 100; return N(`A balança está equilibrada: de um lado ${a} pacotes iguais e um peso de ${b} g; do outro, pesos que somam ${a * x + b} g. Quantos gramas tem cada pacote?`, x, `Tirando ${b} g dos dois lados e dividindo por ${a}: ${x} g.`) }
const contagem = (r) => { const a = r.int(3, 5), b = r.int(2, 4), c = r.int(2, 3); return N(`O lanche da feira tem ${a} tipos de pastel, ${b} de suco e ${c} de doce. De quantas formas diferentes dá para escolher um de cada?`, a * b * c, `${a} × ${b} × ${c} = ${a * b * c}.`) }
const fluxograma = (r) => { const x = r.int(3, 20), m = r.int(2, 5), s = r.int(1, 9), corte = r.int(30, 60); const v = x * m + s; return N(`Siga o passo a passo do caixa: 1) pegue ${x}; 2) multiplique por ${m}; 3) some ${s}; 4) se o resultado for maior que ${corte}, tire 10; senão, some 10. Qual é o número final?`, v > corte ? v - 10 : v + 10, `${x} × ${m} + ${s} = ${v}, que ${v > corte ? 'é' : 'não é'} maior que ${corte}.`) }
const ordenarDec = (r) => { const b = r.int(2, 8); const l = [b + 0.5, b + 0.45, b + 0.09, b + 0.405].map((v) => v.toLocaleString('pt-BR')); return O(r, `Quatro bancas vendem o quilo do tomate por R$ ${l.join('; R$ ')}. Qual é o MENOR preço?`, 'R$ ' + l[2], ['R$ ' + l[0], 'R$ ' + l[1], 'R$ ' + l[3]], 'Compare primeiro os inteiros, depois décimos e centésimos.') }
const compararFr = (r) => { const l = r.de([['3/4', '2/3', '5/8', '1/2'], ['4/5', '3/4', '2/3', '3/5'], ['5/6', '3/4', '7/10', '2/3']]); return O(r, `Quatro barracas venderam estas frações do estoque: ${r.mistura(l).join(', ')}. Qual vendeu a maior parte?`, l[0], l.slice(1), 'Reduza ao mesmo denominador ou passe para decimal.') }
const fracDec = (r) => { const [a, b] = r.de([[1, 4], [3, 4], [2, 5], [3, 5], [7, 8], [3, 8], [9, 20], [7, 25]]); return N(`Uma barraca vendeu ${a}/${b} das melancias. Escreva essa fração como número decimal.`, a / b, `${a} ÷ ${b} = ${br(a / b)}.`, { folga: 0.0005 }) }
const fracQtd = (r) => { const d = r.int(3, 8), n = r.int(1, d - 1), k = r.int(6, 25); return N(`Das ${d * k} espigas de milho, ${n}/${d} foram vendidas pela manhã. Quantas espigas foram vendidas?`, n * k, `${d * k} ÷ ${d} × ${n} = ${n * k}.`) }
const somaFr = (r) => { const d = r.de([8, 10, 12]), a = r.int(2, d / 2), b = r.int(1, d / 2 - 1); const ok = `${a + b}/${d}`; return O(r, `De uma peça de queijo, ${a}/${d} foram vendidos de manhã e ${b}/${d} à tarde. Que fração foi vendida no dia?`, ok, [`${a + b}/${2 * d}`, `${a + b - 1}/${d}`, `${a + b + 1}/${d}`], 'Com o mesmo denominador, somam-se só os numeradores.') }
const decimais = (r) => { const p = r.int(12, 45) / 10, kg = r.de([1.5, 2.5, 3.5]); return N(`O quilo da ${r.de(FRUTAS)} custa ${rs(p)}. Quanto custam ${br(kg)} kg?`, p * kg, `${br(kg)} × ${br(p)} = ${br(p * kg)}.`, { folga: 0.011 }) }
const porcento = (r) => { const pct = r.de([10, 20, 25, 50, 75]), v = r.int(2, 30) * 20; return N(`Um artigo de ${rs(v)} está com ${pct}% de desconto. De quantos reais é o desconto?`, v * pct / 100, `${pct}% de ${v} = ${br(v * pct / 100)}.`) }
const acrescimo = (r) => { const pct = r.de([5, 10, 15, 20, 30]), v = r.int(3, 30) * 20, sobe = r() < 0.5; return T(`Uma rede de dormir custava ${rs(v)} e ${sobe ? 'aumentou' : 'baixou'} ${pct}%. Monte o novo preço.`, v * (1 + (sobe ? pct : -pct) / 100), `${pct}% de ${v} = ${br(v * pct / 100)}; ${sobe ? 'some' : 'tire'} esse valor.`) }
const sucessivos = (r) => { const v = r.int(2, 10) * 100, a = r.de([10, 20]), b = r.de([10, 30, 50]); return N(`Um fogão de ${rs(v)} teve ${a}% de desconto e depois mais ${b}% sobre o novo preço. Qual é o preço final, em reais?`, v * (1 - a / 100) * (1 - b / 100), 'O segundo desconto é calculado sobre o preço já reduzido.') }
const partilha = (r) => { const p = r.int(8, 60) * 5, d = r.int(2, 8) * 10; return N(`Dois irmãos dividem ${rs(2 * p + d)} da venda. Um recebe ${rs(d)} a mais que o outro. Quanto recebe o que ganha MENOS?`, p, `Tire a diferença e divida por 2: (${2 * p + d} − ${d}) ÷ 2 = ${p}.`) }
const inteiroOrd = (r) => { const l = r.varios(4, 1, 15).map((v) => -v); const menor = Math.min(...l); const fmt = (v) => `${v} °C`; return O(r, 'As câmaras frias da feira marcam estas temperaturas. Qual é a MAIS FRIA?', fmt(menor), l.filter((v) => v !== menor).map(fmt), 'Entre negativos, o mais distante de zero é o menor.') }
const saldo = (r) => { const a = r.int(20, 90), b = r.int(100, 200), c = r.int(10, 60); return N(`A barraca começou o dia devendo R$ ${a} (saldo −${a}), recebeu R$ ${b} e depois pagou R$ ${c} ao fornecedor. Qual é o saldo?`, -a + b - c, `−${a} + ${b} − ${c} = ${-a + b - c}.`) }
const opInteiros = (r) => { const q = r.int(3, 9), p = r.int(4, 12), t = r.int(5, 40); return N(`Uma banca teve ${q} dias com prejuízo de R$ ${p} em cada um e, depois, um lucro de R$ ${t}. Qual é o resultado final? Use sinal negativo para prejuízo.`, -q * p + t, `${q} × (−${p}) + ${t} = ${-q * p + t}.`) }
const estrutura = (r) => { const p = r.int(3, 9), q = r.int(4, 12), t = r.int(10, 30); return O(r, `"${q} cocos a R$ ${p} cada, mais uma taxa de R$ ${t}". Qual problema tem a MESMA estrutura de cálculo?`, `${q + 1} dias de aluguel a um valor fixo por dia, mais uma entrada`, [`Repartir ${q * p} cocos igualmente entre ${q} pessoas`, `Pagar ${q} contas e receber troco de uma nota`, `Somar o preço de ${q} produtos diferentes`], 'Os dois são: quantidade × valor unitário + parte fixa.') }
const razao = (r) => { const [a, b] = r.de([[2, 3], [3, 4], [2, 5], [3, 5]]), k = r.int(6, 20); return N(`No suco da feira, a razão entre polpa e água é de ${a} para ${b}. Com ${b * k} copos de água, quantos copos de polpa são necessários?`, a * k, `${a}/${b} = ${a * k}/${b * k}.`) }
const multRac = (r) => { const q = r.int(3, 12), d = r.de([2, 4, 5]); return N(`Cada pote leva 1/${d} kg de doce. Quantos potes dá para encher com ${q} kg?`, q * d, `${q} ÷ 1/${d} = ${q} × ${d} = ${q * d}.`) }
const potencia = (r) => { const b = r.int(2, 5), e = r.int(3, 4); return N(`Cada nível de embalagem da feira guarda ${b} do nível anterior (caixas, pacotes, saquinhos). Quanto vale ${b}${e === 4 ? '⁴' : '³'}?`, b ** e, `${Array(e).fill(b).join(' × ')} = ${b ** e}.`) }
const expoenteNeg = (r) => { const b = r.de([2, 4, 5, 10]); return N(`Calcule, na forma decimal: ${b}⁻² (usado na etiqueta de uma embalagem em miniatura).`, 1 / (b * b), `${b}⁻² = 1/${b * b}.`, { folga: 0.0005 }) }
const raiz = (r) => { const l = r.int(7, 25); return N(`Um canteiro quadrado da horta da feira tem ${l * l} m². Quantos metros mede cada lado?`, l, `√${l * l} = ${l}.`) }
const reais = (r) => { const a = r.de([16, 25, 36, 49]), b = r.int(2, 4); return N(`Calcule: ${a}^(1/2) + ${b}³.`, Math.sqrt(a) + b ** 3, `${a}^(1/2) = √${a} = ${Math.sqrt(a)}; ${b}³ = ${b ** 3}.`) }
const cientifica = (r) => { const a = r.int(12, 98) / 10, e = r.int(4, 6); const c = (m, x) => `${br(m)} × 10${'⁰¹²³⁴⁵⁶⁷⁸⁹'[x]}`; return O(r, `O estado movimentou R$ ${br(a * 10 ** e)} em feiras. Como se escreve esse valor em notação científica?`, c(a, e), [c(a, e + 1), c(a, e - 1), c(a * 10, e - 1)], 'Na notação científica o primeiro fator fica entre 1 e 10.') }
const irracional = (r) => O(r, 'Qual destes números é irracional?', r.de(['√2', '√3', '√5', 'π']), r.mistura(['√49', '0,333...', '7/11', '2,75', '√81']).slice(0, 3), 'O irracional tem representação decimal infinita e não periódica.')
const reta = (r) => { const n = r.int(2, 8), q = n * n + r.int(2, n); return O(r, `Uma banca mede √${q} m de comprimento. Entre quais números inteiros está essa medida?`, `${n} e ${n + 1}`, [`${n - 1} e ${n}`, `${n + 1} e ${n + 2}`, `${n + 2} e ${n + 3}`], `${n * n} < ${q} < ${(n + 1) ** 2}.`) }

// ---------- proporcionalidade, álgebra e funções ----------
const direta = (r) => { const q = r.int(3, 6), p = r.int(2, 9), n = q * r.int(2, 5); return N(`${q} pamonhas custam ${rs(q * p)}. Quanto custam ${n}, em reais?`, n * p, `Cada uma custa ${rs(p)}; ${n} × ${p} = ${n * p}.`) }
const inversa = (r) => { const [a, t, b] = r.de([[3, 8, 4], [4, 6, 8], [2, 9, 6], [5, 8, 10], [6, 4, 8]]); return N(`${a} pessoas montam as barracas em ${t} horas. No mesmo ritmo, quantas horas levam ${b} pessoas?`, a * t / b, `O trabalho é o mesmo: ${a} × ${t} = ${b} × ${a * t / b}.`) }
const natureza = (r) => { const [t, ok] = r.de([['A quantidade de queijo e o valor a pagar, com preço fixo por quilo', 'Diretamente proporcionais'], ['O número de vendedores e o tempo para atender a mesma fila, no mesmo ritmo', 'Inversamente proporcionais'], ['A idade do feirante e o preço que ele cobra', 'Não proporcionais']]); return O(r, `${t}. Essas grandezas são:`, ok, ['Diretamente proporcionais', 'Inversamente proporcionais', 'Não proporcionais'].filter((x) => x !== ok), 'Direta: uma dobra, a outra dobra. Inversa: uma dobra, a outra cai pela metade.') }
const razaoGrandezas = (r) => { const t = r.int(2, 5), v = r.int(12, 24) * 5; return N(`O caminhão da feira percorreu ${v * t} km em ${t} horas. Qual foi a velocidade média, em km/h?`, v, `${v * t} ÷ ${t} = ${v}.`) }
const densidade = (r) => { const vol = r.int(2, 8), d = r.int(8, 14) / 10; return N(`${br(vol)} litros de mel pesam ${br(vol * d)} kg. Qual é a densidade, em kg por litro?`, d, `${br(vol * d)} ÷ ${vol} = ${br(d)}.`, { folga: 0.0005 }) }
const variavel = (r) => { const f = r.int(10, 30), p = r.int(2, 9); return O(r, `O carreto cobra R$ ${f} fixos mais R$ ${p} por caixa. Sendo n o número de caixas, qual expressão dá o preço?`, `${f} + ${p}n`, [`${p} + ${f}n`, `${f + p}n`, `${f} + ${p} + n`], 'A parte fixa não depende de n; a outra é multiplicada por n.') }
const sequencia = (r) => { const a = r.int(2, 8), d = r.int(3, 7), n = r.int(10, 20); return N(`Latas empilhadas seguem a sequência ${[0, 1, 2, 3].map((i) => a + i * d).join(', ')}, … Qual é o ${n}º termo?`, a + (n - 1) * d, `Soma-se ${d} a cada passo: ${a} + ${n - 1} × ${d}.`) }
const regra = (r) => { const [a, b] = r.varios(2, 2, 7); return O(r, `As bancas em fila usam ${[1, 2, 3].map((n) => a * n + b).join(', ')} estacas para 1, 2 e 3 bancas. Qual expressão dá o total para n bancas?`, `${a}n + ${b}`, [`${a + b}n`, `${b}n + ${a}`, `n + ${a}`], 'Teste a expressão com n = 1, 2 e 3.') }
const recursiva = (r) => { const a = r.int(2, 5), k = r.de([2, 3]); return N(`Uma receita começa com ${a} bolinhos e, a cada rodada, faz ${k === 2 ? 'o dobro' : 'o triplo'} da anterior. Quantos faz na 5ª rodada?`, a * k ** 4, `${[0, 1, 2, 3, 4].map((i) => a * k ** i).join(', ')}.`) }
const figural = (r) => { const b = r.int(1, 4), n = r.int(8, 15); return N(`Numa vitrine, a figura 1 tem ${1 + b} potes, a figura 2 tem ${4 + b}, a figura 3 tem ${9 + b}. Quantos potes tem a figura ${n}?`, n * n + b, `O padrão é n² + ${b}.`) }
const equacao = (r) => { const x = r.int(4, 25), a = r.int(3, 8), b = r.int(5, 40); return N(`${a} bilhetes iguais mais R$ ${b} de estacionamento custaram R$ ${a * x + b}. Quanto custa cada bilhete?`, x, `${a}x + ${b} = ${a * x + b}, então x = ${x}.`) }
const valorNum = (r) => { const p = r.int(3, 9), q = r.int(2, 8), x = r.int(3, 8), y = r.int(2, 6); return N(`O lucro é dado por ${p}x − ${q}y, em que x são os bolos vendidos e y os bolos perdidos. Calcule para x = ${x * 3} e y = ${y}.`, p * x * 3 - q * y, `${p} × ${x * 3} − ${q} × ${y} = ${p * x * 3 - q * y}.`) }
const parReta = (r) => { const x = r.int(2, 8), y = r.int(2, 8); const par = (a, b) => `(${a}, ${b})`; return O(r, `x pastéis e y sucos somam ${x + 2 * y} reais: x + 2y = ${x + 2 * y}. Qual par (x, y) está nessa reta?`, par(x, y), [par(y + 1, x + 1), par(x + 1, y), par(x, y + 1)], 'Substitua x e y na equação.') }
const sistema = (r) => { const a = r.int(8, 25), b = r.int(3, 20); return N(`Na barraca há galinhas e coelhos: ${a + b} cabeças e ${2 * a + 4 * b} pés. Quantos são os coelhos?`, b, `x + y = ${a + b} e 2x + 4y = ${2 * a + 4 * b}; y = ${b}.`) }
const quadraticaSimples = (r) => { const l = r.int(4, 15), k = r.int(2, 5); return N(`${k} tapetes quadrados iguais cobrem ${k * l * l} m². Qual é a medida do lado de cada um, em metros?`, l, `${k}x² = ${k * l * l}, então x² = ${l * l} e x = ${l} (medida positiva).`) }
const quadratica = (r) => { const x = r.int(5, 20), b = r.int(2, 8); return N(`Um estande retangular tem largura x metros e comprimento x + ${b} metros. A área é ${x * (x + b)} m². Quanto mede a largura?`, x, `x² + ${b}x − ${x * (x + b)} = 0; a raiz positiva é ${x}.`) }
const fatora = (r) => { const a = r.int(2, 9), s = () => `(x + ${a})`; return O(r, `A área de um painel é x² − ${a * a}. Qual é a forma fatorada?`, `${s()}(x − ${a})`, [`(x − ${a})²`, `${s()}²`, `x(x − ${a * a})`], 'Diferença de dois quadrados.') }
const funcao = (r) => { const f = r.int(10, 30), p = r.int(3, 9), x = r.int(8, 30); return N(`O preço de uma encomenda é f(x) = ${p}x + ${f}, com x em unidades. Quanto é f(${x})?`, p * x + f, `${p} × ${x} + ${f} = ${p * x + f}.`) }

// ---------- geometria e medidas ----------
const poligono = (r) => { const l = [['triângulo', 3], ['quadrado', 4], ['pentágono', 5], ['hexágono', 6], ['octógono', 8]]; const [n, v] = r.de(l); return O(r, `O toldo da barraca tem a forma de um polígono regular com ${v} lados. Qual é o nome dele?`, n, r.mistura(l.filter((x) => x[0] !== n)).slice(0, 3).map((x) => x[0]), `${v} lados: ${n}.`) }
const triangulo = (r) => { const a = r.int(5, 12); const [l, ok] = r.de([[[a, a, a], 'Equilátero'], [[a, a, a - 2], 'Isósceles'], [[a, a + 1, a + 2], 'Escaleno']]); return O(r, `Uma bandeirinha triangular tem lados de ${r.mistura(l).join(' cm, ')} cm. Quanto aos lados, ela é:`, ok, ['Equilátero', 'Isósceles', 'Escaleno', 'Retângulo'].filter((x) => x !== ok).slice(0, 3), 'Conte quantos lados têm a mesma medida.') }
const angulo = (r) => { const n = r.de([3, 4, 5, 6, 8, 10, 12]); return N(`A roda de prêmios está dividida em ${n} partes iguais. Quantos graus tem o ângulo de cada parte?`, 360 / n, `360° ÷ ${n} = ${360 / n}°.`) }
const cartesiano = (r) => { const x = r.int(1, 8), y = x > 4 ? r.int(1, x - 1) : r.int(x + 1, 9); const par = (a, b) => `(${a}, ${b})`; return O(r, `No mapa quadriculado da feira, a barraca de doces fica ${x} unidades à direita da entrada e ${y} unidades acima. Qual é o par ordenado dela?`, par(x, y), [par(y, x), par(x, y + 1), par(x + 1, y)], 'Primeiro a distância na horizontal (x), depois na vertical (y).') }
const unidades = (r) => { const [de, para, f] = r.de([['kg', 'g', 1000], ['m', 'cm', 100], ['L', 'mL', 1000], ['h', 'min', 60]]); const v = r.int(2, 9) + 0.5; return N(`Converta: ${br(v)} ${de} = quantos ${para}?`, v * f, `1 ${de} = ${f} ${para}.`) }
const tempo = (r) => { const h = r.int(6, 10), m = r.de([10, 20, 35, 50]), d = r.int(70, 190); return N(`A feira abriu às ${h}h${m} e o último freguês chegou ${d} minutos depois. Quantos minutos se passaram desde a meia-noite até a chegada dele?`, h * 60 + m + d, `${h} × 60 + ${m} + ${d} = ${h * 60 + m + d}.`) }
const planta = (r) => { const c = r.int(3, 9), l = r.int(2, 6); return N(`Na planta baixa da praça, na escala 1 cm : 2 m, a área de alimentação é um retângulo de ${c} cm por ${l} cm. Qual é a área real, em m²?`, 4 * c * l, `As medidas reais são ${2 * c} m e ${2 * l} m.`) }
const ampliacao = (r) => { const l = r.int(2, 8), k = r.de([2, 3]); return N(`Um quadrado de lado ${l} m teve os lados multiplicados por ${k}. Quantas vezes a área aumentou?`, k * k, `${l * l} m² passa a ${(l * k) ** 2} m².`) }
const figuraSemelhante = (r) => { const a = r.int(3, 8), b = r.int(a + 1, 12), k = r.int(2, 4); return N(`O cartaz de ${a} cm × ${b} cm será ampliado sem deformar. A menor medida passará a ${a * k} cm. Quanto medirá a maior?`, b * k, `A razão de ampliação é ${k}.`) }
const area = (r) => { const b = r.int(4, 14), h = r.int(3, 10), [n, f] = r.de([['um triângulo de base', 0.5], ['um paralelogramo de base', 1]]); return N(`A lona tem a forma de ${n} ${b} m e altura ${h} m. Qual é a área, em m²?`, b * h * f, f === 1 ? 'Base × altura.' : 'Base × altura ÷ 2.') }
const trapezio = (r) => { const a = r.int(4, 8), b = a + r.int(2, 6), h = r.int(2, 8) * 2; return N(`O piso de um estande é um trapézio com bases ${b} m e ${a} m e altura ${h} m. Qual é a área, em m²?`, (a + b) * h / 2, '(base maior + base menor) × altura ÷ 2.') }
const areaComposta = (r) => { const c = r.int(6, 12), l = r.int(4, 8), q = r.int(2, 3); return N(`O palco é um retângulo de ${c} m × ${l} m do qual se retirou um quadrado de ${q} m de lado num canto. Qual é a área que sobrou, em m²?`, c * l - q * q, `${c * l} − ${q * q}.`) }
const volume = (r) => { const a = r.int(2, 8), b = r.int(2, 6), c = r.int(2, 5); return N(`Um caixote mede ${a} dm × ${b} dm × ${c} dm. Qual é o volume, em dm³?`, a * b * c, 'Comprimento × largura × altura.') }
const litros = (r) => { const [a, b, c] = [r.int(3, 8), r.int(2, 5), r.int(2, 4)]; return N(`A caixa d'água da lanchonete mede ${a} dm × ${b} dm × ${c} dm. Quantos litros cabem?`, a * b * c, '1 dm³ = 1 litro.') }
const m3 = (r) => { const v = r.int(2, 9) / 2; return N(`O tanque de peixes da feira tem ${br(v)} m³. Quantos litros são?`, v * 1000, '1 m³ = 1.000 litros.') }
const cilindro = (r) => { const raio = r.int(2, 5), h = r.int(4, 10); return N(`Um tambor cilíndrico tem raio ${raio} dm e altura ${h} dm. Usando π = 3,14, quantos litros cabem?`, 3.14 * raio * raio * h, `3,14 × ${raio}² × ${h}.`, { folga: 0.02 }) }
const circulo = (r) => { const d = r.int(2, 12) * 10; return N(`A mesa redonda tem ${d} cm de diâmetro. Usando π = 3,14, quantos centímetros de fita contornam a borda?`, 3.14 * d, 'Comprimento = π × diâmetro.', { folga: 0.02 }) }
const raioCirc = (r) => { const raio = r.int(3, 15); return N(`Para marcar a roda de capoeira, gira-se um barbante de ${raio} m preso a um prego. Qual é o diâmetro da circunferência, em metros?`, 2 * raio, 'O diâmetro é o dobro do raio.') }
const anguloInterno = (r) => { const n = r.de([3, 4, 5, 6, 8, 10]); return N(`O quiosque é um polígono regular de ${n} lados. Quantos graus mede cada ângulo interno?`, 180 - 360 / n, `(${n} − 2) × 180° ÷ ${n}.`) }
const existencia = (r) => { const a = r.int(4, 9), b = r.int(5, 10); const t = (x, y, z) => `${x} m, ${y} m e ${z} m`; return O(r, 'Com quais três varas é possível montar um triângulo para a armação?', t(a, b, a + b - 1), [t(a, b, a + b + 2), t(1, a, a + 3), t(2, 3, b + 6)], 'Cada lado precisa ser menor que a soma dos outros dois.') }
const paralelas = (r) => { const a = r.int(5, 16) * 5, sup = r() < 0.5; return N(`Duas ruas paralelas da feira são cortadas por uma viela, que forma um ângulo de ${a}° com a primeira. Quanto mede o ângulo ${sup ? 'colateral interno (suplementar)' : 'correspondente'} na segunda rua?`, sup ? 180 - a : a, sup ? 'Colaterais internos somam 180°.' : 'Correspondentes são iguais.') }
const inscrito = (r) => { const c = r.int(3, 16) * 10; return N(`Na praça circular, um arco corresponde a um ângulo central de ${c}°. Quanto mede o ângulo inscrito que enxerga o mesmo arco?`, c / 2, 'O ângulo inscrito é a metade do central.') }
const pitagoras = (r) => { const [a, b, c] = r.de([[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [9, 12, 15]]), k = r.int(1, 3); return N(`Um cabo vai do topo de um poste de ${a * k} m até o chão, a ${b * k} m do pé do poste. Qual é o comprimento do cabo, em metros?`, c * k, 'Teorema de Pitágoras.') }
const metricas = (r) => { const [m, n] = r.de([[4, 9], [2, 8], [3, 12], [4, 16], [9, 16]]); return N(`No telhado em forma de triângulo retângulo, a altura relativa à hipotenusa a divide em trechos de ${m} m e ${n} m. Quanto mede a altura?`, Math.sqrt(m * n), 'h² = m × n.') }
const semelhanca = (r) => { const h = r.int(2, 4), s = r.int(1, 3), k = r.int(3, 6); return N(`Uma estaca de ${h} m faz sombra de ${s} m. No mesmo instante, o poste da feira faz sombra de ${s * k} m. Qual é a altura do poste, em metros?`, h * k, 'Os triângulos são semelhantes: as medidas são proporcionais.') }
const quadrilatero = (r) => { const [t, ok] = r.de([['quatro lados iguais, mas ângulos que não são retos', 'Losango'], ['quatro ângulos retos e lados vizinhos diferentes', 'Retângulo'], ['só um par de lados paralelos', 'Trapézio'], ['quatro lados iguais e quatro ângulos retos', 'Quadrado']]); return O(r, `O estande tem ${t}. Que quadrilátero é?`, ok, ['Losango', 'Retângulo', 'Trapézio', 'Quadrado'].filter((x) => x !== ok), 'Compare lados, paralelismo e ângulos.') }
const lugarGeom = (r) => { const [t, ok] = r.de([['ficar à mesma distância das entradas A e B', 'Na mediatriz do segmento AB'], ['ficar à mesma distância das duas ruas que formam uma esquina', 'Na bissetriz do ângulo da esquina']]); return O(r, `O bebedouro deve ${t}. Onde instalar?`, ok, ['Na mediatriz do segmento AB', 'Na bissetriz do ângulo da esquina', 'Em qualquer ponto da calçada', 'Na circunferência de centro A'].filter((x) => x !== ok).slice(0, 3), 'Mediatriz: equidistante de dois pontos. Bissetriz: equidistante dos lados do ângulo.') }
const vistas = (r) => { const [s, ok] = r.de([['cilindro em pé', 'Círculo'], ['cone em pé', 'Círculo'], ['prisma de base triangular apoiado na base', 'Triângulo'], ['pirâmide de base quadrada apoiada na base', 'Quadrado']]); return O(r, `Vista exatamente de cima, a embalagem em forma de ${s} parece um:`, ok, ['Círculo', 'Triângulo', 'Quadrado', 'Pentágono'].filter((x) => x !== ok), 'A vista superior mostra o contorno visto de cima.') }

// ---------- probabilidade e estatística ----------
const prob = (r) => { const [a, b] = r.de([[3, 7], [2, 8], [5, 15], [4, 6], [6, 14], [9, 11]]); return N(`Na pescaria há ${a} peixes premiados e ${b} sem prêmio. Qual é a probabilidade, em %, de pescar um premiado?`, 100 * a / (a + b), `${a} em ${a + b}.`) }
const probDois = (r) => { const a = r.de([2, 4]), b = r.de([5, 10]); return N(`Gira-se uma roleta com ${a} cores iguais e depois outra com ${b} números iguais. Qual é a probabilidade, em %, de sair uma cor E um número escolhidos antes?`, 100 / (a * b), `Eventos independentes: 1/${a} × 1/${b}.`) }
const media = (r) => { const m = r.int(20, 60), a = r.int(1, 9), b = r.int(1, 9); const l = r.mistura([m - a, m - b, m, m + a, m + b]); return N(`Uma barraca vendeu, em 5 dias: ${l.join(', ')} pastéis. Qual foi a média diária?`, m, `A soma é ${5 * m}; dividida por 5.`) }
const mediana = (r) => { const l = r.varios(5, 3, 30); const o = [...l].sort((x, y) => x - y); return N(`Preços anotados, em reais: ${l.join(', ')}. Qual é a mediana?`, o[2], `Em ordem: ${o.join(', ')}; a mediana é o valor do meio.`) }
const moda = (r) => { const [a, b, c] = r.varios(3, 34, 44); return N(`Números de sandália vendidos: ${r.mistura([a, a, a, b, b, c]).join(', ')}. Qual é a moda?`, a, 'A moda é o valor que mais aparece.') }
const semana = (r) => ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'].map((d) => [d, r.int(3, 30) * 5])
const lerBarras = (r) => { const d = semana(r), [a, b] = r.mistura(d).slice(0, 2); return N(`Pelo gráfico, quantos cocos foram vendidos na ${a[0]} e na ${b[0]} juntas?`, a[1] + b[1], `${a[1]} + ${b[1]}.`, grafico('barras', 'Cocos vendidos', d)) }
const totalGraf = (r) => { const d = semana(r); return N('Pelo gráfico, quantos litros de caldo de cana foram vendidos na semana toda?', d.reduce((s, x) => s + x[1], 0), d.map((x) => x[1]).join(' + '), grafico('barras', 'Litros de caldo de cana', d)) }
const setores = (r) => { const [a, b, c] = r.de([[50, 30, 20], [45, 35, 20], [40, 35, 25], [60, 25, 15]]), t = r.int(2, 9) * 100; const d = [['Frutas', a], ['Verduras', b], ['Artesanato', c]], x = r.de(d); return N(`O gráfico de setores mostra ${br(t)} compras. Quantas foram de ${x[0].toLowerCase()}?`, t * x[1] / 100, `${x[1]}% de ${br(t)}.`, grafico('setores', 'Compras por tipo (%)', d)) }
const escolherGraf = (r) => { const [t, ok] = r.de([['a evolução do preço do tomate mês a mês no ano', 'Gráfico de linhas'], ['a parte de cada tipo de barraca no total (100%)', 'Gráfico de setores'], ['a quantidade vendida de cinco frutas diferentes', 'Gráfico de colunas']]); return O(r, `Qual é o gráfico mais adequado para mostrar ${t}?`, ok, ['Gráfico de linhas', 'Gráfico de setores', 'Gráfico de colunas'].filter((x) => x !== ok), 'Linhas: evolução no tempo. Setores: partes do todo. Colunas: comparar categorias.') }
const classes = (r) => { const l = Array.from({ length: 10 }, () => r.int(10, 39)); const [a, b] = r.de([[10, 20], [20, 30], [30, 40]]); return N(`Idades de visitantes: ${l.join(', ')}. Quantos estão na classe de ${a} (inclusive) a ${b} (exclusive) anos?`, l.filter((v) => v >= a && v < b).length, 'Conte os valores maiores ou iguais ao início e menores que o fim da classe.') }
const dadosAmb = (r) => { const tipos = ['Papel', 'Plástico', 'Vidro', 'Orgânico'].map((n) => [n, r.int(3, 20) * 5]); const [a, b] = r.mistura(tipos).slice(0, 2); const [M, m] = a[1] >= b[1] ? [a, b] : [b, a]; return N(`A tabela mostra o lixo recolhido na feira. Quantos quilos de ${M[0].toLowerCase()} a mais que de ${m[0].toLowerCase()}?`, M[1] - m[1], `${M[1]} − ${m[1]}.`, tabela(['Material', 'kg'], tipos)) }
const amostra = (r) => O(r, 'Para saber o que os moradores pensam da feira, qual forma de escolher a amostra é a mais adequada?', 'Sortear moradores de todos os bairros', ['Ouvir só os feirantes', 'Perguntar só a quem está na barraca de um amigo', 'Entrevistar apenas quem mora na rua da feira'], 'A amostra precisa representar toda a população pesquisada.')

// Ano-trimestre: [habilidade, gerador]
export const PLANO = {
  '6-1': [['EF06MA02/ES', posicional], ['EF06MA03', compraTroco], ['EF06MA03', divisao], ['EF06MA05', primo], ['EF06MA06/ES', mmc], ['EF06MA06/ES', mdcKits], ['EF06MA12', estimativa], ['EF06MA14', balanca], ['EF06MA35/ES', contagem], ['EF06MA04', fluxograma]],
  '6-2': [['EF06MA01', ordenarDec], ['EF06MA07', compararFr], ['EF06MA08', fracDec], ['EF06MA09', fracQtd], ['EF06MA10/ES', somaFr], ['EF06MA11', compraTroco], ['EF06MA13', porcento], ['EF06MA18', poligono], ['EF06MA19', triangulo], ['EF06MA26', angulo]],
  '6-3': [['EF06MA15', partilha], ['EF06MA16/ES', cartesiano], ['EF06MA24', unidades], ['EF06MA24', tempo], ['EF06MA28', planta], ['EF06MA29', ampliacao], ['EF06MA30', prob], ['EF06MA31', lerBarras], ['EF06MA32', dadosAmb], ['EF06MA21', figuraSemelhante]],
  '7-1': [['EF07MA03', inteiroOrd], ['EF07MA04/ES', saldo], ['EF07MA04/ES', opInteiros], ['EF07MA06', estrutura], ['EF07MA07', fluxograma], ['EF07MA08', compararFr], ['EF07MA09', razao], ['EF07MA10', ordenarDec], ['EF07MA11/ES', multRac], ['EF07MA12/ES', decimais]],
  '7-2': [['EF07MA02', acrescimo], ['EF07MA13', variavel], ['EF07MA15', regra], ['EF07MA14', recursiva], ['EF07MA17', direta], ['EF07MA17', inversa], ['EF07MA18', equacao], ['EF07MA34', prob], ['EF07MA35', media], ['EF07MA37', setores]],
  '7-3': [['EF07MA31', area], ['EF07MA31', trapezio], ['EF07MA32', areaComposta], ['EF07MA30', volume], ['EF07MA29/ES', unidades], ['EF07MA33', circulo], ['EF07MA27', anguloInterno], ['EF07MA24', existencia], ['EF07MA23', paralelas], ['EF07MA22', raioCirc]],
  '8-1': [['EF08MA01', potencia], ['EF08MA01', expoenteNeg], ['EF08MA02', raiz], ['EF08MA06/ES', valorNum], ['EF08MA10', figural], ['EF08MA11/ES', recursiva], ['EF07MA10', inteiroOrd], ['EF07MA10', ordenarDec], ['EF07MA11/ES', multRac], ['EF07MA12/ES', decimais]],
  '8-2': [['EF08MA03', contagem], ['EF08MA04/ES', acrescimo], ['EF08MA07', parReta], ['EF08MA08', sistema], ['EF08MA12/ES', natureza], ['EF08MA13/ES', inversa], ['EF08MA22', probDois], ['EF08MA23', escolherGraf], ['EF08MA24', classes], ['EF08MA25', mediana]],
  '8-3': [['EF08MA09', quadraticaSimples], ['EF08MA14', quadrilatero], ['EF08MA17/ES', lugarGeom], ['EF08MA19', areaComposta], ['EF08MA19', trapezio], ['EF08MA20', litros], ['EF08MA20', m3], ['EF08MA21', volume], ['EF08MA21', litros], ['EF08MA09', raiz]],
  '9-1': [['EF09MA03/ES', reais], ['EF09MA04', cientifica], ['EF09MA05/ES', sucessivos], ['EF09MA07', razaoGrandezas], ['EF09MA07', densidade], ['EF09MA08', direta], ['EF09MA08', inversa], ['EF09MA10', paralelas], ['EF09MA11', inscrito], ['EF09MA14/ES', pitagoras]],
  '9-2': [['EF08MA06/ES', valorNum], ['EF09MA09', fatora], ['EF09MA12', semelhanca], ['EF09MA13', metricas], ['EF09MA13', pitagoras], ['EF09MA20', probDois], ['EF09MA22', escolherGraf], ['EF09MA23', amostra], ['EF09MA26/ES', quadratica], ['EF09MA26/ES', quadraticaSimples]],
  '9-3': [['EF07MA22', raioCirc], ['EF07MA22', circulo], ['EF09MA01', irracional], ['EF09MA02', reta], ['EF09MA02', irracional], ['EF09MA06', funcao], ['EF09MA17', vistas], ['EF09MA19', volume], ['EF09MA19', cilindro], ['EF09MA03/ES', reais]],
}
export const ANOS = [6, 7, 8, 9]
export const TOTAL = 10
export const nomeTri = (t) => `${t}º trimestre`
export const BARRACAS = ['🍌', '🥕', '🧀', '🍞', '🐟', '🧺', '🍯', '🥥', '🌽', '🍰']
export const habilidadesDe = (ano, tri) => PLANO[`${ano}-${tri}`].map(([hab]) => hab)
// As 10 missões de um ano e trimestre, com os números sorteados pela semente
export const missoesDe = (ano, tri, semente) => PLANO[`${ano}-${tri}`].map(([hab, gerar], i) => ({ id: i + 1, hab, ...gerar(sorteio(`${semente}|${ano}-${tri}|${i}`)) }))
export const resultado = (ano, tri, feitas = {}) => {
  const r = {}
  habilidadesDe(ano, tri).forEach((h, i) => {
    const x = (r[h] ||= { certas: 0, feitas: 0, total: 0 }), f = feitas[i + 1]
    x.total++; if (f) { x.feitas++; if (f.a) x.certas++ }
  })
  return r
}
// "D038_M Utilizar porcentagem…" (campo de descritores do currículo) vira ['D038_M']
export const descritoresDe = (curriculo, ano, hab) => {
  const h = curriculo.find((k) => k.c === hab && k.a?.includes(ano)) || curriculo.find((k) => k.c === hab)
  return [...new Set(String(h?.d || '').match(/D\d{3}_[A-Z]/g) || [])]
}
