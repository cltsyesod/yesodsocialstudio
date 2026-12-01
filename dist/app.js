'use strict'

const $ = selector => document.querySelector(selector)
const main = $('#main')
const dialog = $('#dialog')
const tabs = {automacoes:'Automações', estudio:'Estúdio de Conteúdo', contas:'Contas de Instagram', historico:'Histórico'}
const initial = {
  org: 'animal',
  organizations: [
    {id:'animal', name:'Animal Fitness Club', tone:'Direto, acolhedor e motivador', color:'#533c91', pillars:'Aulas, bem-estar e movimento', cta:'Agende sua aula experimental', reference:'Convites curtos, linguagem próxima e foco na primeira aula.'},
    {id:'yesod', name:'Yesod Automation', tone:'Claro, prático e consultivo', color:'#244c87', pillars:'IA, automações e atendimento', cta:'Fale com a Yesod', reference:'Exemplos reais de rotinas que podem ser automatizadas.'}
  ],
  accounts: [
    {id:'fitness', org:'animal', handle:'animalfitness.demo'},
    {id:'unidade', org:'animal', handle:'animalfitness.jardim.demo'},
    {id:'yesods', org:'yesod', handle:'yesodautomation.demo'}
  ],
  rules: [
    {id:'r1', org:'animal', account:'fitness', name:'Comentou AULA, recebeu no Direct', trigger:'comment', keyword:'AULA', message:'Olá, {{nome}}! Que tal conhecer nossas aulas? Responda aqui e nossa equipe te ajuda a agendar uma aula experimental.', action:'direct', publicReply:'Te mandei os detalhes no Direct!', active:true, post:''},
    {id:'r2', org:'animal', account:'unidade', name:'Horários da unidade Jardim', trigger:'dm', keyword:'HORÁRIO', message:'Oi, {{nome}}! Nossa equipe vai te ajudar a encontrar o melhor horário.', action:'human', publicReply:'', active:false, post:''}
  ],
  posts:[
    {id:'p1',org:'animal',account:'fitness',title:'O primeiro passo é seu.',theme:'Aula experimental',caption:'Seu ritmo, seu começo. Venha conhecer as aulas da Animal Fitness Club. Comente AULA para receber os detalhes pelo Direct.',format:'Imagem única',status:'review',rule:'r1',date:''},
    {id:'p2',org:'animal',account:'unidade',title:'Movimento que cabe na rotina',theme:'Bem-estar',caption:'Comece com o que você tem hoje: alguns minutos, disposição e vontade de experimentar. Converse com a equipe da unidade Jardim.',format:'Carrossel',status:'draft',rule:'',date:''}
  ],
  logs:[]
}
const storageKey = 'yesod-social-studio-v1'
let state = structuredClone(initial)
try {
  const saved = JSON.parse(localStorage.getItem(storageKey))
  if (saved?.organizations?.length && saved.accounts && saved.posts && saved.rules && saved.logs) state = saved
} catch { /* A demonstração também funciona sem armazenamento local. */ }
let filter = 'all'
let toastTimer
const view = () => Object.hasOwn(tabs, location.hash.slice(1)) ? location.hash.slice(1) : 'automacoes'
const org = () => state.organizations.find(item => item.id === state.org) || state.organizations[0]
const scoped = key => state[key].filter(item => item.org === org().id)
const account = id => state.accounts.find(item => item.id === id)
const handle = id => account(id) ? '@' + account(id).handle : 'Conta indisponível'
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9)
const e = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch])
const color = () => /^#[0-9a-f]{6}$/i.test(org().color) ? org().color : '#533c91'
const status = {draft:['Rascunho',''],review:['Em aprovação','wait'],changes:['Ajustes solicitados','wait'],approved:['Aprovado','good'],scheduled:['Agendado','violet'],published:['Publicado na demo','good']}
const triggerName = {comment:'Comentário em post',dm:'Mensagem no Direct'}
const actionName = {direct:'Enviar Direct',human:'Atendimento humano'}
const badge = (title, kind='') => '<span class="badge '+kind+'"><i></i>'+e(title)+'</span>'
const button = (label, action, id='', variant='') => '<button type="button" class="btn '+variant+'" data-action="'+action+'" data-id="'+e(id)+'">'+e(label)+'</button>'
const option = (value, label, current) => '<option value="'+e(value)+'" '+(value === current ? 'selected' : '')+'>'+e(label)+'</option>'
const accountOptions = selected => scoped('accounts').map(item => option(item.id,handle(item.id),selected)).join('')
const formatDate = value => new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'}).format(new Date(value))
const metric = (icon, count, title, variant='') => '<div class="metric"><span class="tile-icon '+variant+'" aria-hidden="true">'+icon+'</span><div><strong>'+count+'</strong><small>'+title+'</small></div></div>'
const hero = (label, title, detail, icon) => '<section class="hero"><div class="hero-copy"><small>'+label+'</small><h1>'+title+'</h1><p>'+detail+'</p></div><div class="orbit" aria-hidden="true"><span>'+icon+'</span><b></b></div></section>'
const field = (title, inner) => '<label>'+title+inner+'</label>'
const textInput = (name,value='',extra='') => '<input name="'+name+'" value="'+e(value)+'" '+extra+'>'
const area = (name,value='',extra='') => '<textarea name="'+name+'" '+extra+'>'+e(value)+'</textarea>'
const select = (name, opts) => '<select name="'+name+'">'+opts+'</select>'
const section = (heading, detail, actions='') => '<div class="section-head"><div><h2>'+heading+'</h2><p>'+detail+'</p></div><div class="actions">'+actions+'</div></div>'
const empty = message => '<div class="panel empty">'+message+'</div>'

