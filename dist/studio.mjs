import {evaluate,validateFlow,triggerNames,actionNames,systemFields,fieldTypes,fieldKey,validFieldKey,validFieldValue,resolveFlow,messageKeys} from './workflow.mjs'
const $=selector=>document.querySelector(selector)
const main=$('#main'), dialog=$('#dialog')
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char])
const pages={inicio:'Visão geral',fluxos:'Automações',conteudo:'Produção de conteúdo',marca:'Perfil da marca',conexoes:'Contas e acessos'}
const stages={draft:['Briefing e copy','neutral'],review:['Em revisão','wait'],approved:['Aprovado','good'],published:['Publicado externamente','good']}
const flowStatus={draft:['Rascunho','neutral'],test:['Ativo em teste','wait'],live:['Ativo no Instagram','good'],paused:['Pausado','neutral']}
const original={
  orgs:[
    {id:'yesod',name:'Yesod Automation',audience:'Donos de empresas e responsáveis por vendas, atendimento e operação.',tone:'Direto, próximo e consultivo. Comece por uma situação concreta da rotina do cliente.',services:'Sites e landing pages\nCRM e processos comerciais\nWhatsApp e atendimento\nAutomações e integrações\nAssistentes de IA\nSistemas sob medida',guidelines:'Uma ideia por post. Explique o que muda na prática. Evite clichês, promessas vagas e números sem fonte. Use uma chamada para ação proporcional ao tema.',visual:'Fundo índigo quase preto, luz cobre, contraste alto e título branco. Logo no rodapé esquerdo e cérebro no canto superior direito, ambos pequenos. Retratos integrados ao cenário com os traços preservados.',background:'#17132e',accent:'#ff9658',yesod:true},
    {id:'fitness',name:'Animal Fitness Club · exemplo',audience:'Pessoas interessadas em aulas e atividade física.',tone:'Acolhedor, claro e direto.',services:'Aulas e bem-estar',guidelines:'Use uma chamada para conhecer uma aula. Evite promessas de resultados físicos.',visual:'Tons profundos e luz suave. Mostre movimento com naturalidade.',background:'#14273a',accent:'#86e4c3'}
  ],
  accounts:[{id:'yesod-test',org:'yesod',label:'@yesodautomation.demo'},{id:'fitness-test',org:'fitness',label:'@animalfitness.demo'}],
  flows:[{id:'f-demo',org:'yesod',account:'yesod-test',name:'Comentou CRM, recebe os próximos passos',trigger:'comment',post:'',match:'exact',keyword:'CRM',action:'reply',message:'Olá, {{nome}}! Onde você acompanha os retornos dos seus orçamentos hoje? Conte pra gente para indicarmos um caminho.',status:'draft'}],
  posts:[
    {id:'demo-crm',org:'yesod',theme:'CRM e processos comerciais',brief:'Mostrar como acompanhar o retorno dos orçamentos sem depender da memória da equipe.',title:'O orçamento foi enviado. Quem ficou de retornar?',caption:'O cliente pediu orçamento na terça. A proposta foi enviada na quarta. Na sexta, ninguém sabia se já era hora de fazer o retorno.\n\nCom um CRM, cada proposta fica com um responsável, um prazo e um próximo passo. A equipe abre a lista e sabe quais conversas precisam de atenção.\n\nComo vocês controlam os retornos hoje?',direction:'Ambiente editorial índigo e cobre, com uma pasta translúcida e uma linha de luz que sugere continuidade.',status:'draft',art:'',auditedAt:null},
    {id:'demo-integra',org:'yesod',theme:'Integrações',brief:'Explicar como dados de formulários podem entrar no CRM automaticamente.',title:'O formulário já entregou os dados.',caption:'O pedido chega pelo formulário. A equipe abre a mensagem, copia os dados e digita tudo no CRM. Uma integração pode cadastrar o contato, organizar o pedido e avisar quem vai dar retorno. Tudo começa onde o cliente já respondeu.',direction:'Cubo de vidro e linhas cobre, com fundo índigo.',status:'review',art:'',auditedAt:null}
  ],
  logs:[]
}
const storage='yesod-studio-rebuild-v1'
let data=structuredClone(original)
try {const saved=JSON.parse(localStorage.getItem(storage));if(saved?.orgs?.length)data=saved} catch {}
let orgId=data.orgs[0].id
let editor=null, flowTab='rules', flowSearch=''
let privateMode=false, revision=null, available=false, liveAccounts=[], artReady=false, liveLogs=[], saving=false, toastTimer
const page=()=>Object.hasOwn(pages,location.hash.slice(1))?location.hash.slice(1):'inicio'
const brand=()=>data.orgs.find(org=>org.id===orgId) || data.orgs[0]
const scoped=key=>data[key].filter(item=>item.org===brand().id)
const ident=()=>crypto.randomUUID()
const byAccount=id=>data.accounts.find(account=>account.id===id)?.label || 'Conta indisponível'
const canLive=id=>privateMode && liveAccounts.some(item=>item.id===id&&item.org===brand().id)
const icons={"eye":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d='M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z'/><circle cx='12' cy='12' r='2'/></svg>","play":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d='m8 5 12 7-12 7z'/></svg>","edit":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d='m14 5 5 5M4 20l4-1L21 6l-3-3L5 16z'/></svg>","plus":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d='M5 12h14M12 5v14'/></svg>","trash":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d='M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5'/></svg>","trigger":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d='m13 2-9 12h7l-1 8 10-12h-7z'/></svg>","filter":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d='M3 5h18l-7 8v5l-4 2v-7z'/></svg>","message":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d='M3 5h18v11H9l-6 4zM7 9h10m-10 3h7'/></svg>","channel":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d='m3 11 18-7-7 17-3-8zM11 13 21 4'/></svg>","search":"<svg class=\"ui-icon\" viewBox=\"0 0 24 24\" aria-hidden=\"true\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx='10.5' cy='10.5' r='5.5'/><path d='m15 15 5 5'/></svg>"}
const toLabel=(value,choices)=>choices[value]||value
const status=(value,choices)=>{const item=choices[value]||[value,'neutral'];return pill(...item)}
const longDate=value=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(value))
const color=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(value||'')?value:fallback
const imageSource=value=>typeof value==='string'&&/^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/.test(value)?value:''
const field=(label,contents)=>'<label>'+label+contents+'</label>'
const input=(name,value='',settings='')=>'<input name="'+name+'" value="'+esc(value)+'" '+settings+'>'
const textarea=(name,value='',settings='')=>'<textarea name="'+name+'" '+settings+'>'+esc(value)+'</textarea>'
const select=(name,choices,selected='')=>'<select name="'+name+'">'+Object.entries(choices).map(([key,label])=>'<option value="'+esc(key)+'" '+(key===selected?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select>'
const button=(label,action,id='',variant='',icon='')=>'<button type="button" class="btn '+variant+'" data-action="'+action+'" data-id="'+esc(id)+'">'+(icons[icon]||'')+esc(label)+'</button>'
const submit=label=>'<button class="btn primary" type="submit">'+esc(label)+'</button>'
const pill=(label,variant='')=>'<span class="pill '+variant+'">'+esc(label)+'</span>'
const lead=(title,detail,actions='')=>'<div class="lead"><div><h1>'+title+'</h1><p>'+detail+'</p></div><div class="actions">'+actions+'</div></div>'
const head=(title,detail='',actions='')=>'<div class="section-head"><div><h2>'+title+'</h2>'+(detail?'<small>'+detail+'</small>':'')+'</div><div class="actions">'+actions+'</div></div>'
const empty=text=>'<p class="empty">'+text+'</p>'
const routes=()=>Object.fromEntries(scoped('accounts').map(account=>[account.id,account.label]))

function toast(message){
  const box=$('#toast')
  box.textContent=message;box.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>{box.hidden=true},4500)
}

async function api(route,body){
  const r=await fetch('/api/workspace?route='+route,body===undefined?{cache:'no-store'}:{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)
  })
  if(!r.ok){const result=await r.json().catch(()=>({}));throw Error(result.error||'O serviço não concluiu a operação.')}
  return r
}

