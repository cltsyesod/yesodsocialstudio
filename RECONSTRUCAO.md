# Yesod Social Studio

A branch `rebuild/studio-operacional` usa dois circuitos de trabalho. Em Automações, abra o construtor visual e configure gatilho, filtro, mensagem e canal. O filtro segue para Mensagem se passar e encerra se falhar. Confira a prévia ou registre um teste no histórico. O envio real exige tanto a regra ativa no Instagram quanto o interruptor geral da organização ligado. Em Produção de conteúdo, abra um briefing, trabalhe o copy e a imagem, envie para revisão, peça ajustes ou aprove e baixe a peça.

A prévia sem variáveis usa armazenamento local, com exemplos fictícios e upload manual de imagem. Fluxos de teste executam o mesmo avaliador usado pelo webhook. A confirmação `Ativar no Instagram` aparece apenas para contas autorizadas no workspace privado.

## Área privada

1. Em um projeto Supabase dedicado para este Studio, execute `db/studio.sql` e crie a conta da administradora no Supabase Auth com e-mail confirmado e senha. Teste em um banco separado antes de apontar produção.
2. Configure na Vercel `STUDIO_SUPABASE_URL`, `STUDIO_SUPABASE_SERVICE_ROLE` e `STUDIO_OWNER_EMAIL`. Use o JWT legado `service_role` do projeto para o segundo valor, somente no servidor.
3. Para geração de copy e imagem, configure `OPENROUTER_API_KEY` no ambiente escolhido. A chave de produção não é usada em previews protegidos. Depois do deploy, entre em **Contas e acessos**. A geração usa a sessão privada.
4. O armazenamento privado inicial pertence ao administrador configurado. As organizações têm contas, regras, perfis editoriais e posts próprios. Esta versão não inclui convites, acesso direto para cada cliente, postagem automática nem importação dos rascunhos locais da versão anterior.

## Conta oficial Instagram

1. Configure o app da Meta com Instagram Login e autorize as contas profissionais desejadas. Cadastre `META_APP_SECRET` e `META_WEBHOOK_VERIFY_TOKEN` na Vercel.
2. Cadastre `STUDIO_INSTAGRAM_ACCOUNTS` como variável sensível em JSON, usando IDs profissionais como chaves e indicando a organização e o token autorizado de cada conta. Exemplo estrutural: `{"123456789":{"org":"yesod","token":"TOKEN_DA_CONTA"}}`.
3. No painel da Meta, verifique o callback HTTPS `/api/workspace?route=webhook` do ambiente habilitado. Inscreva os campos `comments` e `messages`. A Meta exige as permissões e o nível de acesso aplicáveis para entregar eventos reais.
4. Entre na área privada, abra **Contas e acessos**, vincule a conta à organização e use **Inscrever webhook**. Depois crie e teste a regra antes de ativá-la.
5. O webhook valida a assinatura, limita a execução à conta e à organização autorizadas e reserva o identificador do evento antes do envio. Os retornos ficam no histórico. Um retorno incerto não gera reenvio automático. A ação de atendimento registra a solicitação e indica a caixa de entrada do Instagram como destino operacional.

O painel permite exportar a arte aprovada como PNG e copiar a legenda para publicação manual.
