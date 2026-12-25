// Listas do modelo de Plano de Ensino enviado pelo usuário
export const RECURSOS_TEC = ['Ferramentas Google', 'Aplicativos', 'Projetor', 'Smart TV', 'Lousa interativa', 'Chromebook', 'Smartphone', 'Kit de Robótica', 'Kit de Arduíno', 'Kit de produção e edição de vídeo', 'Impressora 3D', 'Máquina de corte a laser', 'Óculos VR', 'Realidade aumentada']
export const METODOLOGIAS = ['Aprendizagem Baseada em Jogos', 'Aprendizagem Baseada em Problemas', 'Aprendizagem Baseada em Projetos', 'Aprendizagem Baseada em Simulação', 'Aprendizagem Cooperativa/Colaborativa', 'Aprendizagem Entre Pares e Times', 'Aprendizagem Experiencial', 'Aprendizagem Significativa', 'Atividades experimentais', 'Aula dialogada', 'Aula expositiva', 'Aula expositiva/dialogada', 'Canvas de Modelo de Negócios', 'Cultura maker', 'Debate', 'Design Instrucional', 'Design Thinking', 'Ensino híbrido', 'Estudo de casos', 'Gamificação', 'Júri Simulado', 'Kanban', 'Lean Startup', 'Mapa Mental', 'Método 300', 'Metodologia Montessori', 'Modelagem Matemática', 'Pensamento Computacional', 'Pesquisa de campo', 'Resolução de exercícios', 'Resolução de Problemas', 'Robótica Educacional', 'Roda de conversa', 'Rotação por estações', 'Sala de Aula Invertida', 'Scrum', 'Seminários e discussões', 'Storytelling', 'Tempestade de ideias', 'Tertúlia', 'World Café']
// Áreas do conhecimento da BNCC (Ensino Fundamental)
export const AREA = { LP: 'Linguagens', AR: 'Linguagens', EF: 'Linguagens', LI: 'Linguagens', MA: 'Matemática', CI: 'Ciências da Natureza', HI: 'Ciências Humanas', GE: 'Ciências Humanas' }
// Áreas do Ensino Médio e da EJA (rede estadual); os Aprofundamentos (X...) seguem a área da disciplina
const AREA_EM = { ...Object.fromEntries(['LP', 'AR', 'EF', 'LI', 'ES'].map((c) => [c, 'Linguagens e suas Tecnologias'])), MA: 'Matemática e suas Tecnologias', ...Object.fromEntries(['BI', 'FS', 'QU'].map((c) => [c, 'Ciências da Natureza e suas Tecnologias'])), ...Object.fromEntries(['FL', 'GE', 'HI', 'SO'].map((c) => [c, 'Ciências Humanas e Sociais Aplicadas'])), PV: 'Componentes integradores', EO: 'Componentes integradores', EL: 'Componentes integradores', CD: 'Parte diversificada' }
export const areaDo = (codigo, nivel) => (nivel >= 10 && nivel < 30 ? AREA_EM[codigo.replace(/^X/, '')] : AREA[codigo] || (codigo === 'ER' ? 'Ensino Religioso' : AREA_EM[codigo])) || ''
// Tipos de avaliação (lista do usuário: sem AMA; com Diagnóstica, SAEV, PAEBES e Projeto trimestral)
export const TIPOS_AVALIACAO = ['Avaliação oral', 'Diagnóstica', 'Exposição oral', 'Listas de exercícios', 'PAEBES', 'Portfólios', 'Projeto trimestral', 'Prova', 'SAEV', 'Seminário', 'Teatro', 'Trabalhos em grupos', 'Trabalhos individuais', 'Outros']
// Regimento Comum (2010): 30, 30 e 40 pontos; aprovação com 60%
export const PONTOS_TRIMESTRE = { 1: 30, 2: 30, 3: 40 }
export const MAX_AVALIACOES = 6
// Regras editáveis por rede (retaguarda › Regras da rede). Sem nada salvo, vale o padrão.
export const REGRAS_PADRAO = { media: 60, freq: 75, busca: 7.5, paralela: 15, conduta: {} }
export const REGRAS = { ...REGRAS_PADRAO }
export const definirRegras = (r) => Object.assign(REGRAS, REGRAS_PADRAO, r || {})
export const corte = () => REGRAS.media / 100 // parte do valor que conta como "na média"
export const num = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 1 })
export const MIN_AVALIACOES = 3
