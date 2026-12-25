// Pagamentos dos planos (pedido do usuário, 25/12): Pix pelo AbacatePay e cartão pelo Mercado Pago.
// Publicar SEM "Verify JWT" (os avisos dos dois serviços chegam sem login; o login é conferido aqui).
// Nenhum aviso é aceito pelo que diz: o pagamento é sempre consultado de novo, com a nossa chave.
// Segredos no Supabase: ABACATEPAY_KEY, MP_ACCESS_TOKEN, RESEND_API_KEY (avisos) e, só em teste, MP_PAGADOR_TESTE.
import { createClient } from 'npm:@supabase/supabase-js@2'

const URL_ = Deno.env.get('SUPABASE_URL')!
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const cors = { 'Access-Control-Allow-Origin': 'https://ducai.com.br', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const resp = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
const adm = createClient(URL_, SERVICE)
const NOME: Record<string, string> = { pago: 'Básico', premium: 'Premium' }
const MESES: Record<string, number> = { mes: 1, tri: 3, ano: 12 }

async function api(base: string, segredo: string, caminho: string, corpo?: unknown, metodo = corpo ? 'POST' : 'GET') {
  const chave = Deno.env.get(segredo)
  if (!chave) throw new Error('Pagamento ainda não configurado.')
  const r = await fetch(base + caminho, { method: metodo, headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined })
  const j = await r.json().catch(() => null)
  if (!r.ok || !j || j.success === false) { console.error(caminho, r.status, JSON.stringify(j)); throw Object.assign(new Error('O serviço de pagamento recusou o pedido.'), { status: r.status }) }
  return j
}
const abacate = (c: string, b?: unknown) => api('https://api.abacatepay.com/v2', 'ABACATEPAY_KEY', c, b)
const mp = (c: string, b?: unknown, m?: string) => api('https://api.mercadopago.com', 'MP_ACCESS_TOKEN', c, b, m)

// Assinaturas de cartão da pessoa, a mais nova primeiro. O cartão fica só no Mercado Pago.
// Por padrão, só as em vigor; para bloqueio e exclusão entram também as que ainda não foram concluídas (pending).
async function assinaturasCartao(perfil: string, situacoes = ['authorized', 'paused']) {
  const { data, error } = await adm.from('pagamentos').select('plano, periodo, id_externo').eq('perfil_id', perfil).eq('meio', 'cartao').not('id_externo', 'is', null)
    .order('criado_em', { ascending: false }).limit(200)
  if (error) throw new Error(error.message)
  const ativas = []
  let falhas = 0
  for (const p of data) {
    try {
      const a = await mp('/preapproval/' + encodeURIComponent(p.id_externo))
      if (situacoes.includes(a.status)) ativas.push({ ...p, a })
    } catch (e) {
      console.error(e)
      if ((e as { status?: number }).status !== 404) falhas++ // 404: não existe nesta conta do Mercado Pago (ex.: pedido de teste)
    }
  }
  return { ativas, falhas }
}
async function cancelar(lista: { id_externo: string }[]) {
  let canceladas = 0, falhas = 0
  for (const { id_externo } of lista) {
    try { await mp('/preapproval/' + encodeURIComponent(id_externo), { status: 'cancelled' }, 'PUT'); canceladas++ }
    catch (e) { console.error(e); falhas++ }
  }
  return { canceladas, falhas }
}
// Nunca duas assinaturas ao mesmo tempo (troca de plano ou de cartão): fica a mais nova
async function unificar(perfil: string) {
  const { ativas } = await assinaturasCartao(perfil)
  if (ativas.length > 1) await cancelar(ativas.slice(1))
  return ativas[0] ?? null
}
async function donoDoPedido(id: string) {
  const { data } = await adm.from('pagamentos').select('perfil_id').eq('id', id).eq('meio', 'cartao').maybeSingle()
  return data?.perfil_id as string | undefined
}
function preapproval(p: { id: string; plano: string; periodo: string; valor: number; desconto_meses?: number }, email: string, inicio?: string) {
  // Preço com desconto por prazo certo: a cobrança automática termina com ele, e a pessoa assina de novo pelo preço normal
  const fim = p.desconto_meses ? new Date(inicio ?? Date.now()) : null
  fim?.setMonth(fim.getMonth() + p.desconto_meses!)
  return mp('/preapproval', { reason: `DUCAI ${NOME[p.plano]}`, external_reference: p.id, payer_email: Deno.env.get('MP_PAGADOR_TESTE') || email, back_url: 'https://ducai.com.br/meu-perfil', status: 'pending',
    auto_recurring: { frequency: MESES[p.periodo], frequency_type: 'months', transaction_amount: Number(p.valor), currency_id: 'BRL', ...(inicio ? { start_date: inicio } : {}), ...(fim ? { end_date: fim.toISOString() } : {}) } })
}

const dia = (d: string) => d.split('-').reverse().join('/')
// Avisos de exclusão (30 e 7 dias antes). Só há o que enviar com a rotina ligada em Planos e acessos.
async function rotina() {
  const { data, error } = await adm.rpc('rotina_planos')
  if (error) throw new Error(error.message)
  for (const a of data ?? []) {
    const marca = { p_perfil: a.perfil_id, p_ate: a.ate, p_tipo: a.tipo }
    const { data: minha } = await adm.rpc('marcar_aviso', marca)
    if (!minha) continue
    const texto = `Olá, ${a.nome || 'professor(a)'}!\n\nO seu plano pago na DUCAI terminou em ${dia(a.ate)}. Os seus dados continuam guardados até ${dia(a.excluir_em)}.\n\nDepois dessa data, o que passar do plano Grátis será excluído definitivamente, e as turmas acima do limite serão arquivadas.\n\nPara baixar os seus dados: https://ducai.com.br/meu-perfil\nPara voltar ao plano pago: https://ducai.com.br/precos\n\nDUCAI: Uma rede de inteligência humanizada para a educação.\nNossa missão: Planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.`
    const chave = Deno.env.get('RESEND_API_KEY')
    const r = chave && await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'DUCAI <nao-responda@ducai.com.br>', to: [a.email], reply_to: 'contato@ducai.com.br', subject: `DUCAI: os seus dados ficam guardados até ${dia(a.excluir_em)}`, text: texto }) })
    if (!r || !r.ok) await adm.rpc('marcar_aviso', { ...marca, p_enviado: false })
  }
}

