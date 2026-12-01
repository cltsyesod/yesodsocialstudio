const normalize = value => String(value || '').normalize('NFKD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('pt-BR')
const word = /[\p{L}\p{N}_]+/gu
export const triggerNames = {comment:'Comentário no Instagram',dm:'Mensagem no Direct'}
export const actionNames = {reply:'Enviar Direct',handoff:'Passar para atendimento'}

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
  const message = String(flow.message || '').replaceAll('{{nome}}',()=>event.name || 'por aí')
  return {state:'matched',step:3,reason:'Gatilho e condições atendidos.',action:flow.action,message}
}

export function validateFlow(flow) {
  if (!flow.name?.trim() || !flow.account || !Object.hasOwn(triggerNames,flow.trigger)) return 'Preencha o nome, a conta e o gatilho.'
  if (!flow.keyword?.trim() || !['exact','contains'].includes(flow.match)) return 'Cadastre uma palavra-chave e a forma de comparação.'
  if (flow.trigger==='comment' && flow.post && !/^\d{5,30}$/.test(flow.post)) return 'Use o ID numérico do post ou deixe esse campo em branco.'
  if (!Object.hasOwn(actionNames,flow.action) || (flow.action==='reply' && !flow.message?.trim())) return 'Configure uma ação e a mensagem de Direct, se aplicável.'
  return ''
}

export function selectFlow(flows,event) {
  const candidates=flows.filter(flow=>flow.status==='live')
    .sort((a,b)=>Number(Boolean(b.post))-Number(Boolean(a.post)) || a.id.localeCompare(b.id))
  for (const flow of candidates) {
    const result=evaluate(flow,event)
    if (result.state === 'matched') return {flow,result}
  }
  return null
}
