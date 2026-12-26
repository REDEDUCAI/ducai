import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { useOpcoes } from '../lib/opcoes'
import { modoDe } from '../lib/modo'
import { anoDaTurma, carregarBncc } from '../lib/bncc'
import { ANO_LETIVO, rotuloAno } from '../lib/ano'
import { baixarPdf } from '../lib/exportar'
import { TimbradoTopo, TimbradoRodape } from '../components/Timbrado'
import SemTurma from '../components/SemTurma'

const NOME = { rascunho: 'Rascunho', enviado: 'Aguardando o pedagogo', devolvido: 'Devolvida para ajustes', aprovado: 'Aprovada' }
const dataBr = (d) => new Date(d).toLocaleDateString('pt-BR')
const CAMPOS = ['titulo', 'habilidade', 'orientacoes', 'atividade', 'gabarito']
const VAZIA = { titulo: '', habilidade: '', orientacoes: '', atividade: '', gabarito: '', status: 'rascunho' }

export default function Substituicao() {
  const { perfil } = useSessao()
  const { gestor } = useOpcoes(perfil)
  if (gestor) return <section><div className="topo-pagina"><h2>Atividades de substituição</h2><p className="dica">Atividades que os professores enviaram para o caso de ausência. Imprima quando precisar.</p></div><Recebidas /></section>
  return <DoProfessor />
}

// Lista do pedagogo (também aparece em Planos para aprovar, só com o que aguarda análise)
export function Recebidas({ soPendentes }) {
  const [lista, setLista] = useState(null)
  const [aberta, setAberta] = useState(null)
  const [obs, setObs] = useState('')
  const [msg, setMsg] = useState('')
  const carregar = () => {
    let q = supabase.from('atividades_substituicao').select('*, componentes(nome)').eq('pessoal', false).eq('ano_letivo', ANO_LETIVO).not('enviado_em', 'is', null)
    if (soPendentes) q = q.eq('status', 'enviado')
    q.order('serie').order('professor_nome').order('numero').then(({ data, error }) => { setLista(data || []); if (error) setMsg('Erro: ' + error.message) })
  }
  useEffect(carregar, [])
  async function decidir(a, aprovar) {
    const { error } = await supabase.rpc('decidir_substituicao', { p_id: a.id, p_aprovar: aprovar, p_observacao: obs })
    if (error) return setMsg('Erro: ' + error.message)
    setMsg(aprovar ? 'Atividade aprovada.' : 'Atividade devolvida ao professor.'); setAberta(null); carregar()
  }
  if (!lista) return <p>Carregando...</p>
  if (soPendentes && !lista.length && !msg) return null
  return (
    <>
      {soPendentes && <h3>Atividades de substituição</h3>}
      {!lista.length ? <p className="dica">Nenhuma atividade enviada ainda.</p> : (
        <table className="em-cartoes">
          <thead><tr><th>Ano · Disciplina</th><th>Professor(a)</th><th>Atividade</th><th>Situação</th><th></th></tr></thead>
          <tbody>{lista.map((a) => (
            <tr key={a.id}>
              <td>{rotuloAno(a.serie)} · {a.componentes?.nome}</td><td>{a.professor_nome}</td><td>{a.numero}. {a.titulo}</td><td>{NOME[a.status]}</td>
              <td><button className="link" onClick={() => { setObs(a.observacao || ''); setMsg(''); setAberta(a) }}>Abrir</button></td>
            </tr>
          ))}</tbody>
        </table>
      )}
      {msg && <p className="aviso">{msg}</p>}
      {aberta && (
        <Folha a={aberta} disciplina={aberta.componentes?.nome} fechar={() => setAberta(null)}>
          {['enviado', 'aprovado'].includes(aberta.status) && (
            <div className="cartao decisao nao-imprimir">
              <label className="campo">Observações (obrigatório para devolver)<textarea rows={2} maxLength={1000} value={obs} onChange={(e) => setObs(e.target.value)} /></label>
              <div className="linha">
                {aberta.status === 'enviado' && <button onClick={() => decidir(aberta, true)}>✓ Aprovar</button>}
                <button className="devolver" onClick={() => decidir(aberta, false)}>↩ Devolver para ajustes</button>
              </div>
              {msg && <p className="aviso">{msg}</p>}
            </div>
          )}
        </Folha>
      )}
    </>
  )
}