async function liberar(pedido: string, chave: string) {
  const { data, error } = await adm.rpc('liberar_plano', { p_pedido: pedido, p_chave: chave })
  if (error) throw new Error(error.message)
  return data
}
async function conferirPix(p: { id: string; id_externo: string }) {
  const { data } = await abacate('/transparents/check?id=' + encodeURIComponent(p.id_externo))
  if (data.status !== 'PAID') return { pago: false, status: data.status }
  return { pago: true, ate: await liberar(p.id, p.id_externo) }
}
// Cada cobrança mensal, trimestral ou anual do cartão
async function cobrancaCartao(id: string) {
  const f = await mp('/authorized_payments/' + encodeURIComponent(id))
  if (f.payment?.status !== 'approved') return
  const a = await mp('/preapproval/' + encodeURIComponent(f.preapproval_id))
  const { data: p } = await adm.from('pagamentos').select('id, valor').eq('id', a.external_reference).eq('meio', 'cartao').maybeSingle()
  if (p && Number(f.transaction_amount) === Number(p.valor)) {
    await liberar(p.id, 'mp:' + id)
    const dono = await donoDoPedido(p.id)
    if (dono) await unificar(dono) // não cobra dois planos
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const q = new URL(req.url).searchParams
    const texto = await req.text()
    const corpo = texto ? JSON.parse(texto) : {}
    if (!corpo.acao) {
      // Aviso automático de um dos serviços
      const tipo = corpo.type ?? q.get('type') ?? q.get('topic')
      const idMp = corpo.data?.id ?? q.get('data.id')
      if (tipo === 'subscription_authorized_payment' && idMp) await cobrancaCartao(String(idMp))
      if (tipo === 'subscription_preapproval' && idMp) {
        const a = await mp('/preapproval/' + encodeURIComponent(String(idMp)))
        const dono = a.status === 'authorized' && await donoDoPedido(a.external_reference)
        if (dono) await unificar(dono)
      }
      const pix = texto.match(/pix_char_[A-Za-z0-9]+/)?.[0]
      if (pix) {
        const { data: p } = await adm.from('pagamentos').select('id, id_externo').eq('meio', 'pix').eq('id_externo', pix).maybeSingle()
        if (p) await conferirPix(p)
      }
      return resp({ ok: true })
    }
    // Chamada diária do banco. Pode ser repetida sem efeito: cada aviso sai uma vez.
    if (corpo.acao === 'rotina') { await rotina(); return resp({ ok: true }) }
    const quem = createClient(URL_, ANON, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: eu } = await quem.auth.getUser()
    if (!eu?.user) return resp({ erro: 'Entre na sua conta.' }, 401)
    // Retaguarda: a administração cancela a cobrança no cartão de outra conta ou exclui a conta
    if (corpo.acao === 'cancelar_conta' || corpo.acao === 'excluir_conta') {
      const { data: admin } = await quem.rpc('eh_admin')
      if (!admin || typeof corpo.perfil !== 'string') return resp({ erro: 'Somente a administração.' }, 403)
      // A lista é lida antes: a exclusão apaga os pedidos
      const { ativas, falhas } = await assinaturasCartao(corpo.perfil, ['authorized', 'paused', 'pending'])
      if (corpo.acao === 'excluir_conta') {
        if (falhas) return resp({ erro: 'Não foi possível conferir a cobrança no cartão. A conta não foi excluída. Tente novamente.' }, 502)
        // O banco confere o e-mail e se a conta pode ser excluída; a cobrança só é cancelada depois disso
        const { error } = await quem.rpc('excluir_conta', { p_alvo: corpo.perfil, p_email: corpo.email })
        if (error) return resp({ erro: error.message }, 400)
      }
      const r = await cancelar(ativas)
      const pendentes = r.falhas ? ativas.map((x) => x.id_externo) : []
      return resp({ canceladas: r.canceladas, falhas: r.falhas + falhas, pendentes })
    }
    // A própria pessoa exclui a conta: o banco confere, e só depois a cobrança no cartão é cancelada
    if (corpo.acao === 'excluir_minha_conta') {
      const { ativas, falhas } = await assinaturasCartao(eu.user.id, ['authorized', 'paused', 'pending'])
      if (falhas) return resp({ erro: 'Não foi possível conferir a cobrança no cartão. A conta não foi excluída. Tente novamente.' }, 502)
      const { error } = await quem.rpc('excluir_minha_conta', { p_email: corpo.email })
      if (error) return resp({ erro: error.message }, 400)
      const r = await cancelar(ativas)
      return resp({ excluida: true, falhas: r.falhas })
    }
    if (corpo.acao === 'cancelar') {
      const { ativas, falhas } = await assinaturasCartao(eu.user.id)
      const r = await cancelar(ativas)
      return resp({ canceladas: r.canceladas, falhas: r.falhas + falhas })
    }
    if (corpo.acao === 'assinatura') {
      const x = await unificar(eu.user.id)
      return resp({ cartao: x && { bandeira: x.a.payment_method_id ?? null, proxima: x.a.next_payment_date ?? null } })
    }
    // Trocar cartão: nova autorização no Mercado Pago, com a primeira cobrança só no fim do período já pago
    if (corpo.acao === 'trocar_cartao') {
      const atual = await unificar(eu.user.id)
      if (!atual) return resp({ erro: 'Você não tem assinatura ativa no cartão.' }, 400)
      const { data: a } = await quem.from('assinaturas').select('ate').eq('perfil_id', eu.user.id).maybeSingle()
      const inicio = a?.ate && new Date(a.ate + 'T12:00:00-03:00')
      const { data: p, error } = await quem.rpc('novo_pedido', { p_plano: atual.plano, p_periodo: atual.periodo, p_meio: 'cartao' })
      if (error) return resp({ erro: error.message }, 400)
      const nova = await preapproval(p, eu.user.email!, inicio && inicio.getTime() > Date.now() ? inicio.toISOString() : undefined)
      await adm.from('pagamentos').update({ id_externo: nova.id }).eq('id', p.id)
      return resp({ endereco: nova.init_point })
    }
    if (corpo.acao === 'conferir') {
      const { data: p } = await quem.from('pagamentos').select('id, id_externo, meio, perfil_id').eq('id', corpo.pedido).maybeSingle()
      if (!p || p.perfil_id !== eu.user.id || p.meio !== 'pix' || !p.id_externo) return resp({ erro: 'Pedido não encontrado.' }, 404)
      return resp(await conferirPix(p))
    }
    if (corpo.acao !== 'criar') return resp({ erro: 'Ação inválida.' }, 400)
    const { data: p, error } = await quem.rpc('novo_pedido', { p_plano: corpo.plano, p_periodo: corpo.periodo, p_meio: corpo.meio })
    if (error) return resp({ erro: error.message }, 400)
    const nome = `DUCAI ${NOME[p.plano]}`
    if (p.meio === 'pix') {
      const { data } = await abacate('/transparents/create', { method: 'PIX', data: { amount: Math.round(Number(p.valor) * 100), description: nome, expiresIn: 3600, metadata: { pedido: p.id } } })
      await adm.from('pagamentos').update({ id_externo: data.id }).eq('id', p.id)
      return resp({ pedido: p.id, codigo: data.brCode, imagem: data.brCodeBase64 })
    }
    const a = await preapproval(p, eu.user.email!)
    await adm.from('pagamentos').update({ id_externo: a.id }).eq('id', p.id)
    return resp({ pedido: p.id, endereco: a.init_point })
  } catch (e) {
    console.error(e)
    return resp({ erro: e instanceof Error ? e.message : 'Erro no pagamento.' }, 500)
  }
})
