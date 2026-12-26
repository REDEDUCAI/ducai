// Passeio Capixaba em Anchieta: os mesmos circuitos de Guarapari. Fontes citadas em cada ponto (conferidas em 26/12/2026).
// Fotos de uso livre do Wikimedia Commons, copiadas reduzidas em public/passeio/fotos/anc-<nome>.webp: [autor, licença].
const FOTOS = {
  santuario1: ['Marina Aguiar', 'CC BY 2.0'],
  santuario2: ['Cid Penteado Jr', 'CC BY-SA 3.0'],
  santuario3: ['Cid Penteado Jr', 'CC BY-SA 3.0'],
  santuario4: ['Marcelo Moryan / MTur Destinos', 'Domínio público'],
  santuario5: ['Fernando Madeira / MTur Destinos', 'Domínio público'],
  santuario6: ['Fernando Madeira / MTur Destinos', 'Domínio público'],
  rio1: ['HVL', 'CC BY 4.0'],
  rio2: ['Roger Fukuda', 'CC BY 2.0'],
  rio3: ['Roger Fukuda', 'CC BY 2.0'],
  pescador: ['Marcelo Jorge Vieira', 'CC BY 2.0'],
  central1: ['Marcelo Moryan / MTur Destinos', 'Domínio público'],
  central2: ['Fernando Madeira / MTur Destinos', 'Domínio público'],
  central3: ['HVL', 'CC BY 4.0'],
  iriri1: ['HVL', 'CC BY 4.0'],
  ubu1: ['HVL', 'Domínio público'],
  ubu2: ['HVL', 'CC BY 3.0'],
  ubu3: ['Nivaldo Martins', 'CC BY-SA 4.0'],
  ubu4: ['Roger Fukuda', 'CC BY 2.0'],
  baleia: ['Cristiano Brites', 'CC BY-SA 3.0'],
  cast2: ['Marcelo Jorge Vieira', 'CC BY 2.0'],
  cast3: ['Marcelo Jorge Vieira', 'CC BY 2.0'],
  maimba1: ['LucFreitas', 'CC BY-SA 4.0'],
  maimba2: ['LucFreitas', 'CC BY-SA 4.0'],
  urubu: ['Rafael Deminicis', 'CC BY-SA 4.0'],
  museu1: ['Cid Penteado Jr', 'CC BY-SA 3.0'],
  museu2: ['Cid Penteado Jr', 'CC BY-SA 3.0'],
  museu3: ['Roger Fukuda', 'CC BY 2.0'],
  alem1: ['Marcelo Jorge Vieira', 'CC BY 2.0'],
  parati1: ['Roger Fukuda', 'CC BY 2.0'],
  coqueiros1: ['Roger Fukuda', 'CC BY 2.0'],
  cast4: ['Marcelo Jorge Vieira', 'CC BY 2.0'],
  baleia1: ['Marcelo Jorge Vieira', 'CC BY 2.0'],
  maeba1: ['Assembleia Legislativa do ES', 'CC BY 2.0'],
}
const foto = ([nome, legenda]) => {
  const [autor, licenca] = FOTOS[nome]
  return { src: `/passeio/fotos/anc-${nome}.webp`, legenda, credito: `Foto: ${autor} · ${licenca} · Wikimedia Commons`, direta: true }
}
const ponto = (id, titulo, autor, desenho, sobre, historia, fonte, links, fotos = []) =>
  ({ id, titulo, autor, desenho, sobre, historia, fonte, links, fotos: fotos.map(foto) })

const PGI = ['Plano de Gestão Integrada da Orla de Anchieta (gov.br)', 'https://www.gov.br/gestao/pt-br/assuntos/patrimonio-da-uniao/destinacao-de-imoveis/gestao-de-praias/pgi_es_anchieta.pdf']
const CEC = ['Bens imóveis tombados pelo Estado (Secult-ES)', 'https://secult.es.gov.br/media/2023/Bens%20IMO%CC%81VEIS%20Tombados%20-%20CEC%20-%20300323.pdf']
const INCAPER = ['Anchieta no Incaper (ES)', 'https://incaper.es.gov.br/media/incaper/proater/municipios/Anchieta.pdf']