function save(message) {
  try { localStorage.setItem(storageKey, JSON.stringify(state)) } catch {}
  render()
  if (!message) return
  const toast = $('#toast')
  toast.textContent = message
  toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => { toast.hidden = true }, 3400)
}
function log(accountId, title, detail, kind='good') {
  state.logs.unshift({id:uid(), org:org().id, account:accountId, title, detail, kind, at:Date.now()})
}
function render() {
  const page = view()
  $('#crumb').textContent = tabs[page]
  $('#workspace').innerHTML = state.organizations.map(item => option(item.id,item.name,org().id)).join('')
  document.querySelectorAll('[data-nav]').forEach(button => {
    if (button.dataset.nav === page) button.setAttribute('aria-current','page')
    else button.removeAttribute('aria-current')
  })
  const pages = {automacoes:renderRules,estudio:renderStudio,contas:renderAccounts,historico:renderHistory}
  main.innerHTML = pages[page]()
}
function renderRules() {
  const rules = scoped('rules')
  const visible = rules.filter(rule => filter === 'all' || (filter === 'active' ? rule.active : !rule.active))
  return hero('INSTAGRAM','Automações','Configure respostas para comentários e mensagens no Direct. Teste o fluxo antes de ativar.','ϟ') +
    '<div class="metrics">'+metric('◎',scoped('accounts').length,'Contas de Instagram')+metric('ϟ',rules.filter(r=>r.active).length,'Fluxos ativos','green')+metric('✓',scoped('logs').filter(x=>x.kind==='good'&&x.title==='Resposta simulada').length,'Respostas simuladas','blue')+'</div>'+
    section('Seus fluxos','Crie e gerencie as automações desta organização.',button('Simular evento','event')+button('+ Nova automação','rule','','primary'))+
    '<div class="filters">'+[['all','Todas'],['active','Ativas'],['paused','Pausadas']].map(([id,label])=>'<button class="filter '+(filter===id?'on':'')+'" data-action="filter" data-id="'+id+'" aria-pressed="'+(filter===id)+'">'+label+'</button>').join('')+'</div>'+
    (visible.map(flowCard).join('') || empty('Nenhuma automação nesta lista.'))
}
function flowCard(rule) {
  let post = scoped('posts').find(item => item.id === rule.post)
  const nodes = [['ϟ Gatilho',triggerName[rule.trigger]],['◇ Filtro',[rule.keyword || 'Qualquer texto',post?.title].filter(Boolean).join(' · ')],['◫ Mensagem',rule.message],['◎ Ação',actionName[rule.action]]]
  return '<article class="flow-card"><div class="flow-head"><div><h3>'+e(rule.name)+'</h3><small>'+e(handle(rule.account))+'</small></div>'+badge(rule.active?'Ativa':'Pausada',rule.active?'good':'')+'</div>'+
    '<div class="flow-node-grid">'+nodes.map(([label,value])=>'<div class="node"><small>'+label+'</small><div title="'+e(value)+'">'+e(value)+'</div></div>').join('')+'</div>'+
    '<div class="flow-foot"><div class="actions">'+button('Prévia','test',rule.id)+button('Editar','rule',rule.id)+'</div>'+button(rule.active?'Pausar':'Ativar','toggle',rule.id)+'</div></article>'
}
function art(post) {
  return '<div class="art" style="--art:'+color()+'"><small>'+e(org().name)+'</small><strong>'+e(post.title)+'</strong><small>'+e(post.theme)+'</small></div>'
}
function renderStudio() {
  const posts = scoped('posts')
  return hero('PLANEJAMENTO EDITORIAL','Estúdio de Conteúdo','Crie arte e legenda juntas, revise os rascunhos e prepare as próximas publicações.','✦')+
    '<div class="metrics">'+metric('◫',posts.filter(p=>p.status==='draft'||p.status==='changes').length,'Rascunhos')+metric('◷',posts.filter(p=>p.status==='review').length,'Em aprovação','blue')+metric('✓',posts.filter(p=>['scheduled','published'].includes(p.status)).length,'Agendados ou publicados','green')+'</div>'+
    '<div class="panel brand-summary"><div><strong>Perfil editorial · '+e(org().name)+'</strong><small><span class="swatch" style="--swatch:'+color()+'"></span>'+e(org().tone)+' · '+e(org().pillars)+'</small></div>'+button('Editar perfil','profile')+'</div>'+
    section('Fila de conteúdo','Revise a arte, a legenda e a conta de destino.',button('✦ Gerar rascunhos','generate','','primary'))+
    (posts.length?'<div class="post-grid">'+posts.map(post=>'<article class="post">'+art(post)+'<div class="post-info">'+badge(...status[post.status])+'<h3>'+e(post.theme)+'</h3><small>'+e(post.format)+' · '+e(handle(post.account))+'</small>'+button('Abrir publicação','post',post.id)+'</div></article>').join('')+'</div>':empty('Gere o primeiro rascunho para esta organização.'))
}
function openInstagramPilot() {
  modal('Teste real de Instagram',
    '<p>Use uma publicação de teste da conta profissional autorizada no painel da Meta.</p>'+
    '<output class="panel" id="instagram-pilot-status" aria-live="polite">Verificando configuração…</output>'+
    field('Chave do piloto','<input type="password" name="pilotKey" autocomplete="off" required>')+
    '<div class="actions"><button type="submit" class="btn" name="operation" value="subscribe">Inscrever webhook</button>'+
    '<button type="submit" class="btn primary" name="operation" value="list">Buscar comentários reais</button></div>'+
    '<div id="instagram-pilot-results"></div>',
    '',()=>{})
  const form = dialog.querySelector('form')
  const statusLabel = form.querySelector('output')
  const results = form.querySelector('#instagram-pilot-results')
  const controls = () => [...form.querySelectorAll('button[type="submit"]')]
  controls().forEach(control=>{ control.disabled=true })
  fetch('/api/instagram?status=1',{cache:'no-store'})
    .then(response=>{
      if (!response.ok) throw Error('Status indisponível')
      return response.json()
    })
    .then(status=>{
      statusLabel.textContent = status.configured ?
        (status.automatic ? 'Piloto configurado · automação habilitada na Vercel.' : 'Piloto configurado · teste manual disponível.') :
        'Aguardando configuração da conta profissional na Vercel.'
      controls().forEach(control=>{ control.disabled=!status.configured })
    })
    .catch(()=>{ statusLabel.textContent='O serviço de integração está indisponível.' })

  form.onsubmit = async event => {
    event.preventDefault()
    const operation = event.submitter?.value || 'list'
    const data = new FormData(form)
    const commentId = data.get('commentId')
    if (operation === 'send' && (!commentId || !confirm('Enviar um Direct real para quem fez este comentário?'))) return
    controls().forEach(control=>{ control.disabled=true })
    statusLabel.textContent='Aguardando resposta do Instagram…'
    try {
      const response = await fetch('/api/instagram?operator=1',{
        method:'POST',
        headers:{'Content-Type':'application/json', Authorization:'Bearer '+data.get('pilotKey')},
        body:JSON.stringify({action:operation,commentId})
      })
      const result = await response.json()
      if (!response.ok) throw Error(result.error || 'O Instagram recusou a operação.')
      if (operation === 'list') {
        statusLabel.textContent='Leitura confirmada pelo Instagram. Palavra do teste: '+result.keyword
        results.innerHTML=result.comments.length ?
          field('Comentário de teste',select('commentId',result.comments.map(comment=>option(comment.id,formatDate(comment.timestamp)+' · ID '+comment.id,'')).join('')))+
          '<div class="actions"><button type="submit" name="operation" value="send" class="btn primary">Enviar Direct real</button></div>' :
          '<small>Nenhum comentário recente com a palavra exata no post configurado.</small>'
      } else if (operation === 'send') {
        statusLabel.textContent='O Instagram confirmou o envio do Direct.'
        results.replaceChildren()
      } else {
        statusLabel.textContent='A Meta confirmou a inscrição da conta no webhook de comentários.'
      }
    } catch (error) {
      statusLabel.textContent=error.message
    } finally {
      controls().forEach(control=>{ control.disabled=false })
    }
  }
}

