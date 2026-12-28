import {
  jsonApi, origemPermitida, lerCorpoJson, limitarTaxa, limparTexto,
} from "@/lib/servidor-seguranca";
import {
  supabaseServidor, cabecalhosServidor, clienteDaRequisicao,
} from "@/lib/conta-servidor";
import {
  fetchComTimeout, TIMEOUT_LEITURA_MS, TIMEOUT_ESCRITA_MS,
} from "@/lib/fetch-timeout";

// Avaliação do cliente logado: uma por conta, liberada só depois do
// primeiro pedido finalizado (conferido aqui no servidor). A leitura
// pública das avaliações continua direto na tabela (colunas públicas).

async function contexto(req: Request) {
  const sb = supabaseServidor();
  const cliente = sb ? await clienteDaRequisicao(req) : null;
  return { sb, cliente };
}

export async function GET(req: Request) {
  const { sb, cliente } = await contexto(req);
  if (!sb || !cliente) {
    return jsonApi({ cliente: null, minha: null, podeAvaliar: false });
  }
  const cab = cabecalhosServidor(sb.chave);
  let minha: unknown = null;
  let podeAvaliar = false;
  try {
    const [rMinha, rPedidos] = await Promise.all([
      fetchComTimeout(
        `${sb.url}/rest/v1/avaliacoes?select=id,nome,nota,comentario,created_at&usuario_id=eq.${cliente.id}&limit=1`,
        { headers: cab, cache: "no-store" }, TIMEOUT_LEITURA_MS
      ),
      fetchComTimeout(
        `${sb.url}/rest/v1/pedidos?select=id&usuario_id=eq.${cliente.id}&status=eq.finalizado&limit=1`,
        { headers: cab, cache: "no-store" }, TIMEOUT_LEITURA_MS
      ),
    ]);
    if (rMinha.ok) {
      const linhas = await rMinha.json().catch(() => []);
      minha = Array.isArray(linhas) ? linhas[0] ?? null : null;
    }
    if (rPedidos.ok) {
      const linhas = await rPedidos.json().catch(() => []);
      podeAvaliar = Array.isArray(linhas) && linhas.length > 0;
    }
  } catch { /* degrada: sem avaliação liberada nesta leitura */ }
  return jsonApi({
    cliente: { id: cliente.id, nome: cliente.nome },
    minha, podeAvaliar,
  });
}

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, { escopo: "avaliacao", limite: 10, janelaSegundos: 600 });
  if (!limite.permitido) {
    return jsonApi({ ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." }, { status: 429 });
  }
  const { sb, cliente } = await contexto(req);
  if (!sb || !cliente) {
    return jsonApi({ ok: false, erro: "Entre na sua conta para avaliar." }, { status: 401 });
  }
  const lido = await lerCorpoJson(req, 4 * 1024);
  if (!lido.ok) return jsonApi({ ok: false, erro: "Confira a avaliação e tente novamente." }, { status: 400 });
  const nota = Number(lido.corpo.nota);
  const comentario = typeof lido.corpo.comentario === "string"
    ? limparTexto(lido.corpo.comentario).slice(0, 500) : "";
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) {
    return jsonApi({ ok: false, erro: "Escolha de 1 a 5 estrelas." }, { status: 400 });
  }
  const cab = cabecalhosServidor(sb.chave);
  try {
    // Só avalia quem já teve pedido finalizado na conta.
    const rPedidos = await fetchComTimeout(
      `${sb.url}/rest/v1/pedidos?select=id&usuario_id=eq.${cliente.id}&status=eq.finalizado&limit=1`,
      { headers: cab, cache: "no-store" }, TIMEOUT_LEITURA_MS
    );
    const finalizados = rPedidos.ok ? await rPedidos.json().catch(() => []) : [];
    if (!Array.isArray(finalizados) || finalizados.length === 0) {
      return jsonApi({
        ok: false,
        erro: "Sua avaliação é liberada depois que seu primeiro pedido for finalizado.",
      }, { status: 403 });
    }
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/avaliacoes?on_conflict=usuario_id`,
      {
        method: "POST",
        headers: {
          ...cab, "content-type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify({
          usuario_id: cliente.id,
          nome: cliente.nome || "Cliente",
          nota, comentario,
          updated_at: new Date().toISOString(),
        }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) {
      return jsonApi({ ok: false, erro: "Não foi possível salvar sua avaliação agora. Tente novamente." }, { status: 503 });
    }
    return jsonApi({ ok: true });
  } catch {
    return jsonApi({ ok: false, erro: "Não foi possível salvar sua avaliação agora. Tente novamente." }, { status: 503 });
  }
}

export async function DELETE(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const { sb, cliente } = await contexto(req);
  if (!sb || !cliente) return jsonApi({ ok: false }, { status: 401 });
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/avaliacoes?usuario_id=eq.${cliente.id}`,
      { method: "DELETE", headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_ESCRITA_MS
    );
    return jsonApi({ ok: r.ok }, { status: r.ok ? 200 : 503 });
  } catch {
    return jsonApi({ ok: false }, { status: 503 });
  }
}
