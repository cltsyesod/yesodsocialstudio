import { createHmac, timingSafeEqual } from 'node:crypto'
import { selectFlow, validateFlow, messageKeys, fieldTypes, validFieldKey, validFieldValue } from '../dist/workflow.mjs'

export const config = { maxDuration: 180 }
const headers = {'Cache-Control':'no-store'}
const reply = (body,status=200,extra={})=>Response.json(body,{status,headers:{...headers,...extra}})
const configured = env=>Boolean(env.STUDIO_SUPABASE_URL&&env.STUDIO_SUPABASE_SERVICE_ROLE&&env.STUDIO_OWNER_EMAIL)
const equal = (a,b)=>{
  const left=Buffer.from(a || ''), right=Buffer.from(b || '')
  return right.length>0 && left.length===right.length && timingSafeEqual(left,right)
}
const numeric = id=>typeof id==='string'&&/^\d{5,30}$/.test(id)
const liveCredentials = env=>{
  try {
    const data=JSON.parse(env.STUDIO_INSTAGRAM_ACCOUNTS || '{}')
    return Object.fromEntries(Object.entries(data).filter(([id,account])=>numeric(id)&&typeof account?.token==='string'&&account.token&&typeof account?.org==='string'))
  } catch { return {} }
}
const hookReady=env=>Boolean(configured(env)&&env.META_APP_SECRET&&env.META_WEBHOOK_VERIFY_TOKEN)
const sessionCookie=(value,age)=>'__Host-yesod_session='+value+'; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age
const getCookie=request=>request.headers.get('cookie')?.split(';').map(value=>value.trim()).find(value=>value.startsWith('__Host-yesod_session='))?.split('=')[1]
const postRequest=body=>({method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})

function createSupabase(env,upstream) {
  return async (path,options={},token=env.STUDIO_SUPABASE_SERVICE_ROLE)=>{
    const response=await upstream(env.STUDIO_SUPABASE_URL.replace(/\/$/,'')+path,{
      ...options,headers:{apikey:env.STUDIO_SUPABASE_SERVICE_ROLE,Authorization:'Bearer '+token,...options.headers},
      redirect:'error',signal:AbortSignal.timeout(9000)
    })
    const data=await response.json().catch(()=>null)
    return {status:response.status,ok:response.ok,data}
  }
}

async function loadWorkspace(db) {
  const result=await db('/rest/v1/studio_workspaces?id=eq.primary&select=revision,data')
  if(!result.ok||!Array.isArray(result.data))throw Error('Workspace storage unavailable')
  return result.data[0] || {revision:null,data:null}
}

async function activateSubscription(id,credentials,upstream) {
  const target='https://graph.instagram.com/v27.0/'+id+'/subscribed_apps?subscribed_fields=comments,messages'
  const response=await upstream(target,{...postRequest({}),
    headers:{...postRequest({}).headers,Authorization:'Bearer '+credentials.token},signal:AbortSignal.timeout(6500)})
  return response.ok && (await response.json()).success===true
}

function validWorkspace(data,live) {
  const arrays=['orgs','accounts','flows','posts','logs']
  if (!data || !arrays.every(key=>Array.isArray(data[key])) || JSON.stringify(data).length>3600000) return false
  if (data.orgs.length>30 || data.accounts.length>150 || data.flows.length>500 || data.posts.length>300 || data.logs.length>300) return false
  if(!data.orgs.every(org=>{
    if(!org||typeof org.id!=='string')return false
    const fields=org.fields??[], contacts=org.contacts??[]
    if(!Array.isArray(fields)||fields.length>40||!Array.isArray(contacts)||contacts.length>250) return false
    if(!fields.every(field=>field&&validFieldKey(field.key)&&typeof field.label==='string'&&field.label.length<=60&&
      Object.hasOwn(fieldTypes,field.type)&&validFieldValue(field.fallback,field.type)))return false
    const types=new Map(fields.map(field=>[field.key,field.type]))
    return types.size===fields.length&&contacts.every(contact=>contact&&numeric(contact.id)&&
      data.accounts.some(account=>account?.id===contact.account&&account.org===org.id)&&
      contact.values&&typeof contact.values==='object'&&!Array.isArray(contact.values)&&
      Object.entries(contact.values).every(([key,value])=>types.has(key)&&validFieldValue(value,types.get(key))))
  }))return false
  return data.flows.every(flow=>{
    if (!flow||typeof flow.id!=='string'||typeof flow.name!=='string'||typeof flow.keyword!=='string'||typeof flow.message!=='string') return false
    if (flow.status!=='live') return true
    return !validateFlow(flow,data.orgs.find(org=>org.id===flow.org)?.fields || []) && live[flow.account]?.org===flow.org && data.accounts.some(a=>a?.org===flow.org&&a.id===flow.account)
  })
}

