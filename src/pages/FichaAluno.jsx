import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { trimestresDaRede } from '../lib/turnos'
import { carregarTurma, linhasAluno, fmtNota, clsNota } from '../lib/relatorios'
import { PONTOS_TRIMESTRE } from '../lib/modelo'
import { fmtData } from '../lib/diario'

// Cadastro e ficha do aluno (pedido do usuário, 21/12/2026). O cadastro completo (dados pessoais, responsáveis,
// endereço) só aparece para quem o banco autoriza (secretaria e equipe gestora/pedagógica; LGPD art. 14).
const ROT = { matricula: 'Matrícula', nome_social: 'Nome social', data_nascimento: 'Nascimento', sexo: 'Sexo', cor_raca: 'Cor/raça', naturalidade_municipio: 'Naturalidade', filiacao_1: 'Filiação 1', filiacao_2: 'Filiação 2', responsavel_nome: 'Responsável', responsavel_parentesco: 'Parentesco', telefone_1: 'Telefone', telefone_2: 'Telefone 2', email: 'E-mail', logradouro: 'Endereço', numero: 'Nº', bairro: 'Bairro', municipio: 'Município', transporte_publico: 'Transporte público', deficiencia: 'Deficiência', saude: 'Saúde', escola_anterior: 'Escola anterior', observacoes: 'Observações' }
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
  useEffect(() => {
    supabase.from('alunos').select('id,numero,nome,ativo,nascimento,turma_id,estudante_id,turmas!alunos_turma_id_fkey(nome,turno)').eq('id', id).maybeSingle().then(async ({ data }) => {
      setAl(data || false)
      if (!data) return
      const [c, t, x, i, r, e, b] = await Promise.all([
        data.estudante_id ? supabase.from('estudantes').select('*').eq('id', data.estudante_id).maybeSingle() : { data: null },
        carregarTurma(data.turma_id), trimestresDaRede(perfil),
        supabase.from('acompanhamentos').select('id,data,objetivo,atividade,observacao,perfis!autor_id(nome)').eq('aluno_id', id).order('data', { ascending: false }),
        supabase.from('registros_conduta').select('id,data,tipo,gravidade,pontos,descricao,conduta').eq('aluno_id', id).order('data', { ascending: false }).limit(50),
        supabase.from('encaminhamentos').select('id,criado_em,motivo,devolutiva').eq('aluno_id', id).order('criado_em', { ascending: false }),
        supabase.from('busca_ativa').select('id,nivel').eq('aluno_id', id).maybeSingle(),
      ])
      setCad(c.data); setD(t); setTris(x.data || []); setInter(i.data || []); setCond(r.data || []); setEnc(e.data || []); setBa(b.data)
    })
  }, [id])
  if (al === null) return <p>Carregando...</p>
  if (!al) return <section><h2>Aluno não encontrado</h2><p>Você não tem acesso a este aluno.</p></section>
  const b = d && d.alunos.some((x) => x.id === al.id) ? linhasAluno(d, al, tris) : null
  return (
    <section className="ficha-aluno">
      <Link to={'/turmas/' + al.turma_id}>‹ Turma {al.turmas?.nome}</Link>
      <h2>{al.nome}</h2>
      <p className="dica">Nº {al.numero || '—'} · Turma {al.turmas?.nome} · {al.turmas?.turno || '—'} · {al.ativo ? 'Ativo' : 'Inativo'}{al.nascimento ? ' · Nascimento ' + fmtData(al.nascimento) : ''}</p>
      <div className="linha">
        <button onClick={() => window.open(`/relatorios/imprimir?tipo=boletim&turma=${al.turma_id}&aluno=${al.id}`, '_blank')}>🖨 Emitir boletim</button>
        <Link className="botao" to={`/acompanhamento-turma?turma=${al.turma_id}&aluno=${al.id}`}>+ Registrar intervenção</Link>
        <Link className="botao" to="/educacao-especial">PEI</Link>
      </div>

      <div className="cartao"><h3>Cadastro</h3>
        {cad ? <table className="tab-grade"><tbody>{Object.entries(ROT).map(([k, t]) => <tr key={k}><th>{t}</th><td>{k === 'data_nascimento' ? fmtData(cad[k]) : val(cad[k])}</td></tr>)}</tbody></table>
          : <p className="dica">{al.estudante_id ? 'O cadastro completo só aparece para a secretaria e a equipe pedagógica da escola.' : 'Este aluno ainda não tem cadastro completo de matrícula (feito pela secretaria em Nova matrícula).'}</p>}
      </div>

      <div className="cartao"><h3>Notas e frequência</h3>
        {!b ? <p className="dica">Sem dados do diário.</p> : <>
          <div className="tabela-rolagem"><table className="tab-grade">
            <thead><tr><th>Componente</th><th>1º tri</th><th>2º tri</th><th>3º tri</th><th>Total</th><th>Rec. final</th><th>NOA</th><th>Nota final</th><th>Faltas</th><th>Situação</th></tr></thead>
            <tbody>{b.linhas.map((l) => <tr key={l.c.id}><td><b>{l.c.nome}</b></td>{l.n.map((x, i) => <td key={i} className={clsNota(x, PONTOS_TRIMESTRE[i + 1])}>{fmtNota(x)}</td>)}
              <td className={clsNota(l.total, 100)}>{fmtNota(l.total)}</td><td className={clsNota(l.recf, 100)}>{l.r ? (l.r.nao_fez ? 'Não fez' : fmtNota(l.recf)) : '--'}</td><td className={clsNota(l.noa, 100)}>{l.o ? (l.o.nao_fez ? 'Não fez' : fmtNota(l.noa)) : '--'}</td>
              <td className={clsNota(l.final, 100)}><b>{fmtNota(l.final)}</b></td><td>{l.fa}</td><td className={l.sit.startsWith('Aprovado') ? 'media' : /Reprovado|Recupera/.test(l.sit) ? 'baixa' : ''}>{l.sit}</td></tr>)}</tbody>
          </table></div>
          <p>Frequência geral: <b className={b.g.pct !== null && b.g.pct < 75 ? 'baixa' : ''}>{b.g.pct === null ? '--' : b.g.pct + '%'}</b> · Resultado no ano: <b>{b.resultado}</b>{ba ? <> · <Link to="/busca-ativa">Busca Ativa: caso aberto</Link></> : ''}</p>
        </>}
      </div>

      <div className="cartao"><h3>Intervenções pedagógicas ({inter.length})</h3>
        {inter.length ? <ul className="lista-ficha">{inter.map((x) => <li key={x.id}><b>{fmtData(x.data)}</b> · {x.perfis?.nome || '—'}{x.objetivo ? ' · ' + x.objetivo : ''}<br />{x.observacao}</li>)}</ul> : <p className="dica">Nenhuma intervenção registrada.</p>}
      </div>
      <div className="cartao"><h3>Encaminhamentos ao pedagógico ({enc.length})</h3>
        {enc.length ? <ul className="lista-ficha">{enc.map((x) => <li key={x.id}><b>{new Date(x.criado_em).toLocaleDateString('pt-BR')}</b> · {x.motivo}<br /><small>{x.devolutiva ? 'Devolutiva: ' + x.devolutiva : 'Aguardando atendimento'}</small></li>)}</ul> : <p className="dica">Nenhum encaminhamento visível para você.</p>}
      </div>
      <div className="cartao"><h3>Conduta e ocorrências ({cond.length})</h3>
        {cond.length ? <ul className="lista-ficha">{cond.map((x) => <li key={x.id}><b>{fmtData(x.data)}</b> · <span className={x.pontos < 0 ? 'baixa' : 'media'}>{x.pontos > 0 ? '+' : ''}{x.pontos}</span> · {x.tipo}{x.gravidade ? ' (' + x.gravidade + ')' : ''}{x.descricao ? ' · ' + x.descricao : ''}</li>)}</ul> : <p className="dica">Nenhum registro visível para você.</p>}
      </div>
    </section>
  )
}
