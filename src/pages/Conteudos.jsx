import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes, chave } from '../lib/opcoes'
import Seletor from '../components/Seletor'
import { CampoAuto } from '../lib/autosalvar'
import { modoDe } from '../lib/modo'
import { AvisoDiario } from '../components/DiarioAutonomo'
import SemTurma from '../components/SemTurma'
import { fmtData, hoje } from '../lib/diario'
import { trimestresDaRede } from '../lib/turnos'
import QuadroSemana, { linhasDoQuadro } from '../components/QuadroSemana'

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
  const { opcoes, gestor } = useOpcoes(perfil)
  const [sel, setSel] = useState('')
  const atual = opcoes?.find((o) => chave(o) === sel)
  if (!opcoes) return <p>Carregando...</p>
  const autonomo = modoDe(perfil) === 'autonomo'
  if (!opcoes.length) return autonomo ? <SemTurma /> : <p>Você ainda não está vinculado a nenhuma turma.</p>
  return (
    <section>
      <div className="topo-pagina">
        <h2>Conteúdos das aulas</h2>
        {autonomo && <AvisoDiario />}
        <Seletor opcoes={opcoes} onChange={setSel} />
      </div>
      {atual && <Semanas key={'s' + sel} atual={atual} gestor={gestor} perfil={perfil} />}
      {atual && <><h3>Aulas registradas no diário</h3><Lista key={sel} t={atual.turma.id} c={atual.comp.id} /></>}
    </section>
  )
}

function Lista({ t, c }) {
  const [aulas, setAulas] = useState(null)
  const [planos, setPlanos] = useState([])
  const [data, setData] = useState(hoje())
  const [qtd, setQtd] = useState(1)
  const { perfil } = useSessao()
  // Antes do início do ano letivo, a data começa no 1º dia do 1º trimestre
  useEffect(() => { trimestresDaRede(perfil).then(({ data: tr }) => { const i = (tr || [])[0]?.inicio; if (i && hoje() < i) setData(i) }) }, [])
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
      <p className="dica">O conteúdo vem do plano semanal: quando {modoDe(perfil) === 'autonomo' ? 'você confirma o plano cumprido' : 'o pedagogo confirma a aula dada'}, ou quando você usa "Puxar do plano". Ajuste o texto se precisar e registre observações da aula. Tudo é salvo automaticamente enquanto você digita. A chamada fica em Diário › Frequência.</p>
      <div className="cartao linha">
        <label className="campo">Data da aula<input type="date" value={data} max={hoje()} onChange={(e) => e.target.value && setData(e.target.value > hoje() ? hoje() : e.target.value)} /></label>
        <label className="campo">Aulas no dia<select value={qtd} onChange={(e) => setQtd(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></label>
        <button style={{ height: 'auto' }} disabled={registradas.has(data)} onClick={() => registrar(data, qtd, doPlano(planos, data)?.texto)}>+ Registrar aula (já com o conteúdo do plano)</button>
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

const mais7 = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + 7); return d.toLocaleDateString('sv-SE') }
const mais4 = (s) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + 4); return d.toLocaleDateString('sv-SE') }

// Quadro de cada semana planejada: conteúdo e observações editáveis (salvam sozinhos) e confirmação de plano cumprido
function Semanas({ atual, gestor, perfil }) {
  const [planos, setPlanos] = useState(null)
  const [msg, setMsg] = useState('')
  const ler = () => supabase.from('planos_semanais').select('id,semana_inicio,habilidades,nivelamento,quadro,cumprido_em,professor_id').eq('turma_id', atual.turma.id).eq('componente_id', atual.comp.id)
    .lte('semana_inicio', hoje()).order('semana_inicio', { ascending: false }).then(({ data }) => setPlanos(data || []))
  useEffect(() => { ler() }, [])
  const salvarCampo = (p) => async (c, k, v) => {
    const q = linhasDoQuadro([...p.habilidades, ...(p.nivelamento || [])], p.quadro).map((l) => (l.c === c ? { ...l, [k]: v } : l))
    const { error } = await supabase.rpc('atualizar_quadro_plano', { p_plano: p.id, p_quadro: q })
    if (error) return error.message
    p.quadro = q
  }
  async function confirmar(p) {
    if (!confirm('Confirmar que o plano desta semana foi cumprido? O conteúdo e as observações vão para o diário nas aulas previstas.')) return
    const { data: n, error } = await supabase.rpc('confirmar_plano_semanal', { p_plano: p.id })
    setMsg(error ? 'Erro: ' + error.message : `Plano confirmado. ${n} aula(s) lançada(s) no diário.`); ler()
  }
  if (!planos) return <p>Carregando...</p>
  if (!planos.length) return <p className="dica">Ainda não há plano semanal para esta turma e disciplina.</p>
  const pode = (p) => gestor || perfil.papel === 'admin' || p.professor_id === perfil.id
  return (
    <>
      <p className="dica">Complete conteúdo e observações (salvam sozinhos). Na semana seguinte, confirme o plano cumprido para lançar no diário.</p>
      {msg && <p className={msg.startsWith('Erro') ? 'aviso' : 'ok'}>{msg}</p>}
      {planos.map((p) => (
        <details key={p.id} open={!p.cumprido_em} className={'cartao ct-aula' + (p.cumprido_em ? ' b-verde' : '')}>
          <summary className="linha entre"><b>Semana de {fmtData(p.semana_inicio)} a {fmtData(mais4(p.semana_inicio))}</b>
            {p.cumprido_em ? <span className="ok">✓ Cumprido · {new Date(p.cumprido_em).toLocaleDateString('pt-BR')}</span>
              : mais7(p.semana_inicio) <= hoje() && pode(p) ? <button className="verde" onClick={(e) => { e.preventDefault(); confirmar(p) }}>✓ Confirmar plano cumprido</button>
                : <small className="dica">Confirmação na segunda-feira seguinte</small>}
          </summary>
          <QuadroSemana niv={p.nivelamento || []} componente={atual.comp.codigo} codigos={[...p.habilidades, ...(p.nivelamento || [])]} quadro={p.quadro} editarDiario={pode(p)} salvarCampo={salvarCampo(p)} />
        </details>
      ))}
    </>
  )
}
