import { AUTORIZACAO_QUESTAO, REGRAS_AUTORIZACAO } from '../lib/compartilhar'

// Termos de Uso da Conta Pessoal: MINUTA. Só a administração abre, até o usuário aprovar o texto e os limites serem ligados.
export default function TermosUso() {
  return (
    <section className="privacidade">
      <h1>Termos de Uso da Conta Pessoal</h1>
      <p className="aviso">Minuta para aprovação. Ainda não está publicada. Antes de vender os planos, falta pedir a leitura de um(a) advogado(a) e avaliar a inclusão da razão social e do endereço do responsável (Decreto nº 7.962/2013, art. 2º).</p>
      <h2>1. O que é a DUCAI</h2>
      <p>Responsável pela plataforma: IFECAB, CNPJ 59.513.910/0001-10.</p>
      <p>A DUCAI é uma plataforma de planejamento, avaliação e monitoramento. A Conta Pessoal é de uso individual do(a) professor(a). Ela não substitui o diário, o boletim nem outros documentos oficiais da escola ou da rede.</p>
      <h2>2. Cadastro</h2>
      <ul>
        <li>A conta é pessoal: uma por CPF, com dados verdadeiros. Não compartilhe a sua senha.</li>
        <li>Contas com dados falsos ou uso que prejudique outras pessoas podem ser bloqueadas, com aviso do motivo.</li>
      </ul>
      <h2>3. Planos</h2>
      <ul>
        <li>Há três planos: Grátis, Básico e Premium. Os recursos, as quantidades e o preço de cada um aparecem antes da contratação.</li>
        <li>Mudanças de preço ou de limites são avisadas por e-mail com pelo menos 30 dias de antecedência e não valem para o mês já pago.</li>
        <li>Se você mudar para um plano menor, nada do que criou é apagado: só não será possível criar itens acima do novo limite.</li>
      </ul>
      <h2>4. Pagamento, arrependimento e cancelamento</h2>
      <ul>
        <li>Você pode desistir em até 7 dias da contratação e receber de volta o valor pago (Código de Defesa do Consumidor, Lei nº 8.078/1990, art. 49).</li>
        <li>Você pode cancelar quando quiser, sem multa. O plano vale até o fim do período já pago e depois a conta volta ao Grátis.</li>
      </ul>
      <h2>5. Seus materiais e os dados dos alunos</h2>
      <ul>
        <li>Os planos, os documentos, as questões e as provas que você cria são seus. A DUCAI os guarda e os mostra a você e a quem você escolher; as questões gravadas seguem também a regra de compartilhamento do item 6.</li>
        <li>Ao copiar questões ou textos de outras fontes, cite a fonte e respeite os direitos autorais (Lei nº 9.610/1998).</li>
        <li>Cadastre só o necessário dos alunos: o primeiro nome e o número da chamada bastam. O tratamento dos dados segue a <a href="/privacidade">Política de Privacidade</a> e a Lei nº 13.709/2018 (LGPD).</li>
        <li>Você pode pedir a exclusão da conta e dos dados pelo e-mail contato@ducai.com.br.</li>
      </ul>
      <h2>6. Banco de questões compartilhado</h2>
      <p>Para gravar uma questão é obrigatório marcar a seguinte autorização: “{AUTORIZACAO_QUESTAO}”</p>
      <p>{REGRAS_AUTORIZACAO} Quem grava responde pelo conteúdo e pelo respeito aos direitos autorais (Lei nº 9.610/1998). A administração pode retirar questões do banco.</p>
      <h2>7. Funcionamento</h2>
      <p>Trabalhamos para manter a plataforma no ar e fazemos cópias de segurança, mas podem ocorrer interrupções para manutenção ou por falha de terceiros. A DUCAI não garante resultados de aprendizagem nem aprovação de documentos pela escola ou pela rede.</p>
      <h2>8. Contato e solução de conflitos</h2>
      <p>Fale com a gente: contato@ducai.com.br. Nada nestes termos retira direitos previstos no Código de Defesa do Consumidor, no Marco Civil da Internet (Lei nº 12.965/2014) ou na LGPD.</p>
    </section>
  )
}
