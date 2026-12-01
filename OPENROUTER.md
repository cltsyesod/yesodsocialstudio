# Geração de arte com OpenRouter

No projeto `yesodsocialstudio` da Vercel, abra **Settings → Environment Variables** e salve as variáveis sensíveis no ambiente **Production**.

| Nome | Valor |
| --- | --- |
| `OPENROUTER_API_KEY` | Chave da API do OpenRouter. |
| `STUDIO_ART_ACCESS_KEY` | Chave de acesso ao botão Gerar cenário com IA. Use um valor aleatório de pelo menos 24 caracteres. Se já existir, use a chave atual. |

Faça um redeploy depois de salvar. No Estúdio, abra um rascunho, escolha **Combinar foto com a marca**, carregue a foto, informe a chave de acesso do Estúdio e clique em **Gerar cenário com IA**.

O servidor usa o modelo Gemini 3.1 Flash Image pela API de imagens do OpenRouter. O retrato e a arte de referência são enviados ao provedor somente no pedido de geração. A chave do OpenRouter fica no servidor. Quando definida, ela tem prioridade sobre a configuração anterior de OpenAI.
