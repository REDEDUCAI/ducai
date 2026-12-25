import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { MarcaDucai } from '../lib/marca'
import { TimbradoTopo, TimbradoRodape } from '../components/Timbrado'
import { ANO, fmtData } from '../lib/diario'

// Emitir solicitação de avanço (secretaria): escolhe o aluno, os dados vêm preenchidos, escolhe quem assina e emite.
// A tela de emissão mostra só o documento; os filtros ficam na tela anterior.
// A regra citada vem do regimento da própria rede (Configuração da rede); nada de uma rede aparece em outra.
const semAcento = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function RequerimentoAvanco() {
  const { perfil } = useSessao()
  const admin = perfil.papel === 'admin' && !perfil.papel_real
  const inicial = new URLSearchParams(location.search).get('aluno') || ''
  const [escolas, setEscolas] = useState(null)
  const [escola, setEscola] = useState('')
  const [alunos, setAlunos] = useState([])
  const [busca, setBusca] = useState('')
  const [id, setId] = useState(inicial)
  const [quem, setQuem] = useState('')
  const [emitido, setEmitido] = useState(false)
  useEffect(() => {
    let q = supabase.from('escolas').select('id,nome,logo,endereco,telefone,email_contato,redes(nome,tipo,uf,municipio,logo,movimento)').eq('modo', 'institucional').order('nome')
    if (!admin) q = q.in('id', perfil.secretariaEscolas?.length ? perfil.secretariaEscolas : [perfil.escola_id || '00000000-0000-0000-0000-000000000000'])
    Promise.all([q, inicial ? supabase.from('alunos').select('turmas!alunos_turma_id_fkey(escola_id)').eq('id', inicial).maybeSingle() : { data: null }]).then(([e, a]) => {
      setEscolas(e.data || []); setEscola(a.data?.turmas?.escola_id || e.data?.[0]?.id || '')
    })
  }, [])
  useEffect(() => {
    if (!escola) return
    supabase.from('alunos').select('id,nome,nascimento,turmas!alunos_turma_id_fkey!inner(nome,serie,turno,ano_letivo,escola_id,dono_id),estudantes(matricula,filiacao_1,filiacao_2,responsavel_nome,responsavel_parentesco,telefone_1)')
      .eq('turmas.escola_id', escola).eq('turmas.ano_letivo', ANO).is('turmas.dono_id', null).eq('ativo', true).order('nome').then(({ data }) => setAlunos(data || []))
  }, [escola])
  if (!escolas) return <p className="centro">Carregando...</p>
  const esc = escolas.find((x) => x.id === escola)
  if (!esc) return <p className="centro">A solicitação é emitida pela secretaria escolar. <Link to="/areadetrabalho">Voltar</Link></p>
  const rede = esc.redes, regra = rede?.movimento?.avancado?.regra
  const a = alunos.find((x) => x.id === id), e = a?.estudantes, t = a?.turmas
  const achados = alunos.filter((x) => x.id === id || semAcento(x.nome).includes(semAcento(busca.trim())))
  // Quem pode assinar: o responsável do cadastro e a filiação
  const pessoas = e ? [[e.responsavel_nome, e.responsavel_parentesco], ...[e.filiacao_1, e.filiacao_2].filter((n) => n !== 'Não consta na certidão').map((n) => [n, 'Filiação'])]
    .filter(([n], i, l) => n && l.findIndex((x) => x[0]?.toUpperCase() === n.toUpperCase()) === i) : []
  const resp = pessoas[quem === '' ? -1 : Number(quem)]
  const linha = (rotulo, valor) => <p className="req-campo"><span>{rotulo}</span><b>{valor || ''}</b></p>
  const semAvanco = rede?.movimento?.avancado?.ativo === false
  if (!emitido || semAvanco) return (
    <div className="relatorio">
      <div className="so-tela cartao">
        <div className="linha">
          <Link className="voltar" to="/areadetrabalho">‹ Voltar</Link>
          {escolas.length > 1 && <label className="campo">Escola<select value={escola} onChange={(ev) => { setEscola(ev.target.value); setId(''); setQuem('') }}>{escolas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></label>}
          <label className="campo">Filtrar aluno<input value={busca} placeholder="Digite o nome" onChange={(ev) => setBusca(ev.target.value)} /></label>
          <label className="campo">Aluno<select value={id} onChange={(ev) => { setId(ev.target.value); setQuem('') }}><option value="">em branco</option>{achados.map((x) => <option key={x.id} value={x.id}>{x.nome} · {x.turmas.nome}</option>)}</select></label>
          <label className="campo">Quem vai assinar<select value={quem} onChange={(ev) => setQuem(ev.target.value)}><option value="">em branco (preencher à mão)</option>{pessoas.map(([n, p], i) => <option key={n} value={i}>{n} ({p})</option>)}</select></label>
          <button onClick={() => setEmitido(true)}>Emitir documento</button>
        </div>
      </div>
      {semAvanco && <p className="centro">O regimento desta rede não usa o avanço.</p>}
    </div>
  )
  return (
    <div className="relatorio retrato">
      <style>{`@page { size: A4 portrait; margin: 15mm; }
@media screen { .relatorio { max-width: 210mm; margin: 0 auto; } .req { padding: 15mm; } }
.req-barra { justify-content: space-between; align-items: center; padding: .5rem 0; }
.req p { margin: .3rem 0; line-height: 1.35; text-align: justify; } .req h2 { text-align: center; font-size: 12pt; margin: .5rem 0; } .req h3 { font-size: 10.5pt; margin: .5rem 0 .1rem; }
.req-campo { display: flex; gap: .5rem; align-items: flex-end; } .req-campo span { white-space: nowrap; } .req-campo b { flex: 1; border-bottom: 1px solid #000; min-height: 1.3em; }
.req-pautas div { border-bottom: 1px solid #000; height: 1.6rem; }
.req-assina { margin: 1.8rem auto 0; width: 70%; border-top: 1px solid #000; text-align: center; padding-top: .2rem; }`}</style>
      <div className="so-tela linha req-barra">
        <button className="voltar" onClick={() => setEmitido(false)}>‹ Voltar</button>
        <button onClick={() => window.print()}>🖨 Imprimir / salvar em PDF</button>
      </div>
      <div className="pdf folha req">
        <TimbradoTopo rede={rede} escola={esc} />
        <h2>SOLICITAÇÃO DE AVANÇO DE ESTUDO</h2>
        <p>À Direção e à Equipe Pedagógica da escola.</p>
        <h3>Estudante</h3>
        {linha('Nome:', a?.nome)}
        {linha('Data de nascimento:', fmtData(a?.nascimento))}
        {linha('Matrícula:', e?.matricula)}
        {linha('Ano e turma atuais:', t && `${t.serie || ''} · turma ${t.nome} · ${t.turno || ''} · ${t.ano_letivo}`)}
        <h3>Pai, mãe ou responsável</h3>
        {linha('Nome:', resp?.[0])}
        {linha('Parentesco:', resp?.[1])}
        {linha('Telefone para contato:', resp && e.telefone_1)}
        <p>Solicito que a escola avalie o avanço do(a) estudante acima para o ano seguinte, pelos motivos abaixo.</p>
        <h3>Justificativa da proposta</h3>
        <div className="req-pautas">{[1, 2, 3, 4, 5].map((n) => <div key={n} />)}</div>
        {regra && <p><b>Regra do regimento da rede:</b> {regra}</p>}
        <p>Estou ciente de que esta solicitação não garante o avanço, que depende da avaliação da escola.</p>
        <p>Local e data: ______________________, ____/____/________.</p>
        <div className="req-assina">{resp ? resp[0] : 'Assinatura do pai, mãe ou responsável'}</div>
        <h3>Uso da escola</h3>
        <p>Recebido em ____/____/________.</p>
        <div className="req-assina">Assinatura e função de quem recebeu</div>
        <TimbradoRodape escola={esc} />
      </div>
      <MarcaDucai />
    </div>
  )
}
