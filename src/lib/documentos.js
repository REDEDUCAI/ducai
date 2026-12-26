import { supabase } from './supabase'

export const PAPEIS = { ler: 'Só ler', comentar: 'Ler e comentar', editar: 'Editar' }
export const quando = (t) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const nomeArquivo = (t) => (t || 'Documento').replace(/[\\/:*?"<>|]/g, '-').slice(0, 120)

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

// As imagens ficam na área de arquivos (pasta privada); na tela, no PDF e no Word entram como antes
export async function enviarImagemDoc(documento, autor, dados) {
  const blob = await (await fetch(dados)).blob(), arquivo = `${autor}/${crypto.randomUUID()}`, pasta = supabase.storage.from('documentos')
  const up = await pasta.upload(arquivo, blob, { contentType: blob.type, cacheControl: '31536000' }) // nome único: o aparelho pode guardar por 1 ano
  if (up.error) throw up.error
  const r = await supabase.from('documento_imagens').insert({ documento_id: documento, arquivo }).select('id').single()
  if (r.error) { await pasta.remove([arquivo]); throw r.error }
  return r.data.id
}
const emTexto = (blob) => new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = () => ok(null); f.readAsDataURL(blob) })
export async function baixarImagemDoc(arquivo) {
  const { data } = await supabase.storage.from('documentos').download(arquivo)
  return data ? emTexto(data) : null
}
export async function carregarImagens(mapa) {
  const pares = await Promise.all(Object.entries(mapa || {}).map(async ([id, arquivo]) => [id, await baixarImagemDoc(arquivo)]))
  return Object.fromEntries(pares.filter(([, dados]) => dados))
}
// Apaga da área de arquivos o que nenhum documento usa mais
export async function limparImagens(tudo = false) {
  const { data } = await supabase.rpc('imagens_sobrando', { p_tudo: tudo })
  if (data?.length) await supabase.storage.from('documentos').remove(data)
}

// Rascunho de segurança neste navegador, só enquanto o texto não chegou ao banco (falta de internet, por exemplo)
const chave = (id) => 'ducai-doc-' + id
export const rascunho = {
  ler: (id) => { try { return JSON.parse(localStorage.getItem(chave(id))) } catch { return null } },
  guardar: (id, r) => { try { localStorage.setItem(chave(id), JSON.stringify(r)) } catch { /* sem espaço no navegador: segue sem rascunho */ } },
  apagar: (id) => localStorage.removeItem(chave(id)),
}

export const novoDocumento = (pasta) => supabase.from('documentos').insert({ pasta_id: pasta || null }).select('id').single()
