import {
  jsonApi, origemPermitida, lerCorpoJson, limitarTaxa, limparTexto,
} from "@/lib/servidor-seguranca";
import {
  supabaseServidor, cabecalhosServidor, clienteDaRequisicao,
} from "@/lib/conta-servidor";
import {
  fetchComTimeout, TIMEOUT_LEITURA_MS, TIMEOUT_ESCRITA_MS,
} from "@/lib/fetch-timeout";

// Endereços salvos do cliente logado. Tudo pelo servidor (sessão do
// cookie + service_role), filtrado pelo dono: ninguém vê endereço de
// outro cliente. Antes do SQL rodar, a lista cai para os endereços
// usados nos pedidos anteriores da própria conta e nada quebra.

type Linha = Record<string, unknown>;

function texto(v: unknown, max: number): string {
  return typeof v === "string" ? limparTexto(v).slice(0, max) : "";
}

function formatar(c: Record<string, string>): string {
  return `${c.rua}, ${c.numero}${c.complemento ? ` - ${c.complemento}` : ""} - ${c.bairro} - ${c.cidade}${
    c.referencia ? ` (Ref.: ${c.referencia})` : ""
  }`;
}

function camposDe(corpo: Record<string, unknown>): Record<string, string> {
  return {
    rotulo: texto(corpo.rotulo, 60),
    rua: texto(corpo.rua, 500),
    numero: texto(corpo.numero, 20),
    complemento: texto(corpo.complemento, 200),
    bairro: texto(corpo.bairro, 120),
    cidade: texto(corpo.cidade, 120),
    referencia: texto(corpo.referencia, 250),
  };
}

async function contexto(req: Request) {
  const sb = supabaseServidor();
  const cliente = sb ? await clienteDaRequisicao(req) : null;
  return { sb, cliente };
}

export async function GET(req: Request) {
  const { sb, cliente } = await contexto(req);
  if (!sb || !cliente) return jsonApi({ enderecos: [] });
  const cab = cabecalhosServidor(sb.chave);
  const lista: Linha[] = [];
  const vistos = new Set<string>();
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/enderecos_clientes?select=id,rotulo,rua,numero,complemento,bairro,cidade,referencia,texto&usuario_id=eq.${cliente.id}&order=atualizado_em.desc&limit=20`,
      { headers: cab, cache: "no-store" }, TIMEOUT_LEITURA_MS
    );
    if (r.ok) {
      const linhas = await r.json().catch(() => []);
      for (const l of (Array.isArray(linhas) ? linhas : []) as Linha[]) {
        const t = String(l.texto ?? "").trim();
        if (!t || vistos.has(t.toLowerCase())) continue;
        vistos.add(t.toLowerCase());
        lista.push({ ...l, origem: "salvo" });
      }
    }
  } catch { /* tabela ainda não criada: segue para os pedidos */ }
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/pedidos?select=endereco&usuario_id=eq.${cliente.id}&modo_entrega=eq.entrega&order=criado_em.desc&limit=50`,
      { headers: cab, cache: "no-store" }, TIMEOUT_LEITURA_MS
    );
    if (r.ok) {
      const linhas = await r.json().catch(() => []);
      for (const l of (Array.isArray(linhas) ? linhas : []) as Linha[]) {
        const t = String(l.endereco ?? "").trim();
        if (t.length < 5 || vistos.has(t.toLowerCase())) continue;
        vistos.add(t.toLowerCase());
        lista.push({
          id: `pedido:${t}`, rotulo: "", rua: "", numero: "", complemento: "",
          bairro: "", cidade: "", referencia: "", texto: t, origem: "pedido",
        });
      }
    }
  } catch { /* sem pedidos acessíveis: lista fica como está */ }
  return jsonApi({ enderecos: lista.slice(0, 20) });
}

async function gravar(req: Request, editar: boolean) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, { escopo: "enderecos", limite: 20, janelaSegundos: 600 });
  if (!limite.permitido) {
    return jsonApi({ ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." }, { status: 429 });
  }
  const { sb, cliente } = await contexto(req);
  if (!sb || !cliente) {
    return jsonApi({ ok: false, erro: "Entre na sua conta para salvar endereços." }, { status: 401 });
  }
  const lido = await lerCorpoJson(req, 8 * 1024);
  if (!lido.ok) return jsonApi({ ok: false, erro: "Confira o endereço e tente novamente." }, { status: 400 });
  const campos = camposDe(lido.corpo);
  if (campos.rua.length < 3) {
    return jsonApi({ ok: false, erro: "Informe a rua/logradouro para salvar o endereço." }, { status: 400 });
  }
  if (campos.numero.length < 1) {
    return jsonApi({ ok: false, erro: "Informe o número da residência para salvar o endereço." }, { status: 400 });
  }
  const linha = { ...campos, texto: formatar(campos).slice(0, 600), atualizado_em: new Date().toISOString() };
  const id = texto(lido.corpo.id, 64);
  if (editar && !id) {
    return jsonApi({ ok: false, erro: "Não foi possível salvar a alteração agora. Tente de novo em instantes." }, { status: 400 });
  }
  try {
    const r = await fetchComTimeout(
      editar
        ? `${sb.url}/rest/v1/enderecos_clientes?id=eq.${encodeURIComponent(id)}&usuario_id=eq.${cliente.id}`
        : `${sb.url}/rest/v1/enderecos_clientes`,
      {
        method: editar ? "PATCH" : "POST",
        headers: {
          ...cabecalhosServidor(sb.chave),
          "content-type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify(editar ? linha : { ...linha, usuario_id: cliente.id }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    const dados = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(dados) || dados.length === 0) {
      const codigo = String((dados as { code?: string } | null)?.code ?? "");
      if (codigo === "23505") {
        return jsonApi({
          ok: false,
          erro: editar
            ? "Você já tem outro endereço salvo igual a esse."
            : "Esse endereço já está salvo na sua conta.",
        }, { status: 409 });
      }
      return jsonApi({ ok: false, erro: "Não foi possível salvar o endereço agora. Tente de novo em instantes." }, { status: 503 });
    }
    return jsonApi({ ok: true });
  } catch {
    return jsonApi({ ok: false, erro: "Não foi possível salvar o endereço agora. Tente de novo em instantes." }, { status: 503 });
  }
}

export async function POST(req: Request) { return gravar(req, false); }
export async function PATCH(req: Request) { return gravar(req, true); }

export async function DELETE(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const { sb, cliente } = await contexto(req);
  if (!sb || !cliente) return jsonApi({ ok: false }, { status: 401 });
  const lido = await lerCorpoJson(req, 2 * 1024);
  const id = lido.ok ? texto(lido.corpo.id, 64) : "";
  if (!id) return jsonApi({ ok: false }, { status: 400 });
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/enderecos_clientes?id=eq.${encodeURIComponent(id)}&usuario_id=eq.${cliente.id}`,
      { method: "DELETE", headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_ESCRITA_MS
    );
    return jsonApi({ ok: r.ok }, { status: r.ok ? 200 : 503 });
  } catch {
    return jsonApi({ ok: false }, { status: 503 });
  }
}
