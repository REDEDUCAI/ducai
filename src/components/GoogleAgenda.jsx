import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { enderecoAgenda, linkAssinar } from '../lib/agendaGoogle'

// Liga o Planner ao Google Agenda por um endereço secreto (só leitura; nada do Google entra na DUCAI)
export default function GoogleAgenda({ agenda, recarregar, fechar }) {
  const [msg, setMsg] = useState('')
  const [espera, setEspera] = useState(false)
  const end = agenda && enderecoAgenda(location.origin, agenda.codigo)
  async function rpc(nome, aviso) {
    setEspera(true); setMsg('')
    const { error } = await supabase.rpc(nome)
    if (!error) await recarregar()
    setEspera(false); setMsg(error ? 'Erro: ' + error.message : aviso)
  }
  async function copiar() {
    try { await navigator.clipboard.writeText(end); setMsg('Endereço copiado.') } catch { setMsg('Selecione o endereço e copie.') }
  }
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && fechar()}>
      <div className="modal-caixa janela-escola">
        <h3>📅 Planner no Google Agenda</h3>
        <p>Os compromissos do seu Planner aparecem no Google Agenda, também no celular. O Google recebe só o título, o horário e a escola.</p>
        {!agenda ? <button disabled={espera} onClick={() => rpc('ligar_agenda', 'Ligado. Agora toque em "Abrir no Google Agenda".')}>Ligar ao Google Agenda</button> : <>
          <div className="linha"><a className="botao-arquivo" href={linkAssinar(location.origin, agenda.codigo)} target="_blank" rel="noreferrer">Abrir no Google Agenda</a></div>
          <p className="dica">Faça uma vez só, de preferência no computador, e confirme em <b>Adicionar</b>. Depois, o que você mudar no Planner chega sozinho. Quem decide a hora de atualizar é o Google: pode levar um dia ou mais.</p>
          <p className="dica">{agenda.lido_em ? `✓ Última leitura da agenda: ${new Date(agenda.lido_em).toLocaleString('pt-BR')}.` : 'A agenda ainda não foi lida pelo Google.'}</p>
          <label className="campo-rotulo">Endereço secreto (serve também para iPhone e Outlook)<input readOnly value={end} onFocus={(e) => e.target.select()} /></label>
          <p className="dica">🔒 Não compartilhe: quem tem este endereço vê os títulos e os horários dos seus compromissos. Evite nomes de alunos nos títulos.</p>
          <div className="linha">
            <button type="button" onClick={copiar}>Copiar endereço</button>
            <button type="button" className="link" disabled={espera} onClick={() => rpc('ligar_agenda', 'Endereço trocado. O anterior parou de funcionar: remova a agenda antiga no Google e abra de novo pelo botão.')}>Trocar endereço</button>
            <button type="button" className="link" disabled={espera} onClick={() => rpc('desligar_agenda', 'Desligado. Para tirar os compromissos já copiados, remova a agenda "Planner DUCAI" no Google.')}>Desligar</button>
          </div>
        </>}
        {msg && <p className="aviso">{msg}</p>}
        <button type="button" className="link" onClick={fechar}>Fechar</button>
      </div>
    </div>
  )
}
