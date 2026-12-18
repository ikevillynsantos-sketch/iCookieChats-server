# Servidor do iCookieChats

Servidor do app iCookieChats, publicado no Render em
https://icookiechats-server-app-07c2.onrender.com

Esta versão guarda de verdade: contas (senha só como resumo, nunca
escrita), conversas e mensagens de texto, posts, stories e
notificações. O app cria a conta aqui, entra aqui e sincroniza os
dados aqui. Se o servidor estiver fora, o app avisa em português e
continua com o que já está salvo nele.

## Como atualizar no GitHub

Suba estes 3 arquivos soltos na raiz do repositório
`icookiechats-server`, trocando os que já estão lá:

1. `server.js`
2. `package.json`
3. `README.md`

Sem pasta e sem zip. Depois, no Render, o serviço publica sozinho
(Auto-Deploy) ou toque em **Manual Deploy**. Quando terminar, abrir
o endereço do servidor mostra a lista nova de endereços, incluindo
`/api/capacidades` — aí o app passa a salvar nele sozinho.

## Endereços

- `GET /` e `GET /health` — diz que está online
- `GET /api/capacidades` — avisa ao app que já guarda dados
- `POST /api/contas` — cria a conta
- `POST /api/entrar` — entra com @usuário e senha
- `POST /api/sincronizar` — guarda conversas, posts, stories e notificações
- `GET /api/dados` — devolve o que foi guardado

## Aviso importante

No plano grátis do Render, o disco é temporário: se o serviço
reiniciar ou for publicado de novo, o arquivo `data.json` com os
dados pode sumir. O app mantém a cópia dele e sincroniza de novo
quando o servidor volta, então nada se perde no app. Para os dados
ficarem para sempre no servidor, depois dá para ligar um banco de
dados de verdade.
