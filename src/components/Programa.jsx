import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { reais } from '../lib/precos'
import UfCidade from './UfCidade'

// Programas CoCriador, Tester e Fundador na conta da pessoa: ativar o Passe, ver o selo e os Passes do Tester
const dia = (d) => new Date(d).toLocaleDateString('pt-BR')
const linkDe = (c) => `${location.origin}/entrar?cadastro&passe=${c}`
export const CONDICOES = {
  cocriador: 'Premium grátis por 24 meses e selo permanente. Depois, Premium por R$ 14,85 por mês, enquanto a assinatura não for interrompida, e prioridade nas novidades. A escola piloto não participa.',
  tester: 'Básico grátis por 30 dias e Passes de Fundador para convidar colegas. Cumprindo a meta de ativações no prazo, mais 12 meses de Básico grátis. Premium por R$ 14,85 por mês, se quiser mudar, enquanto a assinatura não for interrompida.',
  fundador: 'Básico grátis por 30 dias. Depois, Básico por R$ 9,80 por mês durante 24 meses pagos (a seguir, o preço normal) e Premium por R$ 19,70, enquanto a assinatura não for interrompida (retorno em até 90 dias).',
}

const LEGENDAS = {
  cocriador: 'Esse usuário é CoCriador da DUCAI pois integra a Turma Fundadora, o grupo de até 50 participantes convidados a construir a plataforma desde o começo.',
  tester: 'Esse usuário é Tester da DUCAI pois está entre os até 500 participantes convidados a testar a plataforma e a apresentá-la aos colegas.',
  fundador: 'Esse usuário é Fundador da DUCAI pois está entre os primeiros 7.500 a entrar na plataforma por convite.',
}

// Topo do perfil: foto (fora daqui), nome, selo e legenda
export function SeloPerfil({ nome }) {
  const [p, setP] = useState(null)
  useEffect(() => { supabase.rpc('meu_programa').then(({ data }) => setP(data || null)) }, [])
  return (
    <>
      <h3>{nome}</h3>
      {p && <>
        <img className="selo-programa" src={`/selos/${p.programa}.webp`} alt={`Selo ${p.nome} DUCAI`} width="160" height="160" />
        <p>{LEGENDAS[p.programa]}</p>
      </>}
    </>
  )
}

export default function Programa({ aoAtivar }) {
  const [p, setP] = useState(undefined)
  const [codigo, setCodigo] = useState(localStorage.getItem('ducai-passe') || '')
  const [oferta, setOferta] = useState(null)
  const [msg, setMsg] = useState('')
  const carregar = () => supabase.rpc('meu_programa').then(({ data, error }) => { if (!error) setP(data) })
  useEffect(() => { carregar() }, [])
  async function ver(e) {
    e.preventDefault(); setMsg(''); setOferta(null)
    const { data } = await supabase.rpc('ver_passe', { p_codigo: codigo })
    if (data?.codigo) setOferta(data)
    else setMsg('Passe inválido, já utilizado ou de um programa fechado.')
  }
  async function ativar() {
    const { error } = await supabase.rpc('ativar_passe', { p_codigo: codigo })
    if (error) return setMsg(error.message)
    localStorage.removeItem('ducai-passe'); setOferta(null); await carregar(); aoAtivar?.()
  }
  async function trocar(c) {
    if (!window.confirm('Trocar este Passe? O link atual deixa de valer.')) return
    const { error } = await supabase.rpc('revogar_passe', { p_codigo: c })
    setMsg(error ? error.message : 'Passe trocado.'); carregar()
  }
  if (p === undefined) return null
  return (
    <div className="cartao">
      <h3>{p ? `Selo ${p.nome}` : 'Tenho um Passe'}</h3>
      {!p && <form className="linha" onSubmit={ver}>
        <label className="campo">Código do Passe<input value={codigo} onChange={(e) => { setCodigo(e.target.value); setOferta(null) }} required /></label>
        <button>Ver o que oferece</button>
      </form>}
      {oferta && <><p><b>{oferta.nome}.</b> {CONDICOES[oferta.codigo]}</p><button onClick={ativar}>Ativar o Passe</button></>}
      {p && <>
        <p><span className="selo ok">{p.nome}{p.programa === 'cocriador' ? ' · Turma Fundadora' : ''}</span> desde {dia(p.entrada)}</p>
        <p className="dica">{CONDICOES[p.programa]}</p>
      </>}
      {p?.programa === 'tester' && <>
        <p>{p.meta_em ? `Meta cumprida em ${dia(p.meta_em)}: você ganhou 12 meses de Básico.` : `Ativações: ${p.ativados} de ${p.meta}, até ${dia(p.prazo_ate)}.`}</p>
        <div className="rolagem"><table><thead><tr><th>Passe</th><th>Situação</th><th>Ações</th></tr></thead>
          <tbody>{p.passes.map((x) => <tr key={x.codigo}><td>{x.codigo}</td><td>{x.usado ? 'Ativado' : 'Disponível'}</td>
            <td>{!x.usado && <div className="abas"><button className="link" onClick={() => navigator.clipboard.writeText(linkDe(x.codigo)).then(() => setMsg('Link copiado.'))}>Copiar link</button><button className="link" onClick={() => trocar(x.codigo)}>Trocar</button></div>}</td></tr>)}</tbody></table></div>
      </>}
      {p?.programa === 'tester' && <Aparecer />}
      {msg && <p className="aviso" role="status">{msg}</p>}
    </div>
  )
}

