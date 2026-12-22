import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { modoDe } from '../lib/modo'
import { AUTORIZACAO_QUESTAO, REGRAS_AUTORIZACAO } from '../lib/compartilhar'

// Termo de ciência no primeiro acesso (Lei nº 13.709/2018 - LGPD)
export default function TermoLgpd() {
  const { perfil, recarregarPerfil } = useSessao()
  const autonomo = modoDe(perfil) === 'autonomo'
  const [ok, setOk] = useState(false)
  const [erro, setErro] = useState('')
  async function aceitar() {
    const { error } = await supabase.rpc('aceitar_lgpd')
    if (error) return setErro('Erro: ' + error.message)
    recarregarPerfil()
  }
  return (
    <div className="modal">
      <div className="modal-caixa termo">
        <img src="/logo-assinatura.jpg" alt="DUCAI" className="logo-login" />
        <h2>Termo de ciência sobre proteção de dados</h2>
        <p>A DUCAI trata dados pessoais {autonomo ? 'do professor e dos estudantes que ele cadastra nas próprias turmas' : 'de profissionais e de estudantes da rede de ensino'}. Esse tratamento segue a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018).</p>
        <ul>
          <li>Os dados de estudantes são de crianças e adolescentes. Pelo art. 14 da LGPD, eles devem ser tratados no seu melhor interesse.</li>
          {autonomo && <li>Esta é uma Conta Pessoal, sem participação da escola ou da rede de ensino. Cadastre só o necessário: prefira o primeiro nome e o número da chamada, e não registre dados de saúde, da família ou documentos.</li>}
          {autonomo && <li>A escola e os outros professores não veem as suas turmas, planos e provas. Esses materiais não substituem os registros oficiais da escola.</li>}
          <li>Os dados aqui registrados servem só à finalidade pedagógica{autonomo ? '' : ' e de gestão escolar'} (art. 6º, I, da LGPD: princípio da finalidade).</li>
          <li>Você se compromete a não compartilhar sua senha e a não copiar, divulgar ou repassar dados da plataforma para fins diferentes desses.</li>
          <li>Seus dados de cadastro {autonomo ? '(nome, e-mail e componentes que leciona) são usados para identificar você e organizar o seu trabalho' : '(nome, e-mail e informações funcionais) são usados para identificar você e organizar o trabalho da escola'}.</li>
          <li><b>Questões que você gravar:</b> para gravar, é obrigatório marcar esta autorização: “{AUTORIZACAO_QUESTAO}” {REGRAS_AUTORIZACAO}</li>
        </ul>
        <p className="dica">Leia a <a href="/privacidade" target="_blank" rel="noreferrer">Política de Privacidade</a> completa.</p>
        <label className="caixa"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Li e estou ciente das responsabilidades no uso dos dados e do compartilhamento das questões que eu gravar.</label>
        <div className="linha">
          <button disabled={!ok} onClick={aceitar}>Aceitar e entrar</button>
          <button className="link" onClick={() => supabase.auth.signOut()}>Sair</button>
        </div>
        {erro && <p className="aviso">{erro}</p>}
      </div>
    </div>
  )
}
