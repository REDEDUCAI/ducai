import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { minhasEscolas, modoDe, podeAutonomo, rotuloVinculo, selecionarVinculo, trilhaEstadual } from '../lib/modo'
import EscolasDaRede from '../components/EscolasDaRede'
import AdicionarEscola from '../components/AdicionarEscola'

// TROCAR VÍNCULO: escolher com qual rede/escola trabalhar agora
export default function Vinculo() {
  const { perfil, recarregarPerfil } = useSessao()
  const ir = useNavigate()
  const [lista, setLista] = useState([])
  const [janela, setJanela] = useState(false)
  const [msg, setMsg] = useState('')
  const [sres, setSres] = useState([])
  const autonomo = modoDe(perfil) === 'autonomo'

  const carregar = () => minhasEscolas(perfil).then((l) => setLista(l.filter((e) => !e.vinculada)))
  useEffect(() => { carregar(); supabase.from('superintendencias').select('nome,municipios').then(({ data }) => setSres(data || [])) }, [])

  async function selecionar(modo, escola) {
    const { error } = await selecionarVinculo(modo, escola)
    if (error) return setMsg('Erro: ' + error.message)
    await recarregarPerfil()
    // Uso autônomo sem escola: fica nesta tela para adicionar a escola de trabalho
    if (modo === 'autonomo' && !escola && !lista.length) { setMsg('Conta Pessoal ativada. Agora adicione a escola onde você vai trabalhar.'); return setJanela(true) }
    localStorage.removeItem('ducai-ano')
    if (perfil.semed?.length) return location.assign('/areadetrabalho')
    ir('/areadetrabalho')
  }
  async function remover(e) {
    const { error } = await supabase.from('atuacoes').delete().eq('perfil_id', perfil.id).eq('escola_id', e.id)
    setMsg(error ? 'Erro: ' + error.message : `${e.nome} removida da sua lista.`); carregar()
  }
  const emUso = (modo, id) => (modo === 'rede' ? !autonomo && !perfil.nivelRede : autonomo && (perfil.escola_ativa_id || null) === (id || null))
  const cartao = (chave, titulo, sub, modo, id, extra) => (
    <div key={chave} className={'vinc-cartao' + (emUso(modo, id) ? ' em-uso' : '')}>
      <div><b>{titulo}</b><small>{sub}</small></div>
      {emUso(modo, id) ? <span className="vinc-uso">✓ Em uso</span> : <button className="verde" onClick={() => selecionar(modo, id)}>Selecionar</button>}
      {extra}
    </div>
  )
  return (
    <section>
      <div className="topo-pagina">
        <h2>Trocar vínculo</h2>
        <p className="dica">Escolha com qual rede ou escola você vai trabalhar agora. Turmas, planos e materiais ficam salvos na escola selecionada.</p>
      </div>
      {perfil.semed?.length > 0 && <EscolasDaRede perfil={perfil} />}
      {perfil.vinculo?.escola_id && perfil.vinculo.escolas?.modo !== 'avulsa' && <><h3>{perfil.semed?.length ? 'Minha escola' : 'Minha rede'}</h3>
        {cartao('rede', rotuloVinculo(perfil.vinculo.escolas), perfil.semed?.length ? 'Meu trabalho na escola em que sou lotado(a)' : 'Trabalho com acompanhamento do pedagogo', 'rede', perfil.vinculo.escola_id)}</>}
      {!podeAutonomo(perfil) && <p className="dica">Seu acesso é pela rede. A Conta Pessoal é só para professores.</p>}
      {podeAutonomo(perfil) && <>
      <h3>Conta Pessoal</h3>
      {cartao('autonomo', 'Todas as minhas escolas', 'Minhas turmas e escolas próprias, sem acompanhamento do pedagogo', 'autonomo', null)}
      {lista.map((e) => cartao(e.id, rotuloVinculo(e), [trilhaEstadual(e, sres), e.inep && `INEP ${e.inep}`].filter(Boolean).join(' · '), 'autonomo', e.id,
        <button className="link" onClick={() => remover(e)}>Remover</button>))}
      {!lista.length && <p className="dica">Você ainda não tem escolas na Conta Pessoal.</p>}
      <p><button onClick={() => setJanela(true)}>+ Adicionar escola</button></p>
      </>}
      {msg && <p className="aviso">{msg}</p>}
      {janela && <AdicionarEscola onFechar={() => setJanela(false)} onAdicionada={(id) => { setJanela(false); carregar(); if (autonomo) return selecionar('autonomo', id); setMsg('Escola adicionada. Clique em Selecionar para trabalhar nela.') }} />}
    </section>
  )
}
