import { createHmac, timingSafeEqual } from 'node:crypto'

const headers = { 'Cache-Control': 'no-store' }
const json = (body, status = 200) => Response.json(body, { status, headers })
const id = value => typeof value === 'string' && /^\d{5,30}$/.test(value)
const keyword = value => typeof value === 'string' ? value.trim().normalize('NFKC').toLocaleUpperCase('pt-BR') : ''

function sameSecret(received, expected) {
  if (!received || !expected) return false
  const a = Buffer.from(received)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

function settings(env) {
  const cfg = {
    account: env.INSTAGRAM_ACCOUNT_ID,
    post: env.INSTAGRAM_TEST_MEDIA_ID,
    token: env.INSTAGRAM_ACCESS_TOKEN,
    key: env.INSTAGRAM_PILOT_KEY,
    keyword: keyword(env.INSTAGRAM_TEST_KEYWORD),
    reply: env.INSTAGRAM_TEST_REPLY?.trim(),
    appSecret: env.META_APP_SECRET,
    verifyToken: env.META_WEBHOOK_VERIFY_TOKEN,
    auto: env.INSTAGRAM_AUTO_REPLY === 'true'
  }
  cfg.ready = Boolean(id(cfg.account) && id(cfg.post) && cfg.token && cfg.key?.length >= 24 &&
    cfg.keyword.length >= 4 && cfg.reply && cfg.reply.length <= 1000)
  return cfg
}

class MetaError extends Error {
  constructor(status, payload) {
    super('Instagram API request failed')
    this.status = status
    this.code = Number(payload?.error?.code) || undefined
    this.subcode = Number(payload?.error?.error_subcode) || undefined
  }
}

async function graph(fetcher, cfg, path, { query, body } = {}) {
  const url = new URL('https://graph.instagram.com/v27.0/' + path)
  if (query) url.search = new URLSearchParams(query)
  const response = await fetcher(url, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + cfg.token, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(6500)
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload || payload.error) throw new MetaError(response.status, payload)
  return payload
}

async function comments(fetcher, cfg) {
  const response = await graph(fetcher, cfg, cfg.post + '/comments', {
    query: { fields: 'id,text,timestamp', limit: '50' }
  })
  if (!Array.isArray(response.data)) throw new MetaError(502)
  const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000
  return response.data.filter(comment => id(comment.id) && keyword(comment.text) === cfg.keyword &&
    new Date(comment.timestamp).getTime() > cutoff)
    .map(comment => ({ id: comment.id, timestamp: comment.timestamp }))
}

async function reply(fetcher, cfg, commentId) {
  const response = await graph(fetcher, cfg, cfg.account + '/messages', {
    body: { recipient: { comment_id: commentId }, message: { text: cfg.reply } }
  })
  if (!response.message_id) throw new MetaError(502)
}

async function operator(request, cfg, fetcher) {
  if (!cfg.ready) return json({ error: 'Configure o piloto real na Vercel.' }, 503)
  if (!sameSecret(request.headers.get('authorization'), 'Bearer ' + cfg.key)) {
    return json({ error: 'Chave do piloto inválida.' }, 401)
  }

  let input
  try { input = await request.json() } catch { return json({ error: 'Dados inválidos.' }, 400) }
  if (!['list', 'send', 'subscribe'].includes(input?.action)) {
    return json({ error: 'Ação inválida.' }, 400)
  }

  try {
    if (input.action === 'subscribe') {
      if (!cfg.appSecret || !cfg.verifyToken) {
        return json({ error: 'Configure o segredo e o token de verificação do webhook primeiro.' }, 409)
      }
      const result = await graph(fetcher, cfg, cfg.account + '/subscribed_apps', {
        query: { subscribed_fields: 'comments' },
        body: {}
      })
      if (result.success !== true) throw new MetaError(502)
      return json({ subscribed: true })
    }
    const matching = await comments(fetcher, cfg)
    if (input.action === 'list') return json({ comments: matching, keyword: cfg.keyword })
    if (!matching.some(comment => comment.id === input.commentId)) {
      return json({ error: 'O comentário não atende aos critérios do post de teste.' }, 404)
    }
    await reply(fetcher, cfg, input.commentId)
    return json({ sent: true })
  } catch (error) {
    const suffix = error instanceof MetaError && error.code ?
      ' Código Meta ' + error.code + (error.subcode ? '/' + error.subcode : '') + '.' : ''
    return json({ error: 'O Instagram não confirmou a operação.' + suffix }, 502)
  }
}

async function webhook(request, cfg, fetcher) {
  if (!cfg.appSecret) return new Response(null, { status: 503 })
  const raw = Buffer.from(await request.arrayBuffer())
  const signature = 'sha256=' + createHmac('sha256', cfg.appSecret).update(raw).digest('hex')
  if (!sameSecret(request.headers.get('x-hub-signature-256'), signature)) {
    return new Response(null, { status: 401 })
  }
  if (!cfg.ready || !cfg.auto || !cfg.verifyToken) return new Response('OK')
  let payload
  try { payload = JSON.parse(raw.toString('utf8')) } catch { return new Response(null, { status: 400 }) }
  if (payload?.object !== 'instagram' || !Array.isArray(payload.entry)) return new Response('OK')

  const matching = new Set()
  for (const entry of payload.entry) {
    if (entry?.id !== cfg.account || !Array.isArray(entry.changes)) continue
    for (const change of entry.changes) {
      const value = change?.value
      if (change?.field !== 'comments' || value?.media?.id !== cfg.post ||
          !id(value.id) || value.parent_id || !id(value.from?.id) ||
          value.from.id === cfg.account || value.from.id === value.self_ig_scoped_id ||
          keyword(value.text) !== cfg.keyword) continue
      matching.add(value.id)
    }
  }

  // Meta impõe uma única resposta privada por comentário. IDs repetidos
  // no mesmo lote são processados uma vez, sem armazenar dados do seguidor.
  let retry = false
  for (const commentId of matching) {
    try {
      await reply(fetcher, cfg, commentId)
      console.info('Instagram: resposta privada confirmada.')
    } catch (error) {
      console.warn('Instagram: resposta privada recusada.', error.status, error.code, error.subcode)
      if (!(error instanceof MetaError) || error.status === 429 || error.status >= 500) retry = true
    }
  }
  return new Response(retry ? 'Try again' : 'OK', { status: retry ? 503 : 200 })
}

export function createHandler(env = process.env, fetcher = fetch) {
  return async request => {
    const cfg = settings(env)
    const query = new URL(request.url).searchParams
    if (request.method === 'GET') {
      if (query.get('status') === '1') return json({ configured: cfg.ready, automatic: Boolean(cfg.ready && cfg.auto && cfg.appSecret && cfg.verifyToken) })
      const challenge = query.get('hub.challenge')
      if (query.get('hub.mode') === 'subscribe' && challenge && sameSecret(query.get('hub.verify_token'), cfg.verifyToken)) {
        return new Response(challenge, { headers })
      }
      return new Response(null, { status: 403, headers })
    }
    if (request.method === 'POST') {
      return query.get('operator') === '1' ? operator(request, cfg, fetcher) : webhook(request, cfg, fetcher)
    }
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, POST' } })
  }
}

export default { fetch: createHandler() }
