import { supabase } from './supabase'

// Reduz a imagem no próprio aparelho (até 1200 px, WebP) antes de enviar: economiza espaço do plano gratuito
export async function reduzirImagem(arquivo) {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Este arquivo não é uma imagem que o navegador consiga abrir.')); i.src = url })
    const e = Math.min(1, 1200 / Math.max(img.naturalWidth, img.naturalHeight))
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * e); cv.height = Math.round(img.naturalHeight * e)
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height)
    const gerar = (tipo) => new Promise((ok) => cv.toBlob(ok, tipo, 0.8))
    let blob = await gerar('image/webp')
    if (blob?.type !== 'image/webp') blob = await gerar('image/jpeg') // navegadores sem WebP
    if (!blob || blob.size > 2097152) throw new Error('A imagem ficou grande demais. Escolha outra.')
    return blob
  } finally { URL.revokeObjectURL(url) }
}

export async function enviarImagem(blob, autor) {
  const caminho = `prof/${autor}/${Date.now()}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`
  const { error } = await supabase.storage.from('questoes').upload(caminho, blob, { contentType: blob.type })
  if (error) throw error
  return supabase.storage.from('questoes').getPublicUrl(caminho).data.publicUrl
}

// "Minhas questões": as que o professor criou (as importadas de outras fontes têm fonte e não são compartilhadas)
export const minhaQuestao = (q, perfil) => q.autor_id === perfil.id && (q.compartilhada || !q.fonte)
