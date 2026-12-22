import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

// Recorte da imagem de uma questão, feito no navegador: corta de cada lado e salva uma cópia em WebP
// no armazenamento do Supabase. A imagem original fica guardada para poder ser restaurada.
export default function RecorteImagem({ questao, onFechar, onSalvo }) {
  const [c, setC] = useState({ cima: 0, baixo: 0, esq: 0, dir: 0 })
  const [img, setImg] = useState(null)
  const [msg, setMsg] = useState('')
  const [salvando, setSalvando] = useState(false)
  const caixa = useRef(null)
  const arrasto = useRef(null)

  useEffect(() => {
    const i = new Image()
    i.crossOrigin = 'anonymous'
    i.onload = () => setImg(i)
    i.onerror = () => setMsg('Não foi possível abrir esta imagem para edição (o site de origem não permite).')
    i.src = questao.imagem
  }, [questao.imagem])

  const lim = (v) => Math.max(0, Math.min(95, Math.round(v)))
  const muda = (k, v) => setC((x) => {
    const n = { ...x, [k]: lim(v) }
    if (n.cima + n.baixo > 95) n[k] = 95 - (k === 'cima' ? n.baixo : n.cima)
    if (n.esq + n.dir > 95) n[k] = 95 - (k === 'esq' ? n.dir : n.esq)
    return n
  })

  // Arrastar as bordas da área clara com o mouse ou o dedo
  const mover = (e) => {
    const lado = arrasto.current
    if (!lado || !caixa.current) return
    const r = caixa.current.getBoundingClientRect()
    const p = e.touches ? e.touches[0] : e
    const px = ((p.clientX - r.left) / r.width) * 100, py = ((p.clientY - r.top) / r.height) * 100
    if (lado === 'cima') muda('cima', py)
    if (lado === 'baixo') muda('baixo', 100 - py)
    if (lado === 'esq') muda('esq', px)
    if (lado === 'dir') muda('dir', 100 - px)
  }
  useEffect(() => {
    const solta = () => { arrasto.current = null }
    window.addEventListener('mousemove', mover); window.addEventListener('touchmove', mover, { passive: true })
    window.addEventListener('mouseup', solta); window.addEventListener('touchend', solta)
    return () => { window.removeEventListener('mousemove', mover); window.removeEventListener('touchmove', mover); window.removeEventListener('mouseup', solta); window.removeEventListener('touchend', solta) }
  }, [])

  async function salvar() {
    if (!img) return
    setSalvando(true); setMsg('')
    try {
      const sx = Math.round(img.naturalWidth * c.esq / 100), sy = Math.round(img.naturalHeight * c.cima / 100)
      const w = Math.round(img.naturalWidth * (100 - c.esq - c.dir) / 100), h = Math.round(img.naturalHeight * (100 - c.cima - c.baixo) / 100)
      const e = Math.min(1, 1400 / w) // largura máxima: economiza espaço sem perder a leitura
      const cv = document.createElement('canvas'); cv.width = Math.round(w * e); cv.height = Math.round(h * e)
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, sx, sy, w, h, 0, 0, cv.width, cv.height)
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/webp', 0.82))
      if (!blob) throw new Error('falha ao gerar a imagem')
      const caminho = `${questao.id}/${Date.now()}.webp`
      const up = await supabase.storage.from('questoes').upload(caminho, blob, { contentType: 'image/webp' })
      if (up.error) throw up.error
      const url = supabase.storage.from('questoes').getPublicUrl(caminho).data.publicUrl
      const r = await supabase.from('questoes').update({ imagem: url, imagem_original: questao.imagem_original || questao.imagem }).eq('id', questao.id).select('id')
      if (r.error || !r.data?.length) throw r.error || new Error('sem permissão para editar esta questão')
      onSalvo({ imagem: url, imagem_original: questao.imagem_original || questao.imagem })
    } catch (e) {
      setMsg('Não foi possível salvar: ' + (e.message || e) + (/tainted|insecure/i.test(String(e.message)) ? ' (o site de origem não permite editar esta imagem).' : ''))
    }
    setSalvando(false)
  }

  async function restaurar() {
    if (!confirm('Voltar para a imagem original desta questão?')) return
    const r = await supabase.from('questoes').update({ imagem: questao.imagem_original, imagem_original: null }).eq('id', questao.id).select('id')
    if (r.error || !r.data?.length) return setMsg('Não foi possível restaurar.')
    onSalvo({ imagem: questao.imagem_original, imagem_original: null })
  }

  const alca = (lado) => ({ onMouseDown: (e) => { e.preventDefault(); arrasto.current = lado }, onTouchStart: () => { arrasto.current = lado } })
  const SLIDERS = [['cima', 'Cortar em cima'], ['baixo', 'Cortar embaixo'], ['esq', 'Cortar à esquerda'], ['dir', 'Cortar à direita']]

  return (
    <div className="recorte-fundo" onClick={(e) => e.target === e.currentTarget && onFechar()}>
      <div className="recorte-janela">
        <h3>✂️ Recortar imagem da questão</h3>
        <p className="dica">Arraste as bordas tracejadas ou use os controles abaixo. A parte escura sai da imagem.</p>
        {img && <div className="recorte-area" ref={caixa}>
          <img src={img.src} alt="" draggable={false} />
          <div className="recorte-sombra" style={{ left: 0, right: 0, top: 0, height: c.cima + '%' }} />
          <div className="recorte-sombra" style={{ left: 0, right: 0, bottom: 0, height: c.baixo + '%' }} />
          <div className="recorte-sombra" style={{ left: 0, top: c.cima + '%', bottom: c.baixo + '%', width: c.esq + '%' }} />
          <div className="recorte-sombra" style={{ right: 0, top: c.cima + '%', bottom: c.baixo + '%', width: c.dir + '%' }} />
          <div className="recorte-quadro" style={{ top: c.cima + '%', bottom: c.baixo + '%', left: c.esq + '%', right: c.dir + '%' }}>
            <span className="alca h cima" {...alca('cima')} /><span className="alca h baixo" {...alca('baixo')} />
            <span className="alca v esq" {...alca('esq')} /><span className="alca v dir" {...alca('dir')} />
          </div>
        </div>}
        {!img && !msg && <p>Carregando a imagem...</p>}
        {img && <div className="recorte-controles">
          {SLIDERS.map(([k, t]) => <label key={k}>{t}: {c[k]}%<input type="range" min="0" max="95" value={c[k]} onChange={(e) => muda(k, Number(e.target.value))} /></label>)}
        </div>}
        {msg && <p className="aviso">{msg}</p>}
        <div className="linha">
          <button className="verde" disabled={!img || salvando || !(c.cima || c.baixo || c.esq || c.dir)} onClick={salvar}>{salvando ? 'Salvando...' : '💾 Salvar recorte'}</button>
          <button className="link" onClick={() => setC({ cima: 0, baixo: 0, esq: 0, dir: 0 })}>Desfazer</button>
          {questao.imagem_original && <button className="link" onClick={restaurar}>Restaurar a imagem original</button>}
          <button className="link" onClick={onFechar}>Fechar</button>
        </div>
      </div>
    </div>
  )
}