const textSchema={type:'object',properties:{posts:{type:'array',items:{type:'object',properties:{
  title:{type:'string'},caption:{type:'string'},direction:{type:'string'}
},required:['title','caption','direction'],additionalProperties:false}}},required:['posts'],additionalProperties:false}
const crop = (text,max)=>String(text||'').trim().slice(0,max)
const dataImage=value=>typeof value==='string'&&value.length<1000000&&/^data:image\/(?:png|jpeg|webp);base64,[\w+/=]+$/.test(value)

async function generate(env,upstream,input) {
  if (!env.OPENROUTER_API_KEY) return reply({error:'OpenRouter ainda não está configurado neste ambiente.'},503)
  let endpoint
  let payload
  if (input.action==='copy') {
    endpoint='chat/completions'
    payload={model:'google/gemini-2.5-flash',messages:[
      {role:'system',content:'Você é redator editorial para Instagram no Brasil. Escreva títulos curtos e legendas específicas a uma situação realista. Explique uma mudança prática. Use uma ação final quando fizer sentido. Siga o briefing e o perfil da marca. Evite inventar métricas, preços, provas ou casos. Para cada post escreva também uma direção visual sem texto.'},
      {role:'user',content:JSON.stringify({brand:crop(input.brand,1800),brief:crop(input.brief,1600),amount:Math.min(3,Math.max(1,Number(input.amount)||1))})}
    ],response_format:{type:'json_schema',json_schema:{name:'posts',strict:true,schema:textSchema}},provider:{require_parameters:true},max_tokens:2800}
  } else {
    endpoint='images'
    payload={model:'google/gemini-3.1-flash-image',aspect_ratio:'4:5',resolution:'1K',n:1,
      prompt:[
        'Crie uma fotografia editorial vertical para compor o fundo de um post de Instagram. Preserve a área esquerda e o centro superior com contraste para aplicar um título depois. Evite elementos no canto inferior esquerdo e superior direito, reservados à marca. Entregue somente a arte sem textos, letras, marcas ou logotipos.',
        input.photo?'A primeira imagem é o retrato. Preserve rosto, idade aparente, textura e óculos, e use iluminação e cenário integrados. Se houver uma imagem adicional, ela é a referência de direção visual.':'Se houver referência visual, use apenas como direção de arte. Não copie os textos ou logos.',
        crop(input.brief,1300),crop(input.direction,1300),crop(input.brand,1500)
      ].join('\n')}
    const references=[input.photo,input.reference].filter(Boolean)
    if (!references.every(dataImage)) return reply({error:'O formato das imagens de referência é inválido.'},400)
    if (references.length)payload.input_references=references
  }
  const response=await upstream('https://openrouter.ai/api/v1/'+endpoint,{...postRequest(payload),
    headers:{Authorization:'Bearer '+env.OPENROUTER_API_KEY,'Content-Type':'application/json'},
    signal:AbortSignal.timeout(150000)})
  if(!response.ok) return reply({error:response.status===402?'Confira o saldo da API no OpenRouter.':'O OpenRouter recusou o pedido ('+response.status+').'},502)
  const result=await response.json()
  if(endpoint==='images'){
    const generated=result.data?.[0]?.b64_json
    if(typeof generated!=='string'||generated.length>5000000) return reply({error:'Arte ausente ou grande demais.'},502)
    const bytes=Buffer.from(generated,'base64')
    const type=bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'image/png':
      bytes.subarray(0,3).toString('hex')==='ffd8ff'?'image/jpeg':
      bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'?'image/webp':''
    if(!type) return reply({error:'Formato de arte inválido.'},502)
    return new Response(bytes,{headers:{...headers,'Content-Type':type}})
  }
  let parsed
  try {parsed=JSON.parse(result.choices?.[0]?.message?.content)} catch {return reply({error:'O modelo não devolveu o copy no formato esperado.'},502)}
  if(!Array.isArray(parsed.posts)||!parsed.posts.length) return reply({error:'O modelo não devolveu rascunhos.'},502)
  return reply({posts:parsed.posts.slice(0,3).map(p=>({title:crop(p.title,105),caption:crop(p.caption,2200),direction:crop(p.direction,650)}))
    .filter(p=>p.title&&p.caption)})
}

