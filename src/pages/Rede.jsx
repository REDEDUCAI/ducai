import { redePadrao } from '../lib/redes'
import { linhasDaRede } from '../lib/timbre'
import { useSessao } from '../lib/sessao'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import CalendarioRede from '../components/CalendarioRede'

const fmt = (d) => (d ? d.split('-').reverse().join('/') : '')
const ANOS = [2027, 2028]

// Configuração da rede: dados, logo da prefeitura e calendário letivo (trimestres)
export default function Rede() {
  const { perfil } = useSessao()
  const [redes, setRedes] = useState([])
  const [id, setId] = useState('')
  const [r, setR] = useState(null)
  const [ano, setAno] = useState(2027)
  const [tris, setTris] = useState([])
  const [msg, setMsg] = useState('')

  async function carregarRedes() {
    const { data } = await supabase.from('redes').select('*').order('nome')
    setRedes(data || []); if (!id && data?.length) setId(redePadrao(data, perfil).id)
    if (id) setR((data || []).find((x) => x.id === id))
  }
  useEffect(() => { carregarRedes() }, [])
  useEffect(() => { setR(redes.find((x) => x.id === id) || null) }, [id, redes])
  useEffect(() => {
    if (!id) return
    supabase.from('trimestres').select('*').eq('rede_id', id).eq('ano_letivo', ano).order('numero').then(({ data }) => {
      setTris([1, 2, 3].map((n) => data?.find((t) => t.numero === n) || { numero: n, inicio: '', fim: '' }))
    })
  }, [id, ano])

  async function salvarDados(e) {
    e.preventDefault()
    const { error } = await supabase.from('redes').update({ nome: r.nome, municipio: r.municipio, uf: r.uf, tipo: r.tipo || 'municipal' }).eq('id', r.id)
    setMsg(error ? 'Erro: ' + error.message : 'Dados da rede salvos.'); if (!error) carregarRedes()
  }
  async function excluirRede() {
    if (!window.confirm(`Excluir a rede ${r.nome}? Só é possível se ela não tiver escolas nem equipe.`)) return
    const { error } = await supabase.rpc('excluir_rede', { p_rede: r.id })
    if (error) return setMsg('Erro: ' + error.message)
    location.reload()
  }
  async function subirLogo(arquivo) {
    if (!arquivo?.type.startsWith('image/')) return setMsg('Escolha um arquivo de imagem (PNG ou JPG).')
    const img = await createImageBitmap(arquivo)
    const k = Math.min(1, 300 / Math.max(img.width, img.height))
    const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height)
    const { error } = await supabase.from('redes').update({ logo: c.toDataURL('image/jpeg', 0.9) }).eq('id', r.id)
    setMsg(error ? 'Erro: ' + error.message : 'Logo atualizada. Ela sai no topo dos documentos.'); if (!error) carregarRedes()
  }
  async function salvarCalendario() {
    const p = []
    tris.forEach((t, i) => {
      if (!t.inicio || !t.fim) p.push(`${t.numero}º trimestre: informe início e fim.`)
      else if (t.fim < t.inicio) p.push(`${t.numero}º trimestre: o fim vem antes do início.`)
      if (i > 0 && t.inicio && tris[i - 1].fim && t.inicio <= tris[i - 1].fim) p.push(`${t.numero}º trimestre deve começar depois do fim do ${t.numero - 1}º.`)
    })
    if (p.length) return setMsg(p.join(' '))
    const dias = Number(r.dias_encerramento)
    if (!(dias >= 0 && dias <= 60)) return setMsg('Prazo de encerramento: de 0 a 60 dias.')
    const d = await supabase.from('redes').update({ dias_encerramento: dias }).eq('id', id)
    if (d.error) return setMsg('Erro: ' + d.error.message)
    const { error } = await supabase.from('trimestres').upsert(tris.map((t) => ({ rede_id: id, ano_letivo: ano, numero: t.numero, inicio: t.inicio, fim: t.fim })), { onConflict: 'rede_id,ano_letivo,numero' })
    setMsg(error ? 'Erro: ' + error.message : `Calendário ${ano} salvo. Planos e abertura de trimestre já usam estas datas.`)
  }

  if (!r) return <p>Carregando...</p>
  const muda = (i, k, v) => setTris(tris.map((t, j) => (j === i ? { ...t, [k]: v } : t)))
  return (
    <section className="abertura">
      <div className="topo-pagina">
        <div className="linha entre">
          <h2>Configuração da rede</h2>
          <div className="linha">
            {redes.length > 1 && <select value={id} onChange={(e) => setId(e.target.value)}>{redes.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>}
            <a className="botao" href="/ativacao">+ Nova rede</a>
            {r && <button type="button" className="link" onClick={excluirRede}>Excluir esta rede</button>}
          </div>
        </div>
      </div>

      <form className="bloco b-azul" onSubmit={salvarDados}>
        <h3>🏛️ Dados da rede</h3>
        <div className="tres">
          <label className="campo">Nome da rede<input value={r.nome || ''} onChange={(e) => setR({ ...r, nome: e.target.value })} required /></label>
          <label className="campo">Município<input value={r.municipio || ''} onChange={(e) => setR({ ...r, municipio: e.target.value })} required /></label>
          <label className="campo">Tipo de rede
            <select value={r.tipo || 'municipal'} onChange={(e) => setR({ ...r, tipo: e.target.value })}>
              <option value="municipal">Municipal</option><option value="estadual">Estadual</option><option value="privada">Privada</option><option value="outra">Outra</option>
            </select>
          </label>
          <label className="campo">UF<input value={r.uf || ''} maxLength={2} onChange={(e) => setR({ ...r, uf: e.target.value.toUpperCase() })} /></label>
        </div>
        <p className="dica">Nos documentos sai: {[...linhasDaRede(r), 'nome da escola'].join(' · ')}.</p>
        <button>Salvar dados</button>
      </form>

      <div className="bloco b-verde">
        <h3>🖼️ {!r.tipo || r.tipo === 'municipal' ? 'Logo da prefeitura' : 'Logo da rede'}</h3>
        <div className="logo-rede">
          {r.logo ? <img src={r.logo} alt={'Logo ' + r.nome} height="80" /> : <span className="dica">Sem logo</span>}
          <label className="botao-arquivo">{r.logo ? 'Trocar logo' : 'Enviar logo'}<input type="file" accept="image/*" hidden onChange={(e) => subirLogo(e.target.files[0])} /></label>
        </div>
      </div>

      <div className="bloco b-laranja">
        <h3>📅 Calendário letivo: trimestres</h3>
        <div className="linha">
          <label className="campo curto">Ano letivo
            <select value={ano} onChange={(e) => setAno(Number(e.target.value))}>{ANOS.map((a) => <option key={a}>{a}</option>)}</select>
          </label>
        </div>
        <table className="em-cartoes">
          <thead><tr><th>Trimestre</th><th>Início</th><th>Fim</th></tr></thead>
          <tbody>{tris.map((t, i) => (
            <tr key={t.numero}><td><b>{t.numero}º trimestre</b></td>
              <td><input type="date" value={t.inicio || ''} onChange={(e) => muda(i, 'inicio', e.target.value)} /></td>
              <td><input type="date" value={t.fim || ''} onChange={(e) => muda(i, 'fim', e.target.value)} /></td></tr>
          ))}</tbody>
        </table>
        <label className="campo curto">Prazo de encerramento (dias depois do fim)
          <input type="number" min="0" max="60" value={r?.dias_encerramento ?? 7} onChange={(e) => setR({ ...r, dias_encerramento: e.target.value })} />
        </label>
        <p className="dica">Depois do fim de cada trimestre, ele fica "em encerramento" por esse prazo (conselho de classe, recuperação e ajustes; só o pedagogo edita). Em seguida, fecha: os planos ficam só para consulta e impressão.</p>
        <p className="dica">Copie as datas do Calendário Escolar oficial da Secretaria. Quando sair uma versão ajustada, é só alterar aqui.</p>
        <button onClick={salvarCalendario}>Salvar calendário {ano}</button>
        {tris.every((t) => t.inicio) && <p className="dica">Resumo: {tris.map((t) => `${t.numero}º: ${fmt(t.inicio)} a ${fmt(t.fim)}`).join(' · ')}</p>}
      </div>
      <CalendarioRede rede={id} ano={ano} />
      <RegimentoRede key={id} rede={r} salvo={carregarRedes} />
      {msg && <p className="aviso">{msg}</p>}
    </section>
  )
}