function DoProfessor() {
  const { perfil } = useSessao()
  const { opcoes } = useOpcoes(perfil)
  const pessoal = modoDe(perfil) === 'autonomo'
  const [grupo, setGrupo] = useState('')
  const [itens, setItens] = useState(null)
  const [edit, setEdit] = useState(null)
  const [habs, setHabs] = useState([])
  const [previa, setPrevia] = useState(null)
  const [msg, setMsg] = useState('')

  // Um grupo por escola, disciplina e ano (vale para todas as turmas do professor naquele ano)
  const grupos = [...new Map((opcoes || []).map((o) => {
    const serie = anoDaTurma(o.turma)
    return [[o.turma.escola_id, o.comp.id, serie].join('|'), { turma: o.turma, comp: o.comp, serie }]
  })).entries()].filter(([, g]) => g.serie).sort((a, b) => a[1].serie - b[1].serie || a[1].comp.nome.localeCompare(b[1].comp.nome))
  const variasEscolas = new Set(grupos.map(([, g]) => g.turma.escola_id)).size > 1
  const chave = grupos.some(([k]) => k === grupo) ? grupo : grupos[0]?.[0] || ''
  const g = grupos.find(([k]) => k === chave)?.[1]

  const carregar = () => supabase.from('atividades_substituicao').select('*').eq('professor_id', perfil.id).eq('escola_id', g.turma.escola_id)
    .eq('componente_id', g.comp.id).eq('serie', g.serie).eq('ano_letivo', ANO_LETIVO).eq('pessoal', pessoal).order('numero')
    .then(({ data, error }) => { setItens(data || []); if (error) setMsg('Erro: ' + error.message) })
  useEffect(() => {
    if (!g) return
    setItens(null); setEdit(null); setMsg('')
    carregar()
    carregarBncc(g.comp.codigo).then((b) => setHabs(b.filter((h) => h.a.includes(g.serie))))
  }, [chave])

  async function salvar(enviar) {
    if (!edit.titulo.trim() || !edit.atividade.trim()) return setMsg('Preencha o título e a atividade.')
    const agora = new Date().toISOString()
    const dados = { ...Object.fromEntries(CAMPOS.map((k) => [k, edit[k]])), status: enviar ? 'enviado' : 'rascunho', atualizado_em: agora, ...(enviar ? { enviado_em: agora } : {}) }
    const { error } = edit.id
      ? await supabase.from('atividades_substituicao').update(dados).eq('id', edit.id)
      : await supabase.from('atividades_substituicao').insert({ ...dados, escola_id: g.turma.escola_id, turma_id: g.turma.id, componente_id: g.comp.id, serie: g.serie, ano_letivo: ANO_LETIVO, numero: edit.numero, pessoal, professor_nome: perfil.nome || perfil.email })
    if (error) return setMsg('Erro: ' + error.message)
    setMsg(enviar ? 'Atividade enviada ao pedagogo.' : 'Atividade salva.'); setEdit(null); carregar()
  }

  if (!opcoes) return <p>Carregando...</p>
  if (!g) return <SemTurma />
  const campo = (k, titulo, linhas, max, dica) => (
    <label className="campo">{titulo}<textarea rows={linhas} maxLength={max} placeholder={dica} value={edit[k]} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} /></label>
  )
  return (
    <section>
      <div className="topo-pagina">
        <h2>Atividades de substituição</h2>
        <p className="dica">3 atividades por disciplina e ano, para serem aplicadas quando você faltar.{!pessoal && ' Envie cada uma ao pedagogo.'}</p>
        <label className="campo curto">Disciplina e ano
          <select value={chave} onChange={(e) => setGrupo(e.target.value)}>
            {grupos.map(([k, x]) => <option key={k} value={k}>{x.comp.nome} · {rotuloAno(x.serie)}{variasEscolas ? ' · ' + (x.turma.escolas?.nome || '') : ''}</option>)}
          </select>
        </label>
      </div>
      {!itens ? <p>Carregando...</p> : [1, 2, 3].map((n) => {
        const a = itens.find((x) => x.numero === n)
        return (
          <div key={n} className="cartao">
            <b>Atividade {n}{a ? ': ' + a.titulo : ''}</b>
            <div className="dica">{a ? (pessoal ? 'Salva em ' + dataBr(a.atualizado_em) : NOME[a.status]) : 'Ainda não criada'}</div>
            {a?.status === 'devolvido' && <p className="aviso">Ajuste pedido por {a.decidido_nome}: {a.observacao}</p>}
            {edit?.numero !== n && (
              <div className="linha">
                <button className="link" onClick={() => { setMsg(''); setEdit(a ? { ...a } : { ...VAZIA, numero: n }) }}>{a ? '✏️ Editar' : '+ Criar'}</button>
                {a && <button className="link" onClick={() => setPrevia(a)}>👁 Ver e imprimir</button>}
              </div>
            )}
            {edit?.numero === n && (
              <>
                <label className="campo">Título<input maxLength={200} value={edit.titulo} onChange={(e) => setEdit({ ...edit, titulo: e.target.value })} /></label>
                <label className="campo">Habilidade trabalhada
                  <select value={edit.habilidade} onChange={(e) => setEdit({ ...edit, habilidade: e.target.value })}>
                    <option value="">Escolha (opcional)</option>
                    {habs.map((h) => <option key={h.c} value={h.c}>{h.c} · {h.t.slice(0, 90)}</option>)}
                  </select>
                </label>
                {campo('atividade', 'Atividade do aluno', 10, 8000, 'Texto e questões que o aluno vai receber')}
                {campo('orientacoes', 'Orientações para quem for substituir', 3, 3000, 'Como aplicar, tempo, materiais')}
                {campo('gabarito', 'Gabarito ou respostas esperadas (não sai na folha do aluno)', 3, 3000, '')}
                {a?.status === 'aprovado' && <p className="dica">Esta atividade já foi aprovada. Se alterar, envie de novo.</p>}
                <div className="linha">
                  <button className="link" onClick={() => salvar(false)}>Salvar</button>
                  {!pessoal && <button onClick={() => salvar(true)}>Enviar ao pedagogo</button>}
                  <button className="link" onClick={() => setEdit(null)}>Cancelar</button>
                </div>
              </>
            )}
          </div>
        )
      })}
      {msg && <p className="aviso">{msg}</p>}
      {previa && <Folha a={previa} disciplina={g.comp.nome} fechar={() => setPrevia(null)} />}
    </section>
  )
}

