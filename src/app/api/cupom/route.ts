import { revalidarItens, validarItensServidor } from "@/lib/preco";
import { lerCatalogoServidor } from "@/lib/catalogo-servidor";
import { descontoDoCupom } from "@/lib/cupons";
import {
  jsonApi, origemPermitida, lerCorpoJson, escaparIlike, limitarTaxa,
  limitarTaxaIdentificador, hashIdentidadeCliente,
} from "@/lib/servidor-seguranca";
import { fetchComTimeout, TIMEOUT_LEITURA_MS } from "@/lib/fetch-timeout";
import { supabaseServidor } from "@/lib/conta-servidor";

// Conferência de cupom no servidor. O cliente manda só o código e os itens
// (slug, opções, quantidade): o subtotal é recalculado da fonte e o desconto
// é calculado aqui, nunca no navegador. A tabela cupons não tem leitura
// pública; a consulta usa a service_role só para conferir aquele código.
// Conferir NÃO consome uso: o consumo acontece só em /api/pedido, no
// registro do pedido (não existe ação pública de consumir). Loja
// fechada pelo horário da config bloqueia a conferência aqui também,
// com erro genérico para o cliente.
const CORPO_MAX = 32 * 1024;

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ valido: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const limite = await limitarTaxa(req, { escopo: "cupom", limite: 20, janelaSegundos: 600 });
  if (!limite.permitido) {
    return jsonApi(
      { valido: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const lido = await lerCorpoJson(req, CORPO_MAX);
  if (!lido.ok) {
    return jsonApi({ valido: false, erro: lido.erro }, { status: lido.status });
  }
  const corpo = lido.corpo;

  const codigo = typeof corpo.codigo === "string" ? corpo.codigo.trim() : "";
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(codigo)) {
    return jsonApi({ valido: false, erro: "Cupom não encontrado. Confira o código e tente de novo." });
  }
  const limiteCodigo = await limitarTaxaIdentificador({
    escopo: "cupom-codigo", identificador: codigo.toLowerCase(), limite: 60, janelaSegundos: 600,
  });
  if (!limiteCodigo.permitido) {
    return jsonApi(
      { valido: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const validados = validarItensServidor(corpo.itens ?? []);
  if ("erro" in validados) {
    return jsonApi({ valido: false, erro: validados.erro }, { status: 400 });
  }

  const sb = supabaseServidor();
  const url = sb?.url;
  const chave = sb?.chave;
  if (!url || !chave) {
    return jsonApi({ valido: false, erro: "Não foi possível conferir o cupom agora. Tente novamente em instantes." });
  }

  // Subtotal recalculado no servidor a partir dos itens enviados.
  // Item fora do catálogo e mínimo obrigatório são impostos aqui.
  let revalidado;
  try {
    const catalogo = await lerCatalogoServidor();
    revalidado = await revalidarItens(validados.itens, catalogo.produtos);
  } catch {
    return jsonApi(
      { valido: false, erro: "Não foi possível conferir o cupom agora. Tente novamente em instantes." },
      { status: 503 }
    );
  }
  const { itens, removidos, semMinimo } = revalidado;
  if (semMinimo.length > 0) {
    return jsonApi(
      { valido: false, opcaoObrigatoria: true,
        erro: "Um item está sem opção obrigatória. Abra o item, confira as escolhas e tente novamente." },
      { status: 400 }
    );
  }
  if (removidos.length > 0) {
    return jsonApi(
      { valido: false, itemIndisponivel: true,
        erro: "Um item do seu carrinho não está mais disponível. Atualize a página e confira o pedido." },
      { status: 400 }
    );
  }
  const subtotal = Math.round(
    itens.reduce((s, i) => s + (i.preco !== null ? i.preco * i.quantidade : 0), 0) * 100
  ) / 100;

  let cupom: {
    codigo: string; tipo: string; valor: number; minimo: number;
    limite_usos: number | null; limite_por_cliente?: number | null;
    usos: number; ativo: boolean;
  } | null = null;
  try {
    // ilike com curingas escapados: "%"/"_" do código não casam com outro
    // cupom; a comparação segue sem diferenciar maiúsculas/minúsculas.
    const filtro = `codigo=ilike.${encodeURIComponent(escaparIlike(codigo))}&limit=1`;
    let r = await fetchComTimeout(
      `${url}/rest/v1/cupons?select=codigo,tipo,valor,minimo,limite_usos,limite_por_cliente,usos,ativo&${filtro}`,
      { headers: { apikey: chave, Authorization: `Bearer ${chave}` }, cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) {
      // Antes do SQL 009 a coluna limite_por_cliente não existe:
      // relê sem ela em vez de quebrar a conferência do cupom.
      r = await fetchComTimeout(
        `${url}/rest/v1/cupons?select=codigo,tipo,valor,minimo,limite_usos,usos,ativo&${filtro}`,
        { headers: { apikey: chave, Authorization: `Bearer ${chave}` }, cache: "no-store" },
        TIMEOUT_LEITURA_MS
      );
    }
    if (!r.ok) throw new Error(`cupons ${r.status}`);
    const dados = await r.json().catch(() => null);
    if (!Array.isArray(dados)) throw new Error("cupons resposta inválida");
    cupom = dados[0] ?? null;
  } catch {
    // Timeout/falha de leitura não é "cupom não encontrado": erro
    // genérico para tentar de novo, sem detalhe do banco.
    return jsonApi(
      { valido: false, erro: "Não foi possível conferir o cupom agora. Tente novamente em instantes." },
      { status: 503 }
    );
  }

  const valor = Number(cupom?.valor);
  if (
    !cupom || !cupom.ativo ||
    (cupom.tipo !== "reais" && cupom.tipo !== "porcentagem") ||
    !Number.isFinite(valor) || valor <= 0 ||
    (cupom.tipo === "porcentagem" && valor > 100)
  ) {
    return jsonApi({ valido: false, erro: "Cupom não encontrado. Confira o código e tente de novo." });
  }
  const limiteUsos = cupom.limite_usos === null || cupom.limite_usos === undefined
    ? null : Math.floor(Number(cupom.limite_usos));
  if (limiteUsos !== null && Number.isFinite(limiteUsos) && (Number(cupom.usos) || 0) >= limiteUsos) {
    return jsonApi({ valido: false, erro: "Esse cupom já atingiu o limite de usos." });
  }
  // Limite por cliente (009): se o checkout mandou o celular, avisa
  // já na conferência. A trava de verdade é o consumo atômico em
  // /api/pedido; aqui é só o aviso antecipado (falha na leitura dos
  // usos não bloqueia a conferência).
  const limiteCliente = cupom.limite_por_cliente === null || cupom.limite_por_cliente === undefined
    ? null : Math.floor(Number(cupom.limite_por_cliente));
  const telefoneCupom = typeof corpo.telefone === "string"
    ? corpo.telefone.replace(/\D/g, "").replace(/^55(?=\d{11}$)/, "") : "";
  if (limiteCliente !== null && Number.isFinite(limiteCliente) && telefoneCupom.length === 11) {
    try {
      const identidade = hashIdentidadeCliente(`tel:${telefoneCupom}`);
      const rUsos = await fetchComTimeout(
        `${url}/rest/v1/cupom_usos?select=id&codigo=ilike.${encodeURIComponent(escaparIlike(cupom.codigo))}&identidade=eq.${identidade}&limit=${limiteCliente}`,
        { headers: { apikey: chave, Authorization: `Bearer ${chave}` }, cache: "no-store" },
        TIMEOUT_LEITURA_MS
      );
      if (rUsos.ok) {
        const usosCliente = await rUsos.json().catch(() => []);
        if (Array.isArray(usosCliente) && usosCliente.length >= limiteCliente) {
          return jsonApi({ valido: false, erro: "Esse cupom já foi usado neste número o máximo de vezes permitido." });
        }
      }
    } catch { /* aviso antecipado apenas; o consumo decide */ }
  }
  const minimo = Math.max(0, Number(cupom.minimo) || 0);
  if (subtotal < minimo) {
    return jsonApi({
      valido: false,
      erro: `Este cupom vale para pedidos a partir de R$ ${minimo.toFixed(2).replace(".", ",")}.`,
    });
  }
  const desconto = descontoDoCupom(cupom.tipo, valor, subtotal);
  if (desconto <= 0) {
    return jsonApi({ valido: false, erro: "Cupom não encontrado. Confira o código e tente de novo." });
  }
  return jsonApi({ valido: true, codigo: cupom.codigo, desconto, subtotal, tipo: cupom.tipo, valor });
}