const CULTURAL = [
  ponto('anc-mercado', 'Mercado Municipal', 'Comércio e pesca no Centro', 'peixes',
    'O mercado fica perto do rio Benevente e da colônia de pescadores.',
    ['A região da foz do Benevente reúne o mercado, a colônia de pesca e o casario do Centro. Segundo o Incaper, cerca de 600 famílias do município dependem da pesca.'],
    'Incaper (Anchieta) e Plano de Gestão Integrada da Orla', [INCAPER, PGI]),
  ponto('anc-porto', 'Porto de Benevente e colônia de pescadores', 'Colônia de Pescadores Z4 Marcílio Dias', 'jangada',
    'Do porto saem os barcos de pesca e os passeios pelo rio Benevente.',
    ['Anchieta se chamou Vila de Benevente. No século XIX, o porto teve papel no comércio da região e na passagem de imigrantes europeus.',
      'A pesca artesanal continua: nas redes e nos barcos estão saberes passados entre gerações.'],
    'IBGE (histórico de Anchieta), Incaper e A Gazeta', [INCAPER], [['rio1', 'O estuário do rio Benevente'], ['pescador', 'Pescador em Anchieta']]),
  ponto('anc-casacultura', 'Casa da Cultura Angelina Lopes Assad', 'Tombada pelo Município em 04/11/2024', 'casacultura',
    'Sobrado no bairro Porto de Cima que guarda objetos, documentos e obras ligados à história local.',
    ['Construído em 1927 e inaugurado em 1928, o prédio foi sede da Câmara Municipal e depois da Prefeitura. Em 1996 passou a ser espaço cultural.',
      'O acervo tem objetos usados por imigrantes italianos, obras de arte e documentos do Império e do começo da República. Foi o primeiro tombamento feito pelo município.'],
    'Tribuna Online (18/11/2024) e ES Brasil', [['Notícia do tombamento (Tribuna Online)', 'https://tribunaonline.com.br/cidades/anchieta-tem-o-1-imovel-com-historia-preservada-208872'], ['A Casa da Cultura na ES Brasil', 'https://esbrasil.com.br/casa-da-cultura-de-anchieta-tradicao-e-memoria/']]),
  ponto('anc-santuario', 'Santuário e Igreja de Nossa Senhora da Assunção', 'Conjunto tombado pelo IPHAN em 1943', 'santuario',
    'No alto, de frente para a foz do Benevente, ficam a igreja e a antiga residência dos jesuítas.',
    ['A povoação nasceu do aldeamento jesuítico de Reritiba, ou Iriritiba. A igreja, do século XVI, foi construída com a participação de indígenas.',
      'O padre José de Anchieta viveu aqui os últimos anos e morreu em 9 de junho de 1597. Foi canonizado em 2014. O santuário foi restaurado e reinaugurado em 2021.'],
    'Governo do ES (es.gov.br), IBGE e IPHAN', [['Restauro do santuário (es.gov.br)', 'https://www.es.gov.br/Noticia/restauro-do-santuario-nacional-de-sao-jose-de-anchieta-e-inaugurado']],
    [['santuario4', 'O santuário'], ['santuario1', 'A Igreja de Nossa Senhora da Assunção'], ['santuario5', 'O conjunto jesuítico'], ['santuario6', 'Outro ângulo do conjunto'], ['santuario3', 'No alto da cidade'], ['santuario2', 'A subida para o santuário']]),
  ponto('anc-museu', 'Museu Nacional São José de Anchieta', 'No conjunto do Santuário', 'palacio',
    'Reúne objetos, peças arqueológicas, documentos e arte sacra ligados à presença jesuítica.',
    ['Aberto ao público em 1965, o museu fica na antiga residência dos jesuítas, ao lado da igreja.',
      'É um lugar de educação patrimonial: ajuda a entender a vida colonial e as relações entre indígenas e missionários, com encontros, conflitos e resistência.'],
    'Agenda Cultural e Histórica de Anchieta (texto em revisão) e Folha Vitória', [['O museu e o santuário (Folha Vitória)', 'https://www.folhavitoria.com.br/cultura/turismo-religioso-conheca-o-museu-e-santuario-nacional-de-sao-jose-de-anchieta/']],
    [['museu3', 'A antiga residência dos jesuítas, onde fica o museu'], ['museu1', 'Paredes antigas no conjunto'], ['museu2', 'Vestígios e passarela no conjunto']]),
  ponto('anc-centro', 'Centro Cultural de Anchieta', 'Antigo Hotel Anchieta, em frente à Praia Central', 'tambor',
    'Guarda parte da memória do município e recebe exposições e eventos.',
    ['A cultura de Anchieta também está no que não se guarda em prateleira: a capoeira, o congo, o jongo e o Bloco Jaraguá.',
      'O Jaraguá, figura com cabeça de cavalo e corpo coberto de mato, sai no Carnaval há gerações. As histórias sobre a origem dele vêm da tradição oral.',
      'O município também guarda o Casarão da Hospedaria dos Imigrantes, na antiga Fazenda São Martinho, tombado pelo Estado em 2012. Ele ainda não está no mapa.'],
    'Folha Vitória e Secult-ES', [['O Jaraguá de Anchieta (Folha Vitória)', 'https://www.folhavitoria.com.br/cultura/icone-folclorico-de-anchieta-vai-ser-destaque-no-carnaval-de-vitoria/'], CEC]),
]

const NATUREZA = [
  ponto('anc-maimba', 'Lagoa Maimbá', 'Lagoa no norte do município', 'lagoa', 'Lagoa de água doce com áreas úmidas, perto do litoral norte.',
    ['As margens alagadas servem de abrigo e alimento para muitos animais. Cuidar da lagoa é cuidar também da água que chega até ela.'],
    'Wikimedia Commons (registros do local) e OpenStreetMap', [], [['maimba1', 'A lagoa ao entardecer'], ['maimba2', 'As áreas úmidas']]),
  ponto('anc-urubu', 'APA Municipal Monte Urubu', 'Área de Proteção Ambiental, criada em outubro de 2013', 'morro', 'Morro e mata protegidos por uma unidade de conservação do município.',
    ['A área tem cerca de 523 hectares. Numa APA pode haver moradores e atividades, com regras para proteger a natureza.'],
    'Incaper (Anchieta)', [INCAPER], [['urubu', 'Sagui na APA Monte Urubu']]),
  ponto('anc-ipcmar', 'IPCMar, tartarugas marinhas', 'Instituto de Pesquisa e Conservação Marinha', 'tartaruga', 'Na Praia da Guanabara, perto de Castelhanos, o instituto acompanha os ninhos de tartarugas da região.',
    ['A tartaruga-cabeçuda desova nas praias de Anchieta. No verão, a abertura de ninhos na Praia da Guanabara atrai muita gente.',
      'A equipe também socorre animais marinhos em dificuldade e alerta que a luz forte na praia desorienta as tartarugas.'],
    'A Gazeta e Aqui Notícias', [['Abertura de ninhos (A Gazeta)', 'https://www.agazeta.com.br/es/cotidiano/abertura-de-ninhos-de-tartarugas-atrai-quase-2-mil-pessoas-em-anchieta-0123'], ['Resgate em Castelhanos (Aqui Notícias)', 'https://aquinoticias.com/2026/09/tartaruga-cabecuda-perde-caminho-do-mar-vai-parar-em-calcada-e-e-resgatada-em-anchieta/']]),
  ponto('anc-papagaio', 'Reserva Papagaio', 'Reserva de Desenvolvimento Sustentável municipal', 'garca', 'Reserva perto do rio Benevente, criada a partir da antiga Estação Ecológica do Papagaio.',
    ['A estação ecológica é de junho de 1992. A reserva tem cerca de 772 hectares e busca unir o uso dos recursos pelas comunidades à preservação.'],
    'Incaper (Anchieta)', [INCAPER]),
  ponto('anc-mangue', 'Manguezal do rio Benevente', 'Passeio de barco a partir da colônia de pesca', 'mangue', 'Um dos manguezais bem conservados do sul do Estado, visto de barco.',
    ['O mangue fica onde a água doce encontra o mar. Entre as raízes, peixes, caranguejos e outros seres encontram alimento e abrigo, e as garças pescam na beira.',
      'O passeio sai da colônia de pescadores e pede agendamento com os barqueiros.'],
    'A Gazeta e ES Brasil', [['Manguezal de Anchieta (ES Brasil)', 'https://esbrasil.com.br/manguezal-de-anchieta-e-um-dos-mais-preservados-do-estado/']], [['rio2', 'O rio Benevente'], ['rio3', 'Margens do Benevente'], ['rio1', 'O estuário visto da ponte']]),
  ponto('anc-ruinas', 'Ruínas do Rio Salinas', 'Tombadas pelo Estado (CEC), 04/2013', 'ruinas', 'Colunas de pedra entre a mata e o manguezal, alcançadas de barco ou por estrada.',
    ['São cerca de 32 colunas, unidas com argamassa que leva conchas. Já se pensou em igreja jesuítica ou em salina clandestina.',
      'Uma pesquisa da professora Sônia Missagia Mattos (UFES) indica um grande engenho de açúcar que não foi concluído, em obras em 1795, em terras disputadas com os indígenas.'],
    'Secult-ES, Revista do Arquivo Público/UFES e A Gazeta', [['O estudo sobre as ruínas (UFES)', 'https://periodicos.ufes.br/revapees/article/download/46081/31853/162923'], CEC]),
]

