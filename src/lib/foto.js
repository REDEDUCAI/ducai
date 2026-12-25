import { useEffect, useSyncExternalStore } from 'react'
import { supabase } from './supabase'

// Foto de perfil: pasta privada "fotos", um arquivo por conta (<id>/foto). Só a própria pessoa a lê.
const LADO = 256, LIMITE = 102400
let atual = { id: null, url: null }
const ouvintes = new Set()
const assinar = (f) => { ouvintes.add(f); return () => ouvintes.delete(f) }
function definir(id, blob) {
  if (atual.url) URL.revokeObjectURL(atual.url)
  atual = { id, url: blob ? URL.createObjectURL(blob) : null }
  ouvintes.forEach((f) => f())
}

export async function baixarFoto(id) {
  const lista = await supabase.storage.from('fotos').list(id) // sem foto, volta vazia (e sem erro)
  if (!lista.data?.some((a) => a.name === 'foto')) return null
  return (await supabase.storage.from('fotos').download(`${id}/foto`)).data
}

export function useFoto(id) {
  useEffect(() => {
    if (atual.id === id) return
    definir(id, null)
    if (id) baixarFoto(id).then((b) => { if (b && atual.id === id) definir(id, b) })
  }, [id])
  const foto = useSyncExternalStore(assinar, () => atual)
  return foto.id === id ? foto.url : null
}

// Recorta o centro em quadrado e reduz no próprio aparelho antes de enviar
async function reduzirFoto(arquivo) {
  const url = URL.createObjectURL(arquivo)
  try {
    const img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Este arquivo não é uma imagem que o navegador consiga abrir.')); i.src = url })
    const menor = Math.min(img.naturalWidth, img.naturalHeight), lado = Math.min(LADO, menor)
    const cv = document.createElement('canvas'); cv.width = cv.height = lado
    const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, lado, lado); g.imageSmoothingQuality = 'high'
    g.drawImage(img, (img.naturalWidth - menor) / 2, (img.naturalHeight - menor) / 2, menor, menor, 0, 0, lado, lado)
    const gerar = (tipo) => new Promise((ok) => cv.toBlob(ok, tipo, 0.8))
    let blob = await gerar('image/webp')
    if (blob?.type !== 'image/webp') blob = await gerar('image/jpeg') // navegadores sem WebP
    if (!blob || blob.size > LIMITE) throw new Error('A foto ficou grande demais. Escolha outra.')
    return blob
  } finally { URL.revokeObjectURL(url) }
}

export async function enviarFoto(id, arquivo) {
  const blob = await reduzirFoto(arquivo)
  const { error } = await supabase.storage.from('fotos').upload(`${id}/foto`, blob, { contentType: blob.type, upsert: true, cacheControl: '0' })
  if (error) throw error
  definir(id, blob)
}

export async function removerFoto(id) {
  const { error } = await supabase.storage.from('fotos').remove([`${id}/foto`])
  if (error) throw error
  definir(id, null)
}
