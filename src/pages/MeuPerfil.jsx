import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { Link } from 'react-router-dom'
import { enviarFoto, removerFoto, useFoto } from '../lib/foto'
import { modoDe, podeAutonomo, podeRede, rotuloVinculo, trocarModo } from '../lib/modo'
import MeuPlano from '../components/MeuPlano'
import Programa, { SeloPerfil } from '../components/Programa'
import FormCpf from '../components/FormCpf'
import ExcluirConta from '../components/ExcluirConta'
import Turnstile, { temCaptcha } from '../components/Turnstile'

const NOMES = { admin: 'Administrador', pedagogo: 'Pedagogo', professor: 'Professor' }
const quando = (d) => d && new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')

export default function MeuPerfil() {
  const { perfil, recarregarPerfil } = useSessao()
  const [nome, setNome] = useState(perfil.nome || '')
  const [msg, setMsg] = useState('')
  const foto = useFoto(perfil.id)
  const [enviando, setEnviando] = useState(false)
  async function mudarFoto(acao, feito) {
    setEnviando(true); setMsg('')
    try { await acao(); setMsg(feito) } catch (e) { setMsg('Não foi possível alterar a foto: ' + (e.message || e)) }
    setEnviando(false)
  }
  const [verificando, setVerificando] = useState(false) // o servidor exige a verificação também aqui
  async function salvar(e) {
    e.preventDefault()
    const { error } = await supabase.from('perfis').update({ nome }).eq('id', perfil.id)
    setMsg(error ? 'Erro: ' + error.message : 'Nome atualizado.'); if (!error) recarregarPerfil()
  }
  async function trocarSenha(captchaToken) {
    if (temCaptcha && !captchaToken) return
    setVerificando(false)
    const { error } = await supabase.auth.resetPasswordForEmail(perfil.email, { redirectTo: location.origin + '/nova-senha', captchaToken })
    setMsg(error ? 'Erro: ' + error.message : `Enviamos um link para ${perfil.email} para você criar uma nova senha.`)
  }
  async function mudar(m) {
    if (modoDe(perfil) === m) return
    const { error } = await trocarModo(m)
    if (error) return setMsg('Erro: ' + error.message)
    await recarregarPerfil(); setMsg(m === 'rede' ? 'Você está no modo Rede.' : 'Você está na Conta Pessoal.')
  }
  return (
    <section>
      <h2>Meu perfil</h2>
      <div className="cartao foto-perfil topo-perfil">
        {foto ? <img className="foto" src={foto} alt="Sua foto de perfil" /> : <span className="foto" aria-hidden="true">{(perfil.nome || perfil.email)[0].toUpperCase()}</span>}
        <SeloPerfil nome={perfil.nome || perfil.email} />
        <div>
          <div className="abas">
            <label className="botao-arquivo">{enviando ? 'Enviando...' : foto ? 'Trocar foto' : 'Colocar foto'}
              <input type="file" accept="image/*" disabled={enviando} onChange={(e) => { const a = e.target.files[0]; e.target.value = ''; if (a) mudarFoto(() => enviarFoto(perfil.id, a), 'Foto atualizada.') }} />
            </label>
            {foto && <button type="button" className="link" disabled={enviando} onClick={() => mudarFoto(() => removerFoto(perfil.id), 'Foto removida.')}>Remover foto</button>}
          </div>
          <p className="dica">Opcional. A foto é recortada no centro e reduzida neste aparelho antes do envio. Só você a vê.</p>
        </div>
      </div>
      <form className="cartao" onSubmit={salvar}>
        <label className="campo">Nome completo<input value={nome} onChange={(e) => setNome(e.target.value)} required /></label>
        <button>Salvar nome</button>
      </form>
      <div className="cartao ficha">
        <div><b>E-mail:</b> {perfil.email}</div>
        <div><b>Função:</b> {NOMES[perfil.papel]}</div>
        <div><b>Escola:</b> {perfil.escolas?.nome || '—'}</div>
        <div><b>Turno(s):</b> {(perfil.turnos || []).join(', ') || '—'}</div>
        <div><b>CPF:</b> {perfil.cpf_mascara || 'não informado'}</div>
        <div><b>Termo de proteção de dados aceito em:</b> {quando(perfil.lgpd_aceite_em) || '—'}</div>
        <button className="link" onClick={() => { setMsg(''); if (temCaptcha) setVerificando(true); else trocarSenha() }}>Trocar minha senha</button>
        {verificando && <Turnstile onToken={trocarSenha} />}
      </div>
      {!perfil.cpf_mascara && <FormCpf />}
      <div className="cartao">
        <h3>Modo de trabalho</h3>
        <p className="dica"><b>Rede:</b> você trabalha na escola vinculada, com o acompanhamento do pedagogo. <b>Conta Pessoal:</b> você trabalha nas escolas onde atua sem vínculo de rede, com as suas turmas e os seus materiais.</p>
        <div className="abas">
          <button className={modoDe(perfil) === 'rede' ? '' : 'link'} disabled={!podeRede(perfil)} onClick={() => mudar('rede')}>{perfil.escolas?.nome && podeRede(perfil) ? rotuloVinculo(perfil.escolas) : 'Rede'}</button>
          <button className={modoDe(perfil) === 'autonomo' ? '' : 'link'} disabled={!podeAutonomo(perfil)} title={podeAutonomo(perfil) ? '' : 'A Conta Pessoal é só para professores'} onClick={() => mudar('autonomo')}>Conta Pessoal</button>
        </div>
        {!podeRede(perfil) && <p className="dica">Você não tem vínculo com uma rede na DUCAI, então trabalha na Conta Pessoal.</p>}
        {modoDe(perfil) === 'autonomo' && <p><Link to="/vinculo">Gerenciar minhas escolas</Link> · <Link to="/minhas-turmas">Minhas turmas</Link></p>}
      </div>
      {podeAutonomo(perfil) && <Programa aoAtivar={() => location.reload()} />}
      <MeuPlano sempre={podeAutonomo(perfil)} />
      <ExcluirConta perfil={perfil} />
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
