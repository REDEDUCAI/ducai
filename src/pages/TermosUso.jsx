import { CONDICOES } from '../components/Programa'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { usePrecos, reais } from '../lib/precos'
import { AUTORIZACAO_QUESTAO, REGRAS_AUTORIZACAO } from '../lib/compartilhar'

// Termos de Uso da Conta Pessoal (página pública).
const linhas = (t) => t.split('\n').filter((l) => l.trim()).map((l, i) => l.startsWith('## ') ? <h2 key={i}>{l.slice(3)}</h2> : l.startsWith('- ') ? <ul key={i}><li>{l.slice(2)}</li></ul> : <p key={i}>{l}</p>)

export default function TermosUso() {
  const precos = usePrecos()
  const [salvo, setSalvo] = useState(undefined)
  useEffect(() => { supabase.from('textos').select('conteudo,atualizado_em').eq('chave', 'termos').maybeSingle().then(({ data }) => setSalvo(data)) }, [])
  if (salvo) return (
    <section className="privacidade">
      <h1>Termos de Uso da Conta Pessoal</h1>
      <p><em>Versão de {new Date(salvo.atualizado_em).toLocaleDateString('pt-BR')}.</em></p>
      {linhas(salvo.conteudo)}
    </section>
  )
  return (
    <section className="privacidade">
      <h1>Termos de Uso da Conta Pessoal</h1>
      <p><em>Versão de dezembro de 2026.</em></p>
      <h2>1. O que é a DUCAI</h2>
      <p>Responsável pela plataforma: Instituto Filosófico de Estudos e Práticas da Cultura Afro-Ameríndio Brasileira (IFECAB), CNPJ 59.513.910/0001-10, Rua Meteoro, 395, Santa Mônica, Guarapari-ES, CEP 29.221-560.</p>
      <p>A DUCAI é uma plataforma de planejamento, avaliação e monitoramento. A Conta Pessoal é de uso individual do(a) professor(a). Ela não substitui o diário, o boletim nem outros documentos oficiais da escola ou da rede.</p>
      <h2>2. Cadastro</h2>
      <ul>
        <li>A conta é pessoal: uma por CPF, com dados verdadeiros. Não compartilhe a sua senha.</li>
        <li>Contas com dados falsos ou uso que prejudique outras pessoas podem ser bloqueadas, com aviso do motivo.</li>
      </ul>
      <h2>3. Planos</h2>
      <ul>
        <li>Há três planos: Grátis, Básico e Premium. Grátis (R$ 0), Básico ({reais(precos['pago/mes'])} por mês, {reais(precos['pago/tri'])} por trimestre ou {reais(precos['pago/ano'])} por ano) e Premium ({reais(precos['premium/mes'])} por mês, {reais(precos['premium/tri'])} por trimestre ou {reais(precos['premium/ano'])} por ano). Os recursos e as quantidades de cada um estão na <a href="/precos">página de planos</a>.</li>
        <li>Programas por convite (Passe de uso único, uma participação por conta), enquanto houver vagas e o programa estiver aberto. CoCriador: {CONDICOES.cocriador} Tester: {CONDICOES.tester} Fundador: {CONDICOES.fundador}</li>
        <li>Mudanças de preço ou de limites são avisadas por e-mail com pelo menos 30 dias de antecedência e não valem para o período já pago.</li>
        <li>Você pode mudar de plano em Meu perfil, em “Mudar de plano”. Na troca entre planos pagos, os dias que sobraram do plano atual viram dias do novo, na proporção do preço mensal.</li>
        <li>Se você mudar para um plano menor, não será possível criar itens acima do novo limite. Se deixar de pagar, vale a regra dos 60 dias do item 4.</li>
      </ul>
      <h2>4. Pagamento, arrependimento e cancelamento</h2>
      <ul>
        <li>O pagamento por cartão de crédito é processado pelo Mercado Pago e o pagamento por Pix, pela AbacatePay. A DUCAI não guarda dados de cartão.</li>
        <li>No cartão, a assinatura é renovada automaticamente a cada período (mês, trimestre ou ano) até você cancelar, o que pode ser feito em Meu perfil, no botão “Voltar ao Grátis”, onde também se troca o cartão. No Pix, não há renovação automática: você paga quando quiser renovar e, sem pagamento, a conta volta ao Grátis.</li>
        <li>O plano é liberado após a confirmação do pagamento e vale pelo período pago.</li>
        <li>Sem novo pagamento, a conta volta ao Grátis no fim do período pago, e os dados ficam guardados por mais 60 dias.</li>
        <li>Você será avisado(a) por e-mail 30 e 7 dias antes do fim desse prazo e poderá baixar os seus dados, a qualquer momento, em Meu perfil.</li>
        <li>Passados os 60 dias, o que ultrapassar os limites do plano Grátis é excluído definitivamente, sem possibilidade de recuperação. As turmas acima do limite não são excluídas: ficam arquivadas, ficando ativas as mais recentes. O que couber no Grátis continua na conta. As cópias de segurança são apagadas em até 90 dias.</li>
        <li>A eliminação segue os arts. 15 e 16 da Lei nº 13.709/2018 (LGPD). A qualquer momento você pode pedir acesso, correção ou exclusão dos seus dados (art. 18).</li>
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