async function loadPrivate(){
  const state=await (await api('workspace')).json()
  revision=state.revision
  data=state.data || structuredClone(original)
  if(!data.orgs.some(org=>org.id===orgId))orgId=data.orgs[0].id
  privateMode=true;artReady=state.art;liveAccounts=state.live
}

async function change(mutation,result){
  if(saving)throw Error('Aguarde o salvamento atual.')
  const draft=structuredClone(data)
  mutation(draft)
  draft.logs=draft.logs.slice(0,260)
  saving=true
  try{
    if(privateMode){
      const saved=await (await api('workspace',{revision,data:draft})).json()
      revision=saved.revision
    }else localStorage.setItem(storage,JSON.stringify(draft))
    data=draft
    render()
    if(result)toast(result)
  }finally{saving=false}
}

function modal(title,body,action,handler){
  dialog.innerHTML='<div class="dialog-head"><h2 id="modal-title">'+esc(title)+'</h2>'+button('Fechar','close')+'</div>'+
    '<form class="dialog-body">'+body+(action?'<div class="actions">'+submit(action)+'</div>':'')+'<output class="modal-feedback" aria-live="polite"></output></form>'
  const form=dialog.querySelector('form')
  form.onsubmit=async event=>{
    event.preventDefault()
    const actionButton=event.submitter
    if(actionButton)actionButton.disabled=true
    const output=form.querySelector('output')
    output.textContent=''
    try{await handler?.(new FormData(form),form)}
    catch(error){output.textContent=error.message||'Algo falhou. Tente novamente.'}
    finally{if(actionButton)actionButton.disabled=false}
  }
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  return form
}

function render(){
  $('#workspace').innerHTML=data.orgs.map(org=>'<option value="'+esc(org.id)+'" '+(org.id===brand().id?'selected':'')+'>'+esc(org.name)+'</option>').join('')
  $('#crumb').textContent=brand().name
  $('#crumb-page').textContent=pages[page()]
  $('#environment').textContent=privateMode?'Ambiente privado':'Dados locais'
  $('#session-label').textContent=privateMode?'Sessão autenticada':'Dados neste navegador'
  document.querySelectorAll('.rail nav a').forEach(item=>{
    if(item.hash==='#'+page())item.setAttribute('aria-current','page')
    else item.removeAttribute('aria-current')
  })
  main.innerHTML={inicio:overview,fluxos:()=>editor?flowCanvas():flowsPage(),conteudo:contentPage,marca:brandPage,conexoes:connections}[page()]()
  if(page()==='marca')$('#brand-form').onsubmit=saveBrand
  if(page()==='fluxos'&&editor)bindCanvas()
  const search=$('#flow-search')
  if(search)search.oninput=event=>{
    flowSearch=event.target.value
    $('#flow-results').innerHTML=flowCards()
  }
}

function overview(){
  const counts=[['Automações ativas',scoped('flows').filter(x=>['test','live'].includes(x.status)).length,'Nas contas desta organização'],['Em aprovação',scoped('posts').filter(x=>x.status==='review').length,'Na fila de conteúdo'],['Contas cadastradas',scoped('accounts').length,'Perfis vinculados à organização']]
  return lead('Visão geral','Acompanhe as automações e a produção de conteúdo desta organização.')+
    '<div class="grid">'+counts.map(([title,n,detail])=>'<article class="tile"><h2>'+title+'</h2><strong>'+n+'</strong><small>'+detail+'</small></article>').join('')+'</div>'+
    '<div class="columns"><section class="panel">'+head('Fila de aprovação','Posts enviados para revisão.','<a class="btn" href="#conteudo">Abrir produção</a>')+
    (scoped('posts').filter(x=>x.status==='review').map(post=>'<div class="row"><div><strong>'+esc(post.title||post.theme)+'</strong><small>'+esc(post.theme)+'</small></div>'+button('Revisar','post',post.id)+'</div>').join('')||empty('Nenhum post aguardando aprovação.'))+
    '</section><section class="panel">'+head('Automações','Respostas ligadas a uma conta e a uma regra.','<a href="#fluxos" class="btn">Ver fluxos</a>')+
    '<div class="notice">'+(privateMode?'Use o histórico de execuções para conferir o retorno da Meta.':'Teste as regras com eventos de exemplo. Envio real fica disponível na área privada após vincular a Meta.')+'</div></section></div>'
}

const flowName={trigger:'Gatilho',filter:'Filtro',message:'Mensagem',channel:'Canal'}
const flowKeys=Object.keys(flowName)
const isActive=flow=>['test','live'].includes(flow.status)
const toggle=(label,action,on,id='')=>'<button type="button" class="switch" role="switch" aria-label="'+esc(label)+
  '" aria-checked="'+on+'" data-action="'+action+'" data-id="'+esc(id)+'"><span></span></button>'
function summary(flow,key){
  if(key==='trigger')return triggerNames[flow.trigger]||'Selecione um evento'
  if(key==='filter')return flow.keyword?((flow.match==='contains'?'Contém ':'Texto exato ')+'“'+flow.keyword+'”'+(flow.post?' · post '+flow.post:'')):'Defina a palavra-chave'
  if(key==='message')return flow.action==='handoff'?'Registrar atendimento':flow.message||'Escreva a mensagem'
  return flow.account?(flow.action==='handoff'?'Atendimento · ':'Instagram Direct · ')+byAccount(flow.account):'Selecione uma conta'
}
const nodeLabel=key=>'<strong><span class="step-icon">'+icons[key]+'</span>'+flowName[key]+'</strong>'

