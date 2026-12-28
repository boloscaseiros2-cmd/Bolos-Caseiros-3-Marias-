import { enviarEmailTransacional } from "@/lib/brevo";
import { jsonApi, origemPermitida, limitarTaxa } from "@/lib/servidor-seguranca";
import { loja } from "@/config/loja";

const TAMANHO_MAXIMO = 10000; // bytes
const JANELA_MS = 10 * 60 * 1000;
const LIMITE_POR_JANELA = 5;

// Limite de 5 por 10 min por IP, compartilhado entre instâncias pela RPC
// registrar_tentativa (supabase/006_seguranca.sql) com fallback em memória — ver
// lib/servidor-seguranca.ts. Complete com regra no Firewall da Vercel.

function limpar(v: unknown, max = 2000): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

const umaLinha = (v: string) => v.replace(/[\r\n\t]+/g, " ");

const escapar = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ erros: ["Origem não permitida."] }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "contato", limite: LIMITE_POR_JANELA, janelaSegundos: JANELA_MS / 1000,
  });
  if (!limite.permitido) {
    return jsonApi(
      { erros: ["Muitas tentativas. Aguarde alguns minutos."] },
      { status: 429, headers: { "Retry-After": "600" } },
    );
  }

  if (!req.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return jsonApi({ erros: ["Formato inválido."] }, { status: 415 });
  }
  if (Number(req.headers.get("content-length") ?? 0) > TAMANHO_MAXIMO) {
    return jsonApi({ erros: ["Mensagem muito grande."] }, { status: 413 });
  }

  let corpo: Record<string, unknown>;
  try {
    const bruto = await req.text();
    if (new TextEncoder().encode(bruto).length > TAMANHO_MAXIMO) {
      return jsonApi({ erros: ["Mensagem muito grande."] }, { status: 413 });
    }
    const dados: unknown = JSON.parse(bruto);
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) throw new Error("formato");
    corpo = dados as Record<string, unknown>;
  } catch {
    return jsonApi({ erros: ["Corpo inválido."] }, { status: 400 });
  }

  const nome = umaLinha(limpar(corpo.nome, 120));
  const email = limpar(corpo.email, 200);
  const telefone = umaLinha(limpar(corpo.telefone, 40));
  const mensagem = limpar(corpo.mensagem);

  // Validação no servidor — nunca confiar só no navegador.
  const erros: string[] = [];
  if (nome.length < 2) erros.push("Informe seu nome.");
  if (!/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email)) erros.push("Informe um e-mail válido.");
  if (mensagem.length < 5) erros.push("Escreva sua mensagem.");
  if (corpo.aceite !== true) erros.push("É necessário autorizar o contato.");
  if (erros.length) return jsonApi({ erros }, { status: 422 });

  const destino = process.env.CONTATO_EMAIL_DESTINO || process.env.BREVO_SENDER_EMAIL;
  if (!destino) return jsonApi({ estado: "nao_configurado" }, { status: 503 });

  const resultado = await enviarEmailTransacional({
    assunto: `Contato pelo site — ${nome}`,
    destinatario: { email: destino, nome: loja.nome },
    responderPara: email,
    texto: `Nome: ${nome}\nE-mail: ${email}\nTelefone: ${telefone || "não informado"}\n\n${mensagem}`,
    html: `<h2>Contato pelo site</h2><p><strong>Nome:</strong> ${escapar(nome)}</p><p><strong>E-mail:</strong> ${escapar(email)}</p><p><strong>Telefone:</strong> ${escapar(telefone) || "não informado"}</p><p>${escapar(mensagem).replace(/\n/g, "<br>")}</p>`,
  });

  if (resultado.estado === "nao_configurado") {
    return jsonApi({ estado: "nao_configurado" }, { status: 503 });
  }
  if (resultado.estado === "falha") {
    console.error("Falha no envio do contato:", resultado.detalhe); // só no log do servidor
    return jsonApi({ estado: "falha" }, { status: 502 });
  }
  return jsonApi({ estado: "aceito" }, { status: 200 });
}
