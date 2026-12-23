import { ANO_LETIVO, colunaComps } from '../lib/ano'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import FichaProfessor from '../components/FichaProfessor'
import { useSessao } from '../lib/sessao'

// Ficha do professor: dados, disciplinas e vínculo com várias turmas de uma vez
export default function Professor() {
  const { id } = useParams()
  const { perfil } = useSessao()
  const pode = (t) => !!t && (perfil.papel === 'admin' || t.pedagogo_id === perfil.id || !!perfil.secretariaEscolas?.includes(t.escola_id))
  const [p, setP] = useState(null)
  const [comps, setComps] = useState([])
  const [turmas, setTurmas] = useState([])
  const [vinc, setVinc] = useState([])
  const [disc, setDisc] = useState([])
  const [comp, setComp] = useState('')
  const [marcadas, setMarcadas] = useState([])
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [a, c, t, v] = await Promise.all([
      supabase.from('perfis').select('*, escolas!escola_id(nome)').eq('id', id).single(),
      supabase.from('componentes').select('id,codigo,nome').eq(colunaComps(), true).order('nome'),
      supabase.from('turmas').select('id,nome,pedagogo_id,escola_id').is('dono_id', null).eq('ano_letivo', ANO_LETIVO).order('nome'),
      supabase.from('vinculos').select('id,professor_id,turma_id,componente_id,perfis(nome)'),
    ])
    setP(a.data); setDisc(a.data?.disciplinas || []); setComps(c.data || []); setTurmas(t.data || []); setVinc(v.data || [])
  }
  useEffect(() => { carregar() }, [id])

  const ok = (e, txt) => { setMsg(e ? 'Erro: ' + e.message : txt); if (!e) carregar() }
  async function salvarDisc() {
    const { error } = await supabase.rpc('definir_disciplinas', { usuario: id, cods: disc })
    ok(error, 'Disciplinas salvas.')
  }
  async function vincular() {
    const c = comps.find((x) => x.codigo === comp)
    const { error } = await supabase.from('vinculos').insert(marcadas.map((turma_id) => ({ professor_id: id, turma_id, componente_id: c.id })))
    if (!error) setMarcadas([])
    ok(error && (error.code === '23505' ? { message: 'uma das turmas já tem professor desta disciplina.' } : error), `${marcadas.length} turma(s) vinculada(s).`)
  }
  async function remover(v) {
    if (window.confirm('Remover este vínculo?')) ok((await supabase.from('vinculos').delete().eq('id', v.id)).error, 'Vínculo removido.')
  }

  if (!p) return <p>Carregando...</p>
  const cAtual = comps.find((x) => x.codigo === comp)
  const ocupante = (turma) => cAtual && vinc.find((v) => v.turma_id === turma && v.componente_id === cAtual.id)
  const meus = vinc.filter((v) => v.professor_id === id)
  const nomeComp = (cid) => comps.find((x) => x.id === cid)?.nome
  const nomeTurma = (tid) => turmas.find((x) => x.id === tid)?.nome
  return (
    <section>
      <Link className="voltar" to="/professores">‹ Voltar para professores</Link>
      <h2>{p.nome || p.email}{p.papel === 'pendente' && <span className="etq pend">Aguardando autorização</span>}</h2>
      <FichaProfessor perfil={p} />
      <div className="cartao">
        <h3>1. Especificar disciplinas</h3>
        <div className="marcar-grade">{comps.map((c) => (
          <label key={c.codigo} className="caixa"><input type="checkbox" checked={disc.includes(c.codigo)} onChange={() => setDisc(disc.includes(c.codigo) ? disc.filter((x) => x !== c.codigo) : [...disc, c.codigo])} /> {c.nome}</label>
        ))}</div>
        <button onClick={salvarDisc}>Salvar disciplinas</button>
      </div>

      <div className="cartao">
        <h3>2. Vincular turmas</h3>
        {!(p.disciplinas || []).length ? <p className="dica">Salve as disciplinas primeiro.</p> : (
          <>
            <p className="dica">Escolha a disciplina e marque as turmas. O pedagogo vê aqui as turmas que supervisiona.</p>
            <div className="marcar-grade">{p.disciplinas.map((c) => (
              <label key={c} className="caixa escolha"><input type="radio" name="disc-vinculo" checked={comp === c} onChange={() => { setComp(c); setMarcadas([]) }} /> {comps.find((x) => x.codigo === c)?.nome || c}</label>
            ))}</div>
            {cAtual && (
              <>
                <div className="marcar-grade">{turmas.filter(pode).map((t) => {
                  const o = ocupante(t.id)
                  return (
                    <label key={t.id} className={'caixa turma' + (o ? (o.professor_id === id ? ' vinculada' : ' ocupada') : '')}>
                      <input type="checkbox" disabled={!!o} checked={marcadas.includes(t.id)} onChange={() => setMarcadas(marcadas.includes(t.id) ? marcadas.filter((x) => x !== t.id) : [...marcadas, t.id])} />
                      {t.nome}{o && <small> · {o.professor_id === id ? 'já vinculada' : 'com ' + (o.perfis?.nome || 'outro professor')}</small>}
                    </label>
                  )
                })}</div>
                <button disabled={!marcadas.length} onClick={vincular}>Vincular {marcadas.length || ''} turma(s)</button>
              </>
            )}
          </>
        )}
      </div>

      <h3>Turmas vinculadas</h3>
      <table>
        <thead><tr><th>Turma</th><th>Disciplina</th><th /></tr></thead>
        <tbody>{meus.map((v) => <tr key={v.id}><td>{nomeTurma(v.turma_id)}</td><td>{nomeComp(v.componente_id)}</td><td>{pode(turmas.find((x) => x.id === v.turma_id)) && <button className="link" onClick={() => remover(v)}>Remover</button>}</td></tr>)}</tbody>
      </table>
      {!meus.length && <p className="dica">Nenhuma turma vinculada.</p>}
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
