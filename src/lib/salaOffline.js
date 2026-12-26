// DUCAI Sala sem internet: pacote guardado só neste aparelho (IndexedDB) e envio dos placares quando a conexão volta.
// Guarda o mínimo: atividades escolhidas e, das turmas, só número e primeiro nome com inicial. Nunca senha, CPF ou e-mail.
import { supabase } from './supabase'
import { nomeCurto } from './sala'

const DIA = 86400000
export const PRAZO = { meu: 30, compartilhado: 1 } // dias
export const vencido = (p, agora = Date.now()) => !p || agora > p.expira
// O placar do aparelho sobe sozinho se o da internet não mudou desde a cópia; se os dois mudaram, o professor escolhe
export function decidirEnvio(local, online) {
  if (!online || JSON.stringify(online.equipes) === JSON.stringify(local.equipes)) return 'enviar'
  return local.base && Date.parse(online.atualizado_em) === Date.parse(local.base) ? 'enviar' : 'conflito'
}

const abrir = () => new Promise((ok, erro) => { const r = indexedDB.open('ducai-sala', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error) })
async function banco(modo, f) {
  const db = await abrir()
  return new Promise((ok, erro) => { const t = db.transaction('kv', modo), r = f(t.objectStore('kv')); t.oncomplete = () => { db.close(); ok(r.result) }; t.onerror = t.onabort = () => { db.close(); erro(t.error) } })
}
const ler = (k) => banco('readonly', (s) => s.get(k))
const gravar = (k, v) => banco('readwrite', (s) => s.put(v, k))

export const lerPacote = () => ler('pacote')
const chave = (turma) => 'placar:' + (turma || '')
export const lerPlacar = (turma) => ler(chave(turma))
async function placares() {
  const ks = await banco('readonly', (s) => s.getAllKeys())
  return Promise.all(ks.filter((k) => String(k).startsWith('placar:')).map(async (k) => ({ turma: k.slice(7), ...(await ler(k)) })))
}
export const pendentes = async () => (await placares()).filter((p) => p.pendente)

export async function apagarTudo() {
  await banco('readwrite', (s) => s.clear())
  await window.caches?.delete('ducai-sala')
}

// Placar no modo sem internet (mesma forma de uso do placar online)
export const armazemLocal = {
  ler: async (turma) => (await lerPlacar(turma))?.equipes || [],
  gravar: async (turma, equipes) => { const p = await lerPlacar(turma); await gravar(chave(turma), { equipes, base: p?.base || null, pendente: true }); return true },
}

// Guarda no aparelho as telas já baixadas: a Sala instalada abre sem internet, mesmo antes de preparar uma aula
export async function guardarTelas() {
  const html = await (await fetch('/', { cache: 'no-store' })).text()
  const daPagina = [...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css|png|jpg|webmanifest))[^"]*"/g)].map((m) => m[1])
  const usados = performance.getEntriesByType('resource').map((e) => new URL(e.name)).filter((u) => u.origin === location.origin && u.pathname.startsWith('/assets/')).map((u) => u.pathname)
  const c = await caches.open('ducai-sala')
  const telas = [...new Set(['/', '/sala.webmanifest', '/logo-horizontal.jpg', ...daPagina, ...usados])]
  await c.addAll(telas) // tudo ou nada: se falhar, o que estava guardado continua
  return { c, telas }
}

// Telas e imagens das questões escolhidas
async function guardarArquivos(imagens) {
  // Nada é apagado antes: se a internet cair no meio, a aula guardada continua abrindo
  const { c, telas } = await guardarTelas()
  const falhas = []
  for (const url of imagens) {
    try { if (!url.startsWith('/')) throw new Error(); const r = await fetch(url); if (!r.ok || (r.headers.get('content-type') || '').includes('text/html')) throw new Error(); await c.put(url, r) } catch { if (!(await c.match(url))) falhas.push(url) }
  }
  const manter = new Set([...telas, ...imagens].map((u) => new URL(u, location.origin).href))
  const limpar = async () => { for (const r of await c.keys()) if (!manter.has(r.url)) await c.delete(r) }
  return { falhas, limpar }
}

