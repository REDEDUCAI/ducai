// DUCAI Cidade Cidadã, nível 1: conteúdo e pontuação (a mesma conta é feita no banco, em cidade_salvar).
// Cada missão: onde fica (x, z), a situação, as escolhas (certa = índice de ok), a explicação, a dica e a fonte oficial.
// Leis conferidas no Planalto em 22 e 25/12/2026.
export const MISSOES = [
  { id: 1, nome: 'Lixo na praça', x: -13, z: -20, icone: '🗑️',
    texto: 'Você está na praça e termina um lanche. A lixeira fica do outro lado do canteiro.', dica: 'Quem usa a praça depois de você?',
    opcoes: ['Deixo a embalagem arrumada no banco para a equipe de limpeza.', 'Guardo a embalagem comigo até chegar à lixeira do outro lado.', 'Coloco a embalagem no pé de uma árvore, pois ali ninguém pisa.'], ok: 1,
    porque: 'Cuidar do lixo é responsabilidade de todos: poder público, empresas e cada cidadão. Lixo no chão entope bueiros e prejudica quem usa a praça.', fonte: 'Constituição Federal, art. 225; Lei nº 12.305/2010 (Política Nacional de Resíduos Sólidos).' },
  { id: 2, nome: 'O muro da escola', x: -26, z: 24, icone: '🎨',
    texto: 'Um colega mostra uma lata de tinta e chama você para pichar o muro da escola “só de brincadeira”.', dica: 'A quem pertence o muro e quem decide o que se pinta nele?',
    opcoes: ['Digo que não vou pichar e conto a um adulto se ele insistir.', 'Digo que não vou pintar, mas fico junto para ver como ficou.', 'Proponho fazer um desenho bonito, mesmo sem pedir à escola.'], ok: 0,
    porque: 'Pichar é crime ambiental. A escola é um bem coletivo, e a arte urbana (grafite) depende de autorização.', fonte: 'Lei nº 9.605/1998, art. 65.' },
  { id: 3, nome: 'Fila no ponto de ônibus', x: 12, z: -8, icone: '🚌',
    texto: 'O ônibus chega. Você é o primeiro da fila, e uma pessoa idosa acaba de chegar ao ponto.', dica: 'Todas as pessoas na fila têm a mesma condição de esperar?',
    opcoes: ['Subo primeiro e guardo um assento para a pessoa idosa.', 'Deixo a pessoa idosa subir antes de mim e ofereço o lugar.', 'Subo na minha vez e ofereço ajuda depois, se ela pedir.'], ok: 1,
    porque: 'Pessoas idosas, gestantes, lactantes, pessoas com criança de colo, com deficiência, com autismo ou com mobilidade reduzida têm atendimento prioritário.', fonte: 'Lei nº 10.048/2000, art. 1º (redação da Lei nº 14.626/2023).' },
  { id: 4, nome: 'Banco quebrado no parque', x: 28, z: 24, icone: '🪑',
    texto: 'No parque, um banco está quebrado e com um prego aparecendo.', dica: 'O que resolve o problema de vez, e não só por hoje?',
    opcoes: ['Retiro a tábua com o prego e deixo atrás do banco, longe das crianças.', 'Mostro aos colegas para ninguém sentar e espero a limpeza passar.', 'Peço a um adulto para registrar na ouvidoria e aviso quem está perto.'], ok: 2,
    porque: 'O cidadão pode e deve avisar o poder público sobre problemas nos serviços e espaços. Danificar patrimônio público é crime.', fonte: 'Lei nº 13.460/2017 (usuários de serviços públicos e ouvidorias); Código Penal, art. 163.' },
  { id: 5, nome: 'Apelidos na escola', x: -10, z: 26, icone: '🤝',
    texto: 'Na porta da escola, um grupo chama um colega, todos os dias, por um apelido que ele não gosta.', dica: 'O que pode fazer isso parar de acontecer todos os dias?',
    opcoes: ['Chamo o colega para sair dali e combino não falar mais no assunto.', 'Fico ao lado do colega e conto a um professor o que está havendo.', 'Respondo ao grupo inventando um apelido para cada um deles.'], ok: 1,
    porque: 'Ofensas repetidas são intimidação sistemática (bullying). A escola deve prevenir e combater, e quem vê ajuda ao apoiar e avisar.', fonte: 'Lei nº 13.185/2015; Estatuto da Criança e do Adolescente, arts. 15 e 17.' },
  { id: 6, nome: 'A rampa da unidade de saúde', x: 26, z: -24, icone: '♿',
    texto: 'Uma bicicleta foi deixada em cima da rampa da unidade de saúde. Uma pessoa em cadeira de rodas quer entrar.', dica: 'Como essa pessoa pode entrar do mesmo jeito que as outras?',
    opcoes: ['Peço que retirem a bicicleta e deixem a rampa livre para passar.', 'Chamo mais alguém para erguer a cadeira de rodas pela escada.', 'Peço à pessoa que aguarde enquanto procuro uma outra entrada.'], ok: 0,
    porque: 'Acessibilidade é um direito. Barreiras na calçada ou na rampa impedem a pessoa com deficiência de circular e de usar o serviço.', fonte: 'Lei nº 13.146/2015 (Lei Brasileira de Inclusão), art. 53.' },
  { id: 7, nome: 'Respeito à fé do outro', x: -20, z: -19, icone: '🕊️',
    texto: 'Na praça, algumas crianças zombam de uma colega por causa da roupa e das contas que ela usa em sua religião.', dica: 'Quem precisa mudar de atitude nessa situação?',
    opcoes: ['Apoio a colega, digo que merece respeito e aviso um adulto.', 'Aconselho a colega a tirar as contas só enquanto está na praça.', 'Chamo a colega para outro canto e evito comentar o que houve.'], ok: 0,
    porque: 'A liberdade de consciência e de crença é um direito fundamental. Discriminar alguém pela religião é crime.', fonte: 'Constituição Federal, art. 5º, VI; Lei nº 7.716/1989.' },
  { id: 8, nome: 'Na Prefeitura', x: 15, z: -30, icone: '🏛️',
    texto: 'Sua rua está sem iluminação há semanas. Os vizinhos dizem que “não adianta reclamar”.', dica: 'Que caminho obriga o poder público a dar uma resposta?',
    opcoes: ['Sugiro esperar a próxima eleição para cobrar dos candidatos.', 'Proponho registrar na ouvidoria e acompanhar pelo protocolo.', 'Proponho que cada casa deixe uma lâmpada acesa na calçada.'], ok: 1,
    porque: 'Todos podem pedir providências ao poder público e têm direito a resposta. Participar é um jeito de cuidar da cidade.', fonte: 'Constituição Federal, art. 5º, XXXIII e XXXIV; Lei nº 13.460/2017; Lei nº 12.527/2011.' },
  { id: 9, nome: 'Direito e dever de estudar', x: -18, z: 34, icone: '🏫',
    texto: 'Um amigo diz que vai parar de ir à escola, e que isso é problema só dele.', dica: 'Essa decisão afeta só o seu amigo?',
    opcoes: ['Respeito a decisão dele e combino de passar a matéria depois.', 'Peço que ele pense bem e prometo não contar nada a ninguém.', 'Converso com ele e peço à escola que procure a família dele.'], ok: 2,
    porque: 'Toda criança e todo adolescente têm direito à educação. Família, escola e poder público precisam agir quando alguém deixa de frequentar.', fonte: 'Constituição Federal, arts. 205 e 227; ECA, arts. 53 e 56.' },
  { id: 10, nome: 'Mensagem no terminal digital', x: 34, z: -22, icone: '📱',
    texto: 'No terminal da biblioteca, chega a um grupo a montagem de uma foto humilhando um colega. Pedem para repassar.', dica: 'O que acontece com o colega se a imagem continuar circulando?',
    opcoes: ['Apago a imagem do meu aparelho e não comento com ninguém.', 'Não repasso, conto a um adulto e procuro apoiar o colega.', 'Repasso apenas ao colega, para ele saber quem está rindo.'], ok: 1,
    porque: 'A intimidação pela internet (cyberbullying) também é bullying. Cidadania digital é não espalhar, registrar e pedir ajuda.', fonte: 'Lei nº 13.185/2015, art. 2º, parágrafo único.' },
]
export const PLACAS = [
  [-14, -8, 'Direito é o que a lei garante a você. Dever é o que cabe a você fazer para que o direito de todos funcione.'],
  [14, 12, 'Patrimônio público é o que pertence a todos: praças, escolas, postos de saúde, placas e monumentos.'],
  [-34, -30, 'A Constituição Federal diz que todos são iguais perante a lei (art. 5º).'],
  [34, -34, 'A saúde é direito de todos e dever do Estado (Constituição Federal, art. 196).'],
  [34, 34, 'Todos têm direito a um meio ambiente equilibrado, e o dever de protegê-lo (art. 225).'],
  [-34, 36, 'Comunidade é o conjunto de pessoas que dividem um lugar e cuidam dele juntas.'],
  [9, -33, 'A ouvidoria recebe reclamações, sugestões, denúncias, solicitações e elogios sobre serviços públicos.'],
  [-8, -34, 'Quem paga impostos ajuda a manter ruas, escolas e postos. Por isso, todos podem cobrar bom uso.'],
  [8, 34, 'O Estatuto da Criança e do Adolescente (Lei nº 8.069/1990) protege quem tem menos de 18 anos.'],
  [-12, 10, 'Gentileza também é cidadania: cumprimentar, esperar a vez e ouvir o outro.'],
]
export const LIXO = [[-18, -26], [16, 26], [30, -10], [-28, 14], [10, 18]]

