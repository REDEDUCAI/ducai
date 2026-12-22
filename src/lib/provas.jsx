import { useEffect, useState } from 'react'
import QRCode from 'qrcode'

// Tipos de avaliação do cabeçalho da rede (avaliacao = trimestral)
export const TIPOS = { diagnostica: 'Diagnóstica', avaliacao: 'Trimestral', paralela: 'Paralela', monitoramento: 'Monitoramento', final: 'Recuperação final', noa: 'NOA' }
export const LETRAS = 'ABCDE'
export const MAX_QUESTOES = 30
// Formatos de questão: na aberta, a "alternativa" é a marcação do professor (Certa, Parcial ou Errada)
export const FORMATOS = { objetiva: 'Múltipla escolha', vf: 'Verdadeiro ou falso', aberta: 'Aberta' }
export const ALTS_FIXAS = { vf: ['Verdadeiro', 'Falso'], aberta: ['Certa', 'Parcial', 'Errada'] }
export const letrasDe = (q) => (q?.formato === 'vf' ? 'VF' : q?.formato === 'aberta' ? 'CPE' : LETRAS.slice(0, q?.alternativas?.length || 4))
export const gabaritoDe = (q) => (q?.formato === 'aberta' ? 'aberta' : letrasDe(q)[q?.correta])
// Ordem das alternativas na prova do aluno: posição na tela ou no papel -> índice no banco (mesma regra da função mapa_alternativas)
export const mapaDe = (x, q) => { const m = x.alt_ordem?.[q?.id]; return m?.length === q?.alternativas?.length ? m : (q?.alternativas || []).map((_, j) => j) }
export const altsDe = (x, q) => mapaDe(x, q).map((j) => q.alternativas[j])
export const gabaritoAluno = (x, q) => (q?.formato === 'aberta' ? 'aberta' : letrasDe(q)[mapaDe(x, q).indexOf(q?.correta)])
export const tempoDe = (s) => (s == null ? '—' : s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Number(s).toLocaleString('pt-BR')} s`)
// Quanto vale cada questão e a nota do aluno (a nota gravada no banco; sem ela, proporcional aos acertos)
export const valeDe = (p, qid) => Math.round(Number(p.pesos?.[qid] ?? p.valor / p.questoes.length) * 100) / 100
export const notaDe = (p, x) => Number(x.nota ?? (p.valor * x.acertos) / p.questoes.length)
export const num = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export const pontosDe = (q, r) => (r == null ? 0 : r === q.correta ? 1 : q.formato === 'aberta' && r === 1 ? 0.5 : 0)
export const pct = (a, t) => (t ? Math.round((100 * a) / t) : 0)
export const corPct = (p) => (p >= 70 ? 'ok' : p >= 60 ? 'medio' : 'alerta')

// Cartão-resposta (medidas em mm). A câmera acha o QR, depois os 4 quadrados pretos dos cantos e lê as bolinhas.
export const CARTAO = { w: 186, h: 83, mk: 6, qr: { x: 10, y: 10, s: 28 } }
export const MARCAS = [[3, 3], [183, 3], [183, 80], [3, 80]]
export const bolinha = (i, j) => [46 + 44 * Math.floor(i / 10) + 10 + 7 * j, 10 + 7 * (i % 10)]

export function useQr(texto) {
  const [url, setUrl] = useState('')
  useEffect(() => { QRCode.toDataURL(texto, { margin: 0, errorCorrectionLevel: 'M', width: 240 }).then(setUrl) }, [texto])
  return url
}

// itens: letras de cada questão, na ordem da prova do aluno (ex.: 'ABCD', 'VF' ou 'CPE')
export function CartaoResposta({ codigo, itens }) {
  const qr = useQr('DUCAI-' + codigo)
  const { w, h, mk } = CARTAO
  return (
    <svg className="cartao-resp" viewBox={`0 0 ${w} ${h}`} width={w + 'mm'} height={h + 'mm'}>
      <rect x="0" y="0" width={w} height={h} fill="#fff" />
      {MARCAS.map(([x, y], k) => <rect key={k} x={x - mk / 2} y={y - mk / 2} width={mk} height={mk} fill="#000" />)}
      {qr && <image href={qr} x={CARTAO.qr.x} y={CARTAO.qr.y} width={CARTAO.qr.s} height={CARTAO.qr.s} />}
      <text x="24" y="44" fontSize="3.2" textAnchor="middle" fontFamily="monospace">{codigo}</text>
      <text x="24" y="52" fontSize="2.6" textAnchor="middle">Pinte toda a bolinha</text>
      <text x="24" y="56" fontSize="2.6" textAnchor="middle">com caneta preta.</text>
      <text x="24" y="60" fontSize="2.6" textAnchor="middle">Não rasure o cartão.</text>
      {itens.map((letras, i) => {
        const n = letras.length
        const [x0, y] = bolinha(i, 0)
        return (
          <g key={i}>
            <text x={x0 - 4.5} y={y + 1.2} fontSize="3.2" textAnchor="end" fontWeight="bold">{i + 1}</text>
            {Array.from({ length: n }, (_, j) => { const [x] = bolinha(i, j); return (
              <g key={j}><circle cx={x} cy={y} r="2.5" fill="none" stroke="#000" strokeWidth="0.3" /><text x={x} y={y + 1} fontSize="2.6" textAnchor="middle" fill="#888">{letras[j]}</text></g>) })}
            {letras === 'CPE' && <text x={bolinha(i, 3)[0] - 3} y={y + 0.8} fontSize="2.2" fill="#444">professor(a)</text>}
          </g>)
      })}
    </svg>
  )
}

// Homografia de 4 pontos (DLT): leva coordenadas do cartão (mm) para pixels da imagem
export function homografia(de, para) {
  const A = []; const b = []
  for (let k = 0; k < 4; k++) {
    const [x, y] = de[k]; const [u, v] = para[k]
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u)
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v)
  }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r
    ;[A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]]
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c] }
  }
  const h = b.map((v, i) => v / A[i][i])
  return ([x, y]) => { const d = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / d, (h[3] * x + h[4] * y + h[5]) / d] }
}

// Lê o cartão numa imagem (ImageData). Retorna { codigo, respostas, duvidas } ou null.
export function lerCartao(img, jsQR, nalts) {
  const { width: W, height: H, data } = img
  const qr = jsQR(data, W, H, { inversionAttempts: 'dontInvert' })
  if (!qr || !qr.data.startsWith('DUCAI-')) return null
  const codigo = qr.data.slice(6)
  const L = qr.location; const { x, y, s } = CARTAO.qr
  const h0 = homografia([[x, y], [x + s, y], [x + s, y + s], [x, y + s]], [L.topLeftCorner, L.topRightCorner, L.bottomRightCorner, L.bottomLeftCorner].map((p) => [p.x, p.y]))
  const cinza = (px, py) => { const i = (Math.round(py) * W + Math.round(px)) * 4; return px < 0 || py < 0 || px >= W || py >= H ? 255 : (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) }
  const escala = Math.hypot(L.topRightCorner.x - L.topLeftCorner.x, L.topRightCorner.y - L.topLeftCorner.y) / s
  const r = 15 * escala
  const alvo = 36 * escala * escala
  let preto = 0
  const achados = []
  for (const m of MARCAS) {
    // Procura, perto do ponto previsto, a mancha escura quadrada com o tamanho do marcador (6 mm)
    const [cx, cy] = h0(m)
    const x0 = Math.max(0, Math.round(cx - r)), y0 = Math.max(0, Math.round(cy - r)), x1 = Math.min(W - 1, Math.round(cx + r)), y1 = Math.min(H - 1, Math.round(cy + r))
    const lw = x1 - x0 + 1, lh = y1 - y0 + 1
    if (lw < 4 || lh < 4) return { codigo, erro: 'Enquadre o cartão inteiro, com os 4 quadrados pretos.' }
    const g = new Float32Array(lw * lh); let min = 255, max = 0
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) { const v = cinza(x0 + x, y0 + y); g[y * lw + x] = v; if (v < min) min = v; if (v > max) max = v }
    if (max - min < 40) return { codigo, erro: 'Pouco contraste. Melhore a luz sobre o cartão.' }
    const lim = (min + max) / 2; const marca = new Int32Array(lw * lh); let melhor = null
    for (let k = 0; k < g.length; k++) {
      if (g[k] >= lim || marca[k]) continue
      const pilha = [k]; marca[k] = 1; let n = 0, sx = 0, sy = 0, sg = 0, ax = lw, bx = 0, ay = lh, by = 0
      while (pilha.length) {
        const t = pilha.pop(); const x = t % lw, y = (t - x) / lw; n++; sx += x; sy += y; sg += g[t]
        if (x < ax) ax = x; if (x > bx) bx = x; if (y < ay) ay = y; if (y > by) by = y
        for (const v of [t - 1, t + 1, t - lw, t + lw]) if (v >= 0 && v < g.length && !marca[v] && g[v] < lim && Math.abs((v % lw) - x) <= 1) { marca[v] = 1; pilha.push(v) }
      }
      const bw = bx - ax + 1, bh = by - ay + 1, cheio = n / (bw * bh), razao = Math.min(bw, bh) / Math.max(bw, bh)
      if (n > alvo * 0.4 && n < alvo * 2.5 && cheio > 0.7 && razao > 0.6) {
        const nota = Math.abs(Math.log(n / alvo)) + Math.hypot(x0 + sx / n - cx, y0 + sy / n - cy) / r
        if (!melhor || nota < melhor.nota) melhor = { nota, p: [x0 + sx / n, y0 + sy / n], g: sg / n }
      }
    }
    if (!melhor) return { codigo, erro: 'Não achei os quadrados pretos dos cantos. Enquadre o cartão inteiro.' }
    achados.push(melhor.p); preto += melhor.g
  }
  preto /= 4
  const h1 = homografia(MARCAS, achados)
  const media = (cx, cy, raio) => { let t = 0, n = 0; for (let dy = -raio; dy <= raio; dy += 0.5) for (let dx = -raio; dx <= raio; dx += 0.5) if (dx * dx + dy * dy <= raio * raio) { const [u, v] = h1([cx + dx, cy + dy]); t += cinza(u, v); n++ } return t / n }
  const respostas = []; const duvidas = []
  nalts.forEach((na, i) => {
    const [xa, yy] = bolinha(i, 0)
    const branco = Math.max(media(xa - 3.5, yy, 0.8), media(bolinha(i, na - 1)[0] + 3.5, yy, 0.8), preto + 60)
    const f = Array.from({ length: na }, (_, j) => (branco - media(bolinha(i, j)[0], yy, 1.6)) / (branco - preto))
    const ord = f.map((v, j) => [v, j]).sort((a, b) => b[0] - a[0])
    if (ord[0][0] > 0.4 && ord[1][0] < 0.3) respostas.push(ord[0][1])
    else { respostas.push(null); if (ord[0][0] > 0.4) duvidas.push(i) }
  })
  return { codigo, respostas, duvidas }
}

// Imagem externa da questão: se sair do ar, mostra aviso no lugar
export function ImgQuestao({ src, className, alt = '' }) {
  const [erro, setErro] = useState(false)
  if (erro) return <p className="img-indisponivel">Imagem indisponível (o site de origem não respondeu).</p>
  return <img className={className} src={src} alt={alt} referrerPolicy="no-referrer" onError={() => setErro(true)} />
}

// Alternativas na tela do professor (banco de questões e montagem da prova), com a correta em destaque
export function AltsQuestao({ q }) {
  if (q.formato === 'aberta') return <p className="dica">✍️ Questão aberta: o aluno escreve em {q.linhas || 5} linha(s) e você marca Certa, Parcial ou Errada.</p>
  if (q.formato === 'vf') return <p>Resposta: <b className="q-certa">{q.alternativas[q.correta]}</b></p>
  return <ol type="A" className="q-alts">{q.alternativas.map((a, j) => <li key={j} className={j === q.correta ? 'q-certa' : ''}>{a}</li>)}</ol>
}