function renderAccounts() {
  return hero('CONEXÕES','Contas de Instagram','Teste uma conexão real ou explore as contas de demonstração da organização.','◎')+
    '<section class="panel page-section">'+section('Conexão real · piloto','Faça um teste com uma conta profissional e uma publicação autorizadas na Meta.',button('Abrir teste real','instagram-pilot','','primary'))+'</section>'+
    '<section class="panel page-section">'+section('Contas desta organização',e(org().name),button('+ Adicionar conta de teste','account','','primary'))+
    (scoped('accounts').map(item=>'<div class="entry"><div class="channel-name"><span class="tile-icon">◎</span><div><strong>'+e(handle(item.id))+'</strong><small>Perfil de demonstração</small></div></div>'+badge('Simulada','violet')+'</div>').join('')||empty('Nenhuma conta cadastrada.'))+'</section>'
}
function renderHistory() {
  return hero('ATIVIDADE','Histórico','Acompanhe os testes, as aprovações e as publicações simuladas da organização.','◷')+
    '<section class="panel page-section">'+section('Atividade recente',e(org().name))+
    (scoped('logs').map(item=>'<div class="entry"><div><strong>'+e(item.title)+'</strong><small>'+e(item.detail)+'</small><small>'+e(handle(item.account))+' · '+formatDate(item.at)+'</small></div>'+badge(item.kind==='good'?'Concluído':'Sem disparo',item.kind)+'</div>').join('')||empty('Nenhuma atividade registrada. Use “Simular evento” em Automações para começar.'))+'</section>'
}
function modal(title, fields, submitLabel, submit) {
  dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">'+e(title)+'</h2><button class="btn" type="button" data-action="close" aria-label="Fechar">×</button></div><form class="dialog-body">'+fields+
    (submitLabel?'<div class="actions"><button class="btn primary" type="submit">'+e(submitLabel)+'</button></div>':'')+'</form>'
  dialog.querySelector('form').onsubmit = event => {
    event.preventDefault()
    submit?.(Object.fromEntries(new FormData(event.target)))
  }
  if (!dialog.open) dialog.showModal()
}
function ruleEditor(rule) {
  if (!scoped('accounts').length) return accountEditor()
  const r = rule || {name:'',account:scoped('accounts')[0].id,trigger:'comment',keyword:'',message:'Olá, {{nome}}!',action:'direct',publicReply:'',active:false}
  modal(rule?'Editar automação':'Nova automação',
    field('Nome da automação',textInput('name',r.name,'required maxlength="80"'))+
    field('Conta de Instagram',select('account',accountOptions(r.account)))+
    '<div class="form-grid">'+field('Gatilho',select('trigger',Object.entries(triggerName).map(([k,v])=>option(k,v,r.trigger)).join('')))+
    field('Filtro por palavra-chave',textInput('keyword',r.keyword,'placeholder="Ex. AULA" maxlength="40"'))+'</div>'+
    field('Mensagem · use {{nome}} para personalizar',area('message',r.message,'required maxlength="700"'))+
    field('Ação',select('action',Object.entries(actionName).map(([k,v])=>option(k,v,r.action)).join('')))+
    field('Resposta pública opcional a comentários',textInput('publicReply',r.publicReply,'maxlength="200"')),
    'Salvar automação',data=>{
      const keepBinding = rule?.account === data.account && data.trigger === 'comment'
      const patch = {...data,post:keepBinding ? rule.post : ''}
      if (rule) {
        if (!keepBinding) scoped('posts').filter(p=>p.rule===rule.id).forEach(p=>{ p.rule='' })
        Object.assign(rule,patch)
      } else state.rules.unshift({id:uid(),org:org().id,active:false,...patch})
      dialog.close()
      save(rule?'Automação atualizada.':'Automação criada e pausada.')
    })
}
function normalize(value) {
  return value.normalize('NFD').replace(/\p{Mark}/gu,'').toLowerCase()
}
function simulator(rule, post) {
  if (!scoped('accounts').length) return accountEditor()
  const existing = scoped('posts').filter(p=>p.status==='published')
  modal(rule ? 'Prévia da automação' : 'Simular evento do Instagram',
    field('Conta que recebeu o evento',select('account',accountOptions(rule?.account || post?.account)))+
    field('Evento',select('trigger',Object.entries(triggerName).map(([k,v])=>option(k,v,rule?.trigger)).join('')))+
    field('Publicação do comentário',select('post',option('','Publicação de exemplo','')+existing.map(p=>option(p.id,p.title,post?.id || rule?.post)).join('')))+
    field('Nome de exemplo',textInput('person','Marina','required maxlength="50"'))+
    field('Comentário ou mensagem',textInput('input',rule?.keyword || 'Quero saber mais sobre a AULA','required maxlength="250"'))+
    '<output id="simulation-result" class="panel" aria-live="polite" hidden></output>',
    'Executar simulação',data=>{
      const linkedPost = existing.find(p => p.id === data.post && p.account === data.account)
      const candidates = rule && !post ? [rule] : scoped('rules').filter(r=>r.active)
      const matches = candidates.filter(r=>r.account===data.account && r.trigger===data.trigger &&
        (!r.post || (linkedPost && r.post === linkedPost.id)) &&
        (!r.keyword.trim() || normalize(data.input).includes(normalize(r.keyword.trim()))))
      const outcome = matches.map(r=>[r.action==='human'?'Encaminhado ao atendimento':r.message.replaceAll('{{nome}}',()=>data.person),
        data.trigger==='comment' && r.publicReply ? 'Resposta pública: '+r.publicReply : ''].filter(Boolean).join('\n')).join('\n\n')
      const output = $('#simulation-result')
      output.hidden = false
      output.textContent = outcome || 'Nenhum fluxo atende a esse evento.'
      log(data.account,matches.length?'Resposta simulada':'Simulação sem resposta',matches.length ? matches.map(r=>r.name).join(', ') : 'Confira a conta, o filtro e se o fluxo está ativo.',matches.length?'good':'wait')
      save('Simulação registrada no histórico.')
    })
}
function accountEditor() {
  modal('Adicionar conta de teste',
    field('Usuário do Instagram',textInput('handle','','required maxlength="31" pattern="@?[A-Za-z0-9_.]+" placeholder="exemplo.demo"'))+
    '<small>O cadastro é local e simula uma conexão.</small>',
    'Adicionar conta',data=>{
      const username = data.handle.replace(/^@/,'').toLowerCase()
      if (state.accounts.some(a=>a.handle===username)) {
        dialog.querySelector('input').setCustomValidity('Esta conta já está cadastrada.')
        dialog.querySelector('input').reportValidity()
        return
      }
      state.accounts.push({id:uid(),org:org().id,handle:username})
      dialog.close()
      save('Conta de teste adicionada.')
    })
  dialog.querySelector('input').oninput = event => event.target.setCustomValidity('')
}
function profileEditor() {
  const current = org()
  modal('Perfil editorial',field('Tom de voz',textInput('tone',current.tone,'required maxlength="80"'))+
    field('Temas principais',textInput('pillars',current.pillars,'required maxlength="130"'))+
    field('Chamada para ação preferida',textInput('cta',current.cta,'required maxlength="110"'))+
    field('Referência de conteúdo da marca',area('reference',current.reference,'maxlength="450"'))+
    field('Cor principal','<input type="color" name="color" value="'+color()+'">'),'Salvar perfil',data=>{
      Object.assign(current,data)
      dialog.close()
      save('Perfil editorial atualizado.')
    })
}
function makeDrafts() {
  if (!scoped('accounts').length) return accountEditor()
  modal('Gerar rascunhos',
    field('Conta de Instagram',select('account',accountOptions()))+
    field('Tema da campanha',textInput('theme','','required maxlength="70" placeholder="Ex. Aula experimental"'))+
    '<div class="form-grid">'+field('Formato',select('format',option('Imagem única','Imagem única','')+option('Carrossel','Carrossel','')))+
    field('Quantidade',select('count',[1,2,3].map(n=>option(String(n),String(n),'2')).join('')))+'</div>'+
    '<small>Geração simulada com templates e o perfil editorial da marca.</small>',
    'Gerar',data=>{
      const brand = org()
      const theme = data.theme.trim()
      const tone = normalize(brand.tone)
      const warm = /acolhedor|motivador|proximo|amigavel/.test(tone)
      const titles = [theme,warm?'Seu próximo passo: '+theme:'Conheça '+theme,warm?'Que tal experimentar?':'Na prática: '+theme]
      const lead = warm ? 'Cada passo conta. Venha experimentar no seu ritmo.' : 'Descubra como isso funciona na prática.'
      const copy = [
        theme+'. '+lead+' '+brand.cta+'.',
        'Quer saber mais sobre '+theme.toLocaleLowerCase('pt-BR')+'? '+brand.cta+'.',
        brand.name+' apresenta '+theme.toLocaleLowerCase('pt-BR')+'. '+brand.cta+'.'
      ]
      for (let index=Number(data.count)-1;index>=0;index--) {
        state.posts.unshift({id:uid(),org:brand.id,account:data.account,title:titles[index],theme,caption:copy[index],format:data.format,status:'draft',rule:'',date:''})
      }
      dialog.close()
      save('Rascunhos de demonstração criados.')
    })
}
function updatePost(post, next, details) {
  post.status = next
  log(post.account,details,post.theme)
  save(details+'.')
  postEditor(post)
}
function postEditor(post) {
  const editable = ['draft','changes','review','approved'].includes(post.status)
  const available = scoped('rules').filter(r=>r.account===post.account&&r.trigger==='comment'&&(!r.post||r.post===post.id))
  const actions = {
    draft:button('Enviar para aprovação','review',post.id,'primary'),
    changes:button('Reenviar para aprovação','review',post.id,'primary'),
    review:button('Pedir ajustes','changes',post.id)+button('Aprovar','approve',post.id,'primary'),
    approved:button('Agendar','schedule',post.id)+button('Simular publicação','publish',post.id,'primary'),
    scheduled:button('Simular publicação agora','publish',post.id,'primary'),
    published:button('Simular comentário','linked-test',post.id)
  }
  const slides = post.format === 'Carrossel' ? '<small>Slides complementares · '+e('Conheça '+post.theme.toLocaleLowerCase('pt-BR'))+' · '+e(org().cta)+'</small>' : ''
  modal('Publicação · '+post.theme,art(post)+slides+
    '<div>'+badge(...status[post.status])+'</div>'+
    '<small>'+e(handle(post.account))+' · '+e(post.format)+(post.date?' · '+e(formatDate(post.date)):'')+'</small>'+
    (post.feedback?'<p><strong>Pedido de ajuste</strong><br>'+e(post.feedback)+'</p>':'')+
    (editable ? field('Texto da arte',textInput('title',post.title,'required maxlength="110"'))+field('Legenda',area('caption',post.caption,'required maxlength="1600"'))+
      field('Automação de comentários',select('rule',option('','Sem automação vinculada',post.rule)+available.map(r=>option(r.id,r.name,post.rule)).join(''))) :
      '<p>'+e(post.caption)+'</p><small>'+e(scoped('rules').find(r=>r.id===post.rule)?.name || 'Sem automação vinculada')+'</small>')+
    '<div class="actions">'+(editable?'<button type="submit" class="btn">Salvar alterações</button>':'')+actions[post.status]+'</div>',
    '',data=>{
      if (post.title===data.title && post.caption===data.caption && post.rule===data.rule) return
      Object.assign(post,data)
      if (post.status==='approved') post.status='review'
      save('Alterações salvas.')
      postEditor(post)
    })
}
function publish(post) {
  const rule = scoped('rules').find(r=>r.id===post.rule && r.account===post.account && r.trigger==='comment' && (!r.post||r.post===post.id))
  if (post.rule && !rule) {
    post.status='review'
    post.rule=''
    save('A automação vinculada mudou. Revise o post antes de publicar.')
    return postEditor(post)
  }
  if (rule) {
    rule.post=post.id
    rule.active=true
  }
  post.date=''
  updatePost(post,'published',rule?'Publicação simulada e automação ativada':'Publicação simulada')
}
function schedule(post) {
  modal('Agendar publicação',field('Data e hora de Brasília','<input type="datetime-local" name="date" required>')+
    '<small>O agendamento serve para demonstrar o estado da publicação no painel.</small>','Agendar na demonstração',data=>{
      const date = new Date(data.date+'-03:00')
      if (date.getTime() <= Date.now() || !Number.isFinite(date.getTime())) {
        const input = dialog.querySelector('input')
        input.setCustomValidity('Escolha uma data futura.')
        input.reportValidity()
        return
      }
      post.date=date.toISOString()
      updatePost(post,'scheduled','Publicação agendada na demonstração')
    })
  dialog.querySelector('input').oninput = event => event.target.setCustomValidity('')
}
$('#workspace').addEventListener('change',event=>{state.org=event.target.value;filter='all';save()})
window.addEventListener('hashchange',render)
document.addEventListener('click',event=>{
  const button = event.target.closest('button[data-action],button[data-nav]')
  if (!button) return
  if (button.dataset.nav) { location.hash=button.dataset.nav; return }
  const {action,id} = button.dataset
  const rule = scoped('rules').find(r=>r.id===id)
  const post = scoped('posts').find(p=>p.id===id)
  if (post && ['review','approve','changes','schedule','publish'].includes(action)) {
    const form = dialog.querySelector('form')
    const edits = new FormData(form)
    if (edits.has('title') && ['title','caption','rule'].some(key=>edits.get(key)!==post[key])) {
      save('Salve as alterações antes de avançar.')
      return
    }
  }
  const actions = {
    close:()=>dialog.close(),
    filter:()=>{filter=id;render()},
    rule:()=>ruleEditor(rule),
    test:()=>simulator(rule),
    event:()=>simulator(),
    toggle:()=>{rule.active=!rule.active;save(rule.active?'Automação ativada.':'Automação pausada.')},
    account:accountEditor,
    'instagram-pilot':openInstagramPilot,
    profile:profileEditor,
    generate:makeDrafts,
    post:()=>postEditor(post),
    review:()=>updatePost(post,'review','Enviado para aprovação'),
    approve:()=>updatePost(post,'approved','Publicação aprovada'),
    changes:()=>modal('Pedir ajustes',field('O que precisa mudar?',area('feedback','','required maxlength="450"')),'Registrar pedido',data=>{
      post.feedback=data.feedback
      updatePost(post,'changes','Ajustes solicitados')
    }),
    schedule:()=>schedule(post),
    publish:()=>publish(post),
    'linked-test':()=>simulator(scoped('rules').find(r=>r.id===post.rule),post)
  }
  actions[action]?.()
})
render()