// Folha impressa com o timbre da escola: a do aluno e, à parte, a de quem vai substituir
function Folha({ a, disciplina, fechar, children }) {
  const [turma, setTurma] = useState(null)
  const [substituto, setSubstituto] = useState(false)
  useEffect(() => {
    supabase.from('escolas').select('nome,logo,endereco,telefone,email_contato,redes(nome,tipo,uf,municipio,logo)').eq('id', a.escola_id).maybeSingle().then(async ({ data }) => {
      const t = a.pessoal && a.turma_id ? (await supabase.from('turmas').select('dono_id,timbre_rede').eq('id', a.turma_id).maybeSingle()).data : null
      setTurma({ ...t, escolas: data })
    })
  }, [a.id])
  const escola = turma?.escolas
  return (
    <div className="modal">
      <div className="modal-caixa">
        <div className="modal-barra nao-imprimir">
          <label className="linha"><input type="checkbox" checked={substituto} onChange={(e) => setSubstituto(e.target.checked)} /> Folha do substituto (orientações e gabarito)</label>
          <button className="link" onClick={baixarPdf} disabled={!turma}>Imprimir / PDF</button>
          <button className="link" onClick={fechar}>Fechar</button>
        </div>
        {children}
        {!turma ? <p>Preparando a folha...</p> : (
          <div className="pdf subst-doc">
            <TimbradoTopo rede={escola?.redes} escola={escola} turma={turma.dono_id ? turma : undefined} />
            <h1>{substituto ? 'ORIENTAÇÕES AO SUBSTITUTO' : 'ATIVIDADE'} · {disciplina} · {rotuloAno(a.serie)}</h1>
            <p className="pdf-sub">Professor(a): {a.professor_nome}</p>
            {!substituto && <p>Nome: ________________________________________ Turma: _________ Data: ____/____/______</p>}
            <h3>{a.titulo}</h3>
            {substituto ? (
              <>
                {a.habilidade && <p><b>Habilidade:</b> {a.habilidade}</p>}
                <p className="subst-texto"><b>Como aplicar:</b> {a.orientacoes || 'Sem orientações.'}</p>
                <p className="subst-texto"><b>Gabarito / respostas esperadas:</b> {a.gabarito || 'Não informado.'}</p>
              </>
            ) : <div className="subst-texto">{a.atividade}</div>}
            <TimbradoRodape escola={escola} />
          </div>
        )}
      </div>
    </div>
  )
}
