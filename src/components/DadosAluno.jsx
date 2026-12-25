import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export const NAO_CONSTA = 'Não consta na certidão'

// Nome completo da mãe ou do pai, com a opção para certidão sem o nome
export function CampoGenitor({ rotulo, valor, mudar }) {
  const sem = valor === NAO_CONSTA
  return (
    <span className="campo-genitor">
      <label className="campo">{rotulo} *<input value={sem ? '' : valor || ''} disabled={sem} required={!sem} pattern=".*\S\s+\S.*" title="Informe o nome completo" onChange={(e) => mudar(e.target.value)} style={{ minWidth: 240 }} /></label>
      <label className="dica"><input type="checkbox" checked={sem} onChange={(e) => mudar(e.target.checked ? NAO_CONSTA : '')} /> {NAO_CONSTA}</label>
    </span>)
}

// Dados obrigatórios da ficha. Só aparece para quem cuida do cadastro (o banco decide).
export default function DadosAluno({ aluno }) {
  const [d, setD] = useState(null)
  const [aberto, setAberto] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    setD(null); setMsg('')
    supabase.rpc('dados_aluno', { p_aluno: aluno }).then(({ data }) => { setD(data); setAberto(!!data && !(data.nascimento && data.mae && data.pai)) })
  }, [aluno])
  if (!d) return null
  const falta = !(d.nascimento && d.mae && d.pai)
  async function salvar(e) {
    e.preventDefault()
    const { error } = await supabase.rpc('salvar_dados_aluno', { p_aluno: aluno, p_nascimento: d.nascimento, p_mae: d.mae, p_pai: d.pai })
    setMsg(error ? 'Erro: ' + error.message : 'Dados salvos.')
  }
  return (
    <details className="cartao" open={aberto} onToggle={(e) => setAberto(e.currentTarget.open)}>
      <summary>{falta ? '⚠️ Faltam dados obrigatórios na ficha' : 'Nascimento e filiação'}</summary>
      <form onSubmit={salvar}>
        <div className="linha">
          <label className="campo">Data de nascimento *<input type="date" required value={d.nascimento || ''} max={new Date().toISOString().slice(0, 10)} onChange={(e) => setD({ ...d, nascimento: e.target.value })} /></label>
          <CampoGenitor rotulo="Nome completo da mãe" valor={d.mae} mudar={(mae) => setD({ ...d, mae })} />
          <CampoGenitor rotulo="Nome completo do pai" valor={d.pai} mudar={(pai) => setD({ ...d, pai })} />
          <button>Salvar</button>
        </div>
        {msg && <p className="aviso" role="status">{msg}</p>}
      </form>
    </details>)
}
