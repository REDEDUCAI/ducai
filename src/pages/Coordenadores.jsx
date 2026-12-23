import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'

// Coordenadores de turno (decisão do usuário, 21/12/2026; Regimento Comum, arts. 50 a 53).
// A secretaria vincula o coordenador ao turno. No turno, ele registra conduta e ocorrências (Nota 10)
// e acompanha a Busca Ativa (frequência). Integral = todos os turnos.
const TURNOS = ['Matutino', 'Vespertino', 'Noturno', 'Integral']

export default function Coordenadores() {
  const { perfil } = useSessao()
  const escola = perfil.ativa?.id || perfil.escola_id
  const pode = perfil.papel === 'admin' || perfil.secretaria
  const [lista, setLista] = useState(null)
  const [msg, setMsg] = useState('')
  const carregar = async () => {
    const c = await supabase.from('escola_cargos').select('codigo').eq('escola_id', escola).eq('nivel', 'coordenacao')
    const cods = (c.data || []).map((x) => x.codigo)
    const l = cods.length ? await supabase.from('lotacoes').select('perfil_id,cargo,turnos,perfis(nome,email)').eq('escola_id', escola).in('cargo', cods) : { data: [] }
    setLista(l.data || [])
  }
  useEffect(() => { if (escola) carregar() }, [escola])
  async function turno(x, t) {
    const atual = x.turnos || []
    const novos = t === 'Integral' ? (atual.includes('Integral') ? [] : ['Integral']) : atual.includes(t) ? atual.filter((y) => y !== t) : [...atual.filter((y) => y !== 'Integral'), t]
    const { error } = await supabase.rpc('definir_turnos_coordenador', { p_usuario: x.perfil_id, p_escola: escola, p_turnos: novos })
    setMsg(error ? 'Erro: ' + error.message : 'Salvo.'); if (!error) carregar()
  }
  if (!lista) return <p>Carregando...</p>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Coordenadores de turno</h2>
        <p className="dica">Nas turmas do seu turno, o coordenador registra conduta e ocorrências (Nota 10 › Registro rápido) e acompanha a Busca Ativa (alunos com muitas faltas). {pode ? 'Clique nos turnos para vincular; salva na hora.' : 'Só a secretaria vincula o coordenador ao turno.'}</p>
      </div>
      <table className="tab-grade">
        <thead><tr><th>Coordenador(a)</th><th>Turno(s)</th></tr></thead>
        <tbody>{lista.map((x) => (
          <tr key={x.perfil_id + x.cargo}><td><b>{x.perfis?.nome || x.perfis?.email || '—'}</b></td>
            <td><div className="marcar-grade">{TURNOS.map((t) => <label key={t} className="caixa turma"><input type="checkbox" disabled={!pode} checked={(x.turnos || []).includes(t)} onChange={() => turno(x, t)} /> {t}</label>)}</div>
              {!(x.turnos || []).length && <small className="aviso">sem turno definido: vale para todos os turnos</small>}</td></tr>
        ))}</tbody>
      </table>
      {!lista.length && <p className="dica">Nenhum coordenador lotado nesta escola. A inclusão é feita em <Link className="botao" to="/estrutura">Estrutura da escola</Link>, no cargo "Coordenador(a) de turno".</p>}
      {msg && <p className={msg.startsWith('Erro') ? 'erro' : 'ok'}>{msg}</p>}
    </section>
  )
}
