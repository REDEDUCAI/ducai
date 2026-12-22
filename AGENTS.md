# DUCAI — regras do projeto

Plataforma online de planejamento e monitoramento pedagógico. Laboratório: EMEF Marinalva Aragão Amorim (Guarapari-ES, INEP 32073364). Expansão prevista: rede municipal, estado, comercial.

## Regras fixas
1. Custo zero: nunca contratar serviço que gere despesa, por menor que seja. Só planos gratuitos (Supabase Free, Cloudflare Pages Free, GitHub).
2. Economia de créditos: tarefas pequenas e objetivas; ler só os arquivos necessários.
3. Sem IA dentro da plataforma no MVP: regras e SQL resolvem.
4. Nunca inventar regras, normas ou leis. Base: legislação brasileira, do ES e de Guarapari (Regimento Comum 2010: 3 trimestres 30/30/40, aprovação 60 pontos e 75% de frequência).
5. Migrations só aditivas; nunca apagar dados.
6. Segurança no banco (RLS), nunca só na tela. Dados de estudantes seguem a LGPD (art. 14).
7. Textos da interface em português correto.

## Pilha
React + Vite (src/), Supabase (Postgres + Auth + RLS) com migrations em supabase/migrations/, hospedagem Cloudflare Pages (build `npm run build`, saída `dist`). Variáveis: VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY (chave pública).

## Perfis
admin (plataforma), pedagogo (escola), professor. Novo usuário entra como `pendente` até o pedagogo ou admin liberar.

## MVP até 25/01/2027
Login e perfis; escola e turmas; plano trimestral; plano semanal; registro de aplicação; painel do pedagogo; relatórios; banco de questões e provas em PDF; agenda e planner.

## Princípio de Inteligência Pedagógica
A DUCAI não deve apenas ajudar o professor a produzir. Ela deve ajudá-lo a compreender o que planejou, o que ensinou, o que o estudante demonstrou aprender e o que precisa acontecer depois.
Mapa da aprendizagem (`/aprendizagem`, `src/lib/aprendizagem.js`): planejada (está no plano), trabalhada (a aula aconteceu), avaliada (prova corrigida) e evidenciada (evidência registrada) são dimensões diferentes e calculadas dos dados que já existem. Avaliação não equivale a aprendizagem, evidência não equivale a domínio completo e melhora depois de uma intervenção não prova causa. Nunca rotular estudantes.
