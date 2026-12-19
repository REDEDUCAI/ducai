import { MARCA_HTML, MarcaDucai } from '../lib/marca'
import { useEffect, useState } from 'react'
import QRCode from 'qrcode'
import { supabase } from '../lib/supabase'

// Ranking público das TURMAS Nota 10 (sem dados de alunos), aberto pelo QR Code afixado na escola
export default function Ranking() {
  const id = location.pathname.split('/')[2]
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  const ler = () => supabase.rpc('ranking_publico', { p_escola: id }).then(({ data, error }) => error ? setErro(error.message) : setD(data))
  useEffect(() => { ler(); const t = setInterval(ler, 120000); return () => clearInterval(t) }, [])
  if (erro) return <p className="centro aviso">{erro}</p>
  if (!d) return <p className="centro">Carregando...</p>
  const com = d.turmas.filter((t) => t.nota !== null), sem = d.turmas.filter((t) => t.nota === null)
  const medalha = ['🥇', '🥈', '🥉']
  return (
    <main className="ranking-publico">
      <img src="/logo-horizontal.jpg" alt="DUCAI" style={{ maxWidth: 220 }} />
      <h1>🏆 Ranking das turmas Nota 10</h1>
      <p>{d.escola} · {d.trimestre}º trimestre de {d.ano}</p>
      {!com.length && <p className="dica">O ranking aparece assim que as primeiras provas do trimestre forem corrigidas.</p>}
      <ol>{com.map((t, i) => <li key={t.turma} className={i < 3 ? 'podio' : ''}><span>{medalha[i] || `${i + 1}º`}</span><b>{t.turma}</b><strong>{Number(t.nota).toFixed(1)}</strong></li>)}</ol>
      {sem.length > 0 && <p className="dica">Ainda sem nota: {sem.map((t) => t.turma).join(', ')}</p>}
      <p className="dica">Nota da turma: 60% aprendizagem e 40% comportamento. Cada turma pode subir: estudem juntos e cuidem uns dos outros!</p>
      <MarcaDucai />
    </main>
  )
}

// Cartão com o QR Code (tela Nota 10, para imprimir e afixar)
export function QrRanking({ escola }) {
  const url = `${location.origin}/ranking/${escola}`
  const [img, setImg] = useState('')
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: 360 }).then(setImg) }, [url])
  return (
    <div className="cartao qr-ranking">
      <b>📱 QR Code do ranking das turmas</b>
      <p className="dica">Imprima e afixe nas salas e no pátio: os alunos acompanham o ranking das turmas (sem nomes de alunos).</p>
      {img && <img src={img} alt="QR Code do ranking" />}
      <p><a href={url} target="_blank" rel="noreferrer">{url}</a></p>
      <button className="nao-imprimir" onClick={() => { const w = window.open(''); w.document.write(`<div style="text-align:center;font-family:sans-serif;padding-top:40px"><h1>🏆 Ranking das turmas Nota 10</h1><p style="font-size:20px">Aponte a câmera do celular</p><img src="${img}" style="width:420px"/><p>${url}</p>${MARCA_HTML}</div>`); w.document.close(); w.print() }}>Imprimir cartaz</button>
    </div>
  )
}
