// E-mail automático ao compartilhar um documento (pedido do usuário, 23/12), pelo Resend (plano gratuito).
// Só o dono do documento dispara, e só para quem está na lista de acesso.
// Limites: 1 aviso por hora para a mesma pessoa e documento; 20 avisos por dia por conta.
// Segredo necessário no Supabase: RESEND_API_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2'

const URL = Deno.env.get('SUPABASE_URL')!
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const SITE = 'https://ducai.com.br'
const cors = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' }
const resp = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { documento_id, email } = await req.json()
    const para = String(email ?? '').trim().toLowerCase()
    const quem = createClient(URL, ANON, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: eu } = await quem.auth.getUser()
    if (!eu?.user) return resp({ erro: 'Sessão inválida.' }, 401)
    // Lidos com a permissão da própria pessoa (RLS)
    const { data: doc } = await quem.from('documentos').select('titulo, dono_id, excluido_em').eq('id', documento_id).maybeSingle()
    if (!doc || doc.dono_id !== eu.user.id || doc.excluido_em) return resp({ erro: 'Sem permissão.' }, 403)
    const { data: acesso } = await quem.from('documento_acessos').select('email').eq('documento_id', documento_id).eq('email', para).maybeSingle()
    if (!acesso) return resp({ erro: 'Essa pessoa não está na lista de acesso.' }, 403)
    const chave = Deno.env.get('RESEND_API_KEY')
    if (!chave) return resp({ erro: 'Envio de e-mail ainda não configurado.' }, 500)
    const adm = createClient(URL, SERVICE)
    const { data: liberado, error: e1 } = await adm.rpc('registrar_aviso_documento', { p_perfil: eu.user.id, p_documento: documento_id, p_email: para })
    if (e1) return resp({ erro: e1.message }, 500)
    if (!liberado) return resp({ erro: 'Limite de avisos atingido. Tente mais tarde.' }, 429)
    const { data: p } = await quem.from('perfis').select('nome').eq('id', eu.user.id).maybeSingle()
    const nome = p?.nome || eu.user.email
    const titulo = String(doc.titulo).replace(/\s+/g, ' ').trim()
    const texto = `Olá!\n\n${nome} compartilhou com você o documento "${titulo}" na DUCAI.\n\nPara abrir: ${SITE}/documentos/${documento_id}\n\nEntre com este e-mail (${para}). Se você ainda não tem conta, crie a conta com ele.\n\nDUCAI: Uma rede de inteligência humanizada para a educação.\nNossa missão: Planejar com intenção, avaliar para compreender e acompanhar cada estudante até a aprendizagem acontecer.`
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${chave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'DUCAI <nao-responda@ducai.com.br>', to: [para], reply_to: eu.user.email, subject: `${nome} compartilhou um documento com você`, text: texto }),
    })
    if (!r.ok) return resp({ erro: 'O serviço de e-mail recusou o envio.' }, 502)
    return resp({ ok: true })
  } catch (e) {
    return resp({ erro: String(e) }, 500)
  }
})
