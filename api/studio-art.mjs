import { timingSafeEqual } from 'node:crypto'

export const config = { maxDuration: 180 }
const headers = { 'Cache-Control': 'no-store' }
const resolutions = { '4:5':'1024x1280','1:1':'1024x1024','9:16':'864x1536' }
const openRouterModel = 'google/gemini-3.1-flash-image'
const allowedImages = new Set(['image/png','image/jpeg','image/webp'])
const reply = (data,status=200) => Response.json(data,{status,headers})

export function createHandler(env=process.env, upstream=fetch) {
  return async request => {
    const provider = env.OPENROUTER_API_KEY ? 'OpenRouter' : env.OPENAI_API_KEY ? 'OpenAI' : null
    const enabled = Boolean(provider && env.STUDIO_ART_ACCESS_KEY?.length >= 24)
    if (request.method === 'GET') return reply({enabled,provider})
    if (request.method !== 'POST') return reply({error:'Método indisponível.'},405)
    if (!enabled) return reply({error:'Geração de arte ainda não configurada na Vercel.'},503)
    const actual = Buffer.from(request.headers.get('authorization') || '')
    const expected = Buffer.from('Bearer '+env.STUDIO_ART_ACCESS_KEY)
    if (actual.length !== expected.length || !timingSafeEqual(actual,expected)) {
      return reply({error:'Chave de acesso inválida.'},401)
    }
    if (Number(request.headers.get('content-length')) > 2200000) return reply({error:'O envio excede o limite de tamanho.'},413)
    let fields
    try { fields = await request.formData() }
    catch { return reply({error:'Não foi possível ler o envio.'},400) }
    const photo = fields.get('photo')
    const reference = fields.get('reference')
    const validImage = item => item instanceof Blob && allowedImages.has(item.type) && item.size > 0 && item.size <= 900000
    if (!validImage(photo) || (reference !== null && !validImage(reference))) {
      return reply({error:'Envie a foto e a referência em PNG, JPG ou WebP, até 900 KB por imagem.'},400)
    }
    const value = (key,max) => {
      const item = fields.get(key)
      return typeof item === 'string' ? item.trim().slice(0,max) : ''
    }
    const ratio = value('ratio',8)
    const prompt = [
      'Edite a primeira foto para produzir o fundo fotográfico de um post editorial. Remova o cenário original, integre a pessoa em um cenário novo coerente com a marca e ilumine o ambiente com a paleta informada.',
      'Priorize a identidade da pessoa da primeira foto. Preserve os traços faciais, idade aparente, textura natural da pele, cabelo, óculos, expressão e proporções. Preserve a roupa. Sem retoque estético. Ilumine a composição pelas bordas sem escurecer o rosto.',
      'Use a segunda imagem, se presente, apenas como referência de direção de arte, contraste e atmosfera. Ignore o texto, objetos específicos, rosto, ícones e logos da segunda imagem.',
      'Crie uma composição única com profundidade, sem colocar a foto dentro de um retângulo. Posicione a pessoa no terço inferior direito, mantendo o rosto inteiro. Deixe a faixa superior e a área esquerda escuras e livres para o título. Deixe os cantos superior direito e inferior esquerdo livres para a assinatura.',
      'Entregue somente a imagem de fundo, sem letras, textos, marcas, ícones, molduras ou marcas d’água. O editor vai aplicar o título e os arquivos oficiais da marca depois.',
      'Paleta: '+value('palette',120),
      'Direção visual do cliente: '+value('notes',2400),
      'Assunto do post (contexto, não renderizar como texto): '+value('theme',200)
    ].join('\n')
    const isRouter = provider === 'OpenRouter'
    const url = isRouter ? 'https://openrouter.ai/api/v1/images' : 'https://api.openai.com/v1/images/edits'
    const authHeaders = {Authorization:'Bearer '+(isRouter?env.OPENROUTER_API_KEY:env.OPENAI_API_KEY)}
    try {
      let body
      if (isRouter) {
        const references = await Promise.all([photo,reference].filter(Boolean).map(async image=>
          'data:'+image.type+';base64,'+Buffer.from(await image.arrayBuffer()).toString('base64')))
        authHeaders['Content-Type'] = 'application/json'
        body = JSON.stringify({model:openRouterModel,prompt,input_references:references,resolution:'1K',
          aspect_ratio:Object.hasOwn(resolutions,ratio)?ratio:'4:5',n:1})
      } else {
        const form = new FormData()
        for (const [name,image] of [['retrato',photo],['referencia',reference]]) {
          if (image) form.append('image[]',image,name+'.'+(image.type==='image/jpeg'?'jpg':image.type.split('/')[1]))
        }
        form.set('model','gpt-image-2')
        form.set('output_format','webp')
        form.set('output_compression','84')
        form.set('quality','medium')
        form.set('size',Object.hasOwn(resolutions,ratio)?resolutions[ratio]:resolutions['4:5'])
        form.set('prompt',prompt)
        body = form
      }
      const response = await upstream(url,{
        method:'POST',headers:authHeaders,body,signal:AbortSignal.timeout(155000)
      })
      if (!response.ok) {
        const detail = {
          401:'A chave de API foi recusada.',
          402:'Confira o saldo disponível para gerar imagens.',
          403:'Confira a permissão de uso do modelo de imagem.',
          429:'O limite de uso foi atingido. Tente novamente mais tarde.'
        }[response.status] || 'O serviço de imagem não concluiu o pedido.'
        return reply({error:provider+' — '+detail},502)
      }
      const image = (await response.json()).data?.[0]?.b64_json
      if (typeof image !== 'string') return reply({error:'A API não devolveu uma arte.'},502)
      const bytes = Buffer.from(image,'base64')
      if (!bytes.length || bytes.length > 4000000) return reply({error:'A arte retornada excedeu o limite de tamanho.'},502)
      const mime = imageType(bytes)
      if (!mime) return reply({error:'A API devolveu um formato de imagem que o editor não aceita.'},502)
      return new Response(bytes,{headers:{...headers,'Content-Type':mime}})
    } catch {
      return reply({error:'A geração não terminou a tempo ou o serviço ficou indisponível.'},502)
    }
  }
}

function imageType(bytes) {
  if (bytes.subarray(0,8).toString('hex') === '89504e470d0a1a0a') return 'image/png'
  if (bytes.subarray(0,3).toString('hex') === 'ffd8ff') return 'image/jpeg'
  if (bytes.toString('ascii',0,4) === 'RIFF' && bytes.toString('ascii',8,12) === 'WEBP') return 'image/webp'
  return null
}

export default {fetch:createHandler()}
