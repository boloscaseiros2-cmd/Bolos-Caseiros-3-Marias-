import {
  jsonApi, origemPermitida, lerCorpoJson, limitarTaxa, limitarTaxaIdentificador,
} from "@/lib/servidor-seguranca";
import { validarCelularBR } from "@/lib/telefone";
import {
  supabaseServidor, cabecalhosServidor, conferirSenha, hashSenha,
  criarTokenSessao, cookieSessao,
} from "@/lib/conta-servidor";
import { fetchComTimeout, TIMEOUT_LEITURA_MS } from "@/lib/fetch-timeout";

// Entrar: APENAS telefone + senha (sem e-mail, sem SMS, sem código).
// Número sem conta e senha errada recebem a mesma resposta, para não
// revelar quais números têm conta.
const INDISPONIVEL = "Não foi possível entrar agora. Você pode pedir normalmente pelo WhatsApp, sem conta, e tentar de novo mais tarde.";
const RECUSADO = "Não foi possível entrar: confira o número e a senha. Se ainda não tem conta, toque em Criar cadastro.";

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, { escopo: "login", limite: 10, janelaSegundos: 600 });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const lido = await lerCorpoJson(req, 4 * 1024);
  if (!lido.ok) return jsonApi({ ok: false, erro: RECUSADO }, { status: 400 });

  const telefoneBruto = typeof lido.corpo.telefone === "string" ? lido.corpo.telefone : "";
  const senha = typeof lido.corpo.senha === "string" ? lido.corpo.senha : "";
  const celular = validarCelularBR(telefoneBruto);
  if (!celular.ok) return jsonApi({ ok: false, erro: celular.erro }, { status: 400 });
  if (!senha || senha.length > 72) return jsonApi({ ok: false, erro: "Informe sua senha." }, { status: 400 });
  // Limite também por número: trocar de IP não zera as tentativas
  // contra a senha de uma conta (além do limite por IP acima).
  const limiteNumero = await limitarTaxaIdentificador({
    escopo: "login-numero", identificador: celular.nacional, limite: 10, janelaSegundos: 900,
  });
  if (!limiteNumero.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo." },
      { status: 429, headers: { "Retry-After": "900" } }
    );
  }

  const sb = supabaseServidor();
  if (!sb) return jsonApi({ ok: false, erro: INDISPONIVEL }, { status: 503 });

  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/clientes?select=id,nome,telefone,senha_hash&telefone=eq.${celular.nacional}&limit=1`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) {
      console.error("login: leitura falhou", r.status);
      return jsonApi({ ok: false, erro: INDISPONIVEL }, { status: 503 });
    }
    const linhas = await r.json().catch(() => null);
    const linha = Array.isArray(linhas) ? linhas[0] : null;
    // Sem conta: confere contra um hash descartável para o tempo de
    // resposta não entregar se o número existe.
    const confere = linha
      ? await conferirSenha(senha, String(linha.senha_hash ?? ""))
      : await conferirSenha(senha, await hashSenha("numero-sem-conta")).then(() => false);
    if (!linha || !confere) {
      return jsonApi({ ok: false, erro: RECUSADO }, { status: 401 });
    }
    const token = criarTokenSessao(String(linha.id));
    return jsonApi(
      { ok: true, cliente: { id: String(linha.id), nome: String(linha.nome ?? ""), telefone: celular.nacional } },
      token ? { headers: { "Set-Cookie": cookieSessao(token) } } : undefined
    );
  } catch (e) {
    console.error("login: falha", e instanceof Error ? e.message : "erro");
    return jsonApi({ ok: false, erro: INDISPONIVEL }, { status: 503 });
  }
}
