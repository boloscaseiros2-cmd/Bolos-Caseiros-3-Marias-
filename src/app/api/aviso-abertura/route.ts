import { jsonApi, origemPermitida, lerCorpoJson, limitarTaxa } from "@/lib/servidor-seguranca";
import { validarCelularBR } from "@/lib/telefone";
import { validarItensServidor, revalidarItens } from "@/lib/preco";
import { lerStatusLojaServidor } from "@/lib/loja-servidor";
import { fetchComTimeout, TIMEOUT_ESCRITA_MS, TIMEOUT_LEITURA_MS } from "@/lib/fetch-timeout";

// "Avisar quando abrir": com a loja fechada, o cliente deixa nome +
// número e o retrato do carrinho que ele queria. Não é pedido de
// verdade: nada é cobrado nem entra em pedidos. O registro fica em
// avisar_quando_abrir (supabase/007_avisar_quando_abrir.sql); a loja lê
// direto no Supabase (Table Editor) e chama a pessoa quando abrir.
// Visitante nunca lê número de ninguém por esta rota.

const ERRO_GUARDAR =
  "Ainda não conseguimos guardar seu número. Tente de novo mais tarde ou chame a loja no WhatsApp.";

function servidor() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && chave ? { url, chave } : null;
}

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, {
    escopo: "aviso-abertura", limite: 5, janelaSegundos: 600,
  });
  if (!limite.permitido) {
    return jsonApi(
      { erro: "Muitas tentativas. Aguarde alguns minutos e tente de novo." },
      { status: 429, headers: { "Retry-After": "600" } },
    );
  }
  const lido = await lerCorpoJson(req, 20000);
  if (!lido.ok) return jsonApi({ erro: lido.erro }, { status: lido.status });
  const corpo = lido.corpo;

  const nome = (typeof corpo.nome === "string" ? corpo.nome : "")
    .replace(/[\r\n\t]+/g, " ").trim().slice(0, 120);
  if (nome.length < 2) {
    return jsonApi({ erro: "Informe seu nome para a loja saber quem chamar." }, { status: 422 });
  }
  const celular = validarCelularBR(typeof corpo.telefone === "string" ? corpo.telefone : "");
  if (!celular.ok) return jsonApi({ erro: celular.erro }, { status: 422 });

  const validados = validarItensServidor(corpo.itens);
  if ("erro" in validados) return jsonApi({ erro: validados.erro }, { status: 400 });
  if (validados.itens.length === 0) {
    return jsonApi({ erro: "Seu carrinho está vazio." }, { status: 400 });
  }

  const s = servidor();
  if (!s) return jsonApi({ erro: ERRO_GUARDAR }, { status: 503 });

  // Só faz sentido com a loja fechada: se já abriu, a pessoa finaliza.
  const leituraLoja = await lerStatusLojaServidor();
  if (!leituraLoja.ok) return jsonApi({ erro: ERRO_GUARDAR }, { status: 503 });
  if (leituraLoja.status.aberta) {
    return jsonApi(
      { erro: "A loja já abriu! Você já pode finalizar seu pedido." },
      { status: 409 },
    );
  }

  // Retrato do carrinho recalculado da fonte (nome/preço/complementos),
  // nunca do navegador: item que saiu ou sem opção obrigatória recusa
  // com aviso simples, em vez de guardar retrato errado em silêncio.
  let revalidado;
  try {
    revalidado = await revalidarItens(validados.itens);
  } catch {
    return jsonApi({ erro: ERRO_GUARDAR }, { status: 503 });
  }
  if (revalidado.removidos.length > 0 || revalidado.semMinimo.length > 0
      || revalidado.itens.length === 0) {
    return jsonApi(
      { erro: "Algum item do seu carrinho mudou. Volte ao carrinho, confira o pedido e tente de novo." },
      { status: 400 },
    );
  }
  const itens = revalidado.itens.map((i) => ({
    slug: i.slug, nome: i.nome, quantidade: i.quantidade, preco: i.preco,
    montagem: i.montagem ?? [], obs: i.obs ?? "",
  }));
  const total = Math.round(
    itens.reduce((soma, i) => soma + (i.preco !== null ? i.preco * i.quantidade : 0), 0) * 100,
  ) / 100;

  const cab = { apikey: s.chave, Authorization: `Bearer ${s.chave}` };
  const registro = { nome, telefone: celular.nacional, itens, total, contatado: false };

  try {
    // Mesmo número ainda não contatado: atualiza o retrato em vez de
    // duplicar na lista.
    const busca = await fetchComTimeout(
      `${s.url}/rest/v1/avisar_quando_abrir?select=id&telefone=eq.${celular.nacional}&contatado=eq.false&order=criado_em.desc&limit=1`,
      { headers: cab, cache: "no-store" },
      TIMEOUT_LEITURA_MS,
    );
    if (!busca.ok) {
      // Tabela ainda não existe (SQL 007 não rodado): avisa sem fingir
      // que guardou. Nada quebra no resto do site.
      console.error("aviso-abertura: ler falhou", busca.status);
      return jsonApi({ erro: ERRO_GUARDAR }, { status: 503 });
    }
    const existentes = await busca.json().catch(() => []) as { id?: string }[];
    const existente = Array.isArray(existentes) ? existentes[0] : undefined;
    const r = existente?.id
      ? await fetchComTimeout(
          `${s.url}/rest/v1/avisar_quando_abrir?id=eq.${existente.id}`,
          {
            method: "PATCH",
            headers: { ...cab, "content-type": "application/json", Prefer: "return=representation" },
            body: JSON.stringify({ ...registro, criado_em: new Date().toISOString() }),
          },
          TIMEOUT_ESCRITA_MS,
        )
      : await fetchComTimeout(
          `${s.url}/rest/v1/avisar_quando_abrir`,
          {
            method: "POST",
            headers: { ...cab, "content-type": "application/json", Prefer: "return=representation" },
            body: JSON.stringify(registro),
          },
          TIMEOUT_ESCRITA_MS,
        );
    const dados = await r.json().catch(() => null);
    if (!r.ok || !Array.isArray(dados) || dados.length === 0) {
      console.error("aviso-abertura: guardar falhou", r.status);
      return jsonApi({ erro: ERRO_GUARDAR }, { status: 503 });
    }
  } catch {
    return jsonApi({ erro: ERRO_GUARDAR }, { status: 503 });
  }

  return jsonApi({ ok: true });
}
