import { colunaComps } from '../lib/ano'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { TURNOS } from '../lib/turnos'

const VINCULOS = ['Efetivo', 'Designação temporária (DT)', 'Outro']
// Integral exclui os demais; marcar um turno tira o Integral (pedido do usuário, 21/12/2026)
const escolherTurno = (atual, t) => t === 'Integral' ? (atual.includes('Integral') ? [] : ['Integral']) : atual.includes(t) ? atual.filter((x) => x !== t) : [...atual.filter((x) => x !== 'Integral'), t]
const VAZIA = { turnos: [], nome: '', email: '', telefone: '', matricula: '', vinculo_funcional: '', formacao: '', pos_graduacao: '', carga_horaria: '', disciplinas: [], observacoes: '' }

// Ficha cadastral do professor (nova, por id da ficha ou pelo perfil já ligado)
export default function FichaProfessor({ fichaId, perfil, comDisciplinas, onSalva }) {
  const { perfil: eu } = useSessao()
  const [f, setF] = useState(null)
  const [comps, setComps] = useState([])
  const [escolas, setEscolas] = useState([])
  const [msg, setMsg] = useState('')
  // Só a secretaria escolar (ou o admin) troca a escola da ficha
  const trocaEscola = eu.papel === 'admin' || !!eu.secretaria || !!eu.semedGestao

  useEffect(() => {
    supabase.from('componentes').select('codigo,nome').eq(colunaComps(), true).order('nome').then(({ data }) => setComps(data || []))
    supabase.from('escolas').select('id,nome').order('nome').then(({ data }) => setEscolas(data || []))
    const q = fichaId ? supabase.from('fichas_professores').select('*').eq('id', fichaId).maybeSingle()
      : perfil ? supabase.from('fichas_professores').select('*').eq('perfil_id', perfil.id).maybeSingle() : null
    if (!q) return setF({ ...VAZIA, escola_id: eu.escola_id || '' })
    // Turno já cadastrado no perfil vem marcado quando a ficha ainda não o tem
    const turnos = perfil?.turnos || []
    q.then(({ data }) => setF(data ? { ...data, turnos: data.turnos?.length ? data.turnos : turnos }
      : { ...VAZIA, turnos, nome: perfil?.nome || '', email: perfil?.email || '', escola_id: perfil?.escola_id || eu.escola_id || '' }))
  }, [fichaId, perfil?.id])

  async function salvar(e) {
    e.preventDefault()
    if (!(f.turnos || []).length) return setMsg('Escolha o turno de trabalho (Integral ou os turnos).')
    const { id, criado_em, atualizado_em, ...dados } = f
    if (!dados.escola_id) dados.escola_id = perfil?.escola_id || eu.escola_id || null
    if (perfil) dados.perfil_id = perfil.id
    const r = id ? await supabase.from('fichas_professores').update(dados).eq('id', id).select().single()
      : await supabase.from('fichas_professores').insert({ ...dados, criado_por: eu.id }).select().single()
    if (r.error) return setMsg('Erro: ' + (r.error.code === '23505' ? 'já existe ficha com este e-mail.' : r.error.message))
    setF(r.data); setMsg('Ficha salva.')
    if (!id && !perfil) await convidar(r.data.id)
    onSalva?.(r.data)
  }
  // E-mail de cadastro: convite para criar a senha (novo) ou aviso do novo acesso (quem já tem conta)
  async function convidar(fid) {
    setMsg('Enviando e-mail ao profissional...')
    const { data, error } = await supabase.functions.invoke('convidar-profissional', { body: { ficha_id: fid } })
    setMsg(error || data?.erro ? 'Ficha salva, mas o e-mail não foi enviado: ' + (data?.erro || error.message) : data.tipo === 'convite' ? 'Ficha salva. Convite enviado para o e-mail do profissional criar a senha.' : 'Ficha salva. O profissional já tinha conta e recebeu o aviso do novo acesso por e-mail.')
  }
  if (!f) return <p>Carregando ficha...</p>
  const campo = (k, titulo, props = {}) => <label className="campo">{titulo}<input value={f[k] || ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...props} /></label>
  return (
    <form className="cartao ficha-form" onSubmit={salvar}>
      <h3>Ficha cadastral</h3>
      <div className="tres">
        {campo('nome', 'Nome completo *', { required: true })}
        {campo('email', 'E-mail *', { required: true, type: 'email', disabled: !!perfil })}
        {campo('telefone', 'Telefone / WhatsApp', { type: 'tel' })}
        {campo('matricula', 'Matrícula funcional')}
        <label className="campo">Vínculo funcional
          <select value={f.vinculo_funcional || ''} onChange={(e) => setF({ ...f, vinculo_funcional: e.target.value })}>
            <option value="">—</option>{VINCULOS.map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        {campo('carga_horaria', 'Carga horária semanal', { placeholder: 'Ex.: 25 horas' })}
        {campo('formacao', 'Formação (graduação)', { placeholder: 'Ex.: Licenciatura em Matemática' })}
        {campo('pos_graduacao', 'Pós-graduação', { placeholder: 'Especialização, mestrado...' })}
        {escolas.length > 1 && (
          <label className="campo">Escola
            <select value={f.escola_id || ''} disabled={!trocaEscola} title={trocaEscola ? undefined : 'Só a secretaria escolar troca a escola'} onChange={(e) => setF({ ...f, escola_id: e.target.value })}>{escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
          </label>
        )}
      </div>
      <p className="dica"><b>Turno de trabalho (obrigatório):</b> marque Integral ou os turnos em que o profissional trabalha (ex.: Matutino e Vespertino).</p>
      <div className="marcar-grade">{TURNOS.map((t) => (
        <label key={t} className="caixa turma"><input type="checkbox" checked={(f.turnos || []).includes(t)} onChange={() => setF({ ...f, turnos: escolherTurno(f.turnos || [], t) })} /> {t}</label>
      ))}</div>
      {comDisciplinas && (
        <>
          <p className="dica">Disciplinas</p>
          <div className="marcar-grade">{comps.map((c) => (
            <label key={c.codigo} className="caixa"><input type="checkbox" checked={f.disciplinas.includes(c.codigo)} onChange={() => setF({ ...f, disciplinas: f.disciplinas.includes(c.codigo) ? f.disciplinas.filter((x) => x !== c.codigo) : [...f.disciplinas, c.codigo] })} /> {c.nome}</label>
          ))}</div>
        </>
      )}
      <label className="campo">Observações<textarea rows={2} value={f.observacoes || ''} onChange={(e) => setF({ ...f, observacoes: e.target.value })} /></label>
      <button>Salvar ficha</button>
      {!perfil && f.id && !f.perfil_id && <p className="dica">O professor ainda não criou o acesso. Quando ele se cadastrar na DUCAI com o e-mail {f.email}, a ficha será ligada automaticamente; depois é só autorizar em Usuários. <button type="button" onClick={() => convidar(f.id)}>✉️ Reenviar e-mail de cadastro</button></p>}
      {msg && <p className="aviso">{msg}</p>}
    </form>
  )
}
