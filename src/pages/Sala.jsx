import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { rotuloAno } from '../lib/ano'
import { JOGOS, palavrasValidas, podeJogar } from '../lib/sala'
import { useSessao } from '../lib/sessao'
import { useTurmas } from '../components/sala/placar'
import CompartilharNaRede from '../components/Compartilhar'
import PrepararOffline from '../components/sala/PrepararOffline'
import '../components/sala/sala.css'

// DUCAI Sala: ferramentas e jogos para usar durante a aula
export default function Sala() {
  const nav = useNavigate()
  const turmas = useTurmas(useSessao().perfil)
  const [lista, setLista] = useState(null)
  const [msg, setMsg] = useState('')
  const [comp, setComp] = useState('')
  const carregar = () => supabase.from('sala_atividades').select('id,modelo,titulo,ano,palavras,questoes,componente_id,componentes(nome)').order('atualizado_em', { ascending: false })
    .then(({ data, error }) => { setLista(data || []); if (error) setMsg('Não foi possível carregar as atividades. Atualize a página.') })
  useEffect(() => { carregar() }, [])
  async function copiar(a) {
    const { data, error } = await supabase.from('sala_atividades').insert({ titulo: (a.modelo ? a.titulo : a.titulo + ' (cópia)').slice(0, 120), componente_id: a.componente_id, ano: a.ano, palavras: a.palavras, questoes: a.questoes }).select('id').single()
    if (error) return setMsg('Não foi possível copiar: ' + error.message)
    nav('/sala/atividade/' + data.id)
  }
  async function excluir(a) {
    if (!window.confirm(`Excluir a atividade "${a.titulo}"? Ela não poderá ser recuperada.`)) return
    const { error } = await supabase.from('sala_atividades').delete().eq('id', a.id)
    setMsg(error ? 'Não foi possível excluir: ' + error.message : 'Atividade excluída.'); carregar()
  }
  const cartao = (a) => (
    <li key={a.id} className="cartao">
      <div><b>{a.titulo}</b><p className="dica">{[a.componentes?.nome, a.ano && rotuloAno(a.ano), contar(palavrasValidas(a.palavras).length, 'palavra'), a.questoes.length > 0 && contar(a.questoes.length, 'questão', 'questões')].filter(Boolean).join(' · ')}</p></div>
      <div className="sl-jogos">{Object.entries(JOGOS).map(([k, j]) => podeJogar(a, k) && <Link key={k} to={`/sala/jogar/${a.id}/${k}`}>{j.icone} {j.nome}</Link>)}</div>
      <div className="linha sl-acoes">{!a.modelo && <button className="link" onClick={() => nav('/sala/atividade/' + a.id)}>✏️ Editar</button>}<button className="link" onClick={() => copiar(a)}>{a.modelo ? 'Usar uma cópia' : 'Duplicar'}</button>{!a.modelo && <button className="link" onClick={() => excluir(a)}>Excluir</button>}{!a.modelo && <CompartilharNaRede tipo="atividade" id={a.id} />}</div>
    </li>)
  const minhas = (lista || []).filter((a) => !a.modelo), modelos = (lista || []).filter((a) => a.modelo)
  const comps = [...new Set(modelos.map((a) => a.componentes?.nome).filter(Boolean))].sort((a, b) => a.localeCompare(b))
  return (
    <section>
      <h2>DUCAI Sala</h2>
      <p className="dica">Para usar durante a aula, no projetor, na TV, no computador ou no celular.</p>
      <h3>Ferramentas de aula</h3>
      <div className="sl-ferramentas">
        <Link to="/sala/turma"><span>🎡</span><b>Roleta da turma</b><small>Sortear um aluno sem repetir</small></Link>
        <Link to="/sala/turma?ver=equipes"><span>🏆</span><b>Equipes e placar</b><small>Formar grupos e marcar pontos</small></Link>
        <Link to="/sala/ferramentas"><span>⏱</span><b>Relógio e semáforo</b><small>Também cronômetro, temporizador e quadro</small></Link>
      </div>
      <h3>Jogos rápidos</h3>
      <div className="sl-ferramentas">
        <Link to="/sala/atividade/nova"><span>➕</span><b>Nova atividade</b><small>Uma lista serve para os quatro jogos</small></Link>
        <a href="#minhas-atividades"><span>📂</span><b>Minhas atividades</b><small>Jogar o que você criou</small></a>
        <a href="#modelos-prontos"><span>📚</span><b>Modelos prontos</b><small>Quiz, forca, cruzadinha e roleta</small></a>
      </div>
      <h3>Atividades por disciplina</h3>
      <div className="sl-ferramentas">
        <Link to="/sala/cidade"><span>🏙️</span><b>Cidade Cidadã</b><small>Jogo 3D de cidadania para a turma</small></Link>
        <Link to="/sala/feira"><span>🎪</span><b>Feira da Cidade</b><small>Missões de Matemática</small></Link>
        <Link to="/sala/jornal"><span>🗞️</span><b>Redação do Jornal</b><small>Pautas de Língua Portuguesa</small></Link>
        <Link to="/sala/maquina"><span>⏳</span><b>Máquina do Tempo</b><small>Viagens de História</small></Link>
        <Link to="/sala/laboratorio"><span>🔬</span><b>Laboratório de Ciências</b><small>Experiências de Ciências</small></Link>
        <Link to="/sala/museu"><span>🏛️</span><b>Museu Virtual</b><small>Arte em 3D: entre nos quadros</small></Link>
        <Link to="/sala/tipos"><span>🎨</span><b>Tipos de Arte</b><small>Linguagens, estilos e movimentos</small></Link>
        <Link to="/sala/brasil"><span>🇧🇷</span><b>Museu Brasileiro</b><small>6 galerias de artistas do país</small></Link>
        <Link to="/sala/passeio"><span>📜</span><b>Passeio Capixaba</b><small>Ande pelo mapa de Guarapari e Anchieta</small></Link>
        <Link to="/sala/roteiro"><span>🗺️</span><b>Roteiro Cultural do ES</b><small>Patrimônios e pontos culturais</small></Link>
        <Link to="/sala/expedicao"><span>🧭</span><b>DUCAI Expedição</b><small>Mapas e missões de Geografia</small></Link>
      </div>
      {msg && <p className="aviso" role="status">{msg}</p>}
      {lista && <PrepararOffline atividades={lista.filter((a) => !a.modelo)} turmas={turmas} />}
      <h3 id="minhas-atividades">Minhas atividades</h3>
      {!lista ? <p>Carregando...</p> : minhas.length ? <ul className="sl-cartoes">{minhas.map(cartao)}</ul> : <p className="dica">Você ainda não criou atividades. Crie uma ou use uma cópia de um modelo pronto.</p>}
      {modelos.length > 0 && <><div className="linha sl-entre"><h3 id="modelos-prontos">Modelos prontos</h3><label className="campo-rotulo">Disciplina<select value={comp} onChange={(e) => setComp(e.target.value)}><option value="">Todas</option>{comps.map((c) => <option key={c}>{c}</option>)}</select></label></div>
        <ul className="sl-cartoes">{modelos.filter((a) => !comp || a.componentes?.nome === comp).sort((a, b) => a.titulo.localeCompare(b.titulo)).map(cartao)}</ul></>}
    </section>
  )
}
const contar = (n, um, varios = um + 's') => n > 0 && `${n} ${n === 1 ? um : varios}`
