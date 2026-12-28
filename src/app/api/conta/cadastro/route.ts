import {
  jsonApi, origemPermitida, lerCorpoJson, limitarTaxa, limitarTaxaIdentificador, limparTexto,
} from "@/lib/servidor-seguranca";
import { validarCelularBR } from "@/lib/telefone";
import {
  supabaseServidor, cabecalhosServidor, hashSenha,
  criarTokenSessao, cookieSessao,
} from "@/lib/conta-servidor";
import { fetchComTimeout, TIMEOUT_ESCRITA_MS } from "@/lib/fetch-timeout";

// Cadastro do cliente: APENAS nome, telefone e senha (pedido do
// Gustavo — sem e-mail, sem SMS, sem código de verificação).
// O telefone é conferido no formato brasileiro (DDD válido + celular
// de 9 dígitos começando com 9) aqui no servidor também, e é único:
// um número, uma conta. Senha guardada só como hash (scrypt).
const INDISPONIVEL = "Não foi possível criar sua conta agora. Você pode pedir normalmente pelo WhatsApp, sem conta, e tentar o cadastro de novo mais tarde.";

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, { escopo: "cadastro", limite: 5, janelaSegundos: 600 });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const lido = await lerCorpoJson(req, 4 * 1024);
  if (!lido.ok) return jsonApi({ ok: false, erro: "Confira os dados e tente novamente." }, { status: 400 });

  const nome = typeof lido.corpo.nome === "string" ? limparTexto(lido.corpo.nome).slice(0, 120) : "";
  const telefoneBruto = typeof lido.corpo.telefone === "string" ? lido.corpo.telefone : "";
  const senha = typeof lido.corpo.senha === "string" ? lido.corpo.senha : "";
  if (nome.length < 2) {
    return jsonApi({ ok: false, erro: "Informe seu nome." }, { status: 400 });
  }
  const celular = validarCelularBR(telefoneBruto);
  if (!celular.ok) return jsonApi({ ok: false, erro: celular.erro }, { status: 400 });
  if (lido.corpo.aceite !== true) {
    return jsonApi({ ok: false, erro: "Para criar a conta, confirme que leu os Termos de uso e a Política de privacidade." }, { status: 400 });
  }
  if (senha.length < 6 || senha.length > 72) {
    return jsonApi({ ok: false, erro: "A senha deve ter ao menos 6 caracteres." }, { status: 400 });
  }

  const limiteNumero = await limitarTaxaIdentificador({
    escopo: "cadastro-numero", identificador: celular.nacional, limite: 5, janelaSegundos: 3600,
  });
  if (!limiteNumero.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas seguidas. Espere alguns minutos e tente de novo." },
      { status: 429, headers: { "Retry-After": "3600" } }
    );
  }
  const sb = supabaseServidor();
  if (!sb) return jsonApi({ ok: false, erro: INDISPONIVEL }, { status: 503 });

  try {
    const r = await fetchComTimeout(`${sb.url}/rest/v1/clientes`, {
      method: "POST",
      headers: {
        ...cabecalhosServidor(sb.chave),
        "content-type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        nome, telefone: celular.nacional, senha_hash: await hashSenha(senha),
      }),
      cache: "no-store",
    }, TIMEOUT_ESCRITA_MS);
    const dados = await r.json().catch(() => null);
    if (!r.ok) {
      const codigo = String((dados as { code?: string } | null)?.code ?? "");
      if (codigo === "23505") {
        return jsonApi(
          { ok: false, erro: "Já existe uma conta com esse número. Toque em Entrar e use sua senha." },
          { status: 409 }
        );
      }
      console.error("cadastro: falha ao criar conta", r.status, codigo);
      return jsonApi({ ok: false, erro: INDISPONIVEL }, { status: 503 });
    }
    const linha = Array.isArray(dados) ? dados[0] : null;
    if (!linha?.id) return jsonApi({ ok: false, erro: INDISPONIVEL }, { status: 503 });
    const token = criarTokenSessao(String(linha.id));
    return jsonApi(
      { ok: true, cliente: { id: String(linha.id), nome, telefone: celular.nacional } },
      token ? { headers: { "Set-Cookie": cookieSessao(token) } } : undefined
    );
  } catch (e) {
    console.error("cadastro: falha", e instanceof Error ? e.message : "erro");
    return jsonApi({ ok: false, erro: INDISPONIVEL }, { status: 503 });
  }
}