function* events(payload) {
  if (payload?.object!=='instagram'||!Array.isArray(payload.entry)) return
  for (const entry of payload.entry) {
    if(!numeric(entry?.id)) continue
    for (const change of Array.isArray(entry.changes)?entry.changes:[]) {
      const {field,value}=change||{}
      if (field!=='comments'||!numeric(value?.id)||!numeric(value.media?.id)||!numeric(value.from?.id)||
          value.parent_id||[entry.id,value.self_ig_scoped_id].includes(value.from.id)) continue
      yield {id:'comment-'+value.id,account:entry.id,trigger:'comment',post:value.media.id,text:value.text,username:value.from.username,contactId:value.from.id,recipient:{comment_id:value.id}}
    }
    for (const event of Array.isArray(entry.messaging)?entry.messaging:[]) {
      if(event?.message?.is_echo||event?.message?.is_deleted||typeof event?.message?.text!=='string'||
        !numeric(event.sender?.id)||event.sender.id===entry.id||event.recipient?.id!==entry.id||
        typeof event.message.mid!=='string'||event.message.mid.length>180||Date.now()-Number(event.timestamp)>24*3600000||!Number.isFinite(Number(event.timestamp))) continue
      yield {id:'dm-'+event.message.mid,account:entry.id,trigger:'dm',text:event.message.text,contactId:event.sender.id,recipient:{id:event.sender.id}}
    }
  }
}

const profileFields=new Set(['nome','nome_completo','primeiro_nome','sobrenome','usuario'])
async function resolveInstagramProfile(event,account,upstream){
  try{
    const response=await upstream('https://graph.instagram.com/v27.0/'+event.contactId+'?fields=name,username',{
      headers:{Authorization:'Bearer '+account.token},signal:AbortSignal.timeout(3500),redirect:'error'})
    if(response.ok){
      const profile=await response.json()
      event.name=typeof profile.name==='string'?profile.name:''
      event.username=typeof profile.username==='string'?profile.username:''
    }
  }catch { /* A ausência do perfil usa as alternativas das variáveis. */ }
}

async function receiveWebhook(request,env,db,upstream,credentials) {
  if(!hookReady(env))return reply({error:'Webhook indisponível.'},503)
  const buffer=Buffer.from(await request.arrayBuffer())
  const signature='sha256='+createHmac('sha256',env.META_APP_SECRET).update(buffer).digest('hex')
  if(!equal(request.headers.get('x-hub-signature-256'),signature))return reply({error:'Assinatura inválida.'},401)
  let payload
  try {payload=JSON.parse(buffer.toString('utf8'))} catch {return reply({error:'Evento inválido.'},400)}
  const incoming=[...events(payload)].filter(event=>credentials[event.account])
  for (const event of incoming) {
    const workspace=await loadWorkspace(db)
    const organization=credentials[event.account].org
    const org=workspace.data?.orgs?.find(item=>item.id===organization&&item.autoEnabled===true)
    if(!org)continue
    const flows=(workspace.data?.flows||[]).filter(flow=>flow.org===organization&&flow.account===event.account&&flow.trigger===event.trigger&&flow.status==='live')
    if(!flows.length)continue
    event.accountLabel=workspace.data.accounts?.find(account=>account.id===event.account&&account.org===organization)?.label||''
    if(event.trigger==='dm'&&flows.some(flow=>flow.action==='reply'&&messageKeys(flow.message).some(key=>profileFields.has(key)))) {
      await resolveInstagramProfile(event,credentials[event.account],upstream)
    }
    const saved=org.contacts?.find(item=>item.account===event.account&&item.id===event.contactId)?.values||{}
    const match=selectFlow(flows,event,org.fields||[],saved)
    if(!match) continue
    const reserved=await db('/rest/v1/studio_events?on_conflict=id',{
      ...postRequest({id:event.id,account:event.account,flow_name:match.flow.name,state:'processing'}),
      headers:{'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=representation'}
    })
    if(!reserved.ok)throw Error('Event storage unavailable')
    if(!reserved.data?.length)continue
    let state='handoff'
    let detail='Atendimento solicitado. Abra a caixa de entrada do Instagram.'
    if(match.result.action==='reply'){
      try {
        const response=await upstream('https://graph.instagram.com/v27.0/'+event.account+'/messages',{
          ...postRequest({recipient:event.recipient,message:{text:match.result.message}}),
          headers:{Authorization:'Bearer '+credentials[event.account].token,'Content-Type':'application/json'},signal:AbortSignal.timeout(6500)})
        const result=await response.json()
        state=response.ok&&result.message_id?'sent':'failed'
        detail=state==='sent'?'Envio confirmado pela Meta.':'Envio recusado pela Meta'+(result.error?.code?' · código '+Number(result.error.code):'')+'.'
      } catch {state='uncertain';detail='A Meta não confirmou o envio.'}
    }
    const updated=await db('/rest/v1/studio_events?'+new URLSearchParams({id:'eq.'+event.id}),{
      method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({state,detail})})
    if(!updated.ok)throw Error('Event update unavailable')
  }
  return reply({ok:true})
}

