import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave } from '../lib/opcoes'
import Seletor from '../components/Seletor'
import { CampoAuto } from '../lib/autosalvar'
import { fmtData, hoje } from '../lib/diario'

const segunda = (dia) => { const d = new Date(dia + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.toLocaleDateString('sv-SE') }

// Conteúdo previsto no plano semanal para um dia (aula do dia; se não houver, conteúdos da semana)
function doPlano(planos, dia) {
  const p = planos.find((x) => x.semana_inicio === segunda(dia))
  if (!p) return null
  const a = (p.aulas || []).find((x) => x.data === dia)
  if (a) {
    const txt = [a.conteudo, (a.habilidades || []).length && 'Habilidades: ' + a.habilidades.join(', ')].filter(Boolean).join(' · ')
    if (txt) return { texto: txt, n: Number(a.n) || 1 }
  }
  const txt = [p.conteudos, p.atividades && 'Atividades: ' + p.atividades].filter(Boolean).join('\n')
  return txt ? { texto: txt, n: null } : null
}

// Diário › Conteúdos: registro do conteúdo e observação de cada aula, puxado do plano semanal. Salva sozinho.
export default function Conteudos() {
  const { perfil } = useSessao()
  const { opcoes } = useOpcoes(perfil)
  const [sel, setSel] = useState('')
  const atual = opcoes?.find((o) => chave(o) === sel)
  if (!opcoes) return <p>Carregando...</p>
  if (!opcoes.length) return <p>Você ainda não está vinculado a nenhuma turma.</p>
  return (
    <section>
      <h2>Conteúdos das aulas</h2>
      <Seletor opcoes={opcoes} onChange={setSel} />
      {atual && <Lista key={sel} t={atual.turma.id} c={atual.comp.id} />}
    </section>
  )
}

function Lista({ t, c }) {
  const [aulas, setAulas] = useState(null)
  const [planos, setPlanos] = useState([])
  const [data, setData] = useState(hoje())
  const [qtd, setQtd] = useState(1)
  const [msg, setMsg] = useState('')

  const ler = () => supabase.from('diario_aulas').select('id,data,aulas,conteudo,observacao').eq('turma_id', t).eq('componente_id', c).order('data', { ascending: false }).then(({ data: d }) => setAulas(d || []))
  useEffect(() => {
    ler()
    supabase.from('planos_semanais').select('semana_inicio,aulas,conteudos,atividades').eq('turma_id', t).eq('componente_id', c).lte('semana_inicio', hoje()).then(({ data: d }) => setPlanos(d || []))
  }, [])

  const campo = (id, k) => async (v) => {
    const { error } = await supabase.from('diario_aulas').update({ [k]: v || null, atualizado_em: new Date().toISOString() }).eq('id', id)
    if (error) return error.message
    setAulas((l) => l.map((a) => (a.id === id ? { ...a, [k]: v } : a)))
  }
  async function registrar(dia, n, conteudo) {
    setMsg('')
    const { error } = await supabase.from('diario_aulas').insert({ turma_id: t, componente_id: c, data: dia, aulas: n, conteudo: conteudo || null })
    if (error) return setMsg('Erro: ' + (error.code === '23505' ? 'já existe aula registrada nesse dia.' : error.message))
    ler()
  }
  async function puxar(a) {
    const p = doPlano(planos, a.data)
    if (!p) return setMsg(`Não há conteúdo no plano semanal para ${fmtData(a.data)}.`)
    if (a.conteudo && a.conteudo !== p.texto && !confirm('Substituir o conteúdo já registrado pelo do plano semanal?')) return
    const e = await campo(a.id, 'conteudo')(p.texto)
    setMsg(e ? 'Erro: ' + e : '')
  }

  if (!aulas) return <p>Carregando...</p>
  const registradas = new Set(aulas.map((a) => a.data))
  // Aulas previstas no plano (até hoje) que ainda não estão no diário
  const previstas = planos.flatMap((p) => (p.aulas || []).filter((x) => x.data && x.data <= hoje() && !registradas.has(x.data))).sort((a, b) => (a.data < b.data ? 1 : -1))
  async function trazerTodas() {
    for (const x of previstas) await registrar(x.data, Number(x.n) || 1, doPlano(planos, x.data)?.texto)
  }

  return (
    <>
      <p className="dica">O conteúdo vem do plano semanal: quando o pedagogo confirma a aula dada, ou quando você usa "Puxar do plano". Ajuste o texto se precisar e registre observações da aula. Tudo é salvo automaticamente enquanto você digita. A chamada fica em Diário › Frequência.</p>
      <div className="cartao linha">
        <label className="campo">Data da aula<input type="date" value={data} max={hoje()} onChange={(e) => e.target.value && setData(e.target.value > hoje() ? hoje() : e.target.value)} /></label>
        <label className="campo">Aulas no dia<select value={qtd} onChange={(e) => setQtd(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
        <button disabled={registradas.has(data)} onClick={() => registrar(data, qtd, doPlano(planos, data)?.texto)}>+ Registrar aula (já com o conteúdo do plano)</button>
        {registradas.has(data) && <small className="dica">Aula deste dia já registrada abaixo.</small>}
      </div>
      {msg && <p className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</p>}
      {previstas.length > 0 && <div className="cartao ct-aula ct-prevista">
        <div className="linha entre"><b>Previstas no plano semanal e ainda não registradas ({previstas.length})</b><button className="btn-secundario" onClick={trazerTodas}>⇩ Trazer todas do plano</button></div>
        {previstas.map((x) => <div key={x.data} className="linha"><span>{fmtData(x.data)} · {x.n || 1} aula(s) · {doPlano(planos, x.data)?.texto || 'sem conteúdo'}</span><button className="link" onClick={() => registrar(x.data, Number(x.n) || 1, doPlano(planos, x.data)?.texto)}>Registrar</button></div>)}
      </div>}
      {!aulas.length && <p className="dica">Nenhuma aula registrada ainda.</p>}
      {aulas.map((a) => (
        <div key={a.id} className="cartao ct-aula">
          <div className="linha entre"><b>{fmtData(a.data)} · {a.aulas} aula(s)</b>{doPlano(planos, a.data) && <button className="link" onClick={() => puxar(a)}>⇩ Puxar do plano semanal</button>}</div>
          <div className="ct-campos">
            <label className="campo">Conteúdo da aula<CampoAuto valor={a.conteudo} salvar={campo(a.id, 'conteudo')} rows={3} /></label>
            <label className="campo">Observação da aula<CampoAuto valor={a.observacao} salvar={campo(a.id, 'observacao')} rows={3} placeholder="Ex.: turma participativa; atividade concluída na próxima aula." /></label>
          </div>
        </div>
      ))}
    </>
  )
}
