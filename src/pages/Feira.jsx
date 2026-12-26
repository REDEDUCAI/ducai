import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import QRCode from 'qrcode'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { carregarBncc } from '../lib/bncc'
import { ANOS, descritoresDe, habilidadesDe, nomeTri, resultado } from '../lib/feira'
import * as jornal from '../lib/jornal'
import * as maquina from '../lib/maquina'
import * as laboratorio from '../lib/laboratorio'
import * as museu from '../lib/museu'
import { brasil, roteiro, tipos } from '../lib/galerias'
import { passeio } from '../lib/passeio'
import AntesDepois from '../components/AntesDepois'
import { temOutra } from '../lib/retomada'
import AvisoCodigos from '../components/AvisoCodigos'
import CodigosTurma from '../components/CodigosTurma'
import { useTurmas, useTurmaEscolhida, SeletorTurma } from '../components/sala/placar'
import '../components/cidade/cidade.css'

// As atividades usam o mesmo painel; aqui fica só o que muda entre elas
// Museu Brasileiro e Roteiro: escolhe-se a galeria no lugar do trimestre
const deGalerias = (nome, a, sobre) => ({
  nome, curriculo: 'AR', sobre, galerias: a.galerias,
  habs: (ano, tri) => [...new Set(a.habilidadesDe(ano, tri))], habsPorPosicao: a.habilidadesDe,
  descs: () => [],
  calcular: (_, ano, tri, feitas) => ({ r: a.resultado(ano, tri, feitas).habilidades, porDesc: {} }),
})
const conteudo = (j, t) => (j.galerias ? j.galerias.find((g) => g[0] === t)?.[1] : nomeTri(t))
const JOGOS = {
  passeio: { ...deGalerias('Passeio Capixaba', passeio, 'Do 6º ao 9º ano: um passeio pelo mapa em pergaminho. O estudante anda pelas ruas reais de Guarapari ou de Anchieta e responde 10 missões em cada trilha: a Cultural (Arte e História, habilidades de Arte), a dos Patrimônios Naturais e as Praias em três blocos, Sul, Centro e Norte, este em três trechos (de Ciências e Geografia). O circuito escolhido na sessão é o que tem missões; os demais ficam como passeio livre. A pontuação não vira nota.'), rotulo: 'Trilha' },
  tipos: deGalerias('Tipos de Arte', tipos, 'Arte do 6º ao 9º ano: 5 salas em 3D sobre as linguagens da arte e os estilos, da Pré-história ao Abstracionismo, com explicação em cada obra e 10 missões por sala, ligadas às habilidades do ano (Orientações Curriculares 2026 da SEDU-ES). A pontuação não vira nota.'),
  brasil: deGalerias('Museu Brasileiro', brasil, 'Arte do 6º ao 9º ano: 6 galerias em 3D de artistas e do patrimônio brasileiro, com 5 obras e 10 missões cada, ligadas às habilidades do ano (Orientações Curriculares 2026 da SEDU-ES). A pontuação não vira nota.'),
  roteiro: deGalerias('Roteiro Cultural do ES', roteiro, 'Arte do 6º ao 9º ano: 4 percursos em 3D pelo patrimônio material e imaterial, sítios históricos e espaços culturais do Espírito Santo, com 10 missões cada, ligadas às habilidades do ano. A pontuação não vira nota.'),
  museu: {
    nome: 'Museu Virtual', curriculo: 'AR',
    sobre: 'Arte do 6º ao 9º ano: um museu em 3D por trimestre, com 5 obras e 10 missões, pelas Orientações Curriculares 2026 da SEDU-ES. O estudante caminha, entra nos quadros e responde lá dentro. A pontuação não vira nota.',
    habs: (ano, tri) => [...new Set(museu.habilidadesDe(ano, tri))], habsPorPosicao: museu.habilidadesDe,
    descs: () => [],
    calcular: (_, ano, tri, feitas) => ({ r: museu.resultado(ano, tri, feitas).habilidades, porDesc: {} }),
  },
  feira: {
    nome: 'Feira da Cidade', curriculo: 'MA',
    sobre: 'Matemática do 6º ao 9º ano: 10 missões por trimestre, pelas Orientações Curriculares 2026 da SEDU-ES. Cada estudante recebe números diferentes. A pontuação não vira nota.',
    habs: (ano, tri) => [...new Set(habilidadesDe(ano, tri))], habsPorPosicao: habilidadesDe,
    descs: (curriculo, ano, tri) => [...new Set(habilidadesDe(ano, tri).flatMap((h) => descritoresDe(curriculo, ano, h)))].sort(),
    calcular: (curriculo, ano, tri, feitas) => {
      const r = resultado(ano, tri, Object.fromEntries([...feitas].map((c, i) => [i + 1, c === '-' ? null : { a: c === '1' }]).filter((x) => x[1])))
      const porDesc = Object.fromEntries(JOGOS.feira.descs(curriculo, ano, tri).map((d) => [d, Object.keys(r).filter((h) => descritoresDe(curriculo, ano, h).includes(d)).reduce((t, h) => [t[0] + r[h].certas, t[1] + r[h].feitas], [0, 0])]))
      return { r, porDesc }
    },
  },
  jornal: {
    nome: 'Redação do Jornal', curriculo: 'LP',
    sobre: 'Língua Portuguesa do 6º ao 9º ano: 10 pautas por trimestre, pelas Orientações Curriculares 2026 da SEDU-ES. A turma recebe as mesmas pautas, com a ordem e as alternativas embaralhadas para cada estudante. A pontuação não vira nota.',
    habs: (ano, tri) => [...new Set(jornal.habilidadesDe(ano, tri))], habsPorPosicao: jornal.habilidadesDe,
    descs: (_, ano, tri) => jornal.descritoresDe(ano, tri),
    calcular: (_, ano, tri, feitas) => {
      const r = jornal.resultado(ano, tri, feitas)
      return { r: r.habilidades, porDesc: Object.fromEntries(Object.entries(r.descritores).map(([d, x]) => [d, [x.certas, x.feitas]])) }
    },
  },
  maquina: {
    nome: 'Máquina do Tempo', curriculo: 'HI', rotuloDesc: 'Acerto por descritor',
    sobre: 'História do 6º ao 9º ano: 10 viagens por trimestre, pelas Orientações Curriculares 2026 da SEDU-ES. A turma recebe as mesmas viagens, com a ordem e as alternativas embaralhadas para cada estudante. A pontuação não vira nota.',
    habs: (ano, tri) => [...new Set(maquina.habilidadesDe(ano, tri))], habsPorPosicao: maquina.habilidadesDe,
    descs: (_, ano, tri) => maquina.descritoresDe(ano, tri),
    calcular: (_, ano, tri, feitas) => {
      const r = maquina.resultado(ano, tri, feitas)
      return { r: r.habilidades, porDesc: Object.fromEntries(Object.entries(r.descritores).map(([d, x]) => [d, [x.certas, x.feitas]])) }
    },
  },
  laboratorio: {
    nome: 'Laboratório de Ciências', curriculo: 'CI',
    sobre: 'Ciências do 6º ao 9º ano: 10 experiências por trimestre, pelas Orientações Curriculares 2026 da SEDU-ES. A turma recebe as mesmas experiências, com a ordem e as alternativas embaralhadas para cada estudante. A pontuação não vira nota.',
    habs: (ano, tri) => [...new Set(laboratorio.habilidadesDe(ano, tri))], habsPorPosicao: laboratorio.habilidadesDe,
    descs: (_, ano, tri) => laboratorio.descritoresDe(ano, tri),
    calcular: (_, ano, tri, feitas) => {
      const r = laboratorio.resultado(ano, tri, feitas)
      return { r: r.habilidades, porDesc: Object.fromEntries(Object.entries(r.descritores).map(([d, x]) => [d, [x.certas, x.feitas]])) }
    },
  },
}

