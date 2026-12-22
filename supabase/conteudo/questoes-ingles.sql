-- 40 questões de Língua Inglesa (10 por ano, do 6º ao 9º), escritas para a DUCAI. Sem cópia de prova ou site.
-- Entram como RASCUNHO: o pedagogo confere e aprova na tela Banco de questões. Pode ser executado mais de uma vez sem repetir.
insert into questoes (autor_id, escola_id, componente_id, ano, habilidade, trimestre, nivel, enunciado, alternativas, correta, fonte)
select a.id, e.id, c.id, v.ano, v.hab, v.tri, v.nivel, v.enunciado, v.alts, v.correta, 'Elaborada para a DUCAI'
from (values
  (6, 'EF06LI16', 1, 'facil', 'O estudante quer sair da sala por alguns minutos para beber água. Qual é a forma educada de pedir isso ao professor em inglês?', array['May I go out to drink water, please?', 'How old are you?', 'Open your book, please.', 'What time is it?'], 0),
  (6, 'EF06LI17/ES', 1, 'facil', 'Leia: “My mother’s mother lives with us. She tells great stories.” A pessoa que conta histórias é a', array['tia.', 'irmã.', 'prima.', 'avó.'], 3),
  (6, 'EF06LI19', 2, 'facil', 'Complete a frase: “Hello! We ____ students from Guarapari.”', array['is', 'am', 'are', 'be'], 2),
  (6, 'EF06LI19', 2, 'medio', 'Leia: “Bruno gets up at six. He has breakfast at half past six and goes to school at seven.” A que horas Bruno toma café da manhã?', array['Às 6h.', 'Às 6h30.', 'Às 7h.', 'Às 7h30.'], 1),
  (6, 'EF06LI19', 2, 'medio', 'Qual frase descreve corretamente uma rotina diária?', array['Júlia walk to school every day.', 'Júlia walks to school every day.', 'Júlia walking to school every day.', 'Júlia are walk to school every day.'], 1),
  (6, 'EF06LI20', 2, 'facil', 'Complete com o presente contínuo: “Look! The children ____ on the beach.”', array['are playing', 'plays', 'is playing', 'played'], 0),
  (6, 'EF06LI20', 2, 'medio', 'Leia a conversa. Ana: “Where is Pedro?” Lia: “He is in the kitchen. He is washing the dishes.” Neste momento, Pedro está', array['preparando o almoço.', 'comendo na cozinha.', 'lavando as roupas.', 'lavando a louça.'], 3),
  (6, 'EF06LI21/ES', 3, 'facil', 'Uma placa na biblioteca diz: “Do not eat here.” Qual é a orientação da placa?', array['Não conversar no local.', 'Não correr no local.', 'Não comer no local.', 'Não entrar no local.'], 2),
  (6, 'EF06LI22', 3, 'medio', 'A bicicleta pertence a Carla. Como dizemos isso em inglês?', array['It is bike Carla.', 'It is Carla bike’s.', 'It is Carla’s bike.', 'It is Carlas bike.'], 2),
  (6, 'EF06LI23', 3, 'medio', 'Complete: “This is my brother. ____ name is Lucas.”', array['Her', 'His', 'Their', 'Your'], 1),
  (7, 'EF07LI15', 1, 'facil', 'Qual é o passado simples do verbo “go”?', array['went', 'goed', 'gone', 'goes'], 0),
  (7, 'EF07LI15', 1, 'medio', 'Complete com as preposições corretas: “The party is ____ Saturday ____ 7 p.m.”', array['in / on', 'at / in', 'on / in', 'on / at'], 3),
  (7, 'EF07LI15', 1, 'medio', 'Complete com o conector adequado: “Marcos was tired, ____ he finished his homework.”', array['because', 'so', 'or', 'but'], 3),
  (7, 'EF07LI16', 1, 'dificil', 'Em qual destes verbos no passado a terminação “-ed” é pronunciada como uma sílaba a mais?', array['played', 'worked', 'wanted', 'watched'], 2),
  (7, 'EF07LI17/ES', 2, 'medio', 'Na frase “I can’t find my glasses, so I can’t read the board”, a palavra “glasses” significa', array['copos.', 'óculos.', 'vidros.', 'espelhos.'], 1),
  (7, 'EF07LI18/ES', 2, 'medio', 'Complete: “I ____ a book when the phone rang.”', array['was reading', 'am reading', 'were reading', 'reads'], 0),
  (7, 'EF07LI18/ES', 2, 'medio', 'Leia: “Yesterday, Rita visited her grandmother. They cooked dinner and then watched a film.” O que Rita e a avó fizeram depois de cozinhar?', array['Assistiram a um filme.', 'Visitaram uma amiga.', 'Lavaram a louça.', 'Foram dormir.'], 0),
  (7, 'EF07LI19/ES', 3, 'facil', 'Substitua “Paulo and Rita” por um pronome: “I called Paulo and Rita last night.”', array['I called they last night.', 'I called their last night.', 'I called him last night.', 'I called them last night.'], 3),
  (7, 'EF07LI20/ES', 3, 'facil', 'Qual frase afirma que Sara tem a habilidade de nadar?', array['Sara can’t swim.', 'Can Sara swim?', 'Sara can swim.', 'Sara cans swim.'], 2),
  (7, 'EF07LI20/ES', 3, 'medio', 'Leia: “When my grandfather was young, he could run very fast.” A frase informa que o avô', array['corre muito rápido hoje.', 'corria muito rápido quando era jovem.', 'nunca conseguiu correr rápido.', 'vai aprender a correr rápido.'], 1),
  (8, 'EF08LI14', 1, 'facil', 'Complete para indicar um plano já decidido: “We ____ visit our cousins next weekend.”', array['went to', 'are going to', 'were', 'going'], 1),
  (8, 'EF08LI14', 1, 'medio', 'Qual frase é uma previsão sobre o futuro?', array['People will use less plastic in 2050.', 'People used less plastic in 2010.', 'People are using less plastic now.', 'People use less plastic every day.'], 0),
  (8, 'EF08LI14', 1, 'medio', 'Leia: “Look at those dark clouds! It is going to rain.” Quem fala está fazendo uma previsão com base', array['em uma lembrança.', 'em um convite.', 'em uma ordem.', 'no que está vendo.'], 3),
  (8, 'EF08LI15/ES', 2, 'facil', 'Complete: “A plane is ____ than a bus.”', array['fast', 'fastest', 'faster', 'more fast'], 2),
  (8, 'EF08LI15/ES', 2, 'medio', 'Três amigos medem 1,50 m (Ana), 1,58 m (Beto) e 1,64 m (Caio). Qual frase é verdadeira?', array['Ana is taller than Beto.', 'Beto is the tallest of the three.', 'Caio is the tallest of the three.', 'Caio is shorter than Ana.'], 2),
  (8, 'EF08LI15/ES', 2, 'medio', 'Complete: “For me, this book is ____ than that one.”', array['most interesting', 'more interesting', 'interestinger', 'the most interesting'], 1),
  (8, 'EF08LI16/ES', 2, 'medio', 'Complete corretamente: “How ____ water do you drink every day?”', array['much', 'many', 'few', 'any'], 0),
  (8, 'EF08LI16/ES', 2, 'medio', 'Leia: “There are a few trees on my street, but there isn’t any park.” Segundo o texto, na rua há', array['muitas árvores e um parque.', 'nenhuma árvore e um parque.', 'muitas árvores e nenhum parque.', 'poucas árvores e nenhum parque.'], 3),
  (8, 'EF08LI17/ES', 3, 'medio', 'Complete: “The woman ____ teaches us English is from Vitória.”', array['which', 'where', 'whose', 'who'], 3),
  (8, 'EF08LI17/ES', 3, 'dificil', 'Una as frases: “This is the school. I studied there.”', array['This is the school who I studied.', 'This is the school whose I studied.', 'This is the school where I studied.', 'This is the school when I studied.'], 2),
  (9, 'EF09LI14', 1, 'medio', 'Na frase “The city is small; however, it receives many tourists in the summer”, a palavra “however” indica', array['adição.', 'oposição.', 'conclusão.', 'condição.'], 1),
  (9, 'EF09LI14', 2, 'medio', 'Complete com o conector de conclusão: “The river is polluted. ____, people should not swim in it.”', array['Therefore', 'Although', 'Unless', 'Moreover'], 0),
  (9, 'EF09LI14', 3, 'dificil', 'Qual conector acrescenta mais um argumento na mesma direção do anterior? “Reading improves our vocabulary. ____, it helps us write better.”', array['In addition', 'However', 'On the other hand', 'Although'], 0),
  (9, 'EF09LI16/ES', 1, 'facil', 'Seu amigo está com dor de cabeça. Qual frase dá um conselho?', array['You rested yesterday.', 'You are resting now.', 'Did you rest?', 'You should rest a little.'], 3),
  (9, 'EF09LI16/ES', 1, 'medio', 'Uma placa no laboratório diz: “You must wear gloves.” A placa indica', array['uma possibilidade.', 'uma habilidade.', 'uma obrigação.', 'um pedido de desculpas.'], 2),
  (9, 'EF09LI16/ES', 1, 'medio', 'Em “It might rain tonight”, quem fala', array['tem certeza de que vai chover.', 'acha possível que chova.', 'tem certeza de que não vai chover.', 'informa que choveu ontem.'], 1),
  (9, 'EF09LI15/ES', 2, 'medio', 'Complete a condicional do tipo 1: “If we recycle more, we ____ less garbage.”', array['would produced', 'will produce', 'produced', 'producing'], 1),
  (9, 'EF09LI15/ES', 2, 'medio', 'Complete a condicional do tipo 2: “If I had more free time, I ____ to play the guitar.”', array['would learn', 'will learn', 'learned', 'am learning'], 0),
  (9, 'EF09LI15/ES', 3, 'dificil', 'Leia: “If the school had a garden, the students would grow vegetables.” É correto concluir que a escola', array['já tem uma horta.', 'fechou a horta no ano passado.', 'vende verduras aos estudantes.', 'não tem uma horta no momento.'], 3),
  (9, 'EF09LI18/ES', 3, 'medio', 'Leia: “Many scientists publish their studies in English, so researchers from different countries can read them.” Segundo o texto, publicar em inglês ajuda a', array['diminuir o número de pesquisas.', 'impedir a leitura por estrangeiros.', 'compartilhar estudos entre países.', 'substituir todas as outras línguas.'], 2)
) as v(ano, hab, tri, nivel, enunciado, alts, correta)
cross join (select id from perfis where papel = 'admin' order by criado_em limit 1) a
cross join (select id from escolas where inep = '32073364') e -- escola piloto: o pedagogo dela confere
cross join (select id from componentes where nome ilike '%ingl%' order by nome limit 1) c
where not exists (select 1 from questoes q where q.enunciado = v.enunciado and q.componente_id = c.id);
