// Servidor do iCookieChats
// Node.js puro, sem dependências.
// Este servidor é só o começo: ele responde que está online.
// Ele NÃO cria contas, NÃO salva conversas e NÃO gera vídeos ou músicas.
// Para publicar o app de verdade, as funções de contas, conversas,
// stories e arquivos serão ligadas aqui depois, passo a passo.

const http = require('http');

const PORT = process.env.PORT || 3000;

function responder(res, codigo, objeto) {
  const texto = JSON.stringify(objeto, null, 2);
  res.writeHead(codigo, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(texto);
}

const servidor = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    responder(res, 200, {
      servico: 'iCookieChats',
      status: 'ok',
      mensagem: 'Servidor do iCookieChats está online.',
      endpoints: ['GET /', 'GET /health'],
    });
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    responder(res, 200, {
      status: 'ok',
      servico: 'iCookieChats',
      mensagem: 'Servidor do iCookieChats está online.',
    });
    return;
  }

  responder(res, 404, {
    status: 'erro',
    mensagem: 'Endereço não encontrado. Use / ou /health.',
  });
});

servidor.listen(PORT, () => {
  console.log(`Servidor do iCookieChats online na porta ${PORT}`);
});
