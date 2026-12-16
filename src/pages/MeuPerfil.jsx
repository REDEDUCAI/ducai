import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { Link } from 'react-router-dom'
import { modoDe, podeRede, rotuloVinculo, trocarModo } from '../lib/modo'
import { formatarCpf, cpfValido, UFS, MSG_CADASTRO } from '../lib/cpf'

const NOMES = { admin: 'Administrador', pedagogo: 'Pedagogo', professor: 'Professor' }
const quando = (d) => d && new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às')

export default function MeuPerfil() {
  const { perfil, recarregarPerfil } = useSessao()
  const [nome, setNome] = useState(perfil.nome || '')
  const [msg, setMsg] = useState('')
  const [c, setC] = useState({ cpf: '', nascimento: '', uf: '' })
  async function salvarCpf(e) {
    e.preventDefault()
    if (!cpfValido(c.cpf)) return setMsg(MSG_CADASTRO.cpf_invalido)
    const { data, error } = await supabase.rpc('definir_cpf', { p_cpf: c.cpf, p_nascimento: c.nascimento || null, p_uf: c.uf })
    if (error || data !== 'ok') return setMsg(error ? 'Erro: ' + error.message : MSG_CADASTRO[data] || data)
    setMsg('CPF registrado com segurança.'); recarregarPerfil()
  }
  async function salvar(e) {
    e.preventDefault()
    const { error } = await supabase.from('perfis').update({ nome }).eq('id', perfil.id)
    setMsg(error ? 'Erro: ' + error.message : 'Nome atualizado.'); if (!error) recarregarPerfil()
  }
  async function trocarSenha() {
    const { error } = await supabase.auth.resetPasswordForEmail(perfil.email, { redirectTo: location.origin + '/nova-senha' })
    setMsg(error ? 'Erro: ' + error.message : `Enviamos um link para ${perfil.email} para você criar uma nova senha.`)
  }
  async function mudar(m) {
    if (modoDe(perfil) === m) return
    const { error } = await trocarModo(m)
    if (error) return setMsg('Erro: ' + error.message)
    await recarregarPerfil(); setMsg(m === 'rede' ? 'Você está no modo Rede.' : 'Você está no modo autônomo.')
  }
  return (
    <section>
      <h2>Meu perfil</h2>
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
        <button className="link" onClick={trocarSenha}>Trocar minha senha</button>
      </div>
      {!perfil.cpf_mascara && <form className="cartao" onSubmit={salvarCpf}>
        <h3>🔒 Informe seu CPF</h3>
        <p className="dica">Cada pessoa pode ter apenas uma conta na DUCAI. O CPF não fica visível para ninguém: guardamos só um código protegido (LGPD).</p>
        <div className="linha form-cpf">
          <label className="campo-rotulo">CPF<input placeholder="000.000.000-00" inputMode="numeric" value={c.cpf} onChange={(e) => setC({ ...c, cpf: formatarCpf(e.target.value) })} required /></label>
          <label className="campo-rotulo">Nascimento<input type="date" value={c.nascimento} onChange={(e) => setC({ ...c, nascimento: e.target.value })} required /></label>
          <label className="campo-rotulo">Estado do 1º cadastro do CPF<select value={c.uf} onChange={(e) => setC({ ...c, uf: e.target.value })} required><option value="">Escolha</option>{UFS.map((u) => <option key={u}>{u}</option>)}<option value="NS">Não sei / não lembro</option></select></label>
          <button>Salvar CPF</button>
        </div>
      </form>}
      <div className="cartao">
        <h3>Modo de trabalho</h3>
        <p className="dica"><b>Rede:</b> você trabalha na escola vinculada, com o acompanhamento do pedagogo. <b>Autônomo:</b> você trabalha nas escolas onde atua sem vínculo de rede, com as suas turmas e os seus materiais.</p>
        <div className="abas">
          <button className={modoDe(perfil) === 'rede' ? '' : 'link'} disabled={!podeRede(perfil)} onClick={() => mudar('rede')}>{perfil.escolas?.nome && podeRede(perfil) ? rotuloVinculo(perfil.escolas) : 'Rede'}</button>
          <button className={modoDe(perfil) === 'autonomo' ? '' : 'link'} onClick={() => mudar('autonomo')}>Autônomo</button>
        </div>
        {!podeRede(perfil) && <p className="dica">Você não tem vínculo com uma rede na DUCAI, então trabalha no modo autônomo.</p>}
        {modoDe(perfil) === 'autonomo' && <p><Link to="/vinculo">Gerenciar minhas escolas</Link> · <Link to="/minhas-turmas">Minhas turmas</Link></p>}
      </div>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