// Painel do professor: criar a sessão, compartilhar o código e ver os índices por habilidade e descritor
export default function Feira({ jogo = 'feira' }) {
  const j = JOGOS[jogo]
  const turmas = useTurmas(useSessao().perfil)
  const [turma, setTurma] = useTurmaEscolhida()
  const [lista, setLista] = useState(null)
  const [id, setId] = useState('')
  const [msg, setMsg] = useState('')
  const [escolhaAno, setAno] = useState(0)
  const [tri, setTri] = useState(1)
  const ano = escolhaAno || Number(turmas?.find((t) => t.id === turma)?.nome?.match(/^[6-9]/)?.[0]) || 6
  const sessao = lista?.find((s) => s.id === id)
  const carregar = () => supabase.from('feira_sessoes').select('id,codigo,turma_id,ano,tri,situacao,criado_em,expira_em,turmas(nome)').eq('jogo', jogo).order('criado_em', { ascending: false }).limit(20)
    .then(({ data, error }) => { setLista(data || []); if (error) setMsg('Não foi possível carregar as sessões. Atualize a página.') })
  useEffect(() => { carregar() }, [])
  async function criar() {
    setMsg('')
    if (!turma) return setMsg('Escolha a turma.')
    const { count } = await supabase.from('alunos').select('id', { count: 'exact', head: true }).eq('turma_id', turma).eq('ativo', true)
    if (!count) return setMsg('Essa turma ainda não tem estudantes cadastrados.')
    const { data, error } = await supabase.from('feira_sessoes').insert({ turma_id: turma, ano, tri, jogo }).select('id').single()
    if (error) return setMsg('Não foi possível criar a sessão: ' + error.message)
    await carregar(); setId(data.id)
  }
  async function encerrar() {
    if (!window.confirm('Encerrar a sessão? Os alunos não poderão mais responder nela.')) return
    const { error } = await supabase.from('feira_sessoes').update({ situacao: 'encerrada' }).eq('id', id)
    if (error) return setMsg('Não foi possível encerrar: ' + error.message)
    carregar()
  }
  return (
    <section>
      <p><Link to="/sala">← DUCAI Sala</Link></p>
      <h2>{j.nome}</h2>
      <p className="dica">{j.sobre}</p>
      <div className="cartao">
        <h3>Nova sessão</h3>
        <div className="linha cc-nova">
          <SeletorTurma turmas={turmas} turma={turma} onChange={setTurma} vazio="Escolha a turma" />
          <label className="campo-rotulo">Ano<select value={ano} onChange={(e) => setAno(Number(e.target.value))}>{ANOS.map((a) => <option key={a} value={a}>{a}º ano</option>)}</select></label>
          <label className="campo-rotulo">{j.rotulo || (j.galerias ? 'Galeria' : 'Conteúdo')}<select value={tri} onChange={(e) => setTri(Number(e.target.value))}>{(j.galerias || [1, 2, 3].map((t) => [t, nomeTri(t)])).map(([t, nome]) => <option key={t} value={t}>{nome}</option>)}</select></label>
          <button onClick={criar}>Criar sessão</button>
          <Link to={`/${jogo}/teste?ano=${ano}&tri=${tri}`}>Testar (não grava)</Link>
        </div>
        <CodigosTurma turma={turma} nomeTurma={turmas?.find((t) => t.id === turma)?.nome} />
      </div>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {lista?.length > 0 && <label className="campo-rotulo">Sessões<select value={id} onChange={(e) => setId(e.target.value)}><option value="">Escolha uma sessão</option>{lista.map((s) => <option key={s.id} value={s.id}>{s.turmas?.nome} · {s.ano}º ano, {conteudo(j, s.tri)} · {new Date(s.criado_em).toLocaleDateString('pt-BR')}{s.situacao === 'ativa' ? '' : ' · Encerrada'}</option>)}</select></label>}
      {sessao && <Painel key={sessao.id} jogo={jogo} s={sessao} encerrar={encerrar} />}
    </section>)
}

