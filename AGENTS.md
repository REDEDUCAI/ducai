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

## Documentos e Minha Jornada (Premium)
Documentos (`/documentos`, migration 0160): texto em JSON do editor TipTap (código aberto), imagens em `documento_imagens` (o texto leva só o código). O texto só é gravado por `salvar_documento`; uma pessoa edita por vez (vaga de 90 segundos em `editar_documento`). Compartilhar é por e-mail e por documento, e nunca dá acesso a turma, aluno ou rede.
Minha Jornada (`/jornada`, migration 0161): `minha_jornada` só reúne dados que já existem; não criar tabela para ela. Pulso do Educador: resultado só somado, a partir de 10 respostas.

## Google
Entrar com o Google (`src/components/EntrarGoogle.jsx`, migration 0220): Supabase Auth. O botão só aparece quando o provedor Google está ligado no painel; Client ID e Secret ficam só lá. Conta nova pelo Google = Conta Pessoal; mesmo e-mail = mesma conta.
Google Agenda (`/agenda/<código>.ics`, `functions/agenda/`, `src/lib/agendaGoogle.js`, migration 0221): endereço secreto de calendário, só leitura, sem OAuth nem tokens. Só saem título, horário e escola; nunca descrição, notas, prioridade ou situação.

## DUCAI Sala sem internet
`/sala-offline` (rota pública, antes do login) lê só o IndexedDB (`src/lib/salaOffline.js`); o pacote é preparado em `/sala`. Guardar o mínimo (das turmas, só número e nome curto). Os jogos são os mesmos do modo online. Placar mudado nos dois lados nunca é sobrescrito sem perguntar. O cache `ducai-sala` do `public/sw.js` não pode ser apagado na troca de versão.

## Equipe da rede nas escolas
Migration 0327: quem está em `semed_membros` entra em uma escola ativa da própria rede por vez (`entrar_escola_rede`, `perfis.rede_escola_id`) e o banco só abre os dados dela (`foco_rede`, `nivel_rede`). Gestão = todas as funções da escola; Pedagógico = funções pedagógicas, sem matrícula, sem definir supervisor e sem ver família, saúde e laudo (`so_pedagogico_rede`). Regra nova de acesso por escola: usar `tem_nivel`/`eh_pedagogo_da` e sempre `dono_id is null`, para não alcançar a Conta Pessoal.
