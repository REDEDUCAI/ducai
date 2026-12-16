import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export default function Escolas() {
  const [lista, setLista] = useState([])
  const [redes, setRedes] = useState([])
  const [n, setN] = useState({ nome: '', inep: '', rede_id: '' })
  const [msg, setMsg] = useState('')

  async function carregar() {
    const [e, r] = await Promise.all([
      supabase.from('escolas').select('id,nome,inep,redes(nome)').order('nome'),
      supabase.from('redes').select('id,nome,municipio,logo').order('nome'),
    ])
    setLista(e.data || []); setRedes(r.data || [])
  }
  useEffect(() => { carregar() }, [])

  async function criar(ev) {
    ev.preventDefault()
    const { error } = await supabase.from('escolas').insert({ nome: n.nome, inep: n.inep || null, rede_id: n.rede_id || null })
    setMsg(error ? 'Erro: ' + error.message : 'Escola cadastrada.')
    if (!error) { setN({ nome: '', inep: '', rede_id: '' }); carregar() }
  }

  async function subirLogo(rede, arquivo) {
    if (!arquivo) return
    if (!arquivo.type.startsWith('image/')) return setMsg('Escolha um arquivo de imagem (PNG ou JPG).')
    const img = await createImageBitmap(arquivo)
    const k = Math.min(1, 300 / Math.max(img.width, img.height))
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height)
    const { error } = await supabase.from('redes').update({ logo: c.toDataURL('image/jpeg', 0.9) }).eq('id', rede.id)
    setMsg(error ? 'Erro: ' + error.message : 'Logo da rede atualizada. Ela sai no topo dos documentos.')
    if (!error) carregar()
  }

  return (
    <section>
      <h2>Redes de ensino</h2>
      <table>
        <thead><tr><th>Rede</th><th>Município</th><th>Logo da prefeitura (sai no topo dos documentos)</th></tr></thead>
        <tbody>{redes.map((r) => (
          <tr key={r.id}><td>{r.nome}</td><td>{r.municipio}</td>
            <td className="logo-rede">{r.logo ? <img src={r.logo} alt={'Logo ' + r.nome} height="60" /> : <span className="dica">Sem logo</span>}
              <label className="botao-arquivo">{r.logo ? 'Trocar logo' : 'Enviar logo'}<input type="file" accept="image/*" hidden onChange={(e) => subirLogo(r, e.target.files[0])} /></label></td></tr>
        ))}</tbody>
      </table>
      <h2>Escolas</h2>
      <form className="linha" onSubmit={criar}>
        <input placeholder="Nome da escola" value={n.nome} onChange={(e) => setN({ ...n, nome: e.target.value })} required />
        <input placeholder="Código INEP" value={n.inep} onChange={(e) => setN({ ...n, inep: e.target.value })} />
        <select value={n.rede_id} onChange={(e) => setN({ ...n, rede_id: e.target.value })}>
          <option value="">Rede</option>{redes.map((r) => <option key={r.id} value={r.id}>{r.nome}</option>)}
        </select>
        <button>Cadastrar escola</button>
      </form>
      <table>
        <thead><tr><th>Escola</th><th>INEP</th><th>Rede</th></tr></thead>
        <tbody>{lista.map((e) => <tr key={e.id}><td>{e.nome}</td><td>{e.inep}</td><td>{e.redes?.nome}</td></tr>)}</tbody>
      </table>
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}
