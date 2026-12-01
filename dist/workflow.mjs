const normalize = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR')
const word = /[\p{L}\p{N}_]+/gu
export const triggerNames = {comment:'Comentário no Instagram',dm:'Mensagem no Direct'}
export const actionNames = {reply:'Enviar Direct',handoff:'Passar para atendimento'}

export const systemFields = Object.freeze({
  nome:'Nome ou usuário', primeiro_nome:'Primeiro nome', nome_completo:'Nome completo',
  sobrenome:'Sobrenome', usuario:'Usuário do Instagram', id_contato:'ID do contato',
  texto_recebido:'Texto recebido', tipo_evento:'Tipo de evento', conta_instagram:'Conta conectada',
  id_post:'ID da publicação', palavra_chave:'Palavra-chave da regra', nome_automacao:'Nome da automação'
})
const tokenPattern = /\{\{\s*([a-z][a-z0-9_]{0,55})\s*\}\}/gi
export const fieldTypes = {text:'Texto',number:'Número',date:'Data',boolean:'Sim ou não'}
export const fieldKey = value => normalize(value).replace(/[^a-z0-9_]+/g,'_').replace(/^_+|_+$/g,'')
export const validFieldKey = key => /^campo_[a-z][a-z0-9_]{0,39}$/.test(key)

export function validFieldValue(value,type) {
  if (value === '') return true
  if (typeof value !== 'string' || value.length>250) return false
  if (type === 'number') return /^-?\d+(?:[.,]\d+)?$/.test(value)
  if (type === 'boolean') return ['Sim','Não'].includes(value)
  if (type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(value+'T00:00:00Z')
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===value
  }
  return type === 'text'
}

export function messageKeys(text) {
  return [...new Set([...String(text||'').matchAll(tokenPattern)].map(match=>match[1].toLowerCase()))]
}

export function eventFields(flow,event,customFields=[],savedFields={}) {
  const words=String(event.name||'').trim().split(/\s+/).filter(Boolean)
  const username=String(event.username||'').trim().replace(/^@/,'')
  const values={
    nome:words.join(' ')||username||'tudo bem', primeiro_nome:words[0]||'', nome_completo:words.join(' '),
    sobrenome:words.slice(1).join(' '), usuario:username?'@'+username:'', id_contato:event.contactId||'',
    texto_recebido:event.text||'', tipo_evento:triggerNames[event.trigger]||'', conta_instagram:event.accountLabel||'',
    id_post:event.post||'', palavra_chave:flow.keyword||'', nome_automacao:flow.name||''
  }
  for (const field of customFields) {
    if (!validFieldKey(field.key)) continue
    values[field.key]=Object.hasOwn(savedFields,field.key)?savedFields[field.key]:field.fallback||''
  }
  return values
}

export function renderMessage(message, values) {
  return String(message||'').replace(tokenPattern,(token,key)=>Object.hasOwn(values,key.toLowerCase())?values[key.toLowerCase()]:token)
}

export function resolveFlow(flow,event,customFields=[],savedFields={}) {
  const values=eventFields(flow,event,customFields,savedFields)
  return {...event,values}
}

export function evaluate(flow,event) {
  if (event.account !== flow.account) return {state:'ignored',step:0,reason:'A conta do evento é diferente da conta do fluxo.'}
  if (event.trigger !== flow.trigger) return {state:'ignored',step:0,reason:'O evento não atende ao gatilho.'}
  if (flow.trigger==='comment' && flow.post && flow.post!==event.post) return {state:'ignored',step:1,reason:'O evento veio de outra publicação.'}
  const input = normalize(event.text)
  const target = normalize(flow.keyword)
  const inputWords = input.match(word) || []
  const targetWords = target.match(word) || []
  const matched = flow.match === 'exact' ? input === target : targetWords.length > 0 &&
    inputWords.some((_,index)=>targetWords.every((part,offset)=>inputWords[index+offset]===part))
  if (!matched) return {state:'ignored',step:1,reason:'O conteúdo não passou pelo filtro de palavra-chave.'}
  const values=event.values || eventFields(flow,event)
  if(flow.fieldFilter && normalize(values[flow.fieldFilter])!==normalize(flow.fieldEquals)) {
    return {state:'ignored',step:1,reason:'O valor do campo não passou pelo filtro.'}
  }
  const message=renderMessage(flow.message,values)
  if(flow.action==='reply' && (!message.trim() || message.length>1000)) {
    return {state:'ignored',step:2,reason:'A mensagem final está vazia ou passa de 1.000 caracteres.'}
  }
  return {state:'matched',step:3,reason:'Gatilho e condições atendidos.',action:flow.action,message,values}
}

export function validateFlow(flow,fields=[]) {
  if (!flow.name?.trim() || !flow.account || !Object.hasOwn(triggerNames,flow.trigger)) return 'Preencha o nome, a conta e o gatilho.'
  if (!flow.keyword?.trim() || !['exact','contains'].includes(flow.match)) return 'Cadastre uma palavra-chave e a forma de comparação.'
  if (flow.trigger==='comment' && flow.post && !/^\d{5,30}$/.test(flow.post)) return 'Use o ID numérico do post ou deixe esse campo em branco.'
  if (!Object.hasOwn(actionNames,flow.action) || (flow.action==='reply' && !flow.message?.trim())) return 'Configure uma ação e a mensagem de Direct, se aplicável.'
  const customKeys=new Set(fields.map(field=>field.key))
  if(flow.fieldFilter && (!customKeys.has(flow.fieldFilter)||typeof flow.fieldEquals!=='string'||flow.fieldEquals.length>250)) return 'Selecione um campo personalizado válido para o filtro.'
  const unknown=flow.action==='reply'?messageKeys(flow.message).find(key=>!Object.hasOwn(systemFields,key)&&!customKeys.has(key)):''
  return unknown?'Variável não cadastrada: {{'+unknown+'}}.':''
}

export function selectFlow(flows,event,fields=[],savedFields={}) {
  const candidates=flows.filter(flow=>flow.status==='live')
    .sort((a,b)=>Number(Boolean(b.post))-Number(Boolean(a.post)) || a.id.localeCompare(b.id))
  for (const flow of candidates) {
    const result=evaluate(flow,resolveFlow(flow,event,fields,savedFields))
    if (result.state === 'matched') return {flow,result}
  }
  return null
}