const praia = (id, titulo, lugar, sobre, relato, fotos) =>
  ponto(id, titulo, lugar, ['praia', 'guardasol', 'jangada'][titulo.length % 3], sobre, [relato], 'Plano de Gestão Integrada da Orla de Anchieta (gov.br)', [PGI], fotos)

const SUL = [
  praia('anc-santahelena', 'Praia de Santa Helena', 'Iriri', 'Praia com costões, lagoa e ilha com aves.', 'É área de alimentação e desova de tartarugas marinhas: não se mexe em ninhos nem se deixa lixo na areia.'),
  praia('anc-areiapreta', 'Praia da Areia Preta', 'Iriri', 'Praia muito frequentada, de areia escura.', 'A cor vem de minerais pesados presentes na areia. A infraestrutura é simples.'),
  praia('anc-costaazul', 'Praia de Costa Azul', 'Iriri', 'Orla urbanizada, com calçadão.', 'É protegida das ondas de nordeste e tem passeios de barco e mergulho.', [['iriri1', 'O litoral de Iriri']]),
  praia('anc-namorados', 'Praia dos Namorados', 'Iriri', 'Pequena enseada.', 'É usada para surfe, mergulho e parada de barcos. A praia sofre com a erosão, que é a perda de areia.'),
  praia('anc-conchas', 'Praia das Conchas', 'Iriri', 'Enseada com restinga e coqueiros.', 'É tranquila, frequentada por moradores e veranistas. A restinga segura a areia.'),
  praia('anc-inhauma', 'Praia de Inhaúma', 'Entre Iriri e o Centro', 'Enseada com ancoradouro natural.', 'O abrigo para os barcos favorece a pesca artesanal. A praia também sofre erosão.'),
  praia('anc-tombo', 'Praia do Tombo', 'Entre Iriri e o Centro', 'Praia entre Inhaúma e o Sapê.', 'Faz parte da orla mapeada pelo plano do município, que organiza o uso das praias.'),
  praia('anc-sape', 'Praia do Sapê', 'Entre Iriri e o Centro', 'Praia depois do Tombo.', 'Faz parte da orla mapeada pelo plano do município. Conhecer os nomes das praias ajuda a cuidar delas.'),
]
const CENTRO = [
  praia('anc-marvila', 'Praia de Marvila', 'A oeste da sede', 'Pequena enseada entre costões.', 'Tem restinga e também plantas exóticas, que são as trazidas de outros lugares.'),
  praia('anc-balanco', 'Praia do Balanço', 'A oeste da sede', 'Praia abrigada.', 'Tem ondas fracas e águas claras.'),
  praia('anc-coqueiros', 'Praia dos Coqueiros', 'Perto da sede', 'Praia de acesso fácil.', 'Tem bares e quiosques e boa frequência nos fins de semana.', [['coqueiros1', 'Fim de tarde na Praia dos Coqueiros']]),
  praia('anc-central', 'Praia Central', 'Sede do município', 'Praia da cidade, de frente para o casario.', 'A areia escura tem influência do rio Benevente. A orla recebe eventos.', [['central1', 'A Praia Central'], ['central2', 'A orla do Centro'], ['central3', 'A avenida e a praia']]),
  praia('anc-castanheiras', 'Praia das Castanheiras', 'Entre a sede e os Castelhanos', 'Praia com castanheiras.', 'As árvores dão sombra e marcam a paisagem.'),
  praia('anc-portovelho', 'Praia do Porto Velho', 'Região dos Castelhanos', 'Praia na altura da Ponta dos Castelhanos.', 'A Ponta dos Castelhanos sofre erosão forte: o mar tem levado parte da costa.'),
  praia('anc-baleia', 'Praia Boca da Baleia', 'Castelhanos', 'Praia de acesso não pavimentado.', 'Sofre com a erosão e com disputas sobre o uso do espaço.', [['baleia', 'A Praia Boca da Baleia'], ['baleia1', 'Pedras e tempo de chuva na praia']]),
  praia('anc-castelhanos', 'Praia dos Castelhanos', 'Balneário de Castelhanos', 'Praia procurada para o surfe.', 'O balneário teve urbanização recente. Há comunidade de pescadores na região.', [['cast2', 'A Praia dos Castelhanos'], ['cast3', 'Castelhanos'], ['cast4', 'Banhistas na praia']]),
]
const NORTE = [
  praia('anc-guanabara', 'Praia da Guanabara', 'Ao norte de Castelhanos', 'Praia perto da Lagoa de Guanabara.', 'Faz parte da orla mapeada pelo plano do município, entre os Castelhanos e Parati.'),
  praia('anc-parati', 'Praia de Parati', 'Parati', 'Praia com uma pequena ilha em frente.', 'Parati é uma das localidades de pescadores do município.', [['parati1', 'Fim de tarde em Parati']]),
  praia('anc-ubu', 'Praia de Ubu', 'Ubu', 'Uma das praias mais procuradas, de águas calmas.', 'Ubu nasceu como povoado de pescadores e mantém a pesca artesanal.', [['ubu3', 'A Praia de Ubu'], ['ubu2', 'Vista de Ubu'], ['ubu1', 'A orla de Ubu'], ['ubu4', 'O mar em Ubu']]),
  praia('anc-alem', 'Praia do Além', 'Entre Ubu e Maimbá', 'Praia ao norte de Ubu.', 'Faz parte da orla mapeada pelo plano do município. É um trecho para observar a costa.', [['alem1', 'A Praia do Além']]),
  praia('anc-falesias', 'Praia das Falésias', 'Litoral norte', 'Praia junto a paredões de sedimento.', 'Falésias são paredões que o mar e a chuva vão desgastando. Ficar embaixo delas ou escavá-las traz risco.'),
  praia('anc-praiamaimba', 'Praia de Maimbá', 'Litoral norte', 'Praia perto da Lagoa Maimbá.', 'Praia e lagoa ficam próximas: o que se joga em uma pode chegar à outra.'),
  praia('anc-maeba', 'Praia de Mãe-Bá', 'Limite com Guarapari', 'Praia com falésias, no extremo norte.', 'Perto dela está a Lagoa de Mãe-Bá, apontada como a segunda maior lagoa de água doce do Estado.', [['maeba1', 'A Lagoa de Mãe-Bá']]),
]