const organizationFields=()=>Array.isArray(brand().fields)?brand().fields:[]
const customLabels=()=>Object.fromEntries(organizationFields().map(item=>[item.key,item.label]))
const fieldDefinition=key=>organizationFields().find(item=>item.key===key)
const contactValues=(organization,account,contact)=>organization.contacts?.find(item=>item.account===account&&item.id===contact)?.values||{}
const templateFields=()=>({...systemFields,...customLabels()})
function fieldInput(definition,name,value=''){
  if(definition.type==='boolean')return select(name,{'':'Em branco',Sim:'Sim','Não':'Não'},value)
  return input(name,value,definition.type==='date'?'type="date"':definition.type==='number'?'inputmode="decimal" maxlength="40"':'maxlength="250"')
}
function variablePage(){
  const list=organizationFields()
  return '<div class="columns"><section class="panel">'+head('Campos personalizados','Variáveis reutilizáveis nas automações desta organização.',button('+ Novo campo','new-variable','','primary'))+
    (list.map(item=>'<div class="row"><div><strong>'+esc(item.label)+'</strong><small><code>{{'+esc(item.key)+'}}</code> · '+esc(fieldTypes[item.type])+
      (item.fallback?' · padrão: '+esc(item.fallback):'')+'</small></div>'+button('Editar','edit-variable',item.key)+'</div>').join('')||
      empty('Crie um campo como cidade, serviço de interesse ou número do pedido.'))+
    '<div class="row"><div><strong>Valores por contato</strong><small>Associe valores a um ID de contato e a uma conta do Instagram.</small></div>'+button('Editar contato','edit-contact')+'</div></section>'+
    '<section class="panel">'+head('Campos do sistema','Preenchidos com os dados disponíveis no evento e na conta.')+
    Object.entries(systemFields).map(([key,label])=>'<div class="row"><strong>'+esc(label)+'</strong><code>{{'+key+'}}</code></div>').join('')+
    '<small>Nome e sobrenome dependem dos dados disponíveis. Telefone e e-mail podem ser cadastrados como campos personalizados.</small></section></div>'
}
function editVariable(existing){
  const organization=brand()
  const types=existing?{[existing.type]:fieldTypes[existing.type]}:fieldTypes
  const host=modal(existing?'Editar campo':'Novo campo personalizado',
    field('Nome do campo',input('label',existing?.label,'required maxlength="60" placeholder="Ex.: Serviço de interesse"'))+
    field('Tipo',select('type',types,existing?.type||'text'))+
    '<div id="field-fallback"></div>',
    'Salvar campo',async values=>{
      const label=String(values.get('label')).trim(), type=String(values.get('type'))
      const key=existing?.key||'campo_'+fieldKey(label).slice(0,40), fallback=String(values.get('fallback')||'').trim()
      if(!label||!validFieldKey(key))throw Error('Comece o nome do campo com uma letra.')
      if(!existing&&organizationFields().some(item=>item.key===key))throw Error('Já existe um campo com essa variável.')
      if(organizationFields().length>=40&&!existing)throw Error('Limite de 40 campos por organização.')
      if(!validFieldValue(fallback,type))throw Error('O valor padrão não corresponde ao tipo do campo.')
      const value={key,label,type,fallback}
      await change(next=>{
        const target=next.orgs.find(item=>item.id===organization.id)
        target.fields=existing?(target.fields||[]).map(item=>item.key===key?value:item):[...(target.fields||[]),value]
      },'Campo salvo.')
      dialog.close()
    })
  const draw=()=>{host.querySelector('#field-fallback').innerHTML=field('Valor se o contato não tiver o campo',fieldInput({type:host.elements.type.value},'fallback',existing?.fallback))}
  host.elements.type.onchange=draw;draw()
}
function editContact(){
  const defs=organizationFields(), organization=brand()
  if(!defs.length)throw Error('Crie um campo antes de cadastrar valores por contato.')
  if(!scoped('accounts').length)throw Error('Cadastre uma conta em Contas e acessos.')
  const form=modal('Campos do contato',
    field('Conta do Instagram',select('account',routes()))+
    field('ID do contato recebido no Instagram',input('contact','','required inputmode="numeric" pattern="[0-9]{5,30}" maxlength="30"'))+
    (!privateMode?'<small>Na prévia, use IDs e informações fictícias.</small>':'')+
    '<button type="button" class="btn" data-load-contact>Carregar campos</button><div class="forms" data-contact-fields></div>',
    'Salvar valores',async fields=>{
      const account=String(fields.get('account')), id=String(fields.get('contact'))
      const values=Object.fromEntries(defs.map(item=>[item.key,String(fields.get(item.key)||'').trim()]).filter(([,value])=>value!==''))
      if(form.dataset.loaded!==account+':'+id)throw Error('Carregue os campos desta conta e contato antes de salvar.')
      if(defs.some(item=>!validFieldValue(values[item.key]||'',item.type)))throw Error('Confira o tipo dos valores informados.')
      await change(next=>{
        const target=next.orgs.find(item=>item.id===organization.id), list=target.contacts||[]
        if(list.length>=250&&!list.some(item=>item.account===account&&item.id===id))throw Error('Limite de 250 contatos por organização.')
        target.contacts=list.filter(item=>!(item.account===account&&item.id===id))
        if(Object.keys(values).length)target.contacts.push({account,id,values})
      },'Dados do contato salvos.')
      dialog.close()
    })
  form.querySelector('[data-load-contact]').onclick=()=>{
    const id=form.elements.contact.value
    if(!/^\d{5,30}$/.test(id)){form.elements.contact.reportValidity();return}
    const account=form.elements.account.value, values=contactValues(organization,account,id)
    form.dataset.loaded=account+':'+id
    form.querySelector('[data-contact-fields]').innerHTML=defs.map(item=>field(esc(item.label),fieldInput(item,item.key,values[item.key]))).join('')
  }
}
function messagePicker(){
  return '<div class="variable-picker">'+field('Variáveis na mensagem',select('variableChoice',{'':'Escolha uma variável',...templateFields()}))+
    '<button type="button" class="btn" data-insert-variable>{} Inserir</button></div>'+
    '<small>Posicione o cursor e escolha um campo. Use Prévia para conferir os valores.</small>'
}
function previewEvent(inputs){
  const event=Object.fromEntries(inputs)
  return {...event,accountLabel:byAccount(event.account)}
}
function runPreview(flow,event,overrides={}){
  const organization=brand()
  return evaluate(flow,resolveFlow(flow,event,organizationFields(),{...contactValues(organization,event.account,event.contactId),...overrides}))
}

function flowsPage(){
  const on=brand().autoEnabled===true
  const heading=lead('Automações','Gerencie regras para comentários e mensagens do Instagram.',
    flowTab==='rules'?button('Nova automação','flow','','primary','plus'):'')
  const tabs='<div class="channel-tabs" aria-label="Área de automações">'+
    [['rules','Automações'],['variables','Variáveis'],['history','Histórico']].map(([id,name])=>'<button type="button" data-action="flow-tab" data-id="'+id+
      '" aria-pressed="'+(flowTab===id)+'">'+name+'</button>').join('')+'</div>'
  if(flowTab==='variables')return heading+tabs+variablePage()
  if(flowTab==='history')return heading+tabs+'<section class="panel">'+head('Histórico de execuções','Resultados dos testes e envios do Instagram.',privateMode?button('Atualizar','logs'):'')+history()+'</section>'
  const rules=scoped('flows')
  return heading+tabs+'<section class="panel automatic-card"><div><h2>Envio automático '+pill(on?'Ligado':'Desligado',on?'good':'neutral')+'</h2>'+
    '<p>Responde a eventos do Instagram nas contas autorizadas, conforme as regras ativas.</p></div>'+
    '<div class="actions">'+toggle('Envio automático da organização','auto-toggle',on)+button('Prévia geral','flow-preview-all','','','eye')+'</div></section>'+
    '<div class="flow-heading"><h2>Regras da organização <span class="count">'+rules.length+'</span></h2>'+
    '<label class="flow-search">'+icons.search+'<input type="search" id="flow-search" aria-label="Buscar automações" value="'+esc(flowSearch)+'" placeholder="Buscar automações"></label></div>'+
    '<div id="flow-results" aria-live="polite">'+flowCards()+'</div>'
}

