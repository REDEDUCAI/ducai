import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { entrarEscolaRede, modoDe, NIVEL_REDE, rotuloRede } from '../lib/modo'

const limpo = (t) => (t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

// Equipe da rede: escolher em qual escola trabalhar agora. O banco só abre os dados da escola escolhida (migration 0327).
export default function EscolasDaRede({ perfil }) {
  const [escolas, setEscolas] = useState(null)
  const [busca, setBusca] = useState('')
  const [msg, setMsg] = useState('')
  useEffect(() => {
    supabase.from('escolas').select('id,nome,inep,municipio,rede_id,redes(nome,municipio,tipo)').in('rede_id', perfil.semed.map((s) => s.rede_id)).eq('modo', 'institucional').eq('demo', false).order('nome')
      .then(({ data, error }) => { setEscolas(data || []); if (error) setMsg('Erro: ' + error.message) })
  }, [])
  async function entrar(id) {
    const { error } = await entrarEscolaRede(id)
    if (error) return setMsg('Erro: ' + error.message)
    localStorage.removeItem('ducai-ano') // o ano em consulta era o da escola anterior
    location.assign('/areadetrabalho')
  }
  const atual = perfil.nivelRede ? perfil.escola_id : null
  const nivel = (e) => NIVEL_REDE[perfil.semed.find((s) => s.rede_id === e.rede_id)?.nivel]
  const lista = (escolas || []).filter((e) => limpo(e.nome + ' ' + e.inep).includes(limpo(busca)))
  return (
    <>
      <h3>Escolas da minha rede</h3>
      <p className="dica">Entre em uma escola para usar as funções dela. Você vê uma escola por vez e troca quando quiser.</p>
      {(escolas || []).length > 6 && <label className="campo">Buscar escola<input type="search" value={busca} placeholder="Nome ou INEP" onChange={(e) => setBusca(e.target.value)} /></label>}
      {lista.map((e) => (
        <div key={e.id} className={'vinc-cartao' + (e.id === atual ? ' em-uso' : '')}>
          <div><b>{e.nome}</b><small>{[rotuloRede(e.redes), e.inep && `INEP ${e.inep}`, `Nível ${nivel(e)}`].filter(Boolean).join(' · ')}</small></div>
          {e.id === atual ? <><span className="vinc-uso">✓ Em uso</span><button className="link" onClick={() => entrar(null)}>Sair da escola</button></> : <button className="verde" onClick={() => entrar(e.id)}>Entrar</button>}
        </div>
      ))}
      {escolas && !lista.length && <p className="dica">{busca ? 'Nenhuma escola encontrada com esta busca.' : 'Nenhuma escola ativa na sua rede.'}</p>}
      {modoDe(perfil) === 'autonomo' && <p className="dica">Ao entrar em uma escola, você sai da Conta Pessoal. Para voltar, use Trocar vínculo.</p>}
      {msg && <p className="aviso">{msg}</p>}
    </>
  )
}
