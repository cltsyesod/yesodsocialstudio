# Yesod Social Studio

Prévia navegável para automações de Instagram e aprovação de conteúdo. Usa contas de exemplo e salva as alterações no navegador. Conexão, geração, envios e publicações são simulados.

## Executar

```sh
python3 -m http.server 8000 --directory dist
```

Abra http://localhost:8000. O projeto usa HTML, CSS e JavaScript e pode ser servido sem build.

## Roteiro da demonstração

1. Em Estúdio de Conteúdo, abra a publicação Aula experimental.
2. Aprove e simule a publicação. A automação vinculada é ativada para o post.
3. Clique em Simular comentário e execute o evento para ver a resposta no Direct.
4. Confira o registro no Histórico.
5. Em Contas de Instagram, adicione um perfil de teste e alterne a organização para ver listas independentes.

O escopo de uma versão operacional inclui OAuth e webhooks da Meta, credenciais e permissões no servidor, fila de tarefas, armazenamento de mídia e API de geração de conteúdo.
