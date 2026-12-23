import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { ANO_LETIVO } from '../lib/ano'

// Pedagogos da escola (pedido do usuário, 21/12/2026), semelhante à tela dos professores:
// escolhe o pedagogo, a função (supervisor ou orientador) e marca as turmas em blocos.
// Só a secretaria e o admin vinculam (regra do usuário; travado no banco pelo trigger trava_equipe_turma).
const FUNCOES = [['pedagogo_id', 'Pedagogo(a) supervisor(a)'], ['orientador_id', 'Orientador(a) escolar']]

export default function Pedagogos() {
  const { perfil } = useSessao()
  const pode = perfil.papel === 'admin' || perfil.secretaria
  const [peds, setPeds] = useState([])
  const [turmas, setTurmas] = useState([])
  const [sel, setSel] = useState('')
  const [funcao, setFuncao] = useState('pedagogo_id')
  const [msg, setMsg] = useState('')
  const carregar = () => Promise.all([
    supabase.from('perfis').select('id,nome,email,papel').in('papel', ['pedagogo', 'admin']).order('nome'),
    supabase.from('turmas').select('id,nome,turno,pedagogo_id,orientador_id').is('dono_id', null).eq('ano_letivo', ANO_LETIVO).order('nome'),
  ]).then(([p, t]) => { setPeds(p.data || []); setTurmas(t.data || []) })
  useEffect(() => { carregar() }, [])
  const nome = (id) => peds.find((x) => x.id === id)?.nome || 'outro pedagogo'
  async function alternar(t) {
    if (!pode) return
    const novo = t[funcao] === sel ? null : sel
    const { error } = await supabase.from('turmas').update({ [funcao]: novo }).eq('id', t.id)
    setMsg(error ? 'Erro: ' + error.message : `${t.nome}: ${novo ? 'vinculada' : 'desvinculada'}.`)
    if (!error) carregar()
  }
  const p = peds.find((x) => x.id === sel)
  return (
    <section>
      <div className="topo-pagina">
        <h2>Pedagogos da escola</h2>
        <p className="dica">{pode ? 'Escolha o pedagogo, a função e clique nas turmas para vincular ou desvincular. Salva na hora.' : 'Só a secretaria da escola vincula pedagogos às turmas. Aqui você consulta quem acompanha cada turma.'}</p>
      </div>
      <table className="tab-grade em-cartoes">
        <thead><tr><th>Pedagogo(a)</th><th>Supervisor(a) nas turmas</th><th>Orientador(a) nas turmas</th><th /></tr></thead>
        <tbody>{peds.map((x) => (
          <tr key={x.id} className={x.id === sel ? 'sel' : ''}><td><b>{x.nome || x.email}</b>{x.papel === 'admin' && <small> (administrador)</small>}</td>
            <td>{turmas.filter((t) => t.pedagogo_id === x.id).map((t) => t.nome).join(', ') || '—'}</td>
            <td>{turmas.filter((t) => t.orientador_id === x.id).map((t) => t.nome).join(', ') || '—'}</td>
            <td>{pode && <button onClick={() => { setSel(x.id); setMsg('') }}>Vincular turmas</button>}</td></tr>
        ))}</tbody>
      </table>
      {!peds.length && <p className="dica">Nenhum pedagogo com acesso ainda.</p>}
      {pode && p && (
        <div className="cartao">
          <h3>Vincular turmas · {p.nome || p.email}</h3>
          <p className="dica">1. Escolha a função</p>
          <div className="marcar-grade">{FUNCOES.map(([k, t]) => <label key={k} className="caixa escolha"><input type="radio" name="funcao-ped" checked={funcao === k} onChange={() => setFuncao(k)} /> {t}</label>)}</div>
          <p className="dica">2. Clique nas turmas</p>
          <div className="marcar-grade">{turmas.map((t) => {
            const meu = t[funcao] === sel, outro = t[funcao] && !meu
            return (
              <label key={t.id} className={'caixa turma' + (outro ? ' ocupada' : '')}>
                <input type="checkbox" checked={meu} onChange={() => alternar(t)} /> {t.nome}{outro && <small> · com {nome(t[funcao])} (clique para trocar)</small>}
              </label>
            )
          })}</div>
          {msg && <p className={msg.startsWith('Erro') ? 'erro' : 'ok'}>{msg}</p>}
        </div>
      )}
    </section>
  )
}
