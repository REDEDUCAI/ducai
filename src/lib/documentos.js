import { supabase } from './supabase'

export const PAPEIS = { ler: 'Só ler', comentar: 'Ler e comentar', editar: 'Editar' }
export const quando = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const nomeArquivo = (t) => (t || 'Documento').replace(/[\\/:*?"<>|]/g, '-').slice(0, 120)

// Código das imagens usadas no texto (o arquivo da imagem fica fora do texto)
export function idsImagens(no, lista = []) {
  if (no?.type === 'imagem' && no.attrs?.id) lista.push(no.attrs.id)
  no?.content?.forEach((x) => idsImagens(x, lista))
  return lista
}

// Diminui a imagem no próprio aparelho antes de enviar: no máximo 1.200 px e cerca de 200 KB
export async function reduzirImagem(arquivo) {
  const img = await createImageBitmap(arquivo).catch(() => null)
  if (!img) throw new Error('Este arquivo não é uma imagem que o navegador consiga abrir.')
  for (const [lado, q] of [[1200, 0.82], [1000, 0.7], [800, 0.6], [600, 0.5]]) {
    const f = Math.min(1, lado / Math.max(img.width, img.height))
    const c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(img.width * f)), height: Math.max(1, Math.round(img.height * f)) })
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height)
    const dados = c.toDataURL('image/jpeg', q)
    if (dados.length <= 270000) return dados
  }
  throw new Error('A imagem é grande demais.')
}

// Rascunho de segurança neste navegador, só enquanto o texto não chegou ao banco (falta de internet, por exemplo)
const chave = (id) => 'ducai-doc-' + id
export const rascunho = {
  ler: (id) => { try { return JSON.parse(localStorage.getItem(chave(id))) } catch { return null } },
  guardar: (id, r) => { try { localStorage.setItem(chave(id), JSON.stringify(r)) } catch { /* sem espaço no navegador: segue sem rascunho */ } },
  apagar: (id) => localStorage.removeItem(chave(id)),
}

export const novoDocumento = (pasta) => supabase.from('documentos').insert({ pasta_id: pasta || null }).select('id').single()
