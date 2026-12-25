import { Link } from 'react-router-dom'

// Política de Privacidade (pública). Base: Lei nº 13.709/2018 (LGPD).
export default function Privacidade() {
  return (
    <section className="privacidade">
      <Link to="/"><img src="/logo-horizontal.jpg" alt="DUCAI" style={{ height: 44 }} /></Link>
      <h1>Política de Privacidade</h1>
      <p className="dica">Atualizada em 25/12/2026.</p>

      <h2>1. Quem somos e a quem se aplica</h2>
      <p>A DUCAI é uma plataforma de planejamento, avaliação e monitoramento pedagógico usada por profissionais de redes de ensino e por professores com Conta Pessoal. Esta política explica quais dados pessoais a plataforma trata, para quê e como eles são protegidos, conforme a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018, LGPD).</p>
      <p>A plataforma não é aberta ao público: só acessa os dados quem tem conta autorizada e vínculo com a escola ou a turma. Os dados não são vendidos, não são usados para publicidade e não são divulgados.</p>

      <h2>2. Dados tratados</h2>
      <ul>
        <li><b>Profissionais:</b> nome, e-mail, função, escola, turno, disciplinas e dados funcionais informados no cadastro. O CPF é usado só para confirmar que cada pessoa tem uma única conta: a plataforma guarda apenas uma versão cifrada e irreversível e uma máscara (***.XXX.XXX-**), nunca o número completo. Também são pedidos a data de nascimento e o estado do primeiro cadastro.</li>
        <li><b>Foto de perfil (opcional):</b> se o profissional ou o professor com Conta Pessoal colocar uma foto, ela é reduzida no próprio aparelho e guardada em área privada, visível só para quem a enviou. Pode ser trocada ou removida em Meu perfil a qualquer momento, e também é apagada junto com a conta, quando a eliminação for pedida. Estudantes não têm foto.</li>
        <li><b>Estudantes:</b> nome, número de chamada e turma; respostas e resultados de provas; registros de comportamento, ocorrências e encaminhamentos feitos pela equipe escolar; evidências de aprendizagem e intervenções pedagógicas registradas pelo professor.</li>
        <li><b>Entrada com o Google (opcional):</b> se você escolher entrar com o Google, a DUCAI recebe dele só o seu nome, o seu e-mail e o endereço da sua foto de perfil. A sua senha do Google nunca chega à DUCAI.</li>
        <li><b>Pagamento dos planos (só para quem assina):</b> plano, período, forma de pagamento, valor, data e o código da cobrança. Os dados do cartão são digitados na página do Mercado Pago e não passam pela DUCAI, que apenas consulta a bandeira e a data da próxima cobrança.</li>
        <li><b>Inscrição de Tester e busca de convite:</b> quem se inscreve pelo site informa nome, e-mail e cidade, usados só para tratar do convite; a inscrição é apagada a pedido. O Tester que pedir para ser encontrado tem o nome e o contato que escolher mostrados a quem procurar convite na mesma cidade, e pode retirar quando quiser.</li>
        <li><b>Dados técnicos:</b> data e hora de acesso e de registros, e as informações necessárias para manter a sessão aberta no navegador.</li>
      </ul>
      <p>Registros sobre racismo, discriminação ou LGBTfobia podem envolver dados pessoais sensíveis (art. 5º, II, da LGPD). Por isso, eles têm acesso ainda mais restrito (item 5).</p>

      <p><b>Inscrição de Tester.</b> São pedidos nome, e-mail e, uma única vez, a localização do aparelho, usada só para confirmar o município da vaga. A localização é conferida no banco de dados e não é guardada: fica registrado apenas o nome do município. A base legal é o consentimento (art. 7º, I, da LGPD), que pode ser retirado pelo e-mail de contato.</p>

      <h2>3. Para que os dados são usados</h2>
      <ul>
        <li>Identificar cada usuário e liberar só o que a sua função permite.</li>
        <li>Planejar, registrar e acompanhar o trabalho pedagógico: planos de ensino, aplicação das aulas, provas, resultados, evolução da aprendizagem e convivência escolar.</li>
        <li>Gerar relatórios para professores, pedagogos e direção da própria escola.</li>
        <li>Proteger a plataforma contra fraudes e acessos automáticos.</li>
      </ul>
      <p>Os dados não são usados para nenhuma finalidade diferente dessas (art. 6º, I, da LGPD). A plataforma não usa inteligência artificial para avaliar estudantes.</p>

      <h2>4. Bases legais</h2>
      <ul>
        <li>Uso por redes públicas: execução de políticas públicas e das competências legais da administração pública na educação (arts. 7º, III, 11, II, "b", e 23 da LGPD).</li>
        <li>Cadastro e uso da Conta Pessoal: execução do serviço solicitado pelo próprio usuário (art. 7º, V) e prevenção a fraudes (art. 11, II, "g").</li>
        <li>Crianças e adolescentes: todo tratamento é feito no seu melhor interesse (art. 14 da LGPD) e respeita o Estatuto da Criança e do Adolescente (Lei nº 8.069/1990, arts. 17 e 18).</li>
      </ul>

      <h2>5. Quem pode ver os dados</h2>
      <ul>
        <li>Cada pessoa vê apenas os dados da sua escola e das turmas em que atua. Essas regras ficam no próprio banco de dados, e não só nas telas.</li>
        <li>Ocorrências e registros de discriminação: só quem registrou, o pedagogo, a orientação escolar, a direção e o administrador.</li>
        <li>A posição individual no ranking do Programa Nota 10 é vista só por professores e pedagogos da escola. O que é divulgado mostra apenas destaques positivos.</li>
        <li>Na prova online, o estudante entra com um código individual e vê só a própria prova, sem o gabarito.</li>
        <li>Turmas criadas na Conta Pessoal são privadas do professor que as criou.</li>
        <li>Documentos escritos na DUCAI são privados do autor. Se ele compartilhar um documento por e-mail, a pessoa escolhida abre só aquele documento, e o autor pode retirar o acesso quando quiser.</li>
        <li>O Planner é privado. Se você ligar o Planner ao Google Agenda, o Google passa a receber o título, o horário e a escola dos seus compromissos, por um endereço secreto que você pode desligar ou trocar quando quiser. Descrição, notas, prioridade e situação não são enviadas.</li>
        <li>As respostas do Pulso do Educador são voluntárias e aparecem apenas somadas, a partir de 10 respostas.</li>
      </ul>

      <p><b>Rede DUCAI (comunidade de professores).</b> A participação é opcional. Quem entra escolhe o que mostrar no perfil; publicações, respostas e materiais compartilhados ficam visíveis aos demais participantes. Os materiais vão como cópia, sem turma, escola ou datas, e não é permitido publicar dados de estudantes. A administração analisa o que for denunciado. Ao sair da Rede DUCAI ou excluir a conta, o perfil e o que a pessoa publicou são apagados; cópias que colegas já tenham feito de uma atividade permanecem com eles.</p>

      <h2>6. Onde os dados ficam</h2>
      <p>O banco de dados fica no Supabase, em servidores na cidade de São Paulo. O site é entregue pela Cloudflare, que também faz a verificação contra robôs (Turnstile) nas telas de entrada e cadastro. A Cloudflare também mede as visitas e a velocidade das páginas (Web Analytics), sem cookies. Esses serviços processam os dados apenas para manter a plataforma funcionando. O envio dos e-mails da plataforma é feito pelo serviço Resend. Cópias de segurança do banco são guardadas de forma privada no GitHub, com acesso restrito à administração da plataforma. Esses serviços podem usar servidores fora do Brasil.</p>

      <p>Os pagamentos são processados pelo Mercado Pago (cartão de crédito) e pela AbacatePay (Pix). Ao Mercado Pago, a DUCAI envia o e-mail da conta, o nome do plano, o valor, o período da cobrança e um código do pedido. À AbacatePay, envia o nome do plano, o valor e um código do pedido. Os dados que você informa diretamente a esses serviços, ou ao seu banco, ao pagar são tratados conforme as políticas de privacidade deles. Alunos e materiais pedagógicos não são enviados a eles.</p>

      <h2>7. Segurança</h2>
      <ul>
        <li>Conexão sempre cifrada (HTTPS).</li>
        <li>Senhas guardadas pelo serviço de autenticação, sem acesso da equipe da DUCAI.</li>
        <li>Confirmação de e-mail, conferência dos dados do cadastro antes de liberar a conta e bloqueio de e-mails descartáveis.</li>
        <li>Cada usuário se compromete, no primeiro acesso, a não compartilhar a senha nem repassar dados da plataforma.</li>
      </ul>

      <h2>8. Cookies e armazenamento no navegador</h2>
      <p>Na DUCAI Expedição, o aluno entra com o nome, sem login, e a plataforma não usa GPS nem pede ou guarda a localização. Ao abrir o mapa do mundo, o aparelho baixa as imagens do serviço OpenFreeMap (dados do OpenStreetMap), que recebe o endereço de internet do aparelho, como em qualquer site.</p>
      <p>A DUCAI não usa cookies de publicidade nem de rastreamento. O navegador guarda apenas o necessário para manter você conectado e lembrar escolhas de uso, como a escola em uso.</p>

      <h2>9. Por quanto tempo os dados ficam guardados</h2>
      <p>Os dados ficam guardados enquanto a conta ou o vínculo com a escola estiver ativo e enquanto forem necessários para a finalidade pedagógica ou para cumprir obrigação legal da escola. Depois disso, podem ser eliminados ou anonimizados (arts. 15 e 16 da LGPD).</p>

      <h2>10. Seus direitos</h2>
      <p>Quem usa só a Conta Pessoal pode excluir a própria conta e os seus dados em Meu perfil. Registros feitos em uma rede de ensino são mantidos.</p>
      <p>Você pode pedir confirmação de tratamento, acesso, correção, anonimização ou eliminação dos seus dados, além de informações sobre com quem eles são compartilhados (art. 18 da LGPD). Pais e responsáveis podem fazer esses pedidos sobre os dados de estudantes. No uso por redes de ensino, o pedido também pode ser feito à própria escola ou à secretaria de educação.</p>

      <h2>11. Contato</h2>
      <p>Dúvidas e pedidos sobre dados pessoais: <a href="mailto:contato@ducai.com.br">contato@ducai.com.br</a>.</p>

      <h2>12. Alterações</h2>
      <p>Esta política pode ser atualizada. A data da última versão aparece no início da página.</p>
      <p><Link to="/">← Página inicial</Link></p>
    </section>
  )
}
