// Passeio Capixaba: o estudante anda pelo mapa da cidade e responde nos pontos de patrimônio. Trilha Cultural (Arte) e trilhas de Patrimônios Naturais e das Praias (Ciências e Geografia).
// Fatos das missões: IPHAN (bens tombados no ES), Secult-ES (lista do Conselho Estadual de Cultura, 30/03/2023) e Decreto-Lei 25/1937.
import { montar, ANOS } from './museu.js'

// desenho = ilustração do ponto (components/passeio/desenhos.js); historia e fonte = texto conferido em fontes públicas.
// A ordem é a do caminho a pé, do sul para o norte.
// fotos de uso livre do Wikimedia Commons, carregadas ao abrir a ficha
const foto = (caminho, autor, legenda, licenca = 'CC BY-SA 4.0') => ({ src: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/' + caminho, legenda, credito: `Foto: ${autor} · ${licenca} · Wikimedia Commons` })

// fotos antigas do acervo da Biblioteca do IBGE (autor não identificado, sem data certa), carregadas do próprio IBGE
const antiga = (n, legenda) => ({ src: `https://biblioteca.ibge.gov.br/visualizacao/fotografias/GEBIS%20-%20RJ/es${n}.jpg`, legenda, credito: 'Acervo da Biblioteca do IBGE · autor não identificado', direta: true, antiga: true })
// Fotos de matérias e portais, incluídas a pedido do responsável, sempre com o crédito de onde saíram.
const materia = (src, site, legenda, velha) => ({ src, legenda, credito: `Reprodução: ${site}`, direta: true, ...(velha && { antiga: true }) })
const gazeta = (n, nome, legenda) => materia('https://files.ndeal.app/api/images/proxy?quality=100&src=' + encodeURIComponent(`https://www.netdeal.com.br/api/images/producao.spayce.com.br/${n}_2022_07_21_${nome}.jpg`), 'A Gazeta · fotógrafo não identificado', legenda, true)
const longo = 'radium_hotel_era_local_de_luxo_cassino_e_muito_lazer_mas_apos_fechado_ficou_bastante_tempo_abandonado_agora_vai_ser_reformado_para_comportar_espaco_para_ensino_tecnico_'
const virtual = (c) => 'https://www.guaraparivirtual.com.br/administrativo/fotos-artigos/' + c
const esb = (c) => 'https://cdn.esbrasil.com.br/wp-content/uploads/2025/08/' + c

export const PONTOS = [
  { id: 'radium', titulo: 'Radium Hotel', autor: 'Tombado pelo Estado (CEC), 04/1998', desenho: 'radium',
    sobre: 'O prédio do Radium Hotel e o seu entorno são tombados pelo Conselho Estadual de Cultura do Espírito Santo. Entorno é a área em volta, que também recebe cuidado.',
    historia: [
      'A construção começou em 1947. O plano era abrigar uma escola naval, mas o prédio virou um hotel de luxo, com cassino, inaugurado em 1953. Tinha 140 leitos e recebia visitantes de várias partes do país, numa época em que Guarapari ficava famosa pelas suas areias.',
      'Com o tempo, o hotel entrou em decadência e o prédio foi fechado em 1992. Em 1998 ele foi tombado. Em 2025, o Governo do Estado assinou a ordem de serviço para restaurar o prédio e transformá-lo em um centro de inovação, tecnologia e cultura.',
    ],
    fonte: 'Governo do Estado do ES (es.gov.br) e jornal A Gazeta',
    links: [
      ['Foto antiga na TV Guarapari (Instagram)', 'https://www.instagram.com/p/DV8cl3_AK9-/'],
      ['Fotos do tempo do cassino em A Gazeta', 'https://www.agazeta.com.br/es/cotidiano/a-historia-do-hotel-cassino-no-es-que-dara-lugar-a-escola-tecnica-0722'],
    ],
    fotos: [
      { src: 'https://www.ipatrimonio.org/wp-content/uploads/2018/08/Guarapari-Radium-Hotel-Imagem-SeCult-ES.jpg', legenda: 'O Radium Hotel', credito: 'Imagem: Secult-ES, publicada no iPatrimônio (ipatrimonio.org, CC BY 4.0)', direta: true },
      { src: 'https://www.ipatrimonio.org/wp-content/uploads/2018/08/ipatrimonio-Guarapari-Radium-Hotel.jpg', legenda: 'A fachada e a praça', credito: 'Foto: SECTUR (guarapari.es.gov.br), publicada no iPatrimônio', direta: true },
      { src: 'https://es.senac.br/admin/data/dynamic/noticias/gallery/675/6752089.jpeg', legenda: 'Antes das obras de restauro', credito: 'Foto: Senac-ES (es.senac.br/noticias)', direta: true },
      antiga(37440, 'Antiga: a entrada do hotel'),
      antiga(37419, 'Antiga: o hotel visto do lado da praia'),
      { src: 'https://www.morrodomoreno.com.br/imagens/noticias/thumbnails/800x0/1381263755_1568.jpg', legenda: 'Antiga: movimento na frente do hotel', credito: 'Morro do Moreno (morrodomoreno.com.br), matéria com fonte no jornal A Tribuna, 2013', direta: true },
      { src: 'https://grafittinews.com.br/wp-content/uploads/2024/03/O-predio-que-seria-uma-escola-naval-foi-construido-no-formado-de-uma-ancora-Foto-Reproducao-YoyuTube.jpg', legenda: 'Vista aérea', credito: 'Grafitti News (grafittinews.com.br): reprodução do YouTube', direta: true },
      foto('b/b0/Radium_Hotel_-_Guarapari.jpg/960px-Radium_Hotel_-_Guarapari.jpg', 'Túllio F', 'Fachada, durante obras'),
      gazeta('1774894529149', 'mesas_do_cassino_do_radium_hotel_801907', 'Mesas do cassino do Radium Hotel'),
      gazeta('1774894531846', longo + '801916', 'A fachada entre as palmeiras, em foto antiga'),
      gazeta('1774894533061', longo + '801914', 'Entrada e lateral do hotel, em foto antiga'),
      gazeta('1774894531616', longo + '801917', 'O letreiro e a entrada do Radium Hotel'),
      gazeta('1774894530621', longo + '801925', 'O hotel visto do alto'),
    ] },
  { id: 'ruinas', titulo: 'Ruínas da Igreja de Guarapari', autor: 'Tombadas pelo Estado (CEC), 11/1989', desenho: 'ruinas',
    sobre: 'Mesmo incompletas, as ruínas guardam marcas de outro tempo. Por isso o Conselho Estadual de Cultura decidiu protegê-las.',
    historia: [
      'Em 1677, o donatário da capitania, Francisco Gil de Araújo, começou a construir aqui uma igreja dedicada a Nossa Senhora da Conceição. Ela nunca foi concluída, porque um incêndio atingiu a obra. Restaram as paredes de pedra e o campanário, que é a torre dos sinos.',
      'As pedras foram unidas com uma massa de barro, areia, conchas trituradas e óleo de baleia. Ao longo do tempo, o local serviu como cemitério, horta dos alunos da primeira escola da cidade e cadeia.',
    ],
    fonte: 'Secult-ES e Secretaria de Turismo do ES, reunidas também no iPatrimônio',
    links: [
      ['As antigas ruínas, em publicação no Instagram', 'https://www.instagram.com/p/DVQhMhbACe8/'],
      ['Ruínas em publicação de Karla Rodrigues (Instagram)', 'https://www.instagram.com/p/DSDjlSZkre3/'],
      ['Foto no Guarapari Virtual', 'https://www.guaraparivirtual.com.br/administrativo/fotos-artigos/30/m800-guaraparivirtual_64f8165273eee.jpg'],
    ],
    fotos: [
      foto('9/98/Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Vista_frontal.jpg/960px-Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Vista_frontal.jpg', 'José Luiz Pizzol', 'Vista de frente'),
      foto('7/7a/Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Vista_lateral.jpg/960px-Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Vista_lateral.jpg', 'José Luiz Pizzol', 'Vista de lado'),
      foto('c/c2/Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Nave_central.jpg/960px-Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Nave_central.jpg', 'José Luiz Pizzol', 'Por dentro: a nave e o arco'),
      foto('3/3f/Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Detalhe_da_torre.jpg/960px-Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Detalhe_da_torre.jpg', 'José Luiz Pizzol', 'Detalhe da torre'),
      foto('f/f3/Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Detalhe_das_paredes_de_pedras.jpg/960px-Ru%C3%ADnas_da_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_em_Guarapari._Detalhe_das_paredes_de_pedras.jpg', 'José Luiz Pizzol', 'As paredes de pedra'),
      foto('3/3b/Ru%C3%ADna_da_Igreja_de_Guarapari_-_Guarapari_-_20220113130117.JPG/960px-Ru%C3%ADna_da_Igreja_de_Guarapari_-_Guarapari_-_20220113130117.JPG', 'Túllio F', 'Vista da rua'),
      antiga(37424, 'Antiga: a fachada e a torre'),
      { src: 'https://www.ipatrimonio.org/wp-content/uploads/2018/08/Guarapari-Ru%C3%ADnas-da-Igreja-de-Guarapari-Imagem-SeCult-ES2.jpg', legenda: 'As ruínas', credito: 'Imagem: Secult-ES, publicada no iPatrimônio (ipatrimonio.org, CC BY 4.0)', direta: true },
    ] },
  { id: 'conceicao', titulo: 'Antiga Matriz de Nossa Senhora da Conceição', autor: 'Tombada pelo IPHAN em 1970', desenho: 'igreja',
    sobre: 'A igreja faz parte dos bens tombados pelo Instituto do Patrimônio Histórico e Artístico Nacional (IPHAN), órgão federal que cuida do patrimônio do Brasil.',
    historia: [
      'Em 1585, o padre José de Anchieta ergueu aqui uma capela dedicada a Santana, na antiga aldeia indígena que deu origem a Guarapari. Cerca de 170 anos depois, a igreja passou a homenagear Nossa Senhora da Conceição.',
      'Quando os jesuítas foram expulsos, por volta de 1760, a igreja ficou abandonada. Foi restaurada em 1880 e, em 1972, ganhou novo telhado, forros e pintura. Em 1970 o IPHAN a tombou como patrimônio do Brasil.',
    ],
    fonte: 'IBGE (histórico de Guarapari), IPHAN e Secult-ES, reunidas também no iPatrimônio',
    links: [
      ['Curiosidades da Antiga Matriz na Rede Zitta', 'https://redezitta.com.br/curiosidades-da-antiga-matriz-de-guarapari-igreja-nossa-senhora-da-conceicao/'],
      ['Registro raro da fachada na TV Guarapari (Instagram)', 'https://www.instagram.com/p/DWTn8opEU2v/'],
      ['Foto antiga da igreja no Portal 27', 'https://www.portal27.com.br/wp-content/uploads/2013/09/igreja-velha.png'],
      ['Outra foto no Portal 27', 'https://www.portal27.com.br/wp-content/uploads/2013/09/GEDC0026-1.jpg'],
    ],
    fotos: [
      { src: '/passeio/fotos/matriz-antiga.webp', legenda: 'Antiga: a matriz no alto do morro', credito: 'Página Capixaba História (Facebook) · autor e data não identificados', direta: true, antiga: true },
      foto('c/c2/Guarapari-ES-Brasil_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o._Vista_frontal.jpg/960px-Guarapari-ES-Brasil_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o._Vista_frontal.jpg', 'José Luiz Pizzol', 'Fachada e cruzeiro'),
      foto('7/77/Igreja_de_nossa_senhora_da_Concei%C3%A7%C3%A3o_%28guarapari%29.jpg/960px-Igreja_de_nossa_senhora_da_Concei%C3%A7%C3%A3o_%28guarapari%29.jpg', 'Diegojavarinivix', 'A frente da igreja'),
      foto('2/20/Guarapari-ES-Brasil_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o._Vista_fronto-lateral_direita.jpg/960px-Guarapari-ES-Brasil_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o._Vista_fronto-lateral_direita.jpg', 'José Luiz Pizzol', 'Vista de lado, com a torre'),
      foto('2/28/Igreja_de_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_-_Guarapari_-_20220113130405.JPG/960px-Igreja_de_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_-_Guarapari_-_20220113130405.JPG', 'Túllio F', 'A igreja vista da praça'),
      foto('b/b0/Igreja_de_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_-_Guarapari_-_20220113131242.JPG/960px-Igreja_de_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_-_Guarapari_-_20220113131242.JPG', 'Túllio F', 'Por dentro: a nave'),
      foto('7/7a/Altar_mor_da_antiga_Matriz_de_Guarapari.jpg/960px-Altar_mor_da_antiga_Matriz_de_Guarapari.jpg', 'Diegojavarinivix', 'O altar-mor'),
      foto('d/d6/Guarapari-ES-Brasil_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o._Painel_de_azulejos_na_fachada_principal.jpg/960px-Guarapari-ES-Brasil_Igreja_Nossa_Senhora_da_Concei%C3%A7%C3%A3o._Painel_de_azulejos_na_fachada_principal.jpg', 'José Luiz Pizzol', 'Painel de azulejos'),
      foto('f/fd/Igreja_de_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_-_Guarapari_-_20241231092117.jpg/960px-Igreja_de_Nossa_Senhora_da_Concei%C3%A7%C3%A3o_-_Guarapari_-_20241231092117.jpg', 'YASouza', 'Placa de patrimônio na parede'),
      { src: 'https://www.ipatrimonio.org/wp-content/uploads/2018/08/Guarapari-Igreja-Nossa-Senhora-da-Concei%C3%A7%C3%A3o-de-Guarapari-Imagem-SeCult-ES4.jpg', legenda: 'A igreja e a torre, vistas da rua', credito: 'Imagem: Secult-ES, publicada no iPatrimônio (ipatrimonio.org, CC BY 4.0)', direta: true },
      materia('https://redezitta.com.br/wp-content/uploads/2024/05/Matriz-Velha-Guarapari-1.jpg', 'Rede Zitta', 'A fachada e o cruzeiro em dia de sol'),
      materia('https://redezitta.com.br/wp-content/uploads/2024/05/Igreja_Matriz_de_Nossa_Senhora_da_Conceicao_Guarapari.jpg', 'Rede Zitta', 'A igreja vista de lado, da rua de pedras'),
    ] },
  { id: 'poco', titulo: 'Poço dos Jesuítas', autor: 'Monumento histórico do século XVI, em processo de tombamento', desenho: 'poco',
    sobre: 'Também chamado de Fonte dos Jesuítas, o poço fica junto à Praia da Fonte e é coberto por uma cúpula.',
    historia: [
      'Os jesuítas construíram poços para guardar água na antiga aldeia. Este é o único que restou, erguido no século XVI, na encosta do Morro do Atalaia, junto à Praia da Fonte. É coberto por uma cúpula de pedras unidas com barro, areia, conchas trituradas e óleo de baleia.',
      'A população usava a água para cozinhar, lavar roupas e louças e até tomar banho, principalmente quando faltava água na cidade. O poço está em processo de tombamento, ou seja, ainda não é um bem tombado.',
    ],
    fonte: 'Secult-ES e Prefeitura de Guarapari, reunidas no iPatrimônio',
    links: [
      ['Foto rara na TV Guarapari (Instagram)', 'https://www.instagram.com/p/DVLV315gPuK/'],
      ['Poço dos Jesuítas no Guarapari Virtual', 'https://www.guaraparivirtual.com.br/33/poco-jesuitas'],
      ['Poço dos Jesuítas na revista ES Brasil', 'https://esbrasil.com.br/poco-dos-jesuitas-testemunho-historico-no-centro-de-gurapari/'],
      ['Praia da Fonte e o Poço, no perfil Dicas Guarapari (Instagram)', 'https://www.instagram.com/p/CyoDEuGOQR9/'],
      ['Fotos de visitantes no Tripadvisor', 'https://www.tripadvisor.com.br/Attraction_Review-g941641-d8604141-Reviews-Poco_dos_Jesuitas-Guarapari_State_of_Espirito_Santo.html'],
    ],
    fotos: [
      antiga(37417, 'Antiga: o poço e sua cúpula'),
      materia(virtual('33/m800-guaraparivirtual_64f8147c813d5.jpg'), 'Guarapari Virtual', 'A cúpula branca no gramado'),
      materia(virtual('33/guaraparivirtual_5fabffd0160b1.jpg'), 'Guarapari Virtual', 'O poço de perto'),
      materia(esb('Obra-em-local-historico-gera-preocupacoes-em-Guarapari-2-1-1024x768-1.jpeg'), 'ES Brasil (divulgação)', 'O poço entre os coqueiros e o mar'),
      materia(esb('aiease_1755723930534.jpg'), 'ES Brasil (foto do Tripadvisor)', 'O poço visto das pedras'),
    ] },
]
// Trilha das Praias (fotos livres do Wikimedia Commons e relato do portal do Governo do ES)
const PRAIAS = [
  { id: 'meaipe', titulo: 'Praia de Meaípe', autor: 'Antiga aldeia de pescadores', desenho: 'praia',
    sobre: 'Praia de ondas fracas e areia grossa, margeada por castanheiras.',
    historia: ['Meaípe nasceu como aldeia de pescadores. O mar tem ondas fracas, a areia é grossa e a orla é acompanhada por castanheiras.',
      'O lugar mostra como a natureza e o trabalho das pessoas se encontram: o mar dá sustento e também atrai visitantes, por isso a praia precisa de cuidado o ano inteiro.'],
    fonte: 'Governo do Espírito Santo (es.gov.br, turismo)',
    links: [['Guarapari no portal do Governo do ES', 'https://www.es.gov.br/turismo/regiao-metropolitana']],
    fotos: [
      foto('e/ea/Praia_de_Mea%C3%ADpe_-_Guarapari.jpg/960px-Praia_de_Mea%C3%ADpe_-_Guarapari.jpg', 'Túllio F', 'A praia de Meaípe'),
      foto('4/4f/Praia_de_Mea%C3%ADpe.jpg/960px-Praia_de_Mea%C3%ADpe.jpg', 'Túllio F', 'O mar de Meaípe no fim do dia'),
    ] },
  { id: 'enseada', titulo: 'Enseada Azul', autor: 'Guaibura, Bacutia, Mucunã e Peracanga', desenho: 'praia',
    sobre: 'Conjunto de praias de areia branca e fina e água muito cristalina.',
    historia: ['A Enseada Azul reúne as praias de Guaibura, Bacutia, Mucunã e Peracanga, com areia branca e fina e água muito clara.',
      'A cerca de 300 metros da areia está o naufrágio de um navio cargueiro alemão, de 1942. O fundo do mar também guarda história.'],
    fonte: 'Governo do Espírito Santo (es.gov.br, turismo)',
    links: [['Guarapari no portal do Governo do ES', 'https://www.es.gov.br/turismo/regiao-metropolitana']],
    fotos: [
      foto('b/be/VitorJubini_PraiadaBacutia_Guarapari_ES_%2841584941572%29.jpg/960px-VitorJubini_PraiadaBacutia_Guarapari_ES_%2841584941572%29.jpg', 'Vitor Jubini / MTur Destinos', 'Areia, mar e morro na Bacutia', 'Domínio público'),
      foto('6/68/MarceloMoryan_Bacutia_Guarapari_ES_%2840200276914%29.jpg/960px-MarceloMoryan_Bacutia_Guarapari_ES_%2840200276914%29.jpg', 'Marcelo Moryan / MTur Destinos', 'A curva da praia vista do alto', 'Domínio público'),
      foto('2/2c/Ref%C3%BAgio_em_Guarapari.jpg/960px-Ref%C3%BAgio_em_Guarapari.jpg', 'Luana Coelho Felix', 'Coqueiro e mar calmo', 'CC BY-SA 3.0'),
      foto('2/21/MarceloMoryan_EnseadaAzul_Guarapari_ES_%2840909065661%29.jpg/960px-MarceloMoryan_EnseadaAzul_Guarapari_ES_%2840909065661%29.jpg', 'Marcelo Moryan / MTur Destinos', 'A Enseada Azul vista do céu', 'Domínio público'),
    ] },
  { id: 'areiapreta', titulo: 'Areia Preta, Castanheiras e Namorados', autor: 'Praias do centro de Guarapari', desenho: 'praia',
    sobre: 'Praias vizinhas, com areia monazítica, pedras e piscinas naturais na maré baixa.',
    historia: ['A Praia da Areia Preta tem ondas fracas e areia dourada e escura. É a principal praia de areia monazítica da cidade.',
      'As praias das Castanheiras e dos Namorados são separadas por pedras grandes, que formam piscinas naturais com peixinhos na maré baixa.'],
    fonte: 'Governo do Espírito Santo (es.gov.br, turismo)',
    links: [['Guarapari no portal do Governo do ES', 'https://www.es.gov.br/turismo/regiao-metropolitana']],
    fotos: [
      foto('7/73/MarceloMoryan_PraiaDasCastanheiras_PraiaDaAreiaPreta_Guarapari_ES_%2840200273404%29.jpg/960px-MarceloMoryan_PraiaDasCastanheiras_PraiaDaAreiaPreta_Guarapari_ES_%2840200273404%29.jpg', 'Marcelo Moryan / MTur Destinos', 'Castanheiras e Areia Preta vistas do alto', 'Domínio público'),
      foto('1/18/Praia_das_Castanheiras_by_Diego_Baravelli.jpg/960px-Praia_das_Castanheiras_by_Diego_Baravelli.jpg', 'Diego Baravelli', 'Piscinas naturais nas Castanheiras'),
      foto('0/01/Praia_das_Castanheiras.jpg/960px-Praia_das_Castanheiras.jpg', 'Gutoaz', 'Sombra das castanheiras', 'CC BY 4.0'),
    ] },
  { id: 'praiadomorro', titulo: 'Praia do Morro', autor: 'Cerca de 4 quilômetros de praia', desenho: 'praia',
    sobre: 'Praia extensa, de areia clara e fina, ao lado do Morro da Pescaria.',
    historia: ['A Praia do Morro tem cerca de 4 quilômetros, com areia clara, fina e solta.',
      'Em uma ponta as ondas são fortes e na outra as águas são calmas. Com muitos visitantes, o cuidado com o lixo é de todos.'],
    fonte: 'Governo do Espírito Santo (es.gov.br, turismo)',
    links: [['Guarapari no portal do Governo do ES', 'https://www.es.gov.br/turismo/regiao-metropolitana']],
    fotos: [
      foto('0/04/Praia_do_Morro.jpg/960px-Praia_do_Morro.jpg', 'Bruno Matos', 'Areia e mar na Praia do Morro', 'CC BY-SA 3.0'),
      foto('1/12/MarceloMoryan_PraiadoMorro_Guarapari_ES03_%2840733208525%29.jpg/960px-MarceloMoryan_PraiadoMorro_Guarapari_ES03_%2840733208525%29.jpg', 'Marcelo Moryan / MTur Destinos', 'A praia no verão, vista do alto', 'Domínio público'),
    ] },
]

// Segundo passeio: a natureza protegida. Nomes, leis e números vêm das fontes citadas em cada ponto.
const NATUREZA = [
  { id: 'concha', titulo: "Reserva Concha D'Ostra", autor: 'Reserva de Desenvolvimento Sustentável, Lei estadual 8.464/2007', desenho: 'mangue',
    sobre: 'Manguezal e trechos de Mata Atlântica protegidos, onde comunidades tradicionais vivem da pesca e da coleta.',
    historia: ['A reserva foi criada pela Lei estadual nº 8.464, de 2007, e tem cerca de 953 hectares. O manguezal funciona como berçário natural de peixes e crustáceos.',
      'Pescadores artesanais, marisqueiros e catadores de caranguejo das comunidades de Lameirão, Kubitschek, Santa Margarida, Coroado e Camurugi dependem desse ambiente. A reserva busca unir a preservação ao sustento dessas famílias.'],
    fonte: 'Governo do Espírito Santo e IEMA',
    links: [['A reserva no portal do Governo do ES', 'https://www.es.gov.br/Noticia/reserva-de-desenvolvimento-sustentavel-concha-d-ostra-completa-19-anos-de-conservacao-ambiental']], fotos: [
      materia('https://iema.es.gov.br/media/Not%C3%ADcias/Concha%20D%C2%B4Ostra%20IMG_20250510_145034_01.JPG', 'IEMA (Governo do ES)', 'A água calma e a mata na reserva'),
      materia('https://iema.es.gov.br/media/Importacao/Noticias/rds_caca_lima.jpg', 'IEMA (Governo do ES)', 'O manguezal e a montanha ao fundo'),
      materia('https://iema.es.gov.br/media/Importacao/Noticias/ManguezaldeGuarapari.jpg', 'IEMA (Governo do ES)', 'O manguezal e a cidade vistos do alto'),
      materia('https://iema.es.gov.br/media/Unidades%20de%20Conserva%C3%A7%C3%A3o/caranguejo-uca-credito-divulgacao-esbrasil.jpg', 'IEMA · divulgação ES Brasil', 'Caranguejo-uçá, morador do mangue'),
    ] },
  { id: 'pescaria', titulo: 'Morro da Pescaria', autor: 'Parque Natural Municipal de Guarapari', desenho: 'morro',
    sobre: 'Parque municipal na ponta da Praia do Morro, com mata, costões e pequenas praias.',
    historia: ['O Parque Natural Municipal Morro da Pescaria fica na Praia do Morro e é administrado pelo município. O plano de manejo, que organiza o cuidado e o uso do parque, foi aprovado pela Instrução Normativa nº 004/2019 da Secretaria Municipal de Meio Ambiente.',
      'Quem visita um parque natural conhece a natureza sem retirar nada dela: segue a trilha, leva o lixo de volta e não leva plantas, conchas ou animais.'],
    fonte: 'Prefeitura de Guarapari (plano de manejo)',
    links: [['Plano de manejo na Prefeitura de Guarapari', 'https://www.guarapari.es.gov.br/uploads/files/semag/morro-da-pescaria/in-004-2019-plano-de-manejo.pdf']],
    fotos: [
      foto('f/fc/Parque_Morro_da_Pescaria_Paula_Campos_de_Oliveira_%2804%29.jpg/960px-Parque_Morro_da_Pescaria_Paula_Campos_de_Oliveira_%2804%29.jpg', 'Paula Campos de Oliveira', 'Mar claro e pedras ao pé do morro'),
      foto('3/3a/Parque_Natural_Municipal_Morro_da_Pescaria_-_Luciano_Daniel_%2804%29.jpg/960px-Parque_Natural_Municipal_Morro_da_Pescaria_-_Luciano_Daniel_%2804%29.jpg', 'Lucianodaniel 01', 'Vista ampla da enseada'),
      foto('6/66/Morro_da_Pescaria_e_Praia_da_Cerca_-_panoramio.jpg/960px-Morro_da_Pescaria_e_Praia_da_Cerca_-_panoramio.jpg', 'edudesena', 'O morro e a Praia da Cerca', 'CC BY-SA 3.0'),
      foto('4/4f/Parque_Natural_Municipal_Morro_da_Pescaria_-_Luciano_Daniel_%2803%29.jpg/960px-Parque_Natural_Municipal_Morro_da_Pescaria_-_Luciano_Daniel_%2803%29.jpg', 'Lucianodaniel 01', 'Pedras, areia e a cidade ao fundo'),
      foto('9/91/Parque_Natural_Municipal_Morro_da_Pescaria_-_Luciano_Daniel_%2802%29.jpg/960px-Parque_Natural_Municipal_Morro_da_Pescaria_-_Luciano_Daniel_%2802%29.jpg', 'Lucianodaniel 01', 'A praia ao entardecer'),
    ] },
  { id: 'setiba', titulo: 'APA de Setiba', autor: 'Área de Proteção Ambiental, Lei estadual 5.561/1998', desenho: 'praia',
    sobre: 'Área protegida de praias, restingas e mar, onde fica o arquipélago das Três Ilhas.',
    historia: ['A proteção começou em 1994, como APA das Três Ilhas. Em 1998, a Lei estadual nº 5.561 deu à área o nome de APA Paulo César Vinha, conhecida como APA de Setiba. Ela alcança Guarapari e Vila Velha.',
      'Uma APA permite que pessoas morem e trabalhem na área, desde que respeitem regras de proteção. Nas Três Ilhas não se pode acampar, acender fogo, pescar com anzol, fazer caça submarina nem retirar plantas e animais.'],
    fonte: 'Governo do Espírito Santo, IEMA e Lei federal nº 9.985/2000',
    links: [['Regras das Três Ilhas no portal do Governo do ES', 'https://www.es.gov.br/Noticia/arquipelago-das-tres-ilhas-em-guarapari-recebe-placas-de-sinalizacao-ambiental']],
    fotos: [
      foto('3/38/Praia_de_Setiba.jpg/960px-Praia_de_Setiba.jpg', 'Wellington-fer', 'A enseada de Setiba', 'domínio público'),
      foto('4/46/Guarapari%2C_praia_de_setiba%2C_ES.jpg/960px-Guarapari%2C_praia_de_setiba%2C_ES.jpg', 'Wiljribeiro', 'A areia e o mar calmo'),
      foto('a/a1/Restinga_de_Setiba_-_panoramio.jpg/960px-Restinga_de_Setiba_-_panoramio.jpg', 'edudesena', 'A restinga sobre as pedras', 'CC BY-SA 3.0'),
      foto('f/f9/Pedras_a_beira_da_Prainha_em_Setiba_-_panoramio.jpg/960px-Pedras_a_beira_da_Prainha_em_Setiba_-_panoramio.jpg', 'edudesena', 'As pedras da Prainha', 'CC BY-SA 3.0'),
      foto('7/71/Praia_de_Setiba%2C_Guarapari_ES.JPG/960px-Praia_de_Setiba%2C_Guarapari_ES.JPG', 'HVL', 'A praia e o morro ao fundo', 'CC BY 4.0'),
    ] },
  { id: 'vinha', titulo: 'Parque Estadual Paulo César Vinha', autor: 'Parque estadual, Decreto 2.993-N/1990', desenho: 'lagoa',
    sobre: 'Parque de restinga, praias e lagoas, entre elas a Lagoa de Caraís.',
    historia: ['O parque foi criado pelo Decreto nº 2.993-N, de 1990, como Parque Estadual de Setiba, e depois recebeu o nome de Paulo César Vinha. Fica às margens da Rodovia do Sol e é cuidado pelo IEMA.',
      'Ele protege a restinga, um dos ambientes mais ameaçados da Mata Atlântica. Um parque estadual serve para preservar a natureza e permite visitação, pesquisa e educação ambiental.'],
    fonte: 'Governo do Espírito Santo, IEMA e Lei federal nº 9.985/2000',
    links: [['O parque no portal do Governo do ES', 'https://www.es.gov.br/Noticia/parque-estadual-paulo-cesar-vinha-celebra-35-anos-no-dia-mundial-do-meio-ambiente']],
    fotos: [
      foto('d/d8/PE_Paulo_C%C3%A9sar_Vinha_-_Sovernigo%28001%29.jpg/960px-PE_Paulo_C%C3%A9sar_Vinha_-_Sovernigo%28001%29.jpg', 'Sovernigo', 'A praia, a lagoa e a restinga'),
      foto('2/22/PARQUE_ESTADUAL_PAULO_C%C3%89SAR_VINHA_-_VITOR_B._BARBOSA_-_FOTO_01.jpg/960px-PARQUE_ESTADUAL_PAULO_C%C3%89SAR_VINHA_-_VITOR_B._BARBOSA_-_FOTO_01.jpg', 'VITORBBARBOSA', 'O encontro da lagoa com o mar, visto do alto'),
      foto('1/14/Parque_Estadual_Paulo_C%C3%A9sar_Vinha.-ES.jpg/960px-Parque_Estadual_Paulo_C%C3%A9sar_Vinha.-ES.jpg', 'Christianne Bitencourt', 'A passarela sobre a água'),
      foto('d/d0/Lagoa_de_Cara%C3%ADs.jpg/960px-Lagoa_de_Cara%C3%ADs.jpg', 'Leonardo Merçon', 'A Lagoa de Caraís e a vegetação'),
      foto('2/27/Lagoa_de_Cara%C3%ADs_e_a_Praia.jpg/960px-Lagoa_de_Cara%C3%ADs_e_a_Praia.jpg', 'Leonardo Merçon', 'A lagoa ao lado da praia'),
      foto('a/a5/Peixes_na_Lagoa_de_Cara%C3%ADs.jpg/960px-Peixes_na_Lagoa_de_Cara%C3%ADs.jpg', 'Leonardo Merçon', 'Peixes na Lagoa de Caraís'),
      materia('https://iema.es.gov.br/media/Not%C3%ADcias/PEPCV%20-%20Leonardo%20Mer%C3%A7on%20-%20Instituto%20%C3%9Altimos%20Ref%C3%BAgios%20(6).JPG', 'IEMA · Leonardo Merçon, Instituto Últimos Refúgios', 'O parque em foto de Leonardo Merçon'),
      foto('8/88/Brejo_01_-_Parque_Estadual_Paulo_C%C3%A9sar_Vinha.jpg/960px-Brejo_01_-_Parque_Estadual_Paulo_C%C3%A9sar_Vinha.jpg', 'Germano', 'Brejo com plantas altas'),
      foto('f/f0/Restinga_03_-_Parque_Estadual_Paulo_C%C3%A9sar_Vinha.jpg/960px-Restinga_03_-_Parque_Estadual_Paulo_C%C3%A9sar_Vinha.jpg', 'Germano', 'A vegetação de restinga'),
      foto('3/37/Soldadinhos.jpg/960px-Soldadinhos.jpg', 'Leonardo Merçon', 'Gafanhotos-soldadinhos no parque'),
    ] },
  { id: 'ilhas', titulo: 'Três Ilhas, área de mergulho', autor: 'Natureza protegida pela APA de Setiba', desenho: 'mergulho',
    sobre: 'Arquipélago de águas rasas e claras, procurado para o mergulho de observação.',
    historia: ['As Três Ilhas ficam na parte marinha da APA de Setiba, a cerca de três quilômetros do Parque Paulo César Vinha, que responde pelo arquipélago. As águas rasas e claras favorecem o mergulho contemplativo, aquele em que só se observa.',
      'Para proteger a vida marinha, não se pode acampar, fazer churrasco ou fogueira, pescar com anzol, praticar caça submarina nem coletar plantas e animais.'],
    fonte: 'Governo do Espírito Santo (IEMA)',
    links: [['As Três Ilhas no portal do Governo do ES', 'https://www.es.gov.br/Noticia/arquipelago-das-tres-ilhas-em-guarapari-recebe-placas-de-sinalizacao-ambiental']], fotos: [
      materia('https://iema.es.gov.br/media/Unidades%20de%20Conserva%C3%A7%C3%A3o/DSC00098.JPG', 'IEMA (Governo do ES)', 'Pedras e mar claro, com ilha ao fundo'),
      materia('https://iema.es.gov.br/media/images/Iema_Tr%C3%AAs%20Ilhas_regras%20de%20uso%20%286%29.jpg', 'IEMA (Governo do ES)', 'Costões das Três Ilhas'),
      materia('https://iema.es.gov.br/media/Not%C3%ADcias/Tr%C3%AAs%20Ilhas%20-%20Carnaval%202024%20%284%29-1.jpeg', 'IEMA (Governo do ES)', 'Barco no mar verde das Três Ilhas'),
      materia('https://iema.es.gov.br/media/images/Iema_Tr%C3%AAs%20Ilhas_regras%20de%20uso%20%282%29.jpg', 'IEMA (Governo do ES)', 'Placa com o que é proibido nas ilhas'),
    ] },
]
const obraDe = (id) => {
  const p = [...PONTOS, ...NATUREZA, ...PRAIAS].find((x) => x.id === id)
  return { ...p, src: p.fotos[0]?.src || null, credito: p.fotos[0]?.credito || '' }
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

// Habilidade de Ciências ou de Geografia do ano do estudante (códigos das Orientações Curriculares 2026 da SEDU-ES)
const ECO = { 6: 'EF06GE11/ES', 7: 'EF07CI07', 8: 'EF08CI16', 9: 'EF09CI12/ES' }
const UC = { 6: 'EF06GE11/ES', 7: 'EF07GE12/ES', 8: 'EF08CI16', 9: 'EF09CI13' }
const PAISAGEM = { 6: 'EF06GE01/ES', 7: 'EF07GE11/ES', 8: 'EF08CI16', 9: 'EF09CI13' }

const MISSOES_NATUREZA = [
  ['concha',
    [ECO, 'O que funciona como berçário de peixes nessa reserva?', 'O manguezal', 'O deserto', 'A geleira', 'O asfalto', 'No mangue, filhotes de peixes e crustáceos encontram abrigo.', 'Pense nas raízes na água.'],
    [UC, 'O que significa desenvolvimento sustentável nessa reserva?', 'Usar sem destruir o ambiente', 'Pescar tudo de uma só vez', 'Aterrar o mangue e construir', 'Proibir as famílias de viver ali', 'A ideia é unir o sustento das famílias à preservação.', 'Pense no amanhã.']],
  ['pescaria',
    [UC, 'Quem administra o Parque do Morro da Pescaria?', 'O município de Guarapari', 'O governo de outro país', 'Uma escola de outra cidade', 'Os turistas de cada verão', 'É um Parque Natural Municipal.', 'Leia a linha abaixo do nome do ponto.'],
    [UC, 'Qual atitude preserva um parque natural?', 'Levar o lixo de volta', 'Levar conchas para casa', 'Abrir um atalho na mata', 'Alimentar os bichos soltos', 'Cuidar do patrimônio natural é tarefa de todos.', 'Pense no que não deixa marcas.']],
  ['setiba',
    [UC, 'O que é uma APA?', 'Área de Proteção Ambiental', 'Associação de Pintores e Artes', 'Área de Prédios Antigos', 'Arquivo Público de Anchieta', 'Na APA pode haver moradores, com regras de proteção.', 'A letra P é de proteção.']],
  ['vinha',
    [ECO, 'Que vegetação o Parque Paulo César Vinha protege?', 'A restinga', 'A caatinga', 'A geleira', 'O pampa', 'A restinga cresce nos terrenos arenosos junto ao mar.', 'Ela fica perto da praia.'],
    [UC, 'Para que serve um parque estadual como este?', 'Proteger a vida e o ambiente', 'Construir prédios à beira-mar', 'Extrair areia para as obras', 'Criar gado perto das lagoas', 'Unidades de conservação protegem a biodiversidade.', 'Pense nas plantas e nos animais.'],
    [ECO, 'Que lagoa conhecida fica dentro do parque?', 'Lagoa de Caraís', 'Lagoa dos Patos', 'Lagoa Rodrigo de Freitas', 'Lagoa da Pampulha', 'A Lagoa de Caraís é um dos destaques do parque.', 'Leia a história do ponto.']],
  ['ilhas',
    [ECO, 'Qual atitude é proibida nas Três Ilhas?', 'Acampar e acender fogueira', 'Olhar a paisagem', 'Desenhar o que se vê', 'Fotografar o mar', 'Fogo e acampamento ameaçam as ilhas.', 'Pense no que pode queimar.'],
    [UC, 'O que é um mergulho contemplativo?', 'Observar sem retirar nada', 'Pescar com arpão no fundo', 'Recolher conchas e corais', 'Riscar as pedras do fundo', 'Contemplar é olhar com atenção, sem mexer.', 'A palavra lembra observar.']],
]

const MISSOES_PRAIAS = [
  ['meaipe',
    [PAISAGEM, 'Meaípe nasceu como que tipo de lugar?', 'Uma aldeia de pescadores', 'Uma cidade industrial', 'Uma fazenda de gado', 'Uma vila de mineradores', 'O modo de vida ligado ao mar faz parte da paisagem.', 'Pense no que o mar oferece.'],
    [PAISAGEM, 'Como são as ondas e a areia de Meaípe?', 'Ondas fracas e areia grossa', 'Ondas gigantes e lama', 'Sem ondas e com neve', 'Ondas fortes e só pedras', 'O ponto conta como é o mar e a areia.', 'Leia a história do ponto.'],
    [ECO, 'Que árvores acompanham a orla de Meaípe?', 'Castanheiras', 'Pinheiros', 'Cactos', 'Araucárias', 'As castanheiras dão sombra na orla.', 'O nome lembra um fruto.']],
  ['enseada',
    [PAISAGEM, 'O que há no fundo do mar perto da Enseada Azul?', 'O naufrágio de um cargueiro', 'Um vulcão em atividade', 'Uma mina de carvão', 'Uma geleira antiga', 'É um navio alemão que afundou em 1942.', 'Leia a história do ponto.'],
    [ECO, 'Como é a água da Enseada Azul?', 'Muito cristalina', 'Sempre barrenta', 'Congelada', 'Doce como a de um rio', 'A água clara permite ver o fundo.', 'Pense no nome do lugar.'],
    [PAISAGEM, 'Qual destas praias faz parte da Enseada Azul?', 'Bacutia', 'Setiba', 'Areia Preta', 'Meaípe', 'A Enseada Azul reúne Guaibura, Bacutia, Mucunã e Peracanga.', 'Leia a linha abaixo do nome do ponto.']],
  ['areiapreta',
    [ECO, 'O que se forma entre as pedras na maré baixa?', 'Piscinas naturais', 'Dunas de neve', 'Cachoeiras de rio', 'Campos de capim', 'A água fica presa entre as pedras e abriga peixinhos.', 'Pense no que sobra quando o mar recua.'],
    [ECO, 'Que areia é famosa na Praia da Areia Preta?', 'A areia monazítica', 'A areia de gelo', 'A argila vermelha', 'O pó de carvão', 'É a principal praia de areia monazítica da cidade.', 'Leia a história do ponto.']],
  ['praiadomorro',
    [UC, 'Qual atitude evita que o lixo chegue ao mar?', 'Recolher o próprio lixo', 'Enterrar o lixo na areia', 'Deixar para a maré levar', 'Jogar atrás das pedras', 'O lixo na areia vai para o mar e prejudica os animais.', 'Pense no caminho da água.'],
    [PAISAGEM, 'Qual é o tamanho aproximado da Praia do Morro?', 'Cerca de 4 quilômetros', 'Cerca de 40 quilômetros', 'Cerca de 40 metros', 'Cerca de 400 quilômetros', 'É uma praia extensa.', 'Dá para caminhar de ponta a ponta.']],
]

export const CIDADES = [[1, 'Guarapari · Trilha Cultural'], [2, 'Guarapari · Patrimônios Naturais'], [3, 'Guarapari · Trilha das Praias']]
const porAno = Object.fromEntries(ANOS.flatMap((a) => [[`${a}-1`, ['Guarapari · Trilha Cultural', 'guarapari', MISSOES]], [`${a}-2`, ['Guarapari · Patrimônios Naturais', 'guarapari-natureza', MISSOES_NATUREZA]], [`${a}-3`, ['Guarapari · Trilha das Praias', 'guarapari-praias', MISSOES_PRAIAS]]]))
export const passeio = { ...montar('passeio', porAno, obraDe), galerias: CIDADES }