// Tester: aparecer (ou não) na busca de convites da sua cidade, com o contato que ele escolher
function Aparecer() {
  const [c, setC] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => { supabase.rpc('meu_convite').then(({ data }) => setC({ uf: data?.uf || 'ES', cidade: data?.municipio || '', contato: data?.contato || '' })) }, [])
  if (!c) return null
  async function salvar(contato) {
    const { error } = await supabase.rpc('publicar_convite', { p_uf: c.uf, p_municipio: c.cidade, p_contato: contato })
    setMsg(error ? error.message : contato ? 'Pronto: você aparece na busca da sua cidade.' : 'Você não aparece mais na busca.')
    if (!error && !contato) setC({ ...c, contato: '' })
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); salvar(c.contato) }}>
      <h3>Aparecer na busca de convites</h3>
      <p className="dica">Opcional. O seu nome e o contato que você escrever ficam visíveis a quem procurar convite na sua cidade.</p>
      <div className="linha">
        <UfCidade uf={c.uf} cidade={c.cidade} onChange={(uf, cidade) => setC({ ...c, uf, cidade })} />
        <label className="campo">Contato (e-mail ou rede social)<input value={c.contato} maxLength={120} onChange={(e) => setC({ ...c, contato: e.target.value })} required /></label>
      </div>
      <div className="abas"><button disabled={!c.cidade}>Aparecer</button><button type="button" className="link" onClick={() => salvar('')}>Não aparecer</button></div>
      {msg && <p className="aviso" role="status">{msg}</p>}
    </form>
  )
}

// Inscrições de Tester feitas pelo site
function Inscricoes() {
  const [d, setD] = useState(null)
  const carregar = () => supabase.rpc('inscricoes_painel').then(({ data }) => setD(data || null))
  useEffect(() => { carregar() }, [])
  if (!d) return null
  const rpc = async (nome, args) => { await supabase.rpc(nome, args); carregar() }
  return (
    <div className="cartao">
      <h3>Inscrições de Tester pelo site <span className={'selo ' + (d.abertas ? 'ok' : '')}>{d.abertas ? 'Recebendo' : 'Encerradas'}</span></h3>
      <p><a href="/convite" target="_blank" rel="noreferrer">Ver a página pública</a></p>
      <button onClick={() => rpc('receber_inscricoes', { p_abertas: !d.abertas })}>{d.abertas ? 'Parar de receber' : 'Voltar a receber'}</button>
      {d.lista.length === 0 ? <p className="dica">Nenhuma inscrição ainda.</p> : <div className="rolagem"><table><thead><tr><th>Nome</th><th>E-mail</th><th>Cidade</th><th>Fila</th><th>Data</th><th>Ações</th></tr></thead>
        <tbody>{d.lista.map((i) => <tr key={i.id}><td>{i.nome}</td><td>{i.email}</td><td>{i.municipio}/{i.uf}</td><td>{i.espera ? 'Espera' : 'Na cota'}</td><td>{dia(i.aceite_em)}</td>
          <td><button className="link" onClick={() => window.confirm('Excluir esta inscrição?') && rpc('excluir_inscricao', { p_id: i.id })}>Excluir</button></td></tr>)}</tbody></table></div>}
    </div>
  )
}

