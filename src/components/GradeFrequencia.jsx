import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { redeDoContexto } from '../lib/modo'
import { ANO, fmtData, situacaoAluno, matriculaTardia, foraDaTurma } from '../lib/diario'
import SituacaoDiario from './SituacaoDiario'
import NomeAluno from '../components/NomeAluno'

// Chamada em grade: alunos nas linhas, dias de aula do mês nas colunas.
// Clique no quadrado: presença (verde, ".") ⇄ falta ("F", vermelho). Falta com atestado médico aparece "FJ" (amarelo).
// O primeiro clique num dia ainda sem chamada registra a aula com todos presentes.
const SEM_AULA = ['feriado', 'recesso', 'ferias', 'planejamento', 'conselho', 'recuperacao', 'reuniao']
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const iso = (d) => d.toLocaleDateString('sv-SE')
const dataDe = (s) => new Date(s + 'T12:00:00')

export default function GradeFrequencia({ h, atual, alunos, atestados, trimestres: triRede, gestor }) {
  const { perfil } = useSessao()
  const propria = !!atual.turma.dono_id
  // Turma própria em rede sem calendário na DUCAI: o ano inteiro, mês a mês
  const trimestres = useMemo(() => (propria && !triRede.length ? [{ numero: 0, inicio: `${ANO}-01-01`, fim: `${ANO}-12-31` }] : triRede), [propria, triRede])
  const t = atual.turma.id, c = atual.comp.id
  const triPadrao = trimestres.find((x) => h >= x.inicio && h <= x.fim) || trimestres.find((x) => x.inicio > h) || trimestres[trimestres.length - 1]
  const [tri, setTri] = useState(triPadrao?.numero ?? 1)
  useEffect(() => { if (trimestres.length && !trimestres.some((x) => x.numero === tri)) setTri(triPadrao.numero) }, [trimestres])
  const per = trimestres.find((x) => x.numero === tri)
  const meses = useMemo(() => {
    if (!per) return []
    const l = []; const d = dataDe(per.inicio); d.setDate(1)
    while (iso(d) <= per.fim) { l.push(iso(d).slice(0, 7)); d.setMonth(d.getMonth() + 1) }
    return l
  }, [per?.inicio, per?.fim])
  const [mes, setMes] = useState('')
  useEffect(() => { setMes(meses.includes(h.slice(0, 7)) ? h.slice(0, 7) : meses[0] || '') }, [meses.join()])
  const [eventos, setEventos] = useState([])
  const [horario, setHorario] = useState([])
  const [aulas, setAulas] = useState([])
  const [travado, setTravado] = useState(false)
  const [msg, setMsg] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    const rede = propria ? atual.turma.escolas?.rede_id : redeDoContexto(perfil)
    if (rede) supabase.from('calendario_eventos').select('inicio,fim,tipo,titulo').eq('rede_id', rede).eq('ano_letivo', ANO).then(({ data }) => setEventos(data || []))
  }, [])
  useEffect(() => { supabase.from('horarios').select('dia,aula').eq('turma_id', t).eq('componente_id', c).then(({ data }) => setHorario(data || [])) }, [t, c])
  const ler = () => supabase.from('diario_aulas').select('id,data,aulas,diario_faltas(aluno_id,faltas)').eq('turma_id', t).eq('componente_id', c).then(({ data }) => setAulas(data || []))
  useEffect(() => { ler() }, [t, c])

  // Dias de aula do mês: dentro do trimestre, sem evento que suspenda aula; fim de semana só com evento letivo;
  // se a turma tem horário, só os dias da semana com aula desta disciplina. Dias já registrados sempre aparecem.
  const dias = useMemo(() => {
    if (!per || !mes) return []
    const ev = (d, tipos) => eventos.find((e) => d >= e.inicio && d <= e.fim && tipos.includes(e.tipo))
    const diasHorario = new Set(horario.map((x) => x.dia))
    const reg = new Set(aulas.map((a) => a.data))
    const l = []; const d = dataDe(mes + '-01')
    while (iso(d).slice(0, 7) === mes) {
      const s = iso(d), w = d.getDay()
      const letivo = s >= per.inicio && s <= per.fim && !ev(s, SEM_AULA) && ((w >= 1 && w <= 5) || ev(s, ['marco', 'avaliacao', 'outro']))
      const temAula = !diasHorario.size || diasHorario.has(w === 0 ? 7 : w)
      // domingo não é dia letivo, mesmo com evento do calendário nele
      if (reg.has(s) || (w !== 0 && letivo && temAula)) l.push(s)
      d.setDate(d.getDate() + 1)
    }
    return l
  }, [per, mes, eventos, horario, aulas])

  const aulaDo = (d) => aulas.find((a) => a.data === d)
  const qtdAulas = (d) => { const w = dataDe(d).getDay(); return Math.min(6, Math.max(1, horario.filter((x) => x.dia === w).length)) }
  const atestado = (id, d) => atestados.find((x) => x.aluno_id === id && x.tipo === 'atestado_medico' && d >= x.inicio && d <= x.fim)

  async function registrarDia(d) {
    const r = await supabase.from('diario_aulas').insert({ turma_id: t, componente_id: c, data: d, aulas: qtdAulas(d) }).select('id,data,aulas').single()
    if (r.error) throw r.error
    const a = { ...r.data, diario_faltas: [] }
    setAulas((l) => [...l, a])
    return a
  }
  // Todos começam presentes (verde). Clique: vira falta; outro clique: volta a presente.
  async function clicar(aluno, d) {
    if (travado || ocupado || d > h) return
    setOcupado(true); setMsg('')
    try {
      const a = aulaDo(d) || await registrarDia(d)
      const f = a.diario_faltas.find((x) => x.aluno_id === aluno)
      const r = f
        ? await supabase.from('diario_faltas').delete().eq('aula_id', a.id).eq('aluno_id', aluno)
        : await supabase.from('diario_faltas').insert({ aula_id: a.id, aluno_id: aluno, faltas: a.aulas })
      if (r.error) throw r.error
      const novas = f ? a.diario_faltas.filter((x) => x.aluno_id !== aluno) : [...a.diario_faltas, { aluno_id: aluno, faltas: a.aulas }]
      setAulas((l) => l.map((x) => (x.id === a.id ? { ...x, diario_faltas: novas } : x)))
    } catch (e) {
      setMsg('Erro: ' + e.message); ler()
    } finally { setOcupado(false) }
  }
  async function confirmarDia(d) {
    if (travado || ocupado || d > h || aulaDo(d)) return
    setOcupado(true); setMsg('')
    try { await registrarDia(d) } catch (e) { setMsg('Erro: ' + e.message) } finally { setOcupado(false) }
  }

  if (!trimestres.length) return <p className="dica">O calendário da rede ainda não tem trimestres cadastrados.</p>
  if (!per) return null
  const faltasDo = (id) => aulas.filter((a) => a.data >= per.inicio && a.data <= per.fim).reduce((s, a) => s + (a.diario_faltas.find((x) => x.aluno_id === id)?.faltas || 0), 0)
  return (
    <>
      <div className="linha">
        {trimestres.length > 1 && <div className="abas">{trimestres.map((x) => <button key={x.numero} className={tri === x.numero ? '' : 'link'} onClick={() => setTri(x.numero)}>{x.numero}º tri</button>)}</div>}
        <div className="abas">{meses.map((m) => <button key={m} className={mes === m ? '' : 'link'} onClick={() => setMes(m)}>{MESES[Number(m.slice(5)) - 1]}</button>)}</div>
      </div>
      {!propria && <SituacaoDiario turma={t} comp={c} tri={tri} gestor={gestor} secretaria={perfil?.secretaria} onTrava={setTravado} />}
      <p className="dica">Todos começam presentes <span className="fq fq-p">•</span>. Um clique no quadrado marca falta <span className="fq fq-f">F</span>; outro clique volta a presente.{!propria && <> <span className="fq fq-j">FJ</span> = falta justificada por atestado médico (registre na aba Atestados).</>} Dia com ○ ainda não tem chamada registrada: ao marcar a primeira falta ele é registrado; se todos vieram, clique no número do dia para confirmar (vira ✓). Tudo é salvo na hora.</p>
      {!dias.length ? <p className="dica">Nenhum dia de aula neste mês.</p> : <div className="rolagem"><table className="grade-freq">
        <thead><tr><th className="fixa">Nº</th><th className="fixa nome">Aluno</th>
          {dias.map((d) => <th key={d} className={d > h ? 'futuro' : !aulaDo(d) ? 'pendente clicavel' : 'registrado'} onClick={() => confirmarDia(d)}
            title={fmtData(d) + (d > h ? ' · dia futuro' : aulaDo(d) ? ` · chamada registrada (${aulaDo(d).aulas} aula(s))` : ' · chamada ainda não registrada: clique aqui para confirmar todos presentes')}>{d.slice(8)}<small>{SEMANA[dataDe(d).getDay()]}</small>{d <= h && <small>{aulaDo(d) ? '✓' : '○'}</small>}</th>)}
          <th>Faltas{tri ? ' no tri' : ' no ano'}</th></tr></thead>
        <tbody>{alunos.map((al) => <tr key={al.id} className={al.situacao ? 'saiu' : ''}>
          <td className="fixa">{al.numero}</td><td className="fixa nome"><NomeAluno id={al.id} nome={al.nome} />{al.situacao && <small>{situacaoAluno(al)}</small>}{matriculaTardia(al) && !al.situacao && <small>{matriculaTardia(al)}</small>}</td>
          {dias.map((d) => {
            if (foraDaTurma(al, d)) return <td key={d} className="fq fq-fut" title={al.situacao_em && d >= al.situacao_em ? situacaoAluno(al) : matriculaTardia(al)}>–</td>
            const a = aulaDo(d), f = a?.diario_faltas.find((x) => x.aluno_id === al.id)
            const cls = d > h ? 'fq-fut' : !a ? 'fq-p fq-prev' : f ? (atestado(al.id, d) ? 'fq-j' : 'fq-f') : 'fq-p'
            return <td key={d} className={'fq ' + cls + (travado || d > h ? '' : ' clicavel')} onClick={() => clicar(al.id, d)}
              title={`${al.nome} · ${fmtData(d)}`}>{d > h ? '' : f ? (atestado(al.id, d) ? 'FJ' : 'F') : '•'}</td>
          })}
          <td>{faltasDo(al.id)}</td>
        </tr>)}</tbody>
      </table></div>}
      {ocupado && <p className="dica">Salvando...</p>}
      {msg && <p className="aviso">{msg}</p>}
    </>
  )
}