function flowCards(){
  const key=flowSearch.trim().toLocaleLowerCase('pt-BR')
  const rules=scoped('flows').filter(flow=>!key||[flow.name,flow.keyword,byAccount(flow.account)].some(value=>String(value||'').toLocaleLowerCase('pt-BR').includes(key)))
  return rules.map(flow=>'<article class="panel flow library-flow"><div class="flow-title"><div class="flow-title-label">'+
    toggle(flow.name,'library-flow-toggle',isActive(flow),flow.id)+'<div class="flow-name"><h3>'+esc(flow.name)+'</h3><small>'+esc(byAccount(flow.account))+'</small></div>'+
    pill(flow.status==='test'?'Ligada em teste':isActive(flow)?'Ligada':'Desligada',isActive(flow)?'good':'neutral')+'</div>'+
    '<div class="actions">'+button('Prévia','test',flow.id,'','eye')+button('Testar envio','execute-test',flow.id,'','play')+
    button('Editar','flow',flow.id,'','edit')+
    '<button type="button" class="btn warn icon-button" aria-label="Excluir '+esc(flow.name)+'" data-action="delete-flow" data-id="'+esc(flow.id)+'">'+icons.trash+'</button></div></div>'+
    '<div class="library-steps">'+flowKeys.map((key,index)=>'<div class="library-node node-'+key+'">'+nodeLabel(key)+'<span class="step-summary">'+esc(summary(flow,key))+'</span></div>'+
      (index<3?'<span class="library-arrow" aria-hidden="true">→</span>':'')).join('')+'</div></article>').join('')||
    '<div class="panel">'+empty(key?'Nenhuma regra corresponde à busca.':'Nenhuma automação cadastrada.')+'</div>'
}

function previewAll(){
  if(!scoped('accounts').length)return addAccount()
  modal('Prévia geral',field('Conta do evento',select('account',routes()))+field('Gatilho',select('trigger',triggerNames))+
    field('Palavra ou comentário',textarea('text','','required maxlength="850"'))+
    field('ID do post · opcional',input('post','','inputmode="numeric" maxlength="30"'))+
    '<div class="trace" data-result aria-live="polite"></div>','Ver resultado',(fields,form)=>{
      const event={...previewEvent(fields),name:'Marina',username:'marina.demo'}
      const candidates=scoped('flows').filter(flow=>isActive(flow)&&flow.account===event.account&&flow.trigger===event.trigger)
        .sort((a,b)=>Number(Boolean(b.post))-Number(Boolean(a.post)) || a.id.localeCompare(b.id))
      const chosen=candidates.find(flow=>runPreview(flow,event).state==='matched')
      form.querySelector('[data-result]').innerHTML=candidates.map(flow=>{
        const result=runPreview(flow,event)
        const detail=flow===chosen?(result.action==='reply'?result.message:'Encaminhar ao atendimento.'):
          result.state==='matched'?'Outra automação tem prioridade neste evento.':result.reason
        return '<p><strong>'+esc(flow.name)+'</strong>'+esc(detail)+'</p>'
      }).join('')||empty('Nenhuma automação ligada para essa conta e evento.')
    })
}

async function toggleAutomatic(){
  const current=brand()
  const enable=!(current.autoEnabled===true)
  const update=()=>{
    return change(next=>{next.orgs.find(item=>item.id===current.id).autoEnabled=enable},enable?'Envio automático ligado.':'Envio automático pausado.')
  }
  if(enable&&privateMode&&scoped('flows').some(flow=>flow.status==='live')){
    modal('Ligar envio automático','<p>As automações já ligadas em contas reais poderão responder aos novos eventos do Instagram.</p>','Confirmar',async()=>{
      await update(); dialog.close()
    })
    return
  }
  await update()
}

function toggleRule(flow){
  if(isActive(flow))return setFlowState(flow,'paused')
  if(canLive(flow.account)){
    modal('Ligar automação','<p>Escolha se a regra deve responder no Instagram ou ficar disponível só para testes.</p>'+
      field('Modo de ativação',select('mode',{test:'Teste local',live:'Instagram real'})),'Ligar',async fields=>{
        await setFlowState(flow,fields.get('mode'))
        dialog.close()
      })
    return
  }
  return setFlowState(flow,'test')
}

function history(){
  const accounts=new Set(scoped('accounts').map(x=>x.id))
  const real=liveLogs.filter(item=>accounts.has(item.account)).map(item=>({title:item.flow_name,detail:item.detail,state:item.state,at:item.created_at,live:true}))
  const entries=[...real,...scoped('logs')].sort((a,b)=>new Date(b.at)-new Date(a.at)).slice(0,12)
  const labels={matched:'Passou no teste',ignored:'Filtrado',sent:'Enviado',failed:'Falhou',handoff:'Atendimento',processing:'Processando',uncertain:'Sem confirmação'}
  return entries.map(item=>'<div class="row"><div><strong>'+esc(item.title)+'</strong><small>'+esc(item.detail)+'</small><small>'+longDate(item.at)+'</small></div>'+
    pill(labels[item.state]||'Execução',item.state==='failed'?'fail':item.live?'good':'neutral')+'</div>').join('')||empty('Execute um teste para ver o percurso da regra.')
}

function editFlow(existing){
  if(!scoped('accounts').length){addAccount();return}
  editor={selected:'trigger',original:existing?.id||null,flow:structuredClone(existing||{name:'',account:scoped('accounts')[0].id,
    trigger:'comment',post:'',keyword:'',match:'exact',action:'reply',message:'',status:'draft',org:brand().id})}
  render()
}

