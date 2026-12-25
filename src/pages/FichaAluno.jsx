import DadosAluno from '../components/DadosAluno'
import { situacaoAluno, matriculaTardia } from '../lib/diario'
import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { trimestresDaRede } from '../lib/turnos'
import { carregarTurma, linhasAluno, fmtNota, clsNota } from '../lib/relatorios'
import { PONTOS_TRIMESTRE, REGRAS } from '../lib/modelo'
import { fmtData, ANO } from '../lib/diario'

// Cadastro e ficha do aluno (pedido do usuário, 21/12/2026). O cadastro completo (dados pessoais, responsáveis,
// endereço) só aparece para quem o banco autoriza (secretaria e equipe gestora/pedagógica; LGPD art. 14).
const ROT = { matricula: 'Matrícula', nome_social: 'Nome social', data_nascimento: 'Nascimento', sexo: 'Sexo', cor_raca: 'Cor/raça', naturalidade_municipio: 'Naturalidade', filiacao_1: 'Filiação 1', filiacao_2: 'Filiação 2', responsavel_nome: 'Responsável', responsavel_parentesco: 'Parentesco', telefone_1: 'Telefone', telefone_2: 'Telefone 2', email: 'E-mail', logradouro: 'Endereço', numero: 'Nº', bairro: 'Bairro', municipio: 'Município', transporte_publico: 'Transporte público', deficiencia: 'Deficiência', saude: 'Saúde', escola_anterior: 'Escola anterior', observacoes: 'Observações' }
const ABAS = [['notas', 'Notas e frequência'], ['cadastro', 'Cadastro'], ['historico', 'Histórico'], ['intervencoes', 'Intervenções'], ['encaminhamentos', 'Encaminhamentos'], ['conduta', 'Conduta'], ['nota10', '🏆 Projeto Nota 10']]
const dh = (t) => (t ? new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—')
const val = (v) => (v === true ? 'Sim' : v === false ? 'Não' : Array.isArray(v) ? v.join(', ') : v || '—')

export default function FichaAluno() {
  const { id } = useParams()
  const { perfil } = useSessao()
  const [al, setAl] = useState(null)
  const [cad, setCad] = useState(null)
  const [d, setD] = useState(null)
  const [tris, setTris] = useState([])
  const [inter, setInter] = useState([])
  const [cond, setCond] = useState([])
  const [enc, setEnc] = useState([])
  const [ba, setBa] = useState(null)
  const [aba, setAba] = useState('notas')
  const [hist, setHist] = useState(null)
  // Cadastro, histórico e registros: direção, secretaria, pedagogo e coordenação. Professor vê só as notas (usuário, 21/12/2026).
  const equipe = perfil.papel === 'admin' || perfil.papel === 'pedagogo' || perfil.secretaria || perfil.coordenacao
  useEffect(() => {
    supabase.from('alunos').select('id,numero,nome,ativo,situacao,situacao_em,matriculado_em,entrada_como,entrada_em,nascimento,turma_id,estudante_id,turmas!alunos_turma_id_fkey(nome,turno,escola_id,dono_id)').eq('id', id).maybeSingle().then(async ({ data }) => {
      setAl(data || false)
      if (!data) return
      const [c, t, x, i, r, e, b] = await Promise.all([
        data.estudante_id && equipe ? supabase.from('estudantes').select('*').eq('id', data.estudante_id).maybeSingle() : { data: null },
        carregarTurma(data.turma_id), trimestresDaRede(perfil),
        supabase.from('acompanhamentos').select('id,data,criado_em,objetivo,atividade,observacao,perfis!autor_id(nome)').eq('aluno_id', id).order('data', { ascending: false }),
        supabase.from('registros_conduta').select('id,data,criado_em,tipo,gravidade,pontos,descricao,conduta,autor:perfis!registrado_por(nome)').eq('aluno_id', id).order('data', { ascending: false }).limit(50),
        supabase.from('encaminhamentos').select('id,criado_em,motivo,devolutiva,prof:perfis!professor_id(nome),atendeu:perfis!atendido_por(nome)').eq('aluno_id', id).order('criado_em', { ascending: false }),
        supabase.from('busca_ativa').select('id,nivel').eq('aluno_id', id).maybeSingle(),
      ])
      setCad(c.data); setD(t); setTris(x.data || []); setInter(i.data || []); setCond(r.data || []); setEnc(e.data || []); setBa(b.data)
    })
  }, [id])
  useEffect(() => { setHist(null); setN10(null) }, [id])
  const [n10, setN10] = useState(null)
  useEffect(() => {
    if (aba !== 'nota10' || n10 || !al?.turmas?.escola_id) return
    const esc = al.turmas.escola_id
    Promise.all([
      supabase.from('nota10_fechamentos').select('trimestre,resultado').eq('escola_id', esc).eq('ano', ANO),
      supabase.from('devolutivas').select('id,texto,criado_em,aluno_id,perfis!autor_id(nome)').eq('turma_id', al.turma_id).order('criado_em', { ascending: false }),
    ]).then(async ([f, dv]) => {
      const fech = Object.fromEntries((f.data || []).map((x) => [x.trimestre, x.resultado]))
      const tris = await Promise.all([1, 2, 3].map(async (t) => {
        const r = fech[t] || (await supabase.rpc('nota10', { p_escola: esc, p_ano: ANO, p_tri: t })).data
        const lista = r?.alunos || []
        const i = lista.filter((x) => x.nota != null).findIndex((x) => x.id === id)
        return { t, fechado: !!fech[t], a: lista.find((x) => x.id === id), pos: i >= 0 ? i + 1 : null, total: lista.filter((x) => x.nota != null).length }
      }))
      setN10({ tris, devs: (dv.data || []).filter((x) => !x.aluno_id || x.aluno_id === id) })
    })
  }, [aba, n10, al, id])
  useEffect(() => {
    if (aba !== 'historico' || hist) return
    Promise.all([supabase.rpc('historico_aluno', { p_aluno: id }), supabase.from('componentes').select('id,codigo,nome'), supabase.rpc('registros_anteriores', { p_aluno: id })]).then(async ([h, co, reg]) => {
      if (h.error) return setHist({ erro: h.error.message })
      const ORD = ['LP', 'HI', 'GE', 'CI', 'MA', 'EF', 'AR', 'LI']
      const comps = (co.data || []).sort((a, b) => (ORD.indexOf(a.codigo) + 99) % 99 - (ORD.indexOf(b.codigo) + 99) % 99)
      const anos = await Promise.all((h.data || []).map(async (x) => {
        const dd = { alunos: [{ id: x.aluno_id, nome: x.nome, numero: x.numero, ativo: true }], comps, prof: Object.fromEntries((x.comps_vinculo || []).map((c) => [c, true])), avs: x.avs, rec: x.rec, rf: x.rf, noa: x.noa, ini: x.ini, aulas: x.aulas, atestados: x.atestados }
        const tr = (await trimestresDaRede(perfil, x.ano)).data || []
        return { ...x, b: linhasAluno(dd, dd.alunos[0], tr) }
      }))
      setHist({ anos, regs: reg.data || [] })
    })
  }, [aba, hist, id])
  if (al === null) return <p>Carregando...</p>
  if (!al) return <section><h2>Aluno não encontrado</h2><p>Você não tem acesso a este aluno.</p></section>
  const b = d && d.alunos.some((x) => x.id === al.id) ? linhasAluno(d, al, tris) : null
  return (
    <section className="ficha-aluno">
      <div className="topo-pagina">
        <Link className="voltar" to={'/turmas/' + al.turma_id}>‹ Turma {al.turmas?.nome}</Link>
        <h2>{al.nome}</h2>
        <p className="dica">Nº {al.numero || '—'} · Turma {al.turmas?.nome} · {al.turmas?.turno || '—'} · {situacaoAluno(al)}{matriculaTardia(al) && !al.situacao ? ' · ' + matriculaTardia(al) : ''}{al.nascimento && (equipe || al.turmas?.dono_id) ? ' · Nascimento ' + fmtData(al.nascimento) : ''}</p>
      </div>
      <div className="linha">
        <button onClick={() => window.open(`/relatorios/imprimir?tipo=boletim&turma=${al.turma_id}&aluno=${al.id}`, '_blank')}>🖨 Emitir boletim</button>
        {equipe && <><Link className="botao" to={`/acompanhamento-turma?turma=${al.turma_id}&aluno=${al.id}`}>+ Registrar intervenção</Link>
        <Link className="botao" to={`/educacao-especial?turma=${al.turma_id}&aluno=${al.id}`}>PEI</Link></>}
      </div>
      <DadosAluno key={al.id} aluno={al.id} />
      {equipe && <div className="abas">{ABAS.map(([k, t]) => <button key={k} className={aba === k ? '' : 'link'} onClick={() => setAba(k)}>{t}{k === 'intervencoes' ? ` (${inter.length})` : k === 'encaminhamentos' ? ` (${enc.length})` : k === 'conduta' ? ` (${cond.length})` : ''}</button>)}</div>}

      {aba === 'cadastro' && equipe && <div className="cartao"><h3>Cadastro</h3>
        {cad ? <table className="tab-grade"><tbody>{Object.entries(ROT).map(([k, t]) => <tr key={k}><th>{t}</th><td>{k === 'data_nascimento' ? fmtData(cad[k]) : val(cad[k])}</td></tr>)}</tbody></table>
          : <p className="dica">{al.estudante_id ? 'O cadastro completo só aparece para a secretaria e a equipe pedagógica da escola.' : 'Este aluno ainda não tem cadastro completo de matrícula (feito pela secretaria em Nova matrícula).'}</p>}
      </div>}

      {aba === 'notas' && <div className="cartao"><h3>Notas e frequência · {ANO}</h3>
        {!b ? <p className="dica">Sem dados do diário.</p> : <>
          <div className="tabela-rolagem"><table className="tab-grade">
            <thead><tr><th>Componente</th><th>1º tri</th><th>2º tri</th><th>3º tri</th><th>Total</th><th>Rec. final</th><th>NOA</th><th>Nota final</th><th>Faltas</th><th>Situação</th></tr></thead>
            <tbody>{b.linhas.map((l) => <tr key={l.c.id}><td><b>{l.c.nome}</b></td>{l.n.map((x, i) => <td key={i} className={clsNota(x, PONTOS_TRIMESTRE[i + 1])}>{fmtNota(x)}</td>)}
              <td className={clsNota(l.total, 100)}>{fmtNota(l.total)}</td><td className={clsNota(l.recf, 100)}>{l.r ? (l.r.nao_fez ? 'Não fez' : fmtNota(l.recf)) : '--'}</td><td className={clsNota(l.noa, 100)}>{l.o ? (l.o.nao_fez ? 'Não fez' : fmtNota(l.noa)) : '--'}</td>
              <td className={clsNota(l.final, 100)}><b>{fmtNota(l.final)}</b></td><td>{l.fa}</td><td className={l.sit.startsWith('Aprovado') ? 'media' : /Reprovado|Recupera/.test(l.sit) ? 'baixa' : ''}>{l.sit}</td></tr>)}</tbody>
          </table></div>
          <p>Frequência geral: <b className={b.g.pct !== null && b.g.pct < REGRAS.freq ? 'baixa' : ''}>{b.g.pct === null ? '--' : String(b.g.pct).replace('.', ',') + '%'}</b> · Resultado no ano: <b>{b.resultado}</b>{ba ? <> · <Link to="/busca-ativa">Busca Ativa: caso aberto</Link></> : ''}</p>
        </>}
      </div>}

      {aba === 'historico' && equipe && <div className="cartao"><h3>Histórico escolar</h3>
        <p className="dica">Anos anteriores e escolas anteriores do aluno. O histórico acompanha o aluno quando ele é matriculado em outra escola; a escola anterior não vê os dados da escola nova.</p>
        {!hist ? <p>Carregando...</p> : hist.erro ? <p className="erro">{hist.erro}</p> : !hist.anos.length ? <p className="dica">Nenhum ano anterior registrado na DUCAI.</p>
          : hist.anos.map((x) => <div key={x.aluno_id} className="hist-ano">
            <h4>{x.ano} · {x.turma} · {x.escola}{x.ativo ? '' : ' · matrícula encerrada'}</h4>
            <div className="tabela-rolagem"><table className="tab-grade">
              <thead><tr><th>Componente</th><th>1º tri</th><th>2º tri</th><th>3º tri</th><th>Total</th><th>Rec. final</th><th>NOA</th><th>Nota final</th><th>Faltas</th><th>Situação</th></tr></thead>
              <tbody>{x.b.linhas.map((l) => <tr key={l.c.id}><td><b>{l.c.nome}</b></td>{l.n.map((n, i) => <td key={i} className={clsNota(n, PONTOS_TRIMESTRE[i + 1])}>{fmtNota(n)}</td>)}
                <td className={clsNota(l.total, 100)}>{fmtNota(l.total)}</td><td>{l.r ? (l.r.nao_fez ? 'Não fez' : fmtNota(l.recf)) : '--'}</td><td>{l.o ? (l.o.nao_fez ? 'Não fez' : fmtNota(l.noa)) : '--'}</td>
                <td className={clsNota(l.final, 100)}><b>{fmtNota(l.final)}</b></td><td>{l.fa}</td><td>{l.sit}</td></tr>)}</tbody>
            </table></div>
            <p>Frequência geral: <b>{x.b.g?.pct == null ? '--' : String(x.b.g.pct).replace('.', ',') + '%'}</b> · Resultado: <b>{x.b.resultado}</b></p>
          </div>)}
        {hist?.regs?.length > 0 && <><h4>Registros anteriores ({hist.regs.length})</h4>
          <div className="tabela-rolagem"><table className="tab-grade tab-registros em-cartoes"><thead><tr><th>Data</th><th>Tipo</th><th>Registro</th><th>Escola e turma</th></tr></thead>
            <tbody>{hist.regs.map((x, i) => <tr key={i}><td>{fmtData(x.data)}</td><td>{x.tipo}</td><td>{x.texto}</td><td>{x.escola} · {x.turma}</td></tr>)}</tbody></table></div></>}
      </div>}

      {aba === 'intervencoes' && equipe && <div className="cartao"><h3>Intervenções pedagógicas ({inter.length})</h3>
        {inter.length ? <div className="tabela-rolagem"><table className="tab-grade tab-registros em-cartoes"><thead><tr><th>Data</th><th>Objetivo</th><th>Atividade</th><th>Observação</th><th>Registrado por</th><th>Registrado em</th></tr></thead>
          <tbody>{inter.map((x) => <tr key={x.id}><td>{fmtData(x.data)}</td><td>{x.objetivo || '—'}</td><td>{x.atividade || '—'}</td><td>{x.observacao || '—'}</td><td>{x.perfis?.nome || '—'}</td><td>{dh(x.criado_em)}</td></tr>)}</tbody></table></div> : <p className="dica">Nenhuma intervenção registrada.</p>}
      </div>}
      {aba === 'encaminhamentos' && equipe && <div className="cartao"><h3>Encaminhamentos ao pedagógico ({enc.length})</h3>
        {enc.length ? <div className="tabela-rolagem"><table className="tab-grade tab-registros em-cartoes"><thead><tr><th>Motivo</th><th>Encaminhado por</th><th>Encaminhado em</th><th>Devolutiva</th><th>Atendido por</th></tr></thead>
          <tbody>{enc.map((x) => <tr key={x.id}><td>{x.motivo}</td><td>{x.prof?.nome || '—'}</td><td>{dh(x.criado_em)}</td><td>{x.devolutiva || 'Aguardando atendimento'}</td><td>{x.atendeu?.nome || '—'}</td></tr>)}</tbody></table></div> : <p className="dica">Nenhum encaminhamento visível para você.</p>}
      </div>}
      {aba === 'nota10' && equipe && <div className="cartao"><h3>🏆 Projeto Nota 10 · {ANO}</h3>
        <p className="dica">Nota = 60% aprendizagem + 40% comportamento. O comportamento começa em 80 e muda com cada registro de conduta.</p>
        {!n10 ? <p>Carregando...</p> : <>
          <div className="tabela-rolagem"><table className="tab-grade em-cartoes"><thead><tr><th>Trimestre</th><th>Nota 10</th><th>Aprendizagem</th><th>Comportamento</th><th>Pontos positivos</th><th>Pontos perdidos</th><th>Recuperados</th><th>Posição na escola</th></tr></thead>
            <tbody>{n10.tris.map(({ t, a, pos, total, fechado }) => <tr key={t}><td>{t}º{fechado ? ' (fechado)' : ''}</td><td><b>{a?.nota ?? '—'}</b></td><td>{a?.aprendizagem ?? '—'}</td><td>{a?.comportamento ?? '—'}</td><td>{a?.positivos ?? '—'}</td><td>{a?.perdas ?? '—'}</td><td>{a?.recuperado ?? '—'}</td><td>{pos ? pos + 'º de ' + total : '—'}</td></tr>)}</tbody></table></div>
          <h4>Registros no projeto ({cond.length})</h4>
          {cond.length ? <div className="tabela-rolagem"><table className="tab-grade tab-registros em-cartoes"><thead><tr><th>Data</th><th>Registro</th><th>Pontos</th><th>Descrição</th><th>Registrado por</th><th>Registrado em</th></tr></thead>
            <tbody>{cond.map((x) => <tr key={x.id}><td>{fmtData(x.data)}</td><td>{x.conduta || x.tipo}{x.gravidade ? ' (' + x.gravidade + ')' : ''}</td><td className={x.pontos < 0 ? 'baixa' : 'media'}>{x.pontos > 0 ? '+' : ''}{x.pontos}</td><td>{x.descricao || '—'}</td><td>{x.autor?.nome || '—'}</td><td>{dh(x.criado_em)}</td></tr>)}</tbody></table></div> : <p className="dica">Nenhum registro no projeto.</p>}
          <h4>Devolutivas ({n10.devs.length})</h4>
          {n10.devs.length ? <div className="tabela-rolagem"><table className="tab-grade tab-registros em-cartoes"><thead><tr><th>Para</th><th>Devolutiva</th><th>Registrado por</th><th>Registrado em</th></tr></thead>
            <tbody>{n10.devs.map((x) => <tr key={x.id}><td>{x.aluno_id ? 'Aluno' : 'Turma toda'}</td><td>{x.texto}</td><td>{x.perfis?.nome || '—'}</td><td>{dh(x.criado_em)}</td></tr>)}</tbody></table></div> : <p className="dica">Nenhuma devolutiva.</p>}
        </>}
      </div>}
      {aba === 'conduta' && equipe && <div className="cartao"><h3>Conduta e ocorrências (professores e coordenação) ({cond.length})</h3>
        {cond.length ? <div className="tabela-rolagem"><table className="tab-grade tab-registros em-cartoes"><thead><tr><th>Data</th><th>Tipo</th><th>Pontos</th><th>Descrição</th><th>Registrado por</th><th>Registrado em</th></tr></thead>
          <tbody>{cond.map((x) => <tr key={x.id}><td>{fmtData(x.data)}</td><td>{x.tipo}{x.gravidade ? ' (' + x.gravidade + ')' : ''}</td><td className={x.pontos < 0 ? 'baixa' : 'media'}>{x.pontos > 0 ? '+' : ''}{x.pontos}</td><td>{x.descricao || '—'}</td><td>{x.autor?.nome || '—'}</td><td>{dh(x.criado_em)}</td></tr>)}</tbody></table></div> : <p className="dica">Nenhum registro visível para você.</p>}
      </div>}
    </section>
  )
}
