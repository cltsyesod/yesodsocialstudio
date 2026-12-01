# Teste real de Instagram

O piloto usa **uma conta profissional pública que você administra** e um post de teste. As contas e automações de demonstração são independentes do piloto.

## Teste manual pela API da Meta

1. No [Meta for Developers](https://developers.facebook.com/apps/), abra ou crie um app com o produto **Instagram** e use **API setup with Instagram login**. Em **Generate access tokens**, adicione e autorize sua conta profissional de teste. O token precisa de acesso a perfil, comentários e mensagens.
2. Em **Settings → Environment Variables** do projeto `yesodsocialstudio` na Vercel, cadastre as seguintes variáveis no mesmo ambiente do deploy. Salve o token e a chave como valores sensíveis.

| Variável | Valor |
|---|---|
| `INSTAGRAM_ACCESS_TOKEN` | Token de usuário do Instagram emitido pela Meta para a conta autorizada. |
| `INSTAGRAM_ACCOUNT_ID` | ID numérico da conta profissional retornado pela Meta. |
| `INSTAGRAM_TEST_MEDIA_ID` | ID numérico do post de teste retornado pela Meta. Use `GET /{instagram-account-id}/media?fields=id,permalink` para localizar o ID pelo link do post. |
| `INSTAGRAM_PILOT_KEY` | Chave nova e aleatória de pelo menos 24 caracteres, usada para autorizar o painel de teste. |
| `INSTAGRAM_TEST_KEYWORD` | Palavra exata para o comentário de teste, de pelo menos quatro caracteres, por exemplo `YESODTESTE`. |
| `INSTAGRAM_TEST_REPLY` | Texto do Direct de teste. |

3. Faça um redeploy após salvar as variáveis. De outra conta autorizada para o teste, comente a palavra exata no post.
4. No Yesod Social Studio, abra **Contas de Instagram → Abrir teste real**, informe a chave do piloto e clique em **Buscar comentários reais**. Selecione o comentário, clique em **Enviar Direct real** e confirme. Verifique o Direct ou as solicitações da conta que comentou. O painel confirma quando a Meta devolve o ID da mensagem.

A busca manual examina os primeiros 50 comentários devolvidos pela API e filtra os da última semana. Use um post novo para o teste. A Meta permite uma única resposta privada por comentário, então use um comentário novo a cada envio.

## Teste automático com webhook

1. Adicione na Vercel `META_APP_SECRET` com o App Secret que assina seus webhooks e `META_WEBHOOK_VERIFY_TOKEN` com um valor aleatório escolhido por você. Faça um redeploy.
2. Na Meta, preencha o callback com `https://yesodsocialstudio.vercel.app/api/instagram` e use o mesmo valor de verificação. Assine o campo `comments` e habilite a inclusão dos valores no payload.
3. No painel do piloto, clique em **Inscrever webhook** para inscrever a conta na Meta. Para entregar notificações de comentários reais, a Meta exige app publicado e Advanced Access para o campo. A verificação do callback sozinha não confirma essa permissão.
4. Na Vercel, defina `INSTAGRAM_AUTO_REPLY=true` e faça um redeploy para habilitar envios automáticos. Use um comentário novo com a palavra exata no post configurado. O servidor valida a assinatura, a conta e o post antes de chamar a Meta. Defina `INSTAGRAM_AUTO_REPLY=false` e faça um redeploy para pausar envios automáticos.

[Configurar Webhooks do Instagram](https://developers.facebook.com/documentation/instagram-platform/webhooks/setup) · [Respostas privadas](https://developers.facebook.com/documentation/instagram-platform/private-replies)