function flowCanvas(){
  const {flow,selected}=editor
  const configs={
    trigger:field('Quando começa',select('trigger',triggerNames,flow.trigger)),
    filter:'<div class="form-pair">'+field('Palavra-chave',input('keyword',flow.keyword,'maxlength="80"'))+
      field('Comparação',select('match',{exact:'Texto exato',contains:'Contém a palavra ou frase'},flow.match))+'</div>'+
      (flow.trigger==='comment'?field('ID do post · opcional',input('post',flow.post,'inputmode="numeric" maxlength="30"')):'')+
      field('Campo extra · opcional',select('fieldFilter',{'':'Sem campo extra',...customLabels()},flow.fieldFilter||''))+
      (fieldDefinition(flow.fieldFilter)?field('Valor do campo deve ser igual a',fieldInput(fieldDefinition(flow.fieldFilter),'fieldEquals',flow.fieldEquals)):'')+
      '<small>Para seguir, a palavra-chave e o campo extra precisam corresponder.</small>',
    message:field('Ação',select('action',actionNames,flow.action))+
      (flow.action==='reply'?field('Resposta do Direct',textarea('message',flow.message,'maxlength="900" placeholder="Olá, {{nome}}!…"'))+
      messagePicker():
      '<small>A solicitação fica registrada no histórico para atendimento pela caixa de entrada do Instagram.</small>'),
    channel:field('Conta do Instagram',select('account',routes(),flow.account))+
      '<small>O fluxo só aceita eventos da conta selecionada.</small>'
  }
  const card=key=>'<button type="button" class="canvas-node node-'+key+'" aria-pressed="'+(selected===key)+
    '" data-action="canvas-select" data-id="'+key+'"><span class="node-port port-in"></span>'+nodeLabel(key)+
    '<span data-node-summary="'+key+'">'+esc(summary(flow,key))+'</span><span class="node-port port-out"></span></button>'
  return '<div class="editor-toolbar"><div class="editor-name">'+button('Automações','canvas-exit')+
    field('Nome da automação',input('name',flow.name,'id="flow-name" maxlength="100" placeholder="Nome da automação"'))+
    '</div><div class="actions">'+button('Prévia','canvas-preview')+button('Salvar automação','canvas-save','','primary')+'</div></div>'+
    '<div class="editor-layout"><section class="canvas-frame panel"><header class="canvas-header"><h2>Fluxo da automação</h2><small>Selecione um bloco para editar</small></header><div class="board-canvas">'+
    '<div class="canvas-content"><div class="canvas-path">'+
    card('trigger')+'<div class="canvas-link" aria-hidden="true">→</div>'+
    '<div class="canvas-branch">'+card('filter')+'<div class="down-path"><span>Não</span></div>'+
    '<div class="stop-node">Encerrar</div></div><div class="canvas-link has-label"><small>Sim</small><span aria-hidden="true">→</span></div>'+
    card('message')+'<div class="canvas-link" aria-hidden="true">→</div>'+card('channel')+'</div></div></div></section>'+
    '<aside class="panel inspector">'+head(flowName[selected])+
    '<form id="canvas-settings" class="forms">'+configs[selected]+'</form></aside></div>'
}

function bindCanvas(){
  $('#flow-name').oninput=event=>{editor.flow.name=event.target.value}
  const form=$('#canvas-settings')
  form.onsubmit=event=>event.preventDefault()
  const insert=form.querySelector('[data-insert-variable]')
  if(insert)insert.onclick=()=>{
    const selected=form.elements.variableChoice.value
    if(!selected)return
    const message=form.elements.message
    const token='{{'+selected+'}}'
    const start=message.selectionStart,end=message.selectionEnd
    if(message.value.length-(end-start)+token.length>900){toast('O texto ultrapassa o limite do editor.');return}
    message.setRangeText(token,start,end,'end')
    editor.flow.message=message.value
    $('[data-node-summary="message"]').textContent=summary(editor.flow,'message')
    message.focus()
  }
  form.oninput=event=>{
    const target=event.target
    if(!target.name||target.name==='variableChoice')return
    editor.flow[target.name]=target.value
    if(target.name==='trigger'&&target.value!=='comment')editor.flow.post=''
    if(target.name==='fieldFilter')editor.flow.fieldEquals=''
    if(['trigger','action','account','fieldFilter'].includes(target.name)){render();return}
    for(const key of flowKeys)$('[data-node-summary="'+key+'"]').textContent=summary(editor.flow,key)
  }
}

async function saveCanvas(){
  const {flow,original}=editor
  const error=validateFlow(flow,organizationFields())
  if(error)throw Error(error)
  const candidate={...flow,name:flow.name.trim(),id:original||ident(),status:flow.status==='live'?'paused':flow.status}
  await change(next=>{
    next.flows=original?next.flows.map(item=>item.id===original?candidate:item):[candidate,...next.flows]
  },flow.status==='live'?'Automação editada e pausada para novo teste.':'Automação salva.')
  editor=null
  render()
}

function testFlow(flow,record=false){
  const fields=field('Conta do evento',select('account',routes(),flow.account))+
    field('Evento de exemplo',select('trigger',triggerNames,flow.trigger))+
    field('ID do post',input('post',flow.post,'maxlength="30"'))+
    '<div class="form-pair">'+field('Nome de exemplo',input('name','Marina Santos','maxlength="70"'))+
    field('Usuário de exemplo',input('username','marina.demo','maxlength="35"'))+'</div>'+
    field('ID do contato de exemplo',input('contactId','12345678','maxlength="30" inputmode="numeric"'))+
    organizationFields().filter(item=>messageKeys(flow.message).includes(item.key)||flow.fieldFilter===item.key)
      .map(item=>field(esc(item.label)+' · valor de teste',fieldInput(item,item.key))).join('')+
    field('Texto recebido',textarea('text',flow.keyword,'required maxlength="850"'))+'<div class="trace" data-result aria-live="polite"></div>'
  modal((record?'Testar envio · ':'Prévia · ')+(flow.name||'Nova automação'),fields,record?'Executar teste':'Ver resultado',async(inputs,form)=>{
    const overrides=Object.fromEntries(organizationFields().flatMap(item=>{
      const value=String(inputs.get(item.key)||'').trim()
      if(value&&!validFieldValue(value,item.type))throw Error('Confira o valor de '+item.label+'.')
      return value?[[item.key,value]]:[]
    }))
    const result=runPreview(flow,previewEvent(inputs),overrides)
    const labels=['Gatilho e conta','Condição','Ação','Resultado']
    const renderResult=(label,text)=>'<p><strong>'+label+'</strong>'+esc(text)+'</p>'
    const steps=result.state==='matched'?[renderResult(labels[0],'Evento reconhecido em '+byAccount(flow.account)),renderResult(labels[1],'Condições atendidas.'),
      renderResult(labels[2],toLabel(result.action,actionNames)),renderResult(labels[3],result.action==='reply'?result.message:'O atendimento receberia uma entrada no histórico.')]:
      [renderResult(labels[result.step],result.reason)]
    const variables=messageKeys(flow.message).filter(key=>Object.hasOwn(result.values||{},key))
      .map(key=>'<li><code>{{'+esc(key)+'}}</code><span>'+esc(result.values[key]||'Em branco')+'</span></li>').join('')
    form.querySelector('[data-result]').innerHTML=steps.join('')+(variables?'<ul class="resolved-values">'+variables+'</ul>':'')
    if(record)await change(next=>{next.logs.unshift({org:brand().id,title:flow.name,detail:result.reason,state:result.state,at:Date.now()})})
  })
}

async function setFlowState(flow,next){
  const validation=validateFlow(flow,organizationFields())
  if(validation&&next!=='paused')throw Error(validation)
  await change(draft=>{draft.flows.find(x=>x.id===flow.id).status=next},next==='live'?'Fluxo ativo no Instagram.':next==='paused'?'Fluxo pausado.':'Fluxo ativo em teste.')
}

function postArt(post,profile=post.visual||brand()){
  const photo=imageSource(post.art)
  return '<div class="art" style="background:'+color(profile.background,'#191630')+'">'+
    (photo?'<img class="art-photo" src="'+photo+'" alt="">':'')+
    '<small style="color:'+color(profile.accent,'#ff9658')+'">'+esc(post.theme)+'</small><strong>'+esc(post.title||'Seu título entra aqui')+'</strong>'+
    brandMarks(profile)+'</div>'
}