// Cada rede tem o seu regimento: o que ela registra, o texto que a secretaria lê e os limites do avanço
const REGISTROS = { avancado: 'Avanço', classificado: 'Classificação', reclassificado: 'Reclassificação', reposicionado: 'Reposicionamento', desistente: 'Desistência', abandono: 'Abandono' }
function RegimentoRede({ rede, salvo }) {
  const [m, setM] = useState(rede.movimento || {})
  const [msg, setMsg] = useState('')
  const mudar = (k, campo, v) => setM({ ...m, [k]: { ...m[k], [campo]: v } })
  async function salvar() {
    const { error } = await supabase.from('redes').update({ movimento: m }).eq('id', rede.id)
    setMsg(error ? 'Erro: ' + error.message : 'Regras salvas.'); if (!error) salvo()
  }
  return (
    <div className="cartao">
      <h3>📘 Regimento da rede: avanço, classificação e saída</h3>
      <p className="dica">Preencha conforme o regimento desta rede. Sem limite marcado, a DUCAI não impõe nenhum.</p>
      <div className="rolagem"><table>
        <thead><tr><th>Registro</th><th>Usa</th><th>Regra do regimento (com o artigo)</th></tr></thead>
        <tbody>{Object.entries(REGISTROS).map(([k, t]) => <tr key={k}><td>{t}</td>
          <td><input type="checkbox" checked={m[k]?.ativo !== false} onChange={(e) => mudar(k, 'ativo', e.target.checked)} aria-label={'Usa ' + t} /></td>
          <td><textarea rows={2} style={{ width: '100%', boxSizing: 'border-box' }} value={m[k]?.regra || ''} onChange={(e) => mudar(k, 'regra', e.target.value)} /></td></tr>)}</tbody>
      </table></div>
      <div className="linha">
        <label className="campo">Avanço permitido até<select value={m.avancado?.ate_trimestre || ''} onChange={(e) => mudar('avancado', 'ate_trimestre', Number(e.target.value) || null)}><option value="">sem limite</option>{[1, 2, 3].map((n) => <option key={n} value={n}>o fim do {n}º trimestre</option>)}</select></label>
        <label><input type="checkbox" checked={!!m.avancado?.um_por_ano} onChange={(e) => mudar('avancado', 'um_por_ano', e.target.checked)} /> Só um avanço por ano</label>
        <label><input type="checkbox" checked={!!m.reclassificado?.so_transferido} onChange={(e) => mudar('reclassificado', 'so_transferido', e.target.checked)} /> Reclassificação só para quem veio por transferência</label>
        <label className="campo">Atraso para reposicionar<select value={m.reposicionado?.atraso_minimo || ''} onChange={(e) => mudar('reposicionado', 'atraso_minimo', Number(e.target.value) || null)}><option value="">sem exigência</option>{[1, 2, 3].map((n) => <option key={n} value={n}>{n} ano{n > 1 ? 's' : ''} ou mais</option>)}</select></label>
        <button onClick={salvar}>Salvar regras</button>
        {msg && <span className={msg.startsWith('Erro') ? 'erro' : 'ok'}>{msg}</span>}
      </div>
    </div>
  )
}
