import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSessao } from '../../lib/sessao'
import { PRAZO, lerPacote, preparar, sincronizar } from '../../lib/salaOffline'

// Cartão da DUCAI Sala: escolher o que fica disponível sem internet neste aparelho
export default function PrepararOffline({ atividades, turmas }) {
  const { perfil } = useSessao()
  const [pacote, setPacote] = useState(null)
  const [fora, setFora] = useState([]) // o que o professor desmarcou
  const [tipo, setTipo] = useState('')
  const [indo, setIndo] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    lerPacote().then((p) => { if (p?.dono === perfil.id) { setPacote(p); setTipo(p.compartilhado ? 'compartilhado' : 'meu') } }).catch(() => {})
    sincronizar().catch(() => {})
  }, [])
  const marca = (id, nome) => <label key={id} className="caixa"><input type="checkbox" checked={!fora.includes(id)} onChange={() => setFora(fora.includes(id) ? fora.filter((x) => x !== id) : [...fora, id])} /> {nome}</label>
  async function baixar() {
    setIndo(true); setMsg('')
    try {
      const r = await preparar({ dono: perfil.id, compartilhado: tipo === 'compartilhado', atividades: atividades.filter((a) => !fora.includes(a.id)), turmas: (turmas || []).filter((t) => !fora.includes(t.id)) })
      setPacote(r.pacote)
      setMsg('✓ Tudo pronto para sua aula sem internet.' + (r.semImagem ? ` ${r.semImagem === 1 ? '1 questão ficou de fora porque a imagem não pôde ser baixada' : r.semImagem + ' questões ficaram de fora porque as imagens não puderam ser baixadas'}.` : ''))
    } catch (e) { setMsg('Não foi possível preparar: ' + (e.message || 'confira a internet') + '.') }
    setIndo(false)
  }
  return (
    <details className="cartao sl-offline">
      <summary><b>📴 Usar sem internet</b> <span className="dica">{pacote ? `Preparado em ${new Date(pacote.criado).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Prepare a aula enquanto há conexão'}</span></summary>
      <p className="dica">Marque o que vai usar. Das turmas, ficam guardados só o número e o primeiro nome com a inicial do sobrenome.</p>
      {atividades.length > 0 && <><h4>Atividades</h4><div className="linha">{atividades.map((a) => marca(a.id, a.titulo))}</div></>}
      {turmas?.length > 0 && <><h4>Turmas</h4><div className="linha">{turmas.map((t) => marca(t.id, t.nome))}</div></>}
      <h4>Este computador é:</h4>
      <div className="linha">
        {[['meu', `Meu computador (vale ${PRAZO.meu} dias)`], ['compartilhado', 'Compartilhado (vale 1 dia e apaga ao sair da conta)']].map(([k, t]) => <label key={k} className="caixa"><input type="radio" name="sl-aparelho" checked={tipo === k} onChange={() => setTipo(k)} /> {t}</label>)}
      </div>
      <div className="linha">
        <button className="verde" disabled={!tipo || indo || !turmas} onClick={baixar}>{indo ? 'Preparando…' : pacote ? 'Atualizar o que está guardado' : 'Disponibilizar sem internet'}</button>
        <Link className="botao" to="/sala-offline">⬇ Baixar e abrir a Sala sem internet</Link>
      </div>
      {msg && <p className="aviso" role="status">{msg}</p>}
    </details>
  )
}