// Sorteia a ordem das alternativas a cada partida, para a posição da certa não virar pista
export function embaralhar(m, sorte = Math.random) {
  const ordem = m.opcoes.map((_, i) => i)
  for (let i = ordem.length - 1; i > 0; i--) { const j = Math.floor(sorte() * (i + 1)); [ordem[i], ordem[j]] = [ordem[j], ordem[i]] }
  return { ...m, opcoes: ordem.map((i) => m.opcoes[i]), ok: ordem.indexOf(m.ok) }
}

export function pontuar(missoes, descobertas, lixo) {
  const m = Object.values(missoes)
  const decisoes = m.filter((x) => x.a).length * 60
  const feitas = m.reduce((s, x) => s + (x.d ? 20 : 25), 0)
  const exp = Math.min(10, new Set(descobertas).size) * 10, extra = Math.min(5, new Set(lixo).size) * 10
  return { decisoes, feitas, exp, extra, total: Math.min(1000, decisoes + feitas + exp + extra), concluidas: m.length, certas: m.filter((x) => x.a).length, comDica: m.filter((x) => x.d).length }
}
// Desempate: pontos, missões sem dica, decisões certas e, por último, quem concluiu antes
export const ordenarRanking = (lista) => [...lista].sort((a, b) => {
  const x = pontuar(a.missoes, a.descobertas, a.lixo), y = pontuar(b.missoes, b.descobertas, b.lixo)
  return b.pontos - a.pontos || (y.concluidas - y.comDica) - (x.concluidas - x.comDica) || y.certas - x.certas || String(a.concluido_em || '9').localeCompare(String(b.concluido_em || '9'))
})
