// Servidor do iCookieChats (Render) — versão que guarda dados.
//
// Além de dizer que está online (/ e /health), esta versão:
//   GET  /api/capacidades  -> avisa ao app que já guarda dados
//   POST /api/contas       -> cria a conta (nome, usuario, senha, nascimento)
//   POST /api/entrar       -> entra com usuario e senha, devolve token
//   POST /api/sincronizar  -> guarda conversas, mensagens, posts,
//                             stories e notificações da conta
//   GET  /api/dados?usuario=... (token no cabeçalho Authorization)
//        -> devolve o que foi guardado
//
// A senha nunca é guardada escrita: fica só o resumo (scrypt + sal).
// Os dados ficam num arquivo data.json ao lado deste server.js.
// Atenção: no plano grátis do Render o disco é temporário — se o
// serviço reiniciar ou for publicado de novo, o data.json pode
// sumir. O app continua com a cópia salva nele e sincroniza de novo.

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 10000;
const DATA_FILE = path.join(__dirname, "data.json");

let db = { contas: {} };
try {
  const raw = fs.readFileSync(DATA_FILE, "utf8");
  const parsed = JSON.parse(raw);
  if (parsed && typeof parsed === "object" && parsed.contas) db = parsed;
} catch {
  // Primeira vez: começa vazio.
}

function salvar() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db));
  } catch (e) {
    console.log("Não foi possível gravar o data.json:", e.message);
  }
}

function resumoSenha(senha, sal) {
  return crypto.scryptSync(String(senha), sal, 64).toString("hex");
}

function novoToken() {
  return crypto.randomBytes(32).toString("hex");
}

function resumoToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function responder(res, status, corpo) {
  const texto = JSON.stringify(corpo, null, 2);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  });
  res.end(texto);
}