function brandMarks(profile){
  const logo=imageSource(profile.logo), icon=imageSource(profile.icon)
  const mark=(kind,source,fallback,alt)=>source||profile.yesod?
    '<span class="'+kind+(source?' custom':'')+'"><img src="'+(source||fallback)+'" alt="'+alt+'"></span>':''
  return mark('mark',logo,'assets/yesod-wordmark.webp','Logo da marca')+
    mark('mini-brain',icon,'assets/yesod-brain.webp','')
}

async function downloadArt(post){
  const profile=post.visual||brand(), canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=1350
  const ctx=canvas.getContext('2d')
  const load=async src=>{
    const img=new Image()
    img.src=src
    await img.decode()
    return img
  }
  const picture=await load(post.art)
  const cover=Math.max(1080/picture.width,1350/picture.height)
  ctx.drawImage(picture,(1080-picture.width*cover)/2,(1350-picture.height*cover)/2,picture.width*cover,picture.height*cover)
  const gradient=ctx.createLinearGradient(0,0,1080,1050)
  gradient.addColorStop(0,'#141125ee');gradient.addColorStop(.49,'#141125a0');gradient.addColorStop(1,'#14112518')
  ctx.fillStyle=gradient;ctx.fillRect(0,0,1080,1350)
  const title=post.title
  const wrap=(text,max)=>{
    const lines=['']
    for(const word of text.split(/\s+/)){
      const last=lines.length-1
      const segment=(lines[last]+' '+word).trim()
      if(lines[last]&&ctx.measureText(segment).width>max)lines.push(word)
      else lines[last]=segment
    }
    return lines
  }
  let size=99, lines
  do{ctx.font='800 '+size+'px system-ui';lines=wrap(title,900);if(lines.length<=4)break;size-=6}while(size>45)
  const y=635-lines.length*size*.48
  ctx.fillStyle=color(profile.accent,'#ff9658');ctx.font='800 37px system-ui'
  wrap(post.theme.toLocaleUpperCase('pt-BR'),900).slice(0,2).forEach((part,index)=>ctx.fillText(part,86,y-66+index*37,900))
  ctx.font='800 '+size+'px system-ui';ctx.fillStyle='#fff'
  lines.forEach((line,index)=>ctx.fillText(line,86,y+34+index*size,900))
  const logo=imageSource(profile.logo),icon=imageSource(profile.icon)
  async function drawMark(src,fallback,crop,x,y,width,height){
    if(!src&&!profile.yesod)return
    const image=await load(src||fallback)
    ctx.save();ctx.beginPath();ctx.roundRect(x,y,width,height,Math.max(4,width*.06));ctx.clip()
    if(src){
      const scale=Math.min(width/image.width,height/image.height)
      ctx.drawImage(image,x+(width-image.width*scale)/2,y+(height-image.height*scale)/2,image.width*scale,image.height*scale)
    }else ctx.drawImage(image,...crop.map((n,index)=>n*(index%2?image.height:image.width)),x,y,width,height)
    ctx.restore()
  }
  await drawMark(logo,'assets/yesod-wordmark.webp',[.148,.421,.704,.201],86,1181,202,72)
  await drawMark(icon,'assets/yesod-brain.webp',[.097,.174,.805,.646],875,94,119,119)
  const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!file)throw Error('Não foi possível exportar a arte.')
  const target=URL.createObjectURL(file), anchor=document.createElement('a')
  anchor.href=target;anchor.download='post-yesod-social-studio.png'
  anchor.click()
  setTimeout(()=>URL.revokeObjectURL(target),3000)
}

function contentPage(){
  const groups=[['draft','Em produção'],['review','Para aprovar'],['approved','Aprovados']]
  return lead('Produção de conteúdo','Do briefing à peça pronta para revisão.',button('+ Novo briefing','brief','','primary'))+
    '<div class="board">'+groups.map(([stage,label])=>{
      const posts=scoped('posts').filter(item=>item.status===stage||stage==='approved'&&item.status==='published')
      return '<section class="lane lane-'+stage+'"><h2>'+label+' <span class="count">'+posts.length+'</span></h2>'+
        (posts.map(post=>'<article class="card">'+(post.art?postArt(post):pill(post.theme,'neutral'))+
          '<h3>'+esc(post.title||post.theme)+'</h3><p>'+esc((post.brief||post.caption||'').slice(0,135))+'</p>'+
          (post.status==='published'?status(post.status,stages):'')+button(post.status==='review'?'Revisar':'Abrir post','post',post.id)+'</article>').join('')||
          empty(stage==='draft'?'Crie um briefing para começar.':'Nenhum post nesta etapa.'))+'</section>'
    }).join('')+'</div>'
}

function newBrief(){
  modal('Novo briefing',field('Serviço ou tema',input('theme','','required maxlength="100"'))+
    field('O que este post precisa comunicar?',textarea('brief','','required maxlength="1600"'))+
    '<small>Inclua a situação, o objetivo e qualquer informação que precise aparecer. O perfil da organização entra no pedido automaticamente.</small>',
    'Criar briefing',async fields=>{
      const theme=String(fields.get('theme')).trim(), brief=String(fields.get('brief')).trim()
      if(!theme||!brief)throw Error('Preencha o tema e o objetivo.')
      const post={id:ident(),org:brand().id,theme,brief,title:'',caption:'',direction:'',status:'draft',art:''}
      await change(next=>{next.posts.unshift(post)},'Briefing criado.')
      editPost(post.id)
    })
}

const brandBrief=profile=>['Marca: '+profile.name,'Público: '+profile.audience,'Tom: '+profile.tone,'Serviços: '+profile.services,
  'Regras editoriais: '+profile.guidelines,'Direção visual: '+profile.visual,'Cores: '+profile.background+' e '+profile.accent].join('\n')

async function imageData(file,max=1080){
  if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('Use PNG, JPG ou WebP de até 12 MB.')
  const image=await createImageBitmap(file)
  try{
    const factor=Math.min(1,max/Math.max(image.width,image.height))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(image.width*factor));canvas.height=Math.max(1,Math.round(image.height*factor))
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
    const encoded=canvas.toDataURL('image/webp',0.8)
    if(encoded.length>900000)throw Error('A imagem é grande demais para salvar. Tente um arquivo menor.')
    return encoded
  }finally{image.close()}
}