const pct = (c, f) => (f ? `${Math.round((100 * c) / f)}%` : '—')

function Painel({ jogo, s, encerrar }) {
  const j = JOGOS[jogo]
  const [alunos, setAlunos] = useState([])
  const [parts, setParts] = useState([])
  const [qr, setQr] = useState('')
  const [msg, setMsg] = useState('')
  const [curriculo, setCurriculo] = useState([])
  const [noPlano, setNoPlano] = useState(null)
  const link = `${location.origin}/${jogo}/${s.codigo}`
  const aberta = s.situacao === 'ativa' && new Date(s.expira_em) > new Date()
  const buscar = () => supabase.from('feira_participantes').select('aluno_id,aparelho,bloqueios,erros,sem_dados,feitas,retomada,entrou_em').eq('sessao_id', s.id).then(({ data, error }) => { if (data) setParts(data); if (error) setMsg('Não foi possível carregar os resultados. Atualize a página.') })
  useEffect(() => {
    QRCode.toDataURL(link, { width: 220, margin: 1 }).then(setQr)
    carregarBncc(j.curriculo).then(setCurriculo)
    supabase.from('alunos').select('id,numero,nome').eq('turma_id', s.turma_id).eq('ativo', true).order('numero').then(({ data }) => setAlunos(data || []))
    supabase.from('planos_trimestrais').select('habilidades').contains('turmas_ids', [s.turma_id])
      .then(({ data }) => setNoPlano(new Set((data || []).flatMap((p) => p.habilidades || []).map((c) => c.split('/')[0]))))
    buscar()
  }, [s.id])
  const copiar = (t) => navigator.clipboard.writeText(t).then(() => setMsg('Link copiado.'), () => setMsg(t))
  async function individual(aluno) {
    const { data, error } = await supabase.rpc('feira_link_individual', { p_sessao: s.id, p_aluno: aluno })
    if (error) return setMsg('Não foi possível gerar o link: ' + error.message)
    copiar(link + '#' + data)
  }
  const habs = j.habs(s.ano, s.tri)
  const descs = j.descs(curriculo, s.ano, s.tri)
  const jogando = parts.filter((p) => p.entrou_em).map((p) => {
    const { r, porDesc } = j.calcular(curriculo, s.ano, s.tri, p.feitas)
    const volta = j.calcular(curriculo, s.ano, s.tri, p.retomada || '-'.repeat(10))
    return { ...p, volta, a: alunos.find((x) => x.id === p.aluno_id), r, porDesc, certas: p.feitas.split('1').length - 1 }
  }).sort((x, y) => (x.a?.numero || 0) - (y.a?.numero || 0))
  const antesDepois = (antes, depois) => jogando.map((p) => ({ id: p.aluno_id, numero: p.a?.numero, nome: p.a?.nome, antes: antes(p), depois: depois(p) }))
  const porHab = (r) => Object.fromEntries(habs.map((h) => [h, [r[h]?.certas || 0, r[h]?.feitas || 0]]))
  const repetida = (h) => JOGOS[jogo].habsPorPosicao(s.ano, s.tri).some((x, i) => x === h && !temOutra(jogo, s.ano, s.tri, i))
  const fora = alunos.filter((a) => !jogando.some((p) => p.aluno_id === a.id))
  const tabela = (titulo, colunas, valor) => <>
    <h4>{titulo}</h4>
    <div style={{ overflowX: 'auto' }}><table className="cc-tabela"><thead><tr><th>Nº</th><th>Estudante</th>{colunas.map((c) => <th key={c}><small>{c}</small></th>)}</tr></thead>
      <tbody>{jogando.map((p) => <tr key={p.aluno_id}><td>{p.a?.numero}</td><td>{p.a?.nome}</td>{colunas.map((c) => <td key={c}>{pct(...valor(p, c))}</td>)}</tr>)}
        <tr><td></td><td><b>Turma</b></td>{colunas.map((c) => <td key={c}><b>{pct(...jogando.reduce((t, p) => { const v = valor(p, c); return [t[0] + v[0], t[1] + v[1]] }, [0, 0]))}</b></td>)}</tr></tbody></table></div>
  </>
  return (
    <div className="cartao">
      <h3>{s.turmas?.nome} · {s.ano}º ano, {conteudo(j, s.tri)} · {aberta ? 'Aberta' : 'Encerrada'}</h3>
      {aberta && <>
        <p><a href={link} target="_blank" rel="noreferrer">{link}</a></p>
        {qr && <img src={qr} width="220" height="220" alt="QR Code do link da sessão" />}
        <div className="linha"><button onClick={() => copiar(link)}>Copiar link</button><button onClick={encerrar}>Encerrar</button></div>
      </>}
      {msg && <p className="aviso" role="status">{msg}</p>}
      {noPlano && <p><b>Habilidades desta sessão:</b> {habs.map((h) => `${h} ${noPlano.has(h.split('/')[0]) ? '✓ no plano de ensino' : '(fora do plano de ensino)'}`).join(' · ')}</p>}
      <p className="dica">Os resultados entram sozinhos em <Link to="/aprendizagem">Aprendizagem</Link>.</p>
      <div className="linha"><button onClick={buscar}>Atualizar resultados</button>{jogando.length > 0 && <button onClick={() => window.print()}>Imprimir relatório</button>}</div>
      {jogando.length ? <>
        {tabela(`Acerto por habilidade (${jogando.length} estudante(s))`, habs, (p, h) => [p.r[h].certas, p.r[h].feitas])}
        {descs.length ? tabela(j.rotuloDesc || 'Acerto por descritor (PAEBES)', descs, (p, d) => p.porDesc[d]) : <p className="dica">O currículo não indica descritor para as habilidades deste ano e conteúdo.</p>}
        {descs.length > 0 && <ul className="dica">{descs.map((d) => <li key={d}>{curriculo.map((h) => String(h.d || '').match(new RegExp(`${d}\\b.*?(?=\\s*(D\\d{3}_|E\\d[A-C]\\d)|$)`))?.[0]).find(Boolean) || d}</li>)}</ul>}
        <AntesDepois titulo="Trilha de Retomada: antes → depois, por habilidade" colunas={habs} linhas={antesDepois((p) => porHab(p.r), (p) => porHab(p.volta.r))} rotulo={(h) => (repetida(h) ? `${h} *` : h)} />
        {descs.length > 0 && <AntesDepois titulo="Trilha de Retomada: antes → depois, por descritor" colunas={descs} linhas={antesDepois((p) => p.porDesc, (p) => p.volta.porDesc)} />}
        {jogando.some((p) => /[01]/.test(p.retomada || '')) && habs.some(repetida) && <p className="dica">* Sem outra questão dessa habilidade no banco: a retomada pode repetir a mesma.</p>}
      </> : <p className="dica">Ninguém respondeu ainda.</p>}
      <AvisoCodigos tipo="feira" sessao={s.id} parts={parts} alunos={alunos} depois={buscar} />
      {fora.length > 0 && <details><summary>Ainda não entraram ({fora.length})</summary><ul>{fora.map((a) => <li key={a.id}>{a.numero}. {a.nome} {aberta && <button className="link" onClick={() => individual(a.id)}>Copiar link individual</button>}</li>)}</ul></details>}
      <p className="dica">O aluno entra com o código dele, sem login (lista em “Códigos dos alunos desta turma”) ou pelo link individual. A sessão vale por 7 dias. As respostas chegam na 5ª missão, na última e quando o aluno sai da tela.</p>
    </div>)
}