function lerCorpo(req) {
  return new Promise((resolve, reject) => {
    let tamanho = 0;
    const partes = [];
    req.on("data", (parte) => {
      tamanho += parte.length;
      if (tamanho > 10 * 1024 * 1024) {
        reject(new Error("grande demais"));
        req.destroy();
        return;
      }
      partes.push(parte);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(partes).toString("utf8") || "{}"));
      } catch {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

function usuarioLimpo(valor) {
  return String(valor || "")
    .trim()
    .toLowerCase()
    .replace(/^@+/, "");
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const rota = url.pathname;

  if (req.method === "OPTIONS") {
    responder(res, 204, {});
    return;
  }

  if (req.method === "GET" && (rota === "/" || rota === "/health")) {
    responder(res, 200, {
      servico: "iCookieChats",
      status: "ok",
      mensagem: "Servidor do iCookieChats está online e guardando dados.",
      endpoints: [
        "GET /",
        "GET /health",
        "GET /api/capacidades",
        "POST /api/contas",
        "POST /api/entrar",
        "POST /api/sincronizar",
        "GET /api/dados",
      ],
    });
    return;
  }

  if (req.method === "GET" && rota === "/api/capacidades") {
    responder(res, 200, {
      servico: "iCookieChats",
      status: "ok",
      guardaDados: true,
      guarda: ["contas", "conversas", "posts", "stories", "notificacoes"],
      mensagem:
        "Este servidor guarda contas, conversas, posts, stories e notificações do iCookieChats.",
    });
    return;
  }

  if (req.method === "POST" && rota === "/api/contas") {
    const corpo = await lerCorpo(req).catch(() => ({}));
    const usuario = usuarioLimpo(corpo.usuario);
    const nome = String(corpo.nome || "").trim();
    const senha = String(corpo.senha || "");
    if (!nome || usuario.length < 2 || senha.length < 4) {
      responder(res, 400, {
        status: "erro",
        mensagem:
          "Para criar a conta, mande nome, usuario (2+ caracteres) e senha (4+ caracteres).",
      });
      return;
    }
    if (db.contas[usuario]) {
      responder(res, 409, {
        status: "erro",
        mensagem: "Esse @usuário já tem conta neste servidor. Entre com a senha dele.",
      });
      return;
    }
    const sal = crypto.randomBytes(16).toString("hex");
    const token = novoToken();
    db.contas[usuario] = {
      nome,
      usuario,
      nascimento: corpo.nascimento || null,
      sal,
      senhaResumo: resumoSenha(senha, sal),
      tokenResumo: resumoToken(token),
      criadaEm: new Date().toISOString(),
      dados: null,
      sincronizadoEm: null,
    };
    salvar();
    responder(res, 201, {
      status: "ok",
      mensagem: "Conta criada no servidor do iCookieChats.",
      usuario,
      token,
    });
    return;
  }

  if (req.method === "POST" && rota === "/api/entrar") {
    const corpo = await lerCorpo(req).catch(() => ({}));
    const usuario = usuarioLimpo(corpo.usuario);
    const conta = db.contas[usuario];
    if (
      !conta ||
      resumoSenha(String(corpo.senha || ""), conta.sal) !== conta.senhaResumo
    ) {
      responder(res, 401, {
        status: "erro",
        mensagem: "Nome de usuário ou senha incorretos neste servidor.",
      });
      return;
    }
    const token = novoToken();
    conta.tokenResumo = resumoToken(token);
    salvar();
    responder(res, 200, {
      status: "ok",
      mensagem: "Você entrou na sua conta do servidor do iCookieChats.",
      usuario,
      nome: conta.nome,
      token,
    });
    return;
  }

  if (req.method === "POST" && rota === "/api/sincronizar") {
    const corpo = await lerCorpo(req).catch(() => ({}));
    const usuario = usuarioLimpo(corpo.usuario);
    const conta = db.contas[usuario];
    if (!conta || resumoToken(corpo.token || "") !== conta.tokenResumo) {
      responder(res, 401, {
        status: "erro",
        mensagem: "Entre na conta do servidor antes de sincronizar.",
      });
      return;
    }
    if (!corpo.dados || typeof corpo.dados !== "object") {
      responder(res, 400, {
        status: "erro",
        mensagem: "Mande os dados para guardar (conversas, posts, stories e notificações).",
      });
      return;
    }
    conta.dados = corpo.dados;
    conta.sincronizadoEm = new Date().toISOString();
    salvar();
    responder(res, 200, {
      status: "ok",
      mensagem: "Dados guardados no servidor do iCookieChats.",
      sincronizadoEm: conta.sincronizadoEm,
      guardado: {
        conversas: (corpo.dados.conversas || []).length,
        mensagens: (corpo.dados.mensagens || []).length,
        posts: (corpo.dados.posts || []).length,
        stories: (corpo.dados.stories || []).length,
        notificacoes: (corpo.dados.notificacoes || []).length,
      },
    });
    return;
  }

  if (req.method === "GET" && rota === "/api/dados") {
    const usuario = usuarioLimpo(url.searchParams.get("usuario"));
    const conta = db.contas[usuario];
    const cabecalho = String(req.headers.authorization || "");
    const token = cabecalho.replace(/^Bearer\s+/i, "");
    if (!conta || resumoToken(token) !== conta.tokenResumo) {
      responder(res, 401, {
        status: "erro",
        mensagem: "Entre na conta do servidor para ver os dados guardados.",
      });
      return;
    }
    responder(res, 200, {
      status: "ok",
      usuario,
      nome: conta.nome,
      sincronizadoEm: conta.sincronizadoEm,
      dados: conta.dados,
    });
    return;
  }

  responder(res, 404, {
    status: "erro",
    mensagem:
      "Endereço não encontrado. Use /, /health, /api/capacidades, /api/contas, /api/entrar, /api/sincronizar ou /api/dados.",
  });
});

server.listen(PORT, () => {
  console.log(`Servidor do iCookieChats online na porta ${PORT}`);
});
