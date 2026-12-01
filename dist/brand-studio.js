'use strict'

const BrandStudio = (() => {
  const editorialKeys = ['audience','objective','pillars','tone','guidelines','hooks','avoid','cta','reference']
  const editorialPreset = {
    audience:'Donos de empresas e gestores de atendimento, vendas e operação.',
    objective:'Mostrar o que muda na rotina quando a empresa melhora um processo. Gerar conversas comerciais quando o tema pedir.',
    pillars:'Sites e landing pages\nCRM e processos comerciais\nWhatsApp e atendimento\nAutomações e integrações\nAssistentes de IA\nSistemas sob medida',
    tone:'Direto, comercial, próximo e consultivo. Use português do Brasil.',
    guidelines:'Abra com uma situação que o cliente reconheça. Mostre quem recebeu o pedido, onde o dado ficou ou quem precisa dar retorno. Explique o que muda na prática, com uma ideia por post. Faça a legenda avançar o raciocínio do título. Use parágrafos curtos e um único convite para agir.',
    hooks:'O orçamento foi enviado. Quem ficou de retornar?\nPara pedir um orçamento, o cliente precisa adivinhar o caminho?\nO cliente preencheu o formulário. Sua equipe digitou tudo de novo.',
    avoid:'Evite clichês como “transforme seu negócio” e “leve sua empresa ao próximo nível”. Use exemplos hipotéticos como exemplos e só cite ofertas, resultados ou métricas confirmados no briefing.',
    cta:'Como sua equipe resolve essa etapa hoje?\nSe quiser organizar esse processo, conte para a Yesod como ele funciona hoje.',
    reference:'Varie a abertura entre cena, afirmação e pergunta. Mostre o caminho do processo, por exemplo, formulário → CRM → pessoa responsável.'
  }
  const positionOptions = {
    'top-left':'Superior esquerdo','top-right':'Superior direito',
    'bottom-left':'Inferior esquerdo','bottom-right':'Inferior direito'
  }
  const ratioOptions = {'4:5':'Feed vertical (4:5)','1:1':'Feed quadrado (1:1)','9:16':'Stories (9:16)'}
  const colorKeys = ['background','text','accent']
  const visualDefaults = {
    background:'#151333',text:'#ffffff',accent:'#ff8740',ratio:'4:5',alignment:'left',
    titleSize:10,logoSize:15,iconSize:12,logoPosition:'bottom-left',
    iconPosition:'top-right',logo:'',icon:'',support:'',referenceArt:'',
    artNotes:'Fundo índigo quase preto, luz laranja cobre e um elemento de apoio ligado ao assunto. Mantenha o título como elemento principal.'
  }
  const yesodAssets = {logo:'assets/yesod-wordmark.webp',icon:'assets/yesod-brain.webp',referenceArt:'assets/yesod-referencia-editorial.webp'}
  const browserNote = '<small>As configurações são salvas neste navegador, por organização.</small>'
  const safeColor = (value,fallback) => /^#[a-f0-9]{6}$/i.test(value || '') ? value : fallback
  const percent = (value,min,max,fallback) => Number.isFinite(Number(value)) && value !== '' ?
    Math.min(max,Math.max(min,Number(value))) : fallback

  function editorial(brand = org()) {
    if (brand.editorial) return brand.editorial
    if (brand.id === 'yesod') return editorialPreset
    return Object.fromEntries(editorialKeys.map(key=>[key,brand[key] || '']))
  }

  function visual(brand = org()) {
    return {...visualDefaults,...(brand.id === 'yesod' ? yesodAssets : {background:safeColor(brand.color,'#533c91')}),...brand.visual}
  }

  function settingsNav(selected) {
    return '<nav class="studio-nav" aria-label="Estúdio de Conteúdo">'+
      [['estudio','Fila de conteúdo'],['linha-editorial','Linha editorial'],['template-visual','Template visual']]
        .map(([value,label])=>'<a href="#'+value+'" '+(selected===value?'aria-current="page"':'')+'>'+label+'</a>').join('')+'</nav>'
  }

  function renderEditorial() {
    const profile = editorial()
    return settingsNav('linha-editorial')+
      section('Linha editorial','Como a '+e(org().name)+' fala, para quem escreve e quais serviços quer divulgar.')+
      '<form class="panel settings-form" id="editorial-settings">'+
        '<div class="form-grid">'+field('Público',area('audience',profile.audience,'maxlength="800"'))+
        field('Objetivos editoriais',area('objective',profile.objective,'maxlength="800"'))+'</div>'+
        field('Serviços e pilares · um por linha',area('pillars',profile.pillars,'maxlength="2400"'))+
        field('Tom de voz',textInput('tone',profile.tone,'maxlength="300"'))+
        field('Regras de escrita e estrutura',area('guidelines',profile.guidelines,'maxlength="4000"'))+
        '<div class="form-grid">'+field('Ganchos de referência',area('hooks',profile.hooks,'maxlength="2400"'))+
        field('Assuntos, termos e promessas a evitar',area('avoid',profile.avoid,'maxlength="2400"'))+'</div>'+
        field('Chamadas para ação',area('cta',profile.cta,'maxlength="1000"'))+
        field('Exemplos aprovados e observações',area('reference',profile.reference,'maxlength="4000"'))+
        '<div class="settings-footer">'+browserNote+'<div class="actions">'+button('Copiar briefing','copy-editorial')+
        '<button class="btn primary" type="submit">Salvar linha editorial</button></div></div></form>'
  }

  function options(values,current) {
    return Object.entries(values).map(([value,label])=>option(value,label,current)).join('')
  }

  function colorField(key,label,value) {
    return field(label,'<input type="color" name="'+key+'" value="'+safeColor(value,visualDefaults[key])+'">')
  }

  function sizeField(key,label,value,min,max) {
    return field(label,textInput(key,value,'type="number" min="'+min+'" max="'+max+'" required'))
  }

  function assetSource(value) {
    if (Object.values(yesodAssets).includes(value)) return value
    return state.brandAssets?.[value] || ''
  }

  function assetField(key,label,current) {
    const asset = current[key]
    return '<div class="asset-field">'+field(label,'<input type="file" name="'+key+'" accept="image/png,image/jpeg,image/webp">')+
      '<div class="asset-meta" data-asset-meta="'+key+'">'+
      (assetSource(asset)?'<img src="'+e(assetSource(asset))+'" alt=""><small>Imagem carregada</small>':'<small>Nenhuma imagem</small>')+'</div>'+
      '<button class="btn" type="button" data-clear-asset="'+key+'">Remover imagem</button></div>'
  }

  function renderVisual() {
    const current = visual()
    return settingsNav('template-visual')+
      section('Template visual','Configure uma arte-base para os posts da '+e(org().name)+'.')+
      '<div class="settings-layout"><form class="panel settings-form" id="visual-settings">'+
        '<h3>Formato, cores e tipografia</h3><div class="form-grid">'+
        field('Formato padrão',select('ratio',options(ratioOptions,current.ratio)))+
        field('Alinhamento do título',select('alignment',options({left:'À esquerda',center:'Centralizado'},current.alignment)))+
        sizeField('titleSize','Tamanho do título (% da largura)',current.titleSize,5,14)+'</div>'+
        '<div class="color-fields">'+colorField('background','Fundo',current.background)+
        colorField('text','Título',current.text)+colorField('accent','Destaque',current.accent)+'</div>'+
        '<h3>Logo e ícone</h3><div class="form-grid">'+assetField('logo','Logo da marca',current)+
        assetField('icon','Ícone da marca',current)+
        field('Posição da logo',select('logoPosition',options(positionOptions,current.logoPosition)))+
        field('Posição do ícone',select('iconPosition',options(positionOptions,current.iconPosition)))+
        sizeField('logoSize','Largura da logo (%)',current.logoSize,6,25)+
        sizeField('iconSize','Largura do ícone (%)',current.iconSize,6,25)+'</div>'+
        '<h3>Referências e imagem de apoio</h3><div class="form-grid">'+assetField('referenceArt','Arte aprovada de referência',current)+
        assetField('support','Imagem de apoio padrão (encaixe no template)',current)+'</div>'+
        field('Direção visual para as próximas artes',area('artNotes',current.artNotes,'maxlength="2400"'))+
        '<div class="settings-footer">'+browserNote+'<button class="btn primary" type="submit">Salvar template visual</button></div>'+
      '</form><aside class="panel preview-panel"><h3>Prévia do template</h3>'+
      '<div id="visual-settings-preview"></div><small>Use tamanhos e posições para ajustar os elementos da marca.</small></aside></div>'
  }

  function renderArt(post, template = post.visual || visual(), suppliedFiles = {}) {
    const source = key => suppliedFiles[key] ?? assetSource(template[key])
    const ratio = Object.hasOwn(ratioOptions,template.ratio) ? template.ratio.replace(':',' / ') : '4 / 5'
    const logoSize = percent(template.logoSize,6,25,15)
    const iconSize = percent(template.iconSize,6,25,12)
    const font = percent(template.titleSize,5,14,10)
    const position = (value,fallback) => Object.hasOwn(positionOptions,value) ? value : fallback
    const mark = (key,where,width) => source(key) ?
      '<span class="art-mark art-mark-'+key+' art-'+where+(template[key]===yesodAssets[key]?' art-yesod-'+key:'')+'" style="--mark:'+width+'%"><img src="'+e(source(key))+'" alt=""></span>' : ''
    const photo = suppliedFiles.portrait ?? assetSource(post.portrait?.asset)
    const generated = photo && post.portrait?.mode === 'generated'
    const framed = generated ? '<img class="art-generated-portrait" src="'+e(photo)+'" alt="">' : photo ? '<div class="art-portrait"><img src="'+e(photo)+'" alt="" style="--focus-x:'+
      percent(post.portrait?.focusX,0,100,50)+'%;--focus-y:'+percent(post.portrait?.focusY,0,100,35)+
      '%;--photo-fit:'+(post.portrait?.fit==='contain'?'contain':'cover')+'"></div>' : ''
    return '<div class="art-template'+(photo?' art-has-portrait':'')+'" style="--ratio:'+ratio+';--background:'+safeColor(template.background,visualDefaults.background)+
      ';--copy-color:'+safeColor(template.text,visualDefaults.text)+';--accent:'+safeColor(template.accent,visualDefaults.accent)+
      ';--headline:'+font+'cqi;--art-align:'+(template.alignment==='center'?'center':'left')+'">'+
      (framed || (source('support')?'<img class="art-support" src="'+e(source('support'))+'" alt="">':''))+
      '<div class="art-copy"><small>'+e(post.theme)+'</small><strong>'+e(post.title)+'</strong></div>'+
      mark('logo',position(template.logoPosition,'bottom-left'),logoSize)+
      mark('icon',position(template.iconPosition,'top-right'),iconSize)+'</div>'
  }

  function dataForVisual(form,current) {
    const data = new FormData(form)
    const read = name => String(data.get(name) ?? '')
    return {...current, background:safeColor(read('background'),visualDefaults.background),
      text:safeColor(read('text'),visualDefaults.text),accent:safeColor(read('accent'),visualDefaults.accent),
      ratio:read('ratio'),alignment:read('alignment'),titleSize:percent(read('titleSize'),5,14,10),
      logoSize:percent(read('logoSize'),6,25,15),iconSize:percent(read('iconSize'),6,25,12),
      logoPosition:read('logoPosition'),iconPosition:read('iconPosition'),artNotes:read('artNotes').trim()}
  }

  async function prepareImage(file,key) {
    if (!['image/png','image/jpeg','image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024) {
      throw Error('Escolha uma imagem PNG, JPG ou WebP de até 12 MB.')
    }
    const original = await createImageBitmap(file)
    try {
      const maximum = ['logo','icon'].includes(key) ? 520 : 900
      const scale = Math.min(1,maximum / Math.max(original.width,original.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1,Math.round(original.width * scale))
      canvas.height = Math.max(1,Math.round(original.height * scale))
      canvas.getContext('2d').drawImage(original,0,0,canvas.width,canvas.height)
      const data = canvas.toDataURL('image/webp',0.84)
      if (data.length > 400000) throw Error('A imagem está pesada demais para salvar neste navegador.')
      return data
    } finally {
      original.close()
    }
  }

  function referencedAssets(next,assets) {
    const keep = new Set(next.posts.map(post=>post.portrait?.asset))
    for (const template of [...next.organizations.map(item=>item.visual),...next.posts.map(post=>post.visual)]) {
      if (!template) continue
      for (const name of ['icon','logo','support','referenceArt']) keep.add(template[name])
    }
    return Object.fromEntries(Object.entries({...next.brandAssets,...assets}).filter(([key])=>keep.has(key)))
  }

  function saveProfile(brand,key,value,assets = {}) {
    const original = state
    const next = {...state,organizations:state.organizations.map(item=>item.id===brand.id?{...item,[key]:value}:item)}
    next.brandAssets = referencedAssets(next,assets)
    try {
      localStorage.setItem(storageKey,JSON.stringify(next))
      state = next
      save(key==='editorial'?'Linha editorial salva.':'Template visual salvo.')
    } catch {
      state = original
      notifyStatus('Não foi possível salvar. Verifique o espaço e as permissões de armazenamento do navegador.')
    }
  }

  function activateEditorial() {
    const form = $('#editorial-settings')
    const brand = org()
    form.onsubmit = event => {
      event.preventDefault()
      const data = new FormData(form)
      saveProfile(brand,'editorial',Object.fromEntries(editorialKeys.map(key=>[key,String(data.get(key) || '').trim()])))
    }
  }

  function activateVisual() {
    const form = $('#visual-settings')
    const brand = org()
    const current = visual(brand)
    const staged = {}
    const versions = {}
    const pending = new Set()
    const draw = () => {
      $('#visual-settings-preview').innerHTML = renderArt({theme:'EXEMPLO · '+brand.name,title:'O próximo passo começa aqui.'},
        dataForVisual(form,current),staged)
    }
    form.addEventListener('input',event=>{if(event.target.type!=='file') draw()})
    form.addEventListener('click',event=>{
      const key = event.target.closest('[data-clear-asset]')?.dataset.clearAsset
      if (!key) return
      versions[key] = (versions[key] || 0) + 1
      pending.delete(key)
      staged[key] = ''
      form.elements[key].value = ''
      setAssetMeta(form,key,'')
      draw()
    })
    form.addEventListener('change',async event=>{
      const file = event.target.files?.[0]
      if (!file) return
      const key = event.target.name
      const version = versions[key] = (versions[key] || 0) + 1
      pending.add(key)
      try {
        const data = await prepareImage(file,key)
        if (!form.isConnected || version !== versions[key]) return
        staged[key] = data
        setAssetMeta(form,key,data)
        draw()
      } catch (error) {
        if (form.isConnected && version === versions[key]) {
          event.target.value = ''
          notifyStatus(error.message || 'Não foi possível abrir a imagem.')
        }
      } finally {
        if (version === versions[key]) pending.delete(key)
      }
    })
    form.onsubmit = event=>{
      event.preventDefault()
      if (pending.size) return notifyStatus('Aguarde o processamento das imagens.')
      const value = dataForVisual(form,current)
      if (value.logoPosition === value.iconPosition && (staged.logo ?? assetSource(value.logo)) && (staged.icon ?? assetSource(value.icon))) {
        return notifyStatus('Selecione cantos diferentes para a logo e o ícone.')
      }
      const assets = {}
      for (const [key,data] of Object.entries(staged)) {
        value[key] = data ? uid() : ''
        if (data) assets[value[key]] = data
      }
      saveProfile(brand,'visual',value,assets)
    }
    draw()
  }

  function setAssetMeta(form,key,source) {
    form.querySelector('[data-asset-meta="'+key+'"]').innerHTML = source ?
      '<img src="'+e(source)+'" alt=""><small>Imagem pronta para salvar</small>' : '<small>Nenhuma imagem</small>'
  }

  function notifyStatus(message) {
    const toast = $('#toast')
    toast.textContent = message
    toast.hidden = false
    clearTimeout(toastTimer)
    toastTimer = setTimeout(()=>{ toast.hidden=true },4000)
  }

  function copyBrief() {
    const profile = editorial()
    const template = visual()
    const labels = ['Público','Objetivos','Serviços e pilares','Tom de voz','Regras de escrita','Ganchos de referência','Evite','Chamada para ação','Exemplos aprovados']
    const text = ['Crie conteúdo para o Instagram de '+org().name+' em português do Brasil.',
      ...editorialKeys.map((key,index)=>profile[key]?'## '+labels[index]+'\n'+profile[key]:'').filter(Boolean),
      '## Direção visual\n'+template.artNotes+'\n'+ratioOptions[template.ratio]+' · Fundo '+template.background+' · Título '+template.text+' · Destaque '+template.accent+
      '\nLogo em '+positionOptions[template.logoPosition]+' ('+template.logoSize+'%). Ícone em '+positionOptions[template.iconPosition]+' ('+template.iconSize+'%). Use os arquivos oficiais anexados e preserve as proporções.',
      '## Entrega\nEntregue o serviço, o texto da arte, a legenda e a chamada para ação. Aguarde a aprovação do copy antes de gerar arte final.',
      '## Pedido da campanha\nTema — [preencher]\nQuantidade e formato — [preencher]\nInformações confirmadas — [preencher]'
    ].join('\n\n')
    modal('Briefing da marca',field('Texto para reutilizar',area('brief',text,'readonly rows="12"')),
      'Copiar texto',async()=>{
        try { await navigator.clipboard.writeText(text); notifyStatus('Briefing copiado.') }
        catch { dialog.querySelector('textarea').select(); notifyStatus('Selecione e copie o texto do briefing.') }
      })
  }

  function portraitFields(portrait) {
    return '<div class="form-grid">'+
      field('Enquadramento horizontal (%)',textInput('focusX',portrait?.focusX ?? 50,'type="number" min="0" max="100" required'))+
      field('Enquadramento vertical (%)',textInput('focusY',portrait?.focusY ?? 35,'type="number" min="0" max="100" required'))+'</div>'+
      field('Ajuste da foto',select('fit',options({cover:'Preencher o espaço',contain:'Mostrar a foto inteira'},portrait?.fit || 'cover')))
  }

  function portraitEditor(post) {
    const brand = org()
    const current = post.portrait || {}
    const template = post.visual || visual(brand)
    let photo = assetSource(current.asset)
    let original = current.mode === 'generated' ? '' : photo
    let mode = current.mode || 'manual'
    let pending = false
    let version = 0
    modal('Foto na linha visual',
      '<small>Envie seu retrato para gerar um cenário novo seguindo a arte de referência e a direção visual da marca.</small>'+
      '<div class="portrait-preview"></div>'+
      field('Sua foto', '<input type="file" name="portrait" accept="image/png,image/jpeg,image/webp">')+
      '<details class="portrait-manual"><summary>Ajustes do recorte manual</summary>'+portraitFields(current)+'</details>'+
      '<div class="panel portrait-generation">'+field('Chave de acesso à geração', '<input type="password" name="artAccess" autocomplete="off">')+
      '<small data-generation-provider>A foto e a referência são enviadas ao provedor de imagem quando você solicita a geração.</small>'+
      '<p role="status" data-generation-status>Verificando disponibilidade…</p>'+
      '<button type="button" class="btn primary" data-generate-portrait disabled>Gerar cenário com IA</button></div>'+
      '<div class="actions"><button type="button" class="btn" data-remove-portrait>Retirar foto</button></div>',
      'Aplicar neste post',()=>{
        if (pending) return notifyStatus('Aguarde o processamento da foto.')
        if (!photo && !current.asset) return notifyStatus('Selecione uma foto.')
        const asset = photo ? (photo === assetSource(current.asset) ? current.asset : uid()) : ''
        const nextPost = {...post,visual:template,portrait:asset ? {...framing(),asset,mode} : null,
          status:post.status === 'approved' ? 'review' : post.status}
        const next = {...state,posts:state.posts.map(item=>item.id===post.id ? nextPost : item)}
        next.brandAssets = referencedAssets(next,asset ? {[asset]:photo} : {})
        try { localStorage.setItem(storageKey,JSON.stringify(next)) }
        catch { return notifyStatus('Não foi possível salvar a foto. Verifique o espaço no navegador.') }
        state = next
        save('Composição atualizada.')
        postEditor(nextPost)
      })
    const form = dialog.querySelector('form')
    const preview = form.querySelector('.portrait-preview')
    const generate = form.querySelector('[data-generate-portrait]')
    const generationStatus = form.querySelector('[data-generation-status]')
    let enabled = false
    const framing = () => ({focusX:percent(form.elements.focusX.value,0,100,50),
      focusY:percent(form.elements.focusY.value,0,100,35),fit:form.elements.fit.value})
    const draw = () => {
      preview.innerHTML = renderArt({...post,portrait:photo ? {...framing(),mode} : null},template,{portrait:photo})
      form.querySelector('[data-remove-portrait]').disabled = !photo && !pending
      generate.disabled = !enabled || !original || pending
    }
    form.addEventListener('input',event=>{ if(event.target.type!=='file') draw() })
    form.elements.portrait.addEventListener('change',async event=>{
      const file = event.target.files?.[0]
      if (!file) return
      const selection = ++version
      pending = true
      draw()
      try {
        const prepared = await prepareImage(file,'portrait')
        if (selection === version && form.isConnected) {
          photo = original = prepared
          mode = 'manual'
        }
      } catch (error) {
        if (selection === version && form.isConnected) {
          event.target.value = ''
          notifyStatus(error.message || 'Não foi possível abrir a foto.')
        }
      } finally {
        if (selection === version && form.isConnected) {
          pending = false
          draw()
        }
      }
    })
    form.querySelector('[data-remove-portrait]').onclick = ()=>{
      version++
      pending = false
      photo = original = ''
      mode = 'manual'
      form.elements.portrait.value = ''
      draw()
    }
    fetch('/api/studio-art',{cache:'no-store'}).then(response=>{
      if (!response.ok) throw Error('Serviço de geração indisponível.')
      return response.json()
    }).then(result=>{
      if (!form.isConnected) return
      enabled = result.enabled === true
      if (result.provider) {
        form.querySelector('[data-generation-provider]').textContent =
          'Ao gerar, sua foto e a referência serão enviadas via '+result.provider+' ao modelo de imagem.'
      }
      generationStatus.textContent = enabled ?
        'Revise a semelhança do retrato antes de aprovar a nova arte.' :
        'A geração por IA aguarda configuração na Vercel.'
      draw()
    }).catch(error=>{ if(form.isConnected) generationStatus.textContent = error.message })

    generate.onclick = async ()=>{
      const access = form.elements.artAccess.value.trim()
      if (!access) { form.elements.artAccess.focus(); generationStatus.textContent='Informe a chave de acesso.'; return }
      const selection = ++version
      pending = true
      draw()
      generationStatus.textContent = 'Criando uma nova composição…'
      try {
        const body = new FormData()
        body.set('photo',await (await fetch(original)).blob(),'retrato.webp')
        const reference = assetSource(template.referenceArt)
        if (reference) {
          const image = await fetch(reference)
          if (!image.ok) throw Error('Não foi possível carregar a arte de referência.')
          body.set('reference',await image.blob(),'referencia.webp')
        }
        body.set('notes',template.artNotes)
        body.set('theme',post.theme)
        body.set('ratio',template.ratio)
        body.set('palette',[template.background,template.text,template.accent].join(', '))
        if (selection !== version || !form.isConnected) return
        const response = await fetch('/api/studio-art',{method:'POST',headers:{Authorization:'Bearer '+access},body})
        if (!response.ok) throw Error((await response.json()).error || 'Falha ao gerar a arte.')
        const result = await prepareImage(await response.blob(),'portrait')
        if (selection !== version || !form.isConnected) return
        photo = result
        mode = 'generated'
        generationStatus.textContent = 'Prévia pronta. Confira seu rosto e a composição antes de aplicar.'
      } catch (error) {
        if (selection === version && form.isConnected) generationStatus.textContent = error.message
      } finally {
        if (selection === version && form.isConnected) { pending = false; draw() }
      }
    }
    draw()
  }

  function manualDraft() {
    if (!scoped('accounts').length) return accountEditor()
    modal('Novo post',
      field('Conta de destino',select('account',accountOptions()))+
      field('Tema ou serviço',textInput('theme','','required maxlength="75"'))+
      field('Título da arte',textInput('title','','required maxlength="110"'))+
      field('Legenda',area('caption','','required maxlength="1600"')),
      'Salvar rascunho',input=>{
        const post = {id:uid(),org:org().id,account:input.account,theme:input.theme.trim(),
          title:input.title.trim(),caption:input.caption.trim(),status:'draft',format:'Imagem única',
          rule:'',date:'',visual:visual()}
        if (!post.theme || !post.title || !post.caption) return notifyStatus('Preencha o tema, o título e a legenda.')
        state.posts.unshift(post)
        dialog.close()
        save('Rascunho criado com o template da organização.')
        postEditor(post)
      })
  }

  return {editorial,visual,settingsNav,renderEditorial,renderVisual,renderArt,activateEditorial,activateVisual,copyBrief,manualDraft,portraitEditor}
})()