export function createHandler(env=process.env,upstream=fetch) {
  return async request=>{
    const query=new URL(request.url).searchParams
    const route=query.get('route')
    if(request.method==='GET'&&route==='status')return reply({login:configured(env)})
    const db=createSupabase(env,upstream)
    const credentials=liveCredentials(env)
    try {
      if(route==='webhook'){
        if(request.method==='GET'){
          if(!hookReady(env)||query.get('hub.mode')!=='subscribe'||!query.get('hub.challenge')||
            !equal(query.get('hub.verify_token'),env.META_WEBHOOK_VERIFY_TOKEN))return new Response(null,{status:403})
          return new Response(query.get('hub.challenge'),{headers})
        }
        if(request.method==='POST')return await receiveWebhook(request,env,db,upstream,credentials)
        return reply({error:'Método indisponível.'},405)
      }
      if(!configured(env))return reply({error:'Área privada ainda não configurada.'},503)
      if(request.method==='POST' && request.headers.get('origin')!==new URL(request.url).origin)return reply({error:'Origem inválida.'},403)
      if(request.method==='POST' && route==='login'){
        const data=await request.json()
        const email=crop(data.email,254).toLowerCase()
        if(email!==env.STUDIO_OWNER_EMAIL.toLowerCase())return reply({error:'Acesso recusado.'},401)
        const auth=await db('/auth/v1/token?grant_type=password',postRequest({email,password:typeof data.password==='string'?data.password.slice(0,1000):''}))
        if(!auth.ok||!auth.data?.access_token)return reply({error:'Acesso recusado.'},401)
        return reply({ok:true},200,{'Set-Cookie':sessionCookie(auth.data.access_token,Math.min(Number(auth.data.expires_in)||3600,3600))})
      }
      if(request.method==='POST'&&route==='logout')return reply({ok:true},200,{'Set-Cookie':sessionCookie('',0)})
      const token=getCookie(request)
      if(!token)return reply({error:'Entre na área privada.'},401)
      const auth=await db('/auth/v1/user',{},token)
      if(!auth.ok||auth.data?.email?.toLowerCase()!==env.STUDIO_OWNER_EMAIL.toLowerCase())return reply({error:'Sessão inválida.'},401)
      if(request.method==='GET'&&route==='workspace'){
        return reply({...await loadWorkspace(db),art:Boolean(env.OPENROUTER_API_KEY),
          live:hookReady(env)?Object.entries(credentials).map(([id,entry])=>({id,org:entry.org})):[]})
      }
      if(request.method==='GET'&&route==='events'){
        const details=await db('/rest/v1/studio_events?select=account,flow_name,state,detail,created_at&order=created_at.desc&limit=100')
        return details.ok?reply({events:details.data}):reply({error:'Histórico indisponível.'},502)
      }
      if(request.method==='POST'&&route==='subscribe'){
        const {id}=await request.json()
        return hookReady(env)&&numeric(id)&&credentials[id]&&await activateSubscription(id,credentials[id],upstream)?
          reply({ok:true}):reply({error:'A Meta não confirmou a inscrição da conta.'},502)
      }
      if(request.method==='POST'&&route==='workspace'){
        const {revision,data}=await request.json()
        if(!validWorkspace(data,hookReady(env)?credentials:{}))return reply({error:'Dados do workspace inválidos.'},400)
        if(revision!==null&&(!Number.isInteger(revision)||revision<0))return reply({error:'Versão inválida.'},400)
        const next=(revision??-1)+1
        const result=revision===null?
          await db('/rest/v1/studio_workspaces?on_conflict=id',{...postRequest({id:'primary',revision:next,data}),headers:{'Content-Type':'application/json',Prefer:'resolution=ignore-duplicates,return=representation'}}):
          await db('/rest/v1/studio_workspaces?'+new URLSearchParams({id:'eq.primary',revision:'eq.'+revision}),{
            method:'PATCH',headers:{'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify({revision:next,data})})
        if(!result.ok)return reply({error:'Não foi possível salvar o workspace.'},502)
        return result.data?.length?reply({revision:next}):reply({error:'Outra sessão alterou o workspace. Recarregue antes de tentar de novo.'},409)
      }
      if(request.method==='POST'&&route==='generate'){
        const input=await request.json()
        if(!['copy','art'].includes(input?.action))return reply({error:'Ação inválida.'},400)
        return await generate(env,upstream,input)
      }
      return reply({error:'Rota indisponível.'},404)
    } catch {
      return reply({error:'O serviço não concluiu a operação.'},502)
    }
  }
}
export default {fetch:createHandler()}