const QUILOMBOS = [
  ponto('anc-passos', 'Passos dos Quilombolas', 'Caminhada do Centro a São Mateus', 'cruzeiro', 'Caminhada de cerca de 12 km entre a sede e a comunidade de São Mateus.',
    ['A concentração é em frente ao Centro Cultural, no Centro de Anchieta. Na chegada, a comunidade recebe os caminhantes com capoeira e com o jongo dos Tambores de São Mateus.',
      'A data muda a cada ano: confira a programação antes de ir.'],
    'Hora H (programação da Prefeitura de Anchieta)', [['A caminhada até São Mateus', 'https://www.horaagha.com.br/anchieta-sexta-15-e-dia-dos-passos-dos-quilombolas-ate-sao-mateus/']]),
  ponto('anc-chapada', 'Chapada do Á', 'Comunidade com famílias indígenas', 'farinha', 'Comunidade rural onde vivem famílias indígenas.',
    ['A região era chamada Araputanga. A história dela se liga à luta dos indígenas do antigo aldeamento de Iriritiba pelas suas terras.'],
    'Incaper (Anchieta) e Revista do Arquivo Público/UFES', [INCAPER]),
  ponto('anc-saomateus', 'Comunidade de São Mateus', 'Comunidade negra rural, do jongo', 'tambor', 'Comunidade rural a cerca de 17 km da sede, conhecida pelos tambores do jongo.',
    ['O grupo Tambores de São Mateus e o grupo mirim da escola mantêm o jongo. A capela de São Benedito, de 1992, é ponto das festas, com o mastro e a roda de jongo.',
      'A comunidade conta que o grupo tem cerca de 150 anos. O Incaper registra moradores quilombolas em São Mateus.'],
    'Revista Simbiótica (UFES) e Incaper', [['O jongo de São Mateus (UFES)', 'https://periodicos.ufes.br/simbiotica/article/download/9003/6385/22174'], INCAPER]),
  ponto('anc-capela', 'Capela de São Benedito', 'Construída por mestre Valentim em 1992', 'capela', 'Capela da comunidade de São Mateus, ligada ao mastro e à roda de jongo.',
    ['Ela guarda as imagens de São Benedito, Santa Luzia e São Sebastião. Em 26 de dezembro há missa seguida de roda de jongo, e o mastro é retirado em 20 de janeiro.',
      'A posição no mapa é aproximada, dentro da comunidade.'],
    'Revista Simbiótica (UFES)', [['O jongo de São Mateus (UFES)', 'https://periodicos.ufes.br/simbiotica/article/download/9003/6385/22174']]),
  ponto('anc-valentim', 'Mestre Valentim', 'Estátua na entrada de São Mateus', 'quilombo', 'Homenagem a Valentim Manoel dos Santos, patriarca do jongo da comunidade.',
    ['Mestre da terceira geração do jongo de São Mateus, tinha 93 anos em 2012. A liderança passou a Renélio dos Santos Mendes, da quarta geração.',
      'A posição no mapa é aproximada, dentro da comunidade.'],
    'Revista Simbiótica (UFES)', [['O jongo de São Mateus (UFES)', 'https://periodicos.ufes.br/simbiotica/article/download/9003/6385/22174']]),
]

const rural = (id, titulo, autor, desenho, sobre, historia) =>
  ponto(id, titulo, autor, desenho, sobre, historia, 'A Gazeta (Circuito Imigrantes), IBGE e Governo do ES',
    [['Agroturismo em Anchieta (A Gazeta)', 'https://www.agazeta.com.br/hz/turismo/de-praias-a-agroturismo-veja-dicas-para-aproveitar-a-regiao-de-anchieta-0525']])
const MONTANHAS = [
  rural('anc-pongal', 'Alto Pongal', 'Distrito e porta do Circuito Imigrantes', 'capela', 'Comunidade de origem italiana, com pórtico junto à BR-101.',
    ['O distrito se chamava Iriritiba. A festa da imigração italiana mantém comidas, músicas e danças trazidas pelas famílias.']),
  rural('anc-prata', 'Córrego da Prata', 'Circuito Imigrantes', 'farinha', 'Comunidade rural com produção da roça.', ['Faz parte do roteiro de agroturismo, com agroindústrias e produtos feitos pelas famílias.']),
  rural('anc-joeba', 'Alto Joeba', 'Circuito Imigrantes', 'morro', 'Comunidade entre montanhas e muito verde.', ['No roteiro há produtores de frutas e queijo. A visita guiada precisa de agendamento.']),
  rural('anc-doisirmaos', 'Dois Irmãos', 'Circuito Imigrantes, na serra do mesmo nome', 'morro', 'Comunidade junto à Serra Dois Irmãos.', ['A serra marca a paisagem. A posição no mapa é a da serra.']),
  rural('anc-simpatia', 'Simpatia', 'Circuito Imigrantes', 'farinha', 'Comunidade rural do roteiro.', ['Fecha o percurso entre lavouras, matas e saberes das famílias de agricultores.']),
]