// Monta o pacote. Placar com mudança ainda não enviada é mantido como está.
export async function preparar({ dono, atividades, turmas, compartilhado }) {
  if (!window.indexedDB || !window.caches) throw new Error('Este navegador não permite guardar o conteúdo no aparelho.')
  const antigo = await lerPacote()
  if (antigo && antigo.dono !== dono) await apagarTudo()
  await import('../pages/SalaOffline') // baixa as telas antes de guardar
  const ids = [...new Set(atividades.flatMap((a) => a.questoes))]
  let questoes = []
  for (let i = 0; i < ids.length; i += 100) {
    const { data, error } = await supabase.from('questoes').select('*').in('id', ids.slice(i, i + 100))
    if (error) throw new Error('Não foi possível baixar as questões.')
    questoes = questoes.concat(data.filter((q) => q.formato !== 'aberta'))
  }
  const listas = []
  for (const t of turmas) {
    const { data, error } = await supabase.from('alunos').select('id,nome,numero').eq('turma_id', t.id).eq('ativo', true).order('numero')
    if (error) throw new Error('Não foi possível baixar a turma ' + t.nome + '.')
    listas.push({ id: t.id, nome: t.nome, alunos: data.map((a) => ({ id: a.id, numero: a.numero, nome: nomeCurto(a.nome) })) })
  }
  const { falhas, limpar } = await guardarArquivos([...new Set(questoes.map((q) => q.imagem).filter(Boolean))])
  const fora = questoes.filter((q) => falhas.includes(q.imagem)).map((q) => q.id)
  for (const turma of ['', ...turmas.map((t) => t.id)]) {
    if ((await lerPlacar(turma))?.pendente) continue
    const q = supabase.from('sala_placares').select('equipes,atualizado_em')
    const { data, error } = await (turma ? q.eq('turma_id', turma) : q.is('turma_id', null)).maybeSingle()
    if (error) throw new Error('Não foi possível baixar o placar.')
    await gravar(chave(turma), { equipes: data?.equipes || [], base: data?.atualizado_em || null, pendente: false })
  }
  const pacote = {
    dono, compartilhado, criado: Date.now(), expira: Date.now() + PRAZO[compartilhado ? 'compartilhado' : 'meu'] * DIA, turmas: listas,
    atividades: atividades.map((a) => ({ id: a.id, titulo: a.titulo, palavras: a.palavras, questoes: a.questoes.filter((x) => !fora.includes(x)) })),
    questoes: questoes.filter((q) => !fora.includes(q.id)),
  }
  await gravar('pacote', pacote)
  await limpar().catch(() => {}) // só agora sai o que não é mais usado
  navigator.storage?.persist?.()
  return { pacote, semImagem: fora.length }
}

// Envia os placares mudados sem internet. Só envia com a mesma pessoa conectada.
// escolha = 'aparelho' ou 'online' resolve um conflito da turma informada.
let emCurso = null
export const sincronizar = (turmaEscolha, escolha) => (emCurso ||= enviar(turmaEscolha, escolha).finally(() => { emCurso = null }))
async function enviar(turmaEscolha, escolha) {
  const lista = await pendentes()
  const r = { enviados: 0, conflitos: [], erro: '', faltam: lista.length }
  if (!lista.length) return r
  if (!navigator.onLine) return { ...r, erro: 'sem-internet' }
  const pacote = await lerPacote()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session || session.user.id !== pacote?.dono) return { ...r, erro: 'sem-login' }
  for (const p of lista) {
    const filtro = () => { const q = supabase.from('sala_placares').select('equipes,atualizado_em'); return (p.turma ? q.eq('turma_id', p.turma) : q.is('turma_id', null)).maybeSingle() }
    const { data: online, error } = await filtro()
    if (error) { r.erro = 'falha'; continue }
    const resolvido = p.turma === turmaEscolha ? escolha : null
    if (resolvido === 'online') { await gravar(chave(p.turma), { equipes: online?.equipes || [], base: online?.atualizado_em || null, pendente: false }); r.faltam--; continue }
    if (!resolvido && decidirEnvio(p, online) === 'conflito') { r.conflitos.push({ turma: p.turma, aparelho: p.equipes, online: online.equipes }); continue }
    const agora = new Date().toISOString()
    const { error: e2 } = await supabase.from('sala_placares').upsert({ turma_id: p.turma || null, equipes: p.equipes, atualizado_em: agora }, { onConflict: 'autor_id,turma_id' })
    if (e2) { r.erro = 'falha'; continue }
    // Se o placar mudou de novo durante o envio, continua pendente
    const atual = await lerPlacar(p.turma)
    await gravar(chave(p.turma), { equipes: atual.equipes, base: agora, pendente: JSON.stringify(atual.equipes) !== JSON.stringify(p.equipes) })
    r.enviados++; r.faltam--
  }
  return r
}

// Computador compartilhado: ao sair da conta, o conteúdo guardado é apagado
export async function aoSair() {
  try { if ((await lerPacote())?.compartilhado) await apagarTudo() } catch { /* nada guardado */ }
}