function editPost(id){
  const post=scoped('posts').find(item=>item.id===id)
  if(!post)return
  const editable=['draft','review'].includes(post.status)
  const profile=post.visual||brand()
  let art=post.art||'', busy=false
  const stageActions=post.status==='draft'?button('Enviar para revisão','post-review',id,'primary'):
    post.status==='review'?button('Pedir ajuste','post-feedback',id)+button('Aprovar post','post-approve',id,'primary'):
    post.status==='approved'?button('Reabrir para ajuste','post-reopen',id)+button('Marcar como publicado','post-publish',id):''
  const form=modal(post.theme,status(post.status,stages)+'<div data-post-preview>'+postArt(post,profile)+'</div>'+
    (post.feedback?'<div class="notice">'+esc(post.feedback)+'</div>':'')+
    (editable?field('Briefing',textarea('brief',post.brief,'required maxlength="1600"'))+
      '<div class="actions">'+(artReady&&privateMode?'<button type="button" class="btn" data-generate-copy>Gerar sugestão de copy</button>':button('Ver briefing para IA','copy-brief',id))+'</div>'+
      field('Título da arte',input('title',post.title,'maxlength="105"'))+
      field('Legenda',textarea('caption',post.caption,'maxlength="2200"'))+
      field('Direção da peça',textarea('direction',post.direction,'maxlength="650"'))+
      field('Imagem de fundo · opcional',input('artUpload','','type="file" accept="image/png,image/jpeg,image/webp"'))+
      (artReady&&privateMode?'<div class="form-pair">'+field('Retrato · opcional',input('portrait','','type="file" accept="image/png,image/jpeg,image/webp"'))+
        field('Arte de referência · opcional',input('reference','','type="file" accept="image/png,image/jpeg,image/webp"'))+'</div>'+
        '<small>Se você pedir uma geração, o retrato e a referência enviados serão processados pelo OpenRouter.</small>'+
        '<div class="actions"><button type="button" class="btn" data-generate-art>Gerar arte para este post</button><button type="button" class="btn primary" data-generate-proposal>Gerar copy e arte</button></div>':''):
      '<p>'+esc(post.caption).replaceAll('\n','<br>')+'</p>'+
      (post.art?button('Baixar arte','download-art',id):'')+
      button('Copiar legenda','copy-caption',id))+
    '<div class="actions">'+stageActions+'</div>',
    editable?'Salvar alterações':'',async fields=>{
      if(busy)throw Error('Aguarde a operação atual.')
      const patch=Object.fromEntries(['brief','title','caption','direction'].map(key=>[key,String(fields.get(key)||'').trim()]))
      if(!patch.brief)throw Error('Preencha o briefing.')
      await change(next=>{Object.assign(next.posts.find(item=>item.id===id),patch,{art,visual:profile})},'Post salvo.')
      editPost(id)
    })
  if(!editable)return
  const preview=form.querySelector('[data-post-preview]')
  const output=form.querySelector('output')
  const draw=()=>{preview.innerHTML=postArt({...post,title:form.elements.title.value,art},profile)}
  const operation=async callback=>{
    if(busy)return
    busy=true
    output.textContent='Processando…'
    try{await callback();if(form.isConnected)output.textContent='Confira a prévia e salve o post.'}
    catch(error){if(form.isConnected)output.textContent=error.message}
    finally{busy=false}
  }
  form.oninput=event=>{if(event.target.name==='title')draw()}
  form.elements.artUpload.onchange=event=>{
    const file=event.target.files?.[0]
    if(file)operation(async()=>{art=await imageData(file);draw()})
  }
  const generateCopy=async()=>{
    if(!form.elements.brief.value.trim())throw Error('Escreva o briefing primeiro.')
    const result=await (await api('generate',{action:'copy',brand:brandBrief(profile),brief:post.theme+'. '+form.elements.brief.value,amount:1})).json()
    const piece=result.posts[0]
    if(!piece)throw Error('Nenhuma sugestão de copy foi devolvida.')
    for(const key of ['title','caption','direction'])form.elements[key].value=piece[key]
    draw()
  }
  const generateArt=async()=>{
    if(!form.elements.title.value.trim())throw Error('Defina um título primeiro.')
    const portrait=form.elements.portrait.files[0], reference=form.elements.reference.files[0]
    const [photo,ref]=await Promise.all([portrait?imageData(portrait):'',reference?imageData(reference):blueprintReference(profile)])
    const result=await api('generate',{action:'art',brand:brandBrief(profile),brief:post.theme+'. '+form.elements.brief.value,
      direction:form.elements.direction.value,photo,reference:ref})
    art=await imageData(await result.blob())
    draw()
  }
  form.querySelector('[data-generate-copy]')?.addEventListener('click',()=>operation(generateCopy))
  form.querySelector('[data-generate-art]')?.addEventListener('click',()=>operation(generateArt))
  form.querySelector('[data-generate-proposal]')?.addEventListener('click',()=>operation(async()=>{
    await generateCopy()
    if(!form.isConnected||!dialog.open)return
    output.textContent='Copy pronto. Compondo a arte…'
    await generateArt()
  }))
  form.hasPending=()=>busy
  form.hasEdits=()=>art!==post.art||['brief','title','caption','direction'].some(key=>form.elements[key].value!==String(post[key]||''))
}

async function blueprintReference(profile){
  if(imageSource(profile.reference))return profile.reference
  if(!profile.yesod)return ''
  const response=await fetch('assets/yesod-referencia-editorial.webp')
  if(!response.ok)throw Error('Não foi possível carregar a referência visual da Yesod.')
  return imageData(await response.blob())
}

function showBrief(post){
  const prompt=brandBrief(brand())+'\n\nTema: '+post.theme+'\nBriefing: '+post.brief+
    '\n\nEntregue um título curto, uma legenda pronta para publicar e uma direção de arte sem texto nem logos. Use uma situação concreta e não invente fatos.'
  modal('Briefing para IA',field('Texto reutilizável',textarea('prompt',prompt,'readonly rows="12"'))+
    '<div class="actions">'+button('Voltar ao post','post',post.id)+'</div>','Copiar briefing',async()=>{
      await navigator.clipboard.writeText(prompt)
      toast('Briefing copiado.')
    })
}

async function postStage(post,next,feedback){
  const form=dialog.querySelector('form')
  if(form?.hasPending?.()||form?.hasEdits?.())throw Error('Salve as alterações do post antes de avançar.')
  if(next==='review'&&post.status==='draft'&&(!post.title||!post.caption))throw Error('Preencha o título e a legenda antes de enviar para revisão.')
  if(next==='approved'&&!post.art)throw Error('Adicione a arte final antes de aprovar a peça.')
  await change(draft=>{
    const item=draft.posts.find(x=>x.id===post.id)
    item.status=next
    item.visual ||= brand()
    if(feedback)item.feedback=feedback
    if(next==='approved'||next==='published')item.auditedAt=Date.now()
  },'Etapa atualizada.')
  editPost(post.id)
}

function brandPage(){
  const org=brand()
  return lead('Perfil da marca','Defina a linguagem e a identidade que entram em cada novo briefing.')+
    '<form class="panel forms" id="brand-form">'+
      '<div class="form-pair">'+field('Nome da organização',input('name',org.name,'required maxlength="100"'))+
      field('Público',input('audience',org.audience,'maxlength="500"'))+'</div>'+
      field('Serviços e pilares',textarea('services',org.services,'maxlength="1000"'))+
      field('Tom de voz',textarea('tone',org.tone,'maxlength="700"'))+
      field('Regras editoriais e copy',textarea('guidelines',org.guidelines,'maxlength="1600"'))+
      field('Direção visual',textarea('visual',org.visual,'maxlength="1600"'))+
      '<div class="form-pair">'+field('Cor de fundo',input('background',color(org.background,'#191630'),'type="color"'))+
      field('Cor de destaque',input('accent',color(org.accent,'#ff9658'),'type="color"'))+'</div>'+
      '<div class="form-pair">'+field('Logo da marca',input('logoUpload','','type="file" accept="image/png,image/jpeg,image/webp"'))+
      field('Ícone da marca',input('iconUpload','','type="file" accept="image/png,image/jpeg,image/webp"'))+'</div>'+
      field('Arte de referência da organização',input('referenceUpload','','type="file" accept="image/png,image/jpeg,image/webp"'))+
      (imageSource(org.reference)||org.yesod?'<small>Há uma referência visual cadastrada.</small>':'')+
      '<div class="actions">'+submit('Salvar perfil')+'</div></form>'
}