export const PONTOS_ANCHIETA = [...CULTURAL, ...NATUREZA, ...SUL, ...CENTRO, ...NORTE, ...QUILOMBOS, ...MONTANHAS]

// Habilidades: as mesmas de Guarapari (Orientações Curriculares 2026 da SEDU-ES)
const ECO = { 6: 'EF06GE11/ES', 7: 'EF07CI07', 8: 'EF08CI16', 9: 'EF09CI12/ES' }
const UC = { 6: 'EF06GE11/ES', 7: 'EF07GE12/ES', 8: 'EF08CI16', 9: 'EF09CI13' }
const PAISAGEM = { 6: 'EF06GE01/ES', 7: 'EF07GE11/ES', 8: 'EF08GE02', 9: 'EF09CI13' }

const M_CULTURAL = [
  ['anc-mercado',
    ['31', 'O que a vida ao redor do mercado e da colônia mostra sobre a cidade?', 'A ligação com o rio e a pesca', 'A origem ligada às fazendas de gado', 'O passado de cidade industrial', 'Um povoamento voltado para a serra', 'Rio, barcos e mercado fazem parte do mesmo modo de vida.', 'Repare no que fica por perto.']],
  ['anc-porto',
    ['34', 'Saberes de pescadores passados entre gerações são que patrimônio?', 'Imaterial', 'Arquitetônico', 'Arqueológico', 'Paisagístico', 'Modos de fazer e saberes são patrimônio imaterial.', 'Não se pode pegar com a mão.'],
    ['31', 'Que nome antigo de Anchieta o porto ainda lembra?', 'Vila de Benevente', 'Vila de Nova Almeida', 'Vila do Espírito Santo', 'Vila de Itapemirim', 'O nome é o mesmo do rio.', 'Pense no nome do rio.']],
  ['anc-casacultura',
    ['34', 'O que o tombamento de 2024 garante à Casa da Cultura?', 'Proteção contra descaracterização', 'Permissão para ser vendida', 'Mudança para outro bairro', 'Fechamento ao público', 'Bem tombado não pode ser destruído nem descaracterizado.', 'Tombar é proteger.'],
    ['31', 'Antes de ser espaço cultural, para que o prédio serviu?', 'Câmara Municipal e Prefeitura', 'Residência dos padres jesuítas', 'Alfândega do porto', 'Hospedaria de imigrantes', 'Um mesmo prédio pode ganhar novos usos.', 'Leia a história do ponto.']],
  ['anc-santuario',
    ['34', 'Qual órgão federal tombou o conjunto em 1943?', 'IPHAN', 'IBGE', 'IBAMA', 'INCRA', 'O IPHAN cuida do patrimônio cultural do Brasil.', 'O P da sigla é de patrimônio.'],
    ['31', 'O que a construção da igreja revela sobre quem fez a cidade?', 'Os indígenas participaram da obra', 'Só europeus trabalharam nela', 'Ela foi trazida pronta de navio', 'Imigrantes italianos a ergueram', 'O trabalho indígena está na origem do conjunto.', 'Pense em quem já vivia aqui.']],
  ['anc-museu',
    ['34', 'Para que serve um museu como este?', 'Preservar e ensinar a memória', 'Guardar objetos sem visitação', 'Vender peças antigas', 'Substituir os prédios históricos', 'Museu guarda, estuda e mostra.', 'Pense na educação patrimonial.']],
  ['anc-centro',
    ['34', 'Como as histórias sobre a origem do Jaraguá chegaram até hoje?', 'Pela tradição oral', 'Por documentos oficiais do Império', 'Por um livro escrito pelo padre Anchieta', 'Por inscrições nas paredes da igreja', 'São narrativas contadas de geração em geração.', 'Alguém contou a alguém.'],
    ['31', 'Capoeira, congo e jongo têm em comum:', 'Corpo, ritmo e saber coletivo', 'Serem bens materiais, como os prédios', 'Terem origem na imigração italiana', 'Dependerem de texto escrito para existir', 'São expressões que vivem em quem pratica.', 'Pense em tambores e rodas.']],
]
const M_NATUREZA = [
  ['anc-maimba',
    [ECO, 'Por que as áreas úmidas da margem de uma lagoa são importantes?', 'Abrigam e alimentam muitos animais', 'Retêm o esgoto sem precisar de cuidado', 'Podem ser aterradas sem prejuízo', 'Servem apenas como paisagem', 'Margem alagada é berçário e refúgio.', 'Pense em quem mora no brejo.'],
    [PAISAGEM, 'O que pode poluir uma lagoa mesmo de longe?', 'Esgoto levado pelos córregos', 'A queda natural de folhas', 'A chuva sobre a mata preservada', 'A presença de aves nas margens', 'A água que chega traz o que recolheu no caminho.', 'Siga o caminho da água.']],
  ['anc-urubu',
    [ECO, 'Que atitude ajuda a proteger os saguis da mata?', 'Não dar comida a eles', 'Oferecer só frutas aos animais', 'Levar um filhote para cuidar em casa', 'Imitar o canto para atraí-los', 'Comida de gente adoece o animal silvestre.', 'Animal silvestre se cuida sozinho.']],
  ['anc-ipcmar',
    [ECO, 'Que tartaruga tem ninhos acompanhados na Praia da Guanabara?', 'A tartaruga-cabeçuda', 'A tartaruga-de-couro', 'A tartaruga-verde', 'A tartaruga-de-pente', 'É a espécie citada nas aberturas de ninhos.', 'O nome fala do tamanho da cabeça.'],
    [ECO, 'Por que a luz forte na praia atrapalha as tartarugas?', 'Desorienta quem precisa achar o mar', 'Esquenta demais a água do mar', 'Deixa a areia dura como pedra', 'Impede a maré de subir', 'Sem saber para onde ir, elas se afastam do mar.', 'Pense no filhote saindo do ninho à noite.']],
  ['anc-papagaio',
    [UC, 'O que busca uma reserva de desenvolvimento sustentável?', 'Unir o uso pela comunidade à preservação', 'Proibir qualquer pessoa de morar perto', 'Liberar a derrubada de toda a mata', 'Criar um loteamento de praia', 'O sustento e o cuidado andam juntos.', 'A resposta está no nome.']],
  ['anc-mangue',
    [ECO, 'Onde costuma se formar o manguezal?', 'Onde o rio encontra o mar', 'Nas nascentes de água doce da serra', 'Nas praias de mar aberto com ondas fortes', 'Nas lagoas sem ligação com o mar', 'É um ambiente de água salobra, mistura de doce e salgada.', 'Pense em duas águas juntas.'],
    [ECO, 'Por que o mangue é chamado de berçário?', 'Filhotes crescem abrigados ali', 'Só animais adultos conseguem viver ali', 'A água dele é doce o ano inteiro', 'As raízes afastam os peixes pequenos', 'As raízes protegem peixes e crustáceos pequenos.', 'Pense em quem precisa de esconderijo.']],
  ['anc-ruinas',
    [PAISAGEM, 'Segundo a pesquisa citada, o que seriam as ruínas?', 'Um engenho de açúcar inacabado', 'Um farol para navios', 'Uma estação de trem', 'Um forte do século XX', 'A autora se apoia em documentos de 1798.', 'Pense em cana.'],
    [PAISAGEM, 'O que as ruínas em meio ao mangue ajudam a compreender?', 'Como se usou e disputou a terra', 'Que a área sempre foi mata intocada', 'Que o manguezal é recente demais para ter história', 'Que só o mar moldou aquela paisagem', 'Vestígios e paisagem contam relações do passado.', 'Pense nas pessoas envolvidas.']],
]
const M_SUL = [
  ['anc-santahelena', [ECO, 'O que fazer ao ver um ninho de tartaruga na praia?', 'Não mexer e avisar os responsáveis', 'Mover os ovos para perto da água', 'Fincar uma estaca no meio do ninho', 'Iluminar o ninho à noite para vigiar', 'Ninhos precisam ficar intactos.', 'Pense no filhote.'],
    [PAISAGEM, 'O que são os costões de uma praia?', 'Trechos de rocha junto ao mar', 'Faixas de areia fina junto ao mar', 'Bancos de areia no fundo do mar', 'Lagoas separadas do mar pela praia', 'São paredões ou lajes de pedra.', 'Lembram costas duras.']],
  ['anc-areiapreta', [PAISAGEM, 'O que explica a areia escura desta praia?', 'Minerais pesados na areia', 'Restos de óleo de navios', 'Cinzas de queimadas antigas', 'Terra escura trazida para a orla', 'Certos minerais são escuros e densos.', 'Vem da própria natureza.'],
    [UC, 'Qual cuidado vale ao tomar sol na areia da praia?', 'Usar protetor e beber água', 'Ficar horas sem sombra', 'Dormir ao sol do meio-dia', 'Deixar o lixo para a maré', 'Saúde e praia limpa andam juntas.', 'Pense na saúde.']],
  ['anc-costaazul', [PAISAGEM, 'O que uma orla urbanizada precisa para não prejudicar a praia?', 'Destino certo para lixo e esgoto', 'Retirar a restinga para ampliar a areia', 'Levar a água da rua direto ao mar', 'Construir sobre a faixa de areia', 'Infraestrutura correta protege o mar.', 'Pense no que vai para a água.']],
  ['anc-namorados', [PAISAGEM, 'O que é erosão costeira?', 'Perda de areia e terra para o mar', 'Acúmulo de areia que alarga a praia', 'Subida diária da maré', 'Entrada de água doce no mar', 'O mar vai retirando material da costa.', 'A praia encolhe.']],
  ['anc-conchas', [UC, 'Para que a restinga é importante?', 'Fixa a areia e abriga animais', 'Aumenta a força das ondas', 'Serve de área para novas construções', 'Seca a água dos rios', 'As raízes seguram a areia.', 'Pense nas raízes.']],
  ['anc-inhauma', [PAISAGEM, 'Por que um ancoradouro natural favorece a pesca?', 'Os barcos ficam abrigados', 'As ondas fortes trazem os peixes ao barco', 'A água ali é doce', 'Não há maré no local', 'A enseada protege as embarcações.', 'Pense em abrigo.']],
  ['anc-tombo', [UC, 'Para que serve um plano de gestão da orla?', 'Organizar o uso e proteger a praia', 'Definir quem é o dono da praia', 'Liberar construções na areia', 'Trocar a pesca pelo turismo', 'Planejar ajuda a usar sem destruir.', 'Gestão é cuidado.']],
  ['anc-sape', [UC, 'Qual atitude ajuda a cuidar de uma praia pouco conhecida?', 'Levar o lixo de volta', 'Enterrar o lixo orgânico na areia', 'Abrir um atalho pela restinga', 'Levar conchas como lembrança', 'O cuidado vale em toda praia.', 'Não deixe marcas.']],
]
const M_CENTRO = [
  ['anc-marvila', [UC, 'O que é uma planta exótica?', 'Planta trazida de outro lugar', 'Planta nativa que é rara', 'Planta que só cresce na areia', 'Planta com flores muito coloridas', 'Ela pode disputar espaço com as nativas.', 'Veio de fora.']],
  ['anc-balanco', [PAISAGEM, 'O que costuma deixar uma praia com ondas fracas?', 'Ficar abrigada por costões', 'Ficar em mar aberto', 'Ter areia muito fina e branca', 'Ter muitos quiosques', 'A forma da costa diminui a força das ondas.', 'Pense em abrigo.']],
  ['anc-coqueiros', [UC, 'Com muita gente no fim de semana, o que preserva a praia?', 'Cada um recolher o seu lixo', 'Enterrar latas na areia', 'Deixar copos para depois', 'Lavar louça no mar', 'A responsabilidade é de todos.', 'Pense no dia seguinte.']],
  ['anc-central', [PAISAGEM, 'Que rio influencia a cor da areia da Praia Central?', 'Benevente', 'Jucu', 'Itapemirim', 'Doce', 'O rio traz sedimentos até o mar.', 'É o rio do porto.'],
    [PAISAGEM, 'O que são sedimentos trazidos por um rio?', 'Areia, argila e outros materiais', 'Sais dissolvidos que vêm do mar', 'Plantas que crescem no fundo', 'Espuma formada pelas ondas', 'O rio transporta material e o deposita.', 'O que a água carrega?']],
  ['anc-castanheiras', [PAISAGEM, 'Que benefício as árvores dão à orla?', 'Sombra e conforto térmico', 'Aceleram a erosão da areia', 'Bloqueiam a chuva no solo', 'Aumentam o calor da orla', 'A copa reduz a temperatura.', 'Onde se descansa no verão?']],
  ['anc-portovelho', [PAISAGEM, 'O que acontece com a costa onde a erosão é forte?', 'O mar avança sobre a terra', 'A faixa de areia só se alarga', 'O mar recua e a terra avança', 'As ondas perdem a força', 'Há perda de terreno.', 'A linha da praia recua.']],
  ['anc-baleia', [UC, 'Como resolver disputas sobre o uso de uma praia?', 'Com diálogo e regras comuns', 'Cada grupo demarcar o seu trecho', 'Permitir o uso só a quem chegar primeiro', 'Proibir a pesca sem ouvir os pescadores', 'Praia é bem de uso comum.', 'É de todos.']],
  ['anc-castelhanos', [ECO, 'O que o esgoto sem tratamento causa no mar?', 'Contamina a água e os seres vivos', 'Some sozinho na água salgada', 'Alimenta os peixes sem prejuízo', 'Só afeta a água doce', 'A poluição atinge a vida marinha e as pessoas.', 'Pense na saúde.'],
    [ECO, 'Por que respeitar a época de defeso na pesca?', 'Para os animais se reproduzirem', 'Para baixar o preço do pescado', 'Para a água do mar esfriar', 'Para dar férias aos turistas', 'O defeso protege a reprodução.', 'Pense nos filhotes.']],
]
const M_NORTE = [
  ['anc-guanabara', [ECO, 'O que liga uma lagoa costeira ao cuidado com a praia?', 'A água circula entre os ambientes', 'A lagoa só recebe água do mar', 'A praia não sofre efeito da lagoa', 'A areia impede qualquer passagem de água', 'Ambientes vizinhos se influenciam.', 'Pense na água.']],
  ['anc-parati', [PAISAGEM, 'Que atividade marca a localidade de Parati?', 'A pesca', 'A criação de gado', 'O cultivo de café', 'A extração de mármore', 'É uma das localidades de pescadores.', 'Pense no mar.']],
  ['anc-ubu', [PAISAGEM, 'Como nasceu a localidade de Ubu?', 'Como povoado de pescadores', 'Como fazenda de café', 'Como estação de trem', 'Como colônia de imigrantes na serra', 'A pesca está na origem.', 'Leia a história do ponto.'],
    [PAISAGEM, 'O que favorece o banho em uma praia de águas calmas?', 'Ondas fracas', 'Correntes fortes', 'Ressaca constante', 'Pedras pontiagudas no fundo', 'Mar calmo reduz riscos, mas pede atenção.', 'Pense em segurança.']],
  ['anc-alem', [UC, 'Como observar a natureza sem prejudicá-la?', 'Olhar, fotografar e não retirar nada', 'Levar conchas e plantas', 'Correr sobre a restinga', 'Alimentar os animais', 'Observação responsável não deixa impacto.', 'Só o olhar vai embora.']],
  ['anc-falesias', [PAISAGEM, 'O que desgasta uma falésia?', 'A ação do mar e da chuva', 'A sombra da vegetação no alto', 'O crescimento da rocha', 'A areia parada na base', 'Água e ondas removem material.', 'O que bate no paredão?'],
    [PAISAGEM, 'Que cuidado se deve ter perto de falésias?', 'Não ficar embaixo nem escavar', 'Subir pela parede', 'Cavar tocas na base', 'Acender fogo no alto', 'Pode haver desabamento.', 'Pode cair.']],
  ['anc-praiamaimba', [ECO, 'O que pode acontecer com o lixo jogado perto da lagoa?', 'Chegar até a praia e o mar', 'Ficar preso para sempre na margem', 'Decompor-se em poucos dias', 'Ser filtrado pela areia sem danos', 'O lixo viaja com a água e o vento.', 'Para onde a água vai?']],
  ['anc-maeba', [ECO, 'A Lagoa de Mãe-Bá é um ambiente de água:', 'Doce', 'Salgada como a do mar', 'Salobra, como a do mangue', 'Termal, aquecida pela terra', 'É apontada entre as maiores lagoas de água doce do Estado.', 'Leia a história do ponto.'],
    [UC, 'Por que proteger uma grande lagoa?', 'Ela sustenta vida e comunidades', 'Para transformá-la em área de construção', 'Porque só interessa a quem pesca', 'Porque a água dela nunca se renova nem seca', 'Água é essencial para a natureza e as pessoas.', 'Quem precisa dela?']],
]
const M_QUILOMBOS = [
  ['anc-passos',
    [PAISAGEM, 'De onde sai a caminhada dos Passos dos Quilombolas?', 'Do Centro Cultural, na sede', 'Do porto de Ubu', 'Da Lagoa de Mãe-Bá', 'De Alto Pongal', 'A concentração é no Centro de Anchieta.', 'Leia a história do ponto.'],
    [PAISAGEM, 'O que uma caminhada até a comunidade ajuda a fazer?', 'Conhecer e valorizar a sua cultura', 'Levar a festa embora da comunidade', 'Trocar o jongo por outra dança', 'Separar a sede da zona rural', 'Caminhar até lá aproxima as pessoas.', 'Pense no encontro.']],
  ['anc-chapada',
    [PAISAGEM, 'Quem vive na Chapada do Á, além de outras famílias?', 'Famílias indígenas', 'Famílias de imigrantes japoneses', 'Famílias de pescadores de alto-mar', 'Apenas veranistas', 'O Incaper registra famílias indígenas na comunidade.', 'Leia a linha abaixo do nome.'],
    [PAISAGEM, 'Pelo que lutaram os indígenas do antigo aldeamento?', 'Pelas suas terras', 'Pela construção de um porto', 'Pela criação de uma vila de veraneio', 'Pela exploração de ouro', 'A disputa pela terra marcou a história local.', 'Onde se vive e planta.']],
  ['anc-saomateus',
    [PAISAGEM, 'Que manifestação marca a comunidade de São Mateus?', 'O jongo', 'O ticumbi', 'O reisado', 'O maracatu', 'Os tambores de São Mateus são de jongo.', 'Tem tambor e roda.'],
    [PAISAGEM, 'O que um grupo mirim de jongo ajuda a garantir?', 'Que o saber passe às crianças', 'Que a tradição termine', 'Que os mestres sejam esquecidos', 'Que os tambores sejam vendidos', 'A continuidade depende das novas gerações.', 'Pense no futuro.']],
  ['anc-capela',
    [PAISAGEM, 'A qual santo é dedicada a capela erguida em 1992?', 'São Benedito', 'São Jorge', 'São Pedro', 'Santo Antônio', 'Também há imagens de Santa Luzia e São Sebastião.', 'Leia o nome do ponto.'],
    [PAISAGEM, 'O que acontece em 26 de dezembro na capela?', 'Missa seguida de roda de jongo', 'Desfile de carnaval', 'Corrida de barcos', 'Feira de imigrantes', 'Fé e tambor se encontram na festa.', 'Pense nas festas do jongo.']],
  ['anc-valentim',
    [PAISAGEM, 'Quem foi Valentim Manoel dos Santos?', 'Mestre do jongo de São Mateus', 'Padre fundador de Reritiba', 'Primeiro prefeito de Anchieta', 'Construtor do porto', 'Ele foi o patriarca do grupo.', 'Leia a história do ponto.'],
    [PAISAGEM, 'O que significa dizer que o jongo passa por gerações?', 'Os mais velhos ensinam os mais novos', 'Cada geração apaga a anterior', 'Só se aprende em livros', 'Os tambores ficam guardados', 'O saber é transmitido na convivência.', 'Pense em avós e netos.']],
]
const M_MONTANHAS = [
  ['anc-pongal',
    [PAISAGEM, 'Que imigração marca Alto Pongal?', 'A italiana', 'A japonesa', 'A árabe', 'A holandesa', 'A comunidade celebra a festa da imigração italiana.', 'Pense na festa.'],
    [PAISAGEM, 'O que uma festa de imigrantes ajuda a preservar?', 'Comidas, músicas e danças', 'O silêncio sobre o passado', 'A retirada das lavouras', 'O fim das famílias rurais', 'São tradições transmitidas.', 'O que se vê numa festa?']],
  ['anc-prata',
    [UC, 'O que é uma agroindústria familiar?', 'Família que transforma o que produz', 'Grande fábrica que compra de várias cidades', 'Loja que só revende produtos de fora', 'Fazenda que vende apenas a colheita crua', 'Exemplo: fazer doce com a fruta colhida.', 'Junte roça e produção.'],
    [ECO, 'Por que cuidar da água dos córregos na roça?', 'Ela abastece casas e lavouras', 'Para deixá-la escura', 'Porque não tem uso', 'Para secar as nascentes', 'Quem está abaixo usa a mesma água.', 'Quem bebe essa água?']],
  ['anc-joeba',
    [UC, 'Que atividade une a produção rural à visita de turistas?', 'Agroturismo', 'Extrativismo', 'Pecuária de corte', 'Silvicultura', 'O visitante conhece a produção e compra direto.', 'Campo e turismo.'],
    [ECO, 'O que protege o solo de uma encosta?', 'A cobertura vegetal', 'A queimada antes do plantio', 'A retirada das árvores', 'O pisoteio do gado', 'As raízes seguram o solo.', 'Pense nas árvores.']],
  ['anc-doisirmaos',
    [PAISAGEM, 'O que é uma serra?', 'Conjunto de terrenos altos e montanhas', 'Uma planície cortada por rios', 'Uma faixa de areia junto ao mar', 'Um vale alagado', 'São áreas elevadas em sequência.', 'Olhe para cima.'],
    [PAISAGEM, 'Como costuma ser a temperatura em lugares mais altos?', 'Mais amena', 'Mais quente que no litoral', 'Igual em qualquer altitude', 'Mais quente à noite que de dia', 'A altitude influencia o clima.', 'Pense em subir a serra.']],
  ['anc-simpatia',
    [UC, 'Qual atitude respeita uma propriedade rural visitada?', 'Agendar e seguir as orientações', 'Colher sem pedir', 'Soltar os animais', 'Abrir porteiras e deixar assim', 'A visita respeita quem vive e trabalha ali.', 'É a casa de alguém.'],
    [PAISAGEM, 'O que a agricultura familiar traz para a cidade?', 'Alimentos e saberes do campo', 'Só produtos para exportação', 'Combustível para os navios', 'Matéria-prima para mineradoras', 'Boa parte da comida vem das famílias agricultoras.', 'Pense na feira.']],
]

// [nome, arquivo do mapa, missões] na ordem em que aparecem na lista da cidade
export const TRILHAS_ANCHIETA = [
  ['Anchieta · Trilha Cultural', 'anchieta', M_CULTURAL],
  ['Anchieta · Patrimônios Naturais', 'anchieta-natureza', M_NATUREZA],
  ['Anchieta · Praias Sul', 'anchieta-praias-sul', M_SUL],
  ['Anchieta · Praias Centro', 'anchieta-praias-centro', M_CENTRO],
  ['Anchieta · Praias Norte', 'anchieta-praias-norte', M_NORTE],
  ['Anchieta · Quilombos e Tradições', 'anchieta-quilombos', M_QUILOMBOS],
  ['Anchieta · Montanhas', 'anchieta-montanhas', M_MONTANHAS],
]
