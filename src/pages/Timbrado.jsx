import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useSessao } from '../lib/sessao'
import { TimbradoTopo, TimbradoRodape } from '../components/Timbrado'

// Timbrado da escola (pedido do usuário, 21/12/2026): a secretaria vê todos os campos e edita logo, endereço e contato.
// A logo da rede entra sozinha (cadastro da rede).
const reduzir = (arq) => new Promise((ok, erro) => {
  const img = new Image(), r = new FileReader()
  r.onload = () => { img.src = r.result }
  img.onload = () => {
    const k = Math.min(1, 320 / Math.max(img.width, img.height)), c = document.createElement('canvas')
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); ok(c.toDataURL('image/png'))
  }
  img.onerror = () => erro(new Error('Arquivo de imagem inválido.'))
  r.readAsDataURL(arq)
})

export default function Timbrado() {
  const { perfil } = useSessao()
  const [escolas, setEscolas] = useState([])
  const [id, setId] = useState('')
  const [f, setF] = useState(null)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    const ids = [...new Set([...(perfil.secretariaEscolas || []), perfil.ativa?.id, perfil.escola_id].filter(Boolean))]
    let q = supabase.from('escolas').select('id,nome,inep,logo,endereco,telefone,email_contato,redes(nome,municipio,logo)').order('nome')
    if (perfil.papel !== 'admin') q = q.in('id', ids)
    else if (perfil.ativa?.rede_id || perfil.escolas?.rede_id) q = q.eq('rede_id', perfil.ativa?.rede_id || perfil.escolas?.rede_id)
    q.then(({ data }) => { setEscolas(data || []); const ini = (data || []).find((e) => e.id === (perfil.ativa?.id || perfil.escola_id)) || data?.[0]; if (ini) escolher(ini) })
  }, [])
  const escolher = (e) => { setId(e.id); setF({ ...e, endereco: e.endereco || '', telefone: e.telefone || '', email_contato: e.email_contato || '' }); setMsg('') }
  const logo = async (ev) => { const a = ev.target.files?.[0]; if (!a) return; try { setF({ ...f, logo: await reduzir(a) }) } catch (e) { setMsg(e.message) } }
  const salvar = async () => {
    const { error } = await supabase.rpc('salvar_timbrado', { p_escola: id, p_logo: f.logo || '', p_endereco: f.endereco, p_telefone: f.telefone, p_email: f.email_contato })
    setMsg(error ? 'Erro: ' + error.message : '✓ Timbrado salvo. Ele já vale para todos os documentos impressos da escola.')
    if (!error) setEscolas(escolas.map((e) => (e.id === id ? { ...e, ...f } : e)))
  }
  if (!escolas.length) return <section><h2>Timbrado da escola</h2><p>Nenhuma escola disponível para o seu acesso.</p></section>
  if (!f) return null
  return (
    <section>
      <div className="topo-pagina">
        <h2>Timbrado da escola</h2>
        <p className="dica">O timbrado sai no topo e no rodapé de todos os documentos impressos (diário de classe, boletim, relatórios). A logo da rede entra automaticamente; aqui a secretaria coloca a logo da escola, o endereço e o contato.</p>
        {escolas.length > 1 && <label className="campo">Escola <select value={id} onChange={(e) => escolher(escolas.find((x) => x.id === e.target.value))}>{escolas.map((e) => <option key={e.id} value={e.id}>{e.nome}</option>)}</select></label>}
      </div>
      <div className="cartao">
        <div className="linha">
          <label className="campo">Rede <input value={f.redes?.nome || ''} disabled /></label>
          <label className="campo">Escola <input value={f.nome} disabled /></label>
          <label className="campo">INEP <input value={f.inep || ''} disabled /></label>
        </div>
        <div className="linha">
          <div className="campo">Logo da rede (automática)<div className="tb-vazio">{f.redes?.logo ? <img src={f.redes.logo} alt="" style={{ maxWidth: 66, maxHeight: 62 }} /> : 'sem logo'}</div></div>
          <div className="campo">Logo da escola<div className="tb-vazio">{f.logo ? <img src={f.logo} alt="" style={{ maxWidth: 66, maxHeight: 62 }} /> : 'sem logo'}</div>
            <input type="file" accept="image/png,image/jpeg,image/webp" onChange={logo} />
            {f.logo && <button className="link" onClick={() => setF({ ...f, logo: null })}>Remover logo</button>}</div>
        </div>
        <label className="campo">Endereço completo <input value={f.endereco} onChange={(e) => setF({ ...f, endereco: e.target.value })} placeholder="Rua, número, bairro, cidade - UF, CEP" /></label>
        <div className="linha">
          <label className="campo">Telefone <input value={f.telefone} onChange={(e) => setF({ ...f, telefone: e.target.value })} placeholder="(27) 0000-0000" /></label>
          <label className="campo">E-mail da escola <input type="email" value={f.email_contato} onChange={(e) => setF({ ...f, email_contato: e.target.value })} /></label>
          <button onClick={salvar}>Salvar timbrado</button>
        </div>
        {msg && <p className={msg.startsWith('Erro') ? 'erro' : 'ok'}>{msg}</p>}
      </div>
      <h3>Como fica no documento</h3>
      <div className="tb-prev pdf">
        <TimbradoTopo rede={f.redes} escola={f} />
        <p className="tb-meio">conteúdo do documento</p>
        <TimbradoRodape escola={f} />
      </div>
    </section>
  )
}