// Retaguarda: vagas, abrir e fechar, gerar e revogar Passes, quem usou
export function ProgramasAdmin() {
  const [d, setD] = useState(null)
  const [msg, setMsg] = useState('')
  const [qtd, setQtd] = useState({})
  const carregar = () => supabase.rpc('programas_painel').then(({ data, error }) => { if (error) setMsg('Erro: ' + error.message); else setD(data) })
  useEffect(() => { carregar() }, [])
  async function rpc(nome, args, ok) {
    const { error } = await supabase.rpc(nome, args)
    setMsg(error ? 'Erro: ' + error.message : ok); carregar()
  }
  const mudar = (codigo, k, v) => setD({ ...d, programas: d.programas.map((x) => (x.codigo === codigo ? { ...x, [k]: v, mudou: true } : x)) })
  const salvar = (x, aberto = x.aberto) => rpc('salvar_programa', { p_codigo: x.codigo, p_aberto: aberto, p_vagas: x.vagas, p_meta: x.meta, p_passes: x.passes, p_prazo: x.prazo }, 'Salvo.')
  const campo = (x, k, rotulo) => <label className="campo">{rotulo}<input type="number" min={k === 'vagas' ? 0 : 1} value={x[k]} onChange={(e) => mudar(x.codigo, k, Number(e.target.value))} /></label>
  if (!d) return msg ? <p className="aviso">{msg}</p> : <p>Carregando...</p>
  return (
    <>
      <h3>Programas e Passes</h3>
      <Inscricoes />
      {msg && <p className="aviso" role="status">{msg}</p>}
      {d.programas.map((x) => <div key={x.codigo} className="cartao">
        <h3>{x.nome} <span className={'selo ' + (x.aberto ? 'ok' : '')}>{x.aberto ? 'Aberto' : 'Fechado'}</span></h3>
        <p>{x.ocupadas} de {x.vagas} vagas ocupadas.</p>
        <p className="dica">{CONDICOES[x.codigo]}</p>
        <div className="linha">{campo(x, 'vagas', 'Vagas')}{x.codigo === 'tester' && <>{campo(x, 'passes', 'Passes por Tester')}{campo(x, 'meta', 'Meta de ativações')}{campo(x, 'prazo', 'Prazo da meta (dias)')}</>}</div>
        <div className="tres-botoes">
          <button disabled={!x.mudou} onClick={() => salvar(x)}>Salvar</button>
          <button onClick={() => window.confirm(`${x.aberto ? 'Fechar' : 'Abrir'} o programa ${x.nome}?`) && salvar(x, !x.aberto)}>{x.aberto ? 'Fechar' : 'Abrir'}</button>
        </div>
        <div className="linha">
          <label className="campo">Quantos Passes<input type="number" min="1" max="100" value={qtd[x.codigo] || 1} onChange={(e) => setQtd({ ...qtd, [x.codigo]: Number(e.target.value) })} /></label>
          <button onClick={() => rpc('gerar_passes', { p_programa: x.codigo, p_quantos: qtd[x.codigo] || 1 }, 'Passes gerados.')}>Gerar Passes</button>
        </div>
      </div>)}
      {d.passes.length > 0 && <div className="rolagem"><table><thead><tr><th>Passe</th><th>Programa</th><th>Do Tester</th><th>Usado por</th><th>Ações</th></tr></thead>
        <tbody>{d.passes.map((s) => <tr key={s.codigo}><td>{s.codigo}</td><td>{d.programas.find((x) => x.codigo === s.programa)?.nome}</td><td>{s.tester || '—'}</td>
          <td>{s.usado_em ? `${s.usado_por || 'conta excluída'}, em ${dia(s.usado_em)}` : s.revogado_em ? 'Revogado' : '—'}</td>
          <td>{!s.usado_em && !s.revogado_em && <div className="abas"><button className="link" onClick={() => navigator.clipboard.writeText(linkDe(s.codigo)).then(() => setMsg('Link copiado.'))}>Copiar link</button><button className="link" onClick={() => window.confirm('Revogar este Passe?') && rpc('revogar_passe', { p_codigo: s.codigo }, 'Passe revogado.')}>Revogar</button></div>}</td></tr>)}</tbody></table></div>}
    </>
  )
}
