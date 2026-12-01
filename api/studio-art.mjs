import { timingSafeEqual } from 'node:crypto'

export const config = { maxDuration: 180 }
const headers = { 'Cache-Control': 'no-store' }
const resolutions = { '4:5':'1024x1280','1:1':'1024x1024','9:16':'864x1536' }
const allowedImages = new Set(['image/png','image/jpeg','image/webp'])
const reply = (data,status=200) => Response.json(data,{status,headers})

export function createHandler(env=process.env, upstream=fetch) {
  return async request => {
    const enabled = Boolean(env.OPENAI_API_KEY && env.STUDIO_ART_ACCESS_KEY?.length >= 24)
    if (request.method === 'GET') return reply({enabled})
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
    const form = new FormData()
    form.append('image[]',photo,'retrato.'+(photo.type==='image/jpeg'?'jpg':photo.type.split('/')[1]))
    if (reference) form.append('image[]',reference,'referencia.'+(reference.type==='image/jpeg'?'jpg':reference.type.split('/')[1]))
    form.set('model','gpt-image-2')
    form.set('output_format','webp')
    form.set('output_compression','84')
    form.set('quality','medium')
    form.set('size',Object.hasOwn(resolutions,ratio)?resolutions[ratio]:resolutions['4:5'])
    form.set('prompt',[
      'Edite a primeira foto para produzir o fundo fotográfico de um post editorial. Remova o cenário original, integre a pessoa em um cenário novo coerente com a marca e ilumine o ambiente com a paleta informada.',
      'Priorize a identidade da pessoa da primeira foto. Preserve os traços faciais, idade aparente, textura natural da pele, cabelo, óculos, expressão e proporções. Preserve a roupa. Sem retoque estético. Ilumine a composição pelas bordas sem escurecer o rosto.',
      'Use a segunda imagem, se presente, apenas como referência de direção de arte, contraste e atmosfera. Ignore o texto, objetos específicos, rosto, ícones e logos da segunda imagem.',
      'Crie uma composição única com profundidade, sem colocar a foto dentro de um retângulo. Posicione a pessoa no terço inferior direito, mantendo o rosto inteiro. Deixe a faixa superior e a área esquerda escuras e livres para o título. Deixe os cantos superior direito e inferior esquerdo livres para a assinatura.',
      'Entregue somente a imagem de fundo, sem letras, textos, marcas, ícones, molduras ou marcas d’água. O editor vai aplicar o título e os arquivos oficiais da marca depois.',
      'Paleta: '+value('palette',120),
      'Direção visual do cliente: '+value('notes',2400),
      'Assunto do post (contexto, não renderizar como texto): '+value('theme',200)
    ].join('\n'))
    try {
      const response = await upstream('https://api.openai.com/v1/images/edits',{
        method:'POST',headers:{Authorization:'Bearer '+env.OPENAI_API_KEY},body:form,
        signal:AbortSignal.timeout(155000)
      })
      if (!response.ok) return reply({error:response.status===429 ?
        'O serviço de imagem atingiu o limite. Confira o saldo e o uso da API.' :
        'A API de imagem recusou o pedido. Confira a chave e o acesso ao modelo na OpenAI.'},502)
      const image = (await response.json()).data?.[0]?.b64_json
      if (typeof image !== 'string') return reply({error:'A API não devolveu uma arte.'},502)
      const bytes = Buffer.from(image,'base64')
      if (!bytes.length || bytes.length > 4000000) return reply({error:'A arte retornada excedeu o limite de tamanho.'},502)
      return new Response(bytes,{headers:{...headers,'Content-Type':'image/webp'}})
    } catch {
      return reply({error:'A geração não terminou a tempo ou o serviço ficou indisponível.'},502)
    }
  }
}
export default {fetch:createHandler()}
