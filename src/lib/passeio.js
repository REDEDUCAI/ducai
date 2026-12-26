// Passeio Capixaba: o estudante anda pelo mapa da cidade e responde nos pontos de patrimônio. Atividade de Arte.
// Fatos das missões: IPHAN (bens tombados no ES), Secult-ES (lista do Conselho Estadual de Cultura, 30/03/2023) e Decreto-Lei 25/1937.
import { montar, ANOS } from './museu.js'
import { OBRAS_GALERIAS } from './galeriasObras.js'

// desenho = ilustração do ponto (components/passeio/desenhos.js); foto = imagem de uso livre já usada no Roteiro Cultural.
// A ordem é a do caminho a pé, do sul para o norte.
export const PONTOS = [
  { id: 'radium', titulo: 'Radium Hotel', autor: 'Tombado pelo Estado (CEC), 04/1998', desenho: 'radium', foto: null,
    sobre: 'O prédio do Radium Hotel e o seu entorno são tombados pelo Conselho Estadual de Cultura do Espírito Santo. Entorno é a área em volta, que também recebe cuidado.' },
  { id: 'ruinas', titulo: 'Ruínas da Igreja de Guarapari', autor: 'Tombadas pelo Estado (CEC), 11/1989', desenho: 'ruinas', foto: 'gua0',
    sobre: 'Mesmo incompletas, as ruínas guardam marcas de outro tempo. Por isso o Conselho Estadual de Cultura decidiu protegê-las.' },
  { id: 'conceicao', titulo: 'Antiga Matriz de Nossa Senhora da Conceição', autor: 'Tombada pelo IPHAN em 1970', desenho: 'igreja', foto: 'gua2',
    sobre: 'A igreja faz parte dos bens tombados pelo Instituto do Patrimônio Histórico e Artístico Nacional (IPHAN), órgão federal que cuida do patrimônio do Brasil.' },
  { id: 'poco', titulo: 'Poço dos Jesuítas', autor: 'Monumento histórico (Inventário Turístico do Estado, 2005)', desenho: 'poco', foto: null,
    sobre: 'Perto da Praia da Fonte, o poço é coberto por uma cúpula branca. O inventário turístico do Estado o registra como monumento histórico.' },
]
const obraDe = (id) => {
  const p = PONTOS.find((x) => x.id === id)
  const f = p.foto && OBRAS_GALERIAS[p.foto]
  return { ...p, src: f ? f[5] : null, credito: f ? f[6] + ' · Wikimedia Commons' : '' }
}

const MISSOES = [
  ['radium',
    ['34', 'Quem tombou o Radium Hotel?', 'O Conselho Estadual de Cultura', 'A Câmara Municipal da cidade', 'Um grupo de turistas de verão', 'Ninguém, ele não é protegido', 'O tombamento é estadual, de 04/1998.', 'Leia a linha abaixo do nome do ponto.'],
    ['34', 'O que significa tombar um prédio como este?', 'Protegê-lo contra a destruição', 'Derrubá-lo para fazer outro', 'Vendê-lo para quem pagar mais', 'Fechá-lo para sempre ao povo', 'Tombar é proteger por lei um bem de valor cultural.', 'No patrimônio, tombar não é derrubar.'],
    ['31', 'O tombamento inclui o entorno. O que é o entorno?', 'A área em volta do prédio', 'Somente a porta de entrada', 'O nome escrito na fachada', 'Os móveis que estão dentro', 'Cuidar da área em volta ajuda a preservar o bem e a paisagem.', 'Pense no que está ao redor.']],
  ['ruinas',
    ['34', 'Por que preservar ruínas como estas?', 'São marcas da história do lugar', 'Servem para guardar entulho', 'Precisam virar estacionamento', 'Não dizem nada sobre o passado', 'Mesmo incompletas, guardam memória.', 'O que as paredes contam?'],
    ['34', 'As ruínas foram tombadas em qual esfera?', 'Estadual, pelo Espírito Santo', 'Municipal, pela própria escola', 'Internacional, por outro país', 'Nenhuma, não são protegidas', 'O tombamento é do Conselho Estadual de Cultura, de 11/1989.', 'Leia a linha abaixo do nome do ponto.']],
  ['conceicao',
    ['34', 'Em que ano o IPHAN tombou esta igreja?', 'Em 1970', 'Em 1500', 'Em 1888', 'Em 2020', 'Ela consta na lista do IPHAN de bens tombados no Espírito Santo.', 'Foi no século XX.'],
    ['34', 'O IPHAN cuida do patrimônio de qual lugar?', 'Do Brasil inteiro', 'Só de Guarapari', 'Só das praias do Sul', 'De outro país', 'O IPHAN é um órgão federal.', 'A letra N do nome é de Nacional.'],
    ['31', 'Por que uma igreja antiga interessa a toda a comunidade?', 'Guarda memórias da vida do lugar', 'Serve apenas para enfeitar a rua', 'Não tem relação com a história', 'Vale só pelo preço do terreno', 'O patrimônio liga a arte e a construção à vida das pessoas.', 'Pense nas histórias dos moradores.']],
  ['poco',
    ['31', 'Que forma tem a cobertura do Poço dos Jesuítas?', 'Uma cúpula arredondada', 'Um telhado reto de telhas', 'Uma torre alta e quadrada', 'Uma ponta fina de metal', 'A cobertura é uma cúpula, teto curvo como um sino.', 'Observe o desenho e compare as formas.'],
    ['34', 'Qual atitude ajuda a preservar um monumento assim?', 'Não riscar e não jogar lixo', 'Escrever o nome na parede', 'Levar uma pedra de lembrança', 'Subir na cúpula para a foto', 'Preservar o patrimônio é tarefa de toda a comunidade.', 'Pense no que mantém o lugar inteiro.']],
]

export const CIDADES = [[1, 'Guarapari']]
const porAno = Object.fromEntries(ANOS.map((a) => [`${a}-1`, ['Guarapari', 'guarapari', MISSOES]]))
export const passeio = { ...montar('passeio', porAno, obraDe), galerias: CIDADES }
