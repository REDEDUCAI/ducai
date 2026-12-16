import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { formatarCpf, cpfValido, UFS, MSG_CADASTRO } from '../lib/cpf'

// Quadro "Informe seu CPF": Meu perfil, tela de cadastro recebido e bloqueio após o prazo
export default function FormCpf({ titulo = '🔒 Informe seu CPF' }) {
  const { recarregarPerfil } = useSessao()
  const [c, setC] = useState({ cpf: '', nascimento: '', uf: '' })
  const [msg, setMsg] = useState('')
  async function salvar(e) {
    e.preventDefault()
    if (!cpfValido(c.cpf)) return setMsg(MSG_CADASTRO.cpf_invalido)
    const { data, error } = await supabase.rpc('definir_cpf', { p_cpf: c.cpf, p_nascimento: c.nascimento || null, p_uf: c.uf })
    if (error || data !== 'ok') return setMsg(error ? 'Erro: ' + error.message : MSG_CADASTRO[data] || data)
    setMsg('CPF registrado com segurança.'); recarregarPerfil()
  }
  return (
    <form className="cartao" onSubmit={salvar}>
      <h3>{titulo}</h3>
      <p className="dica">Cada pessoa pode ter apenas uma conta na DUCAI. O CPF não fica visível para ninguém: guardamos só um código protegido (LGPD).</p>
      <div className="linha form-cpf">
        <label className="campo-rotulo">CPF<input placeholder="000.000.000-00" inputMode="numeric" value={c.cpf} onChange={(e) => setC({ ...c, cpf: formatarCpf(e.target.value) })} required /></label>
        <label className="campo-rotulo">Nascimento<input type="date" value={c.nascimento} onChange={(e) => setC({ ...c, nascimento: e.target.value })} required /></label>
        <label className="campo-rotulo">Estado do 1º cadastro do CPF<select value={c.uf} onChange={(e) => setC({ ...c, uf: e.target.value })} required><option value="">Escolha</option>{UFS.map((u) => <option key={u}>{u}</option>)}<option value="NS">Não sei / não lembro</option></select></label>
        <button>Salvar CPF</button>
      </div>
      {msg && <p className="aviso">{msg}</p>}
    </form>
  )
}

export const diasCpf = (perfil) => perfil.cpf_mascara || !perfil.cpf_prazo ? null : Math.ceil((new Date(perfil.cpf_prazo) - new Date()) / 864e5)