async function saveBrand(event){
  event.preventDefault()
  const org=brand()
  const form=new FormData(event.target)
  const fields=Object.fromEntries(['name','audience','services','tone','guidelines','visual','background','accent'].map(key=>[key,String(form.get(key)||'').trim()]))
  if(!fields.name){toast('Informe o nome da organização.');return}
  const btn=event.submitter
  if(btn)btn.disabled=true
  try{
    await Promise.all(['reference','logo','icon'].map(async key=>{
      const file=form.get(key+'Upload')
      if(file?.size)fields[key]=await imageData(file,key==='reference'?900:480)
    }))
    await change(next=>{Object.assign(next.orgs.find(x=>x.id===org.id),fields)},'Perfil salvo.')
  }catch(error){toast(error.message)}
  finally{if(btn)btn.disabled=false}
}

function connections(){
  const organizationAccounts=scoped('accounts')
  return lead('Contas e acessos','Gerencie organizações, contas de teste e vínculos autorizados.',button('+ Organização','org')+button('+ Conta de teste','account','','primary'))+
    '<div class="columns"><section class="panel">'+head('Instagram da organização','Vínculos reais são autorizados na Meta.')+
    (organizationAccounts.map(account=>'<div class="row"><div><strong>'+esc(account.label)+'</strong><small>'+esc(account.id)+'</small></div>'+
      (canLive(account.id)?button('Inscrever webhook','subscribe',account.id):pill('Teste local','neutral'))+'</div>').join('')||empty('Cadastre uma conta para testar as regras.'))+
    liveAccounts.filter(item=>item.org===brand().id&&!organizationAccounts.some(a=>a.id===item.id)).map(item=>'<div class="row"><strong>Conta Meta '+esc(item.id)+'</strong>'+button('Vincular à organização','bind',item.id)+'</div>').join('')+
    '</section><section class="panel">'+head('Área privada',privateMode?'Sessão autenticada.':available?'Entre para acessar o workspace persistente.':'Login e integrações aguardam configuração neste ambiente.')+
    (privateMode?button('Sair','logout'):available?button('Entrar','login','','primary'):'<div class="notice">Os fluxos de teste e rascunhos podem ser usados nesta prévia. As mudanças ficam no navegador.</div>')+
    '</section></div>'
}

function addOrg(){
  modal('Nova organização',field('Nome da organização',input('name','','required maxlength="100"')),'Criar organização',async fields=>{
    const name=String(fields.get('name')).trim(), id=ident()
    if(!name)throw Error('Informe um nome.')
    await change(next=>next.orgs.push({id,name,background:'#191630',accent:'#ff9658'}),'Organização criada.')
    orgId=id;dialog.close();render();location.hash='marca'
  })
}

function addAccount(realId){
  const real=Boolean(realId)
  modal(real?'Vincular conta Meta':'Nova conta de teste',field('Perfil do Instagram',input('handle','','required maxlength="31" pattern="@?[A-Za-z0-9_.]+"')),
    'Salvar conta',async fields=>{
      if(real&&!canLive(realId))throw Error('A conta não foi autorizada para esta organização.')
      const handle='@'+String(fields.get('handle')).toLocaleLowerCase().replace(/^@/,'')
      if(scoped('accounts').some(item=>item.label===handle||item.id===realId))throw Error('Conta já cadastrada.')
      await change(next=>next.accounts.push({id:realId||ident(),org:brand().id,label:handle}),'Conta cadastrada.')
      dialog.close()
    })
}

function login(){
  modal('Entrar na área privada',field('E-mail',input('email','','type="email" required autocomplete="username"'))+
    field('Senha',input('password','','type="password" required autocomplete="current-password"')),'Entrar',async fields=>{
      await api('login',Object.fromEntries(fields))
      await loadPrivate()
      dialog.close();render();toast('Sessão iniciada.')
    })
}

async function initialize(){
  try{
    available=(await(await api('status')).json()).login
    if(available)await loadPrivate().catch(()=>{})
  }catch {}
  render()
}

$('#workspace').onchange=event=>{editor=null;orgId=event.target.value;flowSearch='';render()}
window.addEventListener('hashchange',()=>{if(page()!=='fluxos')editor=null;render()})
document.addEventListener('click',async event=>{
  const btn=event.target.closest('[data-action]')
  if(!btn)return
  const {action,id}=btn.dataset
  const flow=scoped('flows').find(item=>item.id===id)
  const post=scoped('posts').find(item=>item.id===id)
  const actions={
    close:()=>dialog.close(),flow:()=>editFlow(flow),test:()=>testFlow(flow),
    'execute-test':()=>testFlow(flow,true),'auto-toggle':toggleAutomatic,'library-flow-toggle':()=>toggleRule(flow),
    'new-variable':()=>editVariable(),'edit-variable':()=>editVariable(fieldDefinition(id)),'edit-contact':editContact,
    'flow-preview-all':previewAll,'flow-tab':()=>{flowTab=id;render()},
    'canvas-select':()=>{editor.selected=id;render()},
    'canvas-exit':()=>{editor=null;render()},
    'canvas-save':saveCanvas,'canvas-preview':()=>{
      const reason=validateFlow(editor.flow,organizationFields())
      if(reason)throw Error(reason)
      testFlow(editor.flow)
    },
    'delete-flow':()=>modal('Excluir automação','<p>Excluir '+esc(flow.name)+' desta organização?</p>','Excluir',async()=>{
      await change(next=>{next.flows=next.flows.filter(item=>item.id!==flow.id)},'Automação excluída.')
      dialog.close()
    }),
    logs:async()=>{liveLogs=(await(await api('events')).json()).events;render()},
    brief:newBrief,post:()=>editPost(id),'copy-brief':()=>showBrief(post),
    'post-review':()=>postStage(post,'review'),'post-approve':()=>postStage(post,'approved'),
    'post-feedback':()=>{
      const form=dialog.querySelector('form')
      if(form?.hasEdits?.()||form?.hasPending?.())throw Error('Salve o post antes de pedir ajustes.')
      modal('Solicitar ajustes',field('O que precisa mudar?',textarea('feedback','','required maxlength="650"')),'Enviar pedido',fields=>{
        const feedback=String(fields.get('feedback')).trim()
        if(!feedback)throw Error('Descreva o ajuste.')
        return postStage(post,'draft',feedback)
      })
    },
    'post-reopen':()=>postStage(post,'draft'),'post-publish':()=>postStage(post,'published'),
    'download-art':()=>downloadArt(post),'copy-caption':async()=>{await navigator.clipboard.writeText(post.caption);toast('Legenda copiada.')},
    org:addOrg,account:()=>addAccount(),bind:()=>addAccount(id),login,
    logout:async()=>{await api('logout',{});location.reload()},
    subscribe:async()=>{await api('subscribe',{id});toast('A Meta confirmou a inscrição.') }
  }
  try{await actions[action]?.()}catch(error){const feedback=dialog.open&&dialog.querySelector('output');if(feedback)feedback.textContent=error.message;else toast(error.message)}
})
render()
initialize()
