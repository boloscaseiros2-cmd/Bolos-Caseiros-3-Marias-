import { PRODUTOS, type Produto } from "@/data/catalogo";
import {
  gruposDe, grupoSemMinimo, precoComExtras, type Escolhas, type Grupo,
} from "@/data/adicionais";
import type { ItemCarrinho } from "@/components/Carrinho";
import { fotoDe } from "@/lib/fotos";

export const QTD_MAXIMA = 99;

export const ITENS_MAX = 50;
export const MONTAGEM_MAX = 500;
export const MONTAGEM_NOME_MAX = 80;

// Validação estrita dos itens que chegam às rotas do servidor: quantidade
// fora de 1–99 é erro 400 (nada de corrigir em silêncio), no máximo 50
// itens e montagem de até 500 opções de até 80 caracteres cada.
export function validarItensServidor(
  bruto: unknown
): { itens: ItemCarrinho[] } | { erro: string } {
  if (!Array.isArray(bruto)) return { erro: "Itens do pedido inválidos." };
  if (bruto.length > ITENS_MAX) return { erro: "Pedido com itens demais." };
  for (const item of bruto) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      return { erro: "Itens do pedido inválidos." };
    }
    const x = item as Record<string, unknown>;
    if (typeof x.slug !== "string" || !x.slug || x.slug.length > 120) {
      return { erro: "Itens do pedido inválidos." };
    }
    if (
      typeof x.quantidade !== "number" ||
      !Number.isInteger(x.quantidade) ||
      x.quantidade < 1 ||
      x.quantidade > QTD_MAXIMA
    ) {
      return { erro: "Quantidade de item inválida (de 1 a 99)." };
    }
    if (x.montagem !== undefined && x.montagem !== null) {
      if (
        !Array.isArray(x.montagem) ||
        x.montagem.length > MONTAGEM_MAX ||
        x.montagem.some((n) => typeof n !== "string" || n.length > MONTAGEM_NOME_MAX)
      ) {
        return { erro: "Opções do item inválidas." };
      }
    }
  }
  return { itens: bruto as ItemCarrinho[] };
}

function quantidadeDe(x: Record<string, unknown>): number {
  const qtd = Math.floor(Number(x.quantidade));
  return Number.isFinite(qtd) ? Math.min(QTD_MAXIMA, Math.max(1, qtd)) : 1;
}

// Valida as escolhas contra os grupos reais do produto: opção inexistente
// sai, repetida sai e o limite de cada grupo é respeitado. O preço é sempre
// recalculado da fonte (catálogo do banco, fallback do código), nunca do navegador.
// Com `exigirMinimos` (venda no servidor), grupo obrigatório (min > 0, os
// mesmos mínimos da tela) sem o mínimo recusa o item com motivo próprio —
// nenhum mínimo é inventado onde o grupo é opcional (min = 0).
type MontagemValidada =
  | { item: ItemCarrinho }
  | { motivo: "indisponivel" | "sem-minimo" };

function montarValidado(
  x: Record<string, unknown>,
  slug: string,
  nome: string,
  precoBase: number | null,
  grupos: Grupo[],
  foto: string | null,
  exigirMinimos = false
): MontagemValidada {
  const salvas: unknown[] = Array.isArray(x.montagem) ? x.montagem : [];
  const pedidas = salvas.filter((n): n is string => typeof n === "string");

  const escolhas: Escolhas = {};
  for (const g of grupos) {
    escolhas[g.id] = g.opcoes
      .map((o) => o.nome)
      .filter((n) => pedidas.includes(n))
      .slice(0, g.max);
    // Grupo que define o preço (ex.: tamanho) é obrigatório e único:
    // sem ele não há preço confiável.
    if (g.definePreco && escolhas[g.id].length !== 1) return { motivo: "indisponivel" };
  }
  if (exigirMinimos && grupoSemMinimo(grupos, escolhas)) {
    return { motivo: "sem-minimo" };
  }

  return {
    item: {
      id: typeof x.id === "string" ? x.id : slug,
      slug,
      nome,
      preco: precoComExtras(precoBase, grupos, escolhas),
      quantidade: quantidadeDe(x),
      obs: typeof x.obs === "string" ? x.obs.replace(/[\u0000-\u001f\u007f<>]/g, " ").slice(0, 250) : "",
      montagem: grupos.flatMap((g) => escolhas[g.id] ?? []),
      foto,
    },
  };
}

// O carrinho fica no navegador e pode ser editado. Nome e preço vêm sempre
// do catálogo; do que foi salvo só aproveitamos slug, opções, quantidade e
// observação. Produto fora do catálogo (apagado/renomeado) sai do carrinho.
function normalizarItemDetalhado(
  bruto: unknown,
  exigirMinimos = false,
  catalogo: Produto[] = PRODUTOS
): MontagemValidada {
  if (!bruto || typeof bruto !== "object") return { motivo: "indisponivel" };
  const x = bruto as Record<string, unknown>;
  if (typeof x.slug !== "string") return { motivo: "indisponivel" };

  // Pausado (esgotado) é indisponível para comprar, igual a produto
  // fora do catálogo — nome/preço/grupos vêm sempre da fonte.
  const produto = catalogo.find((p) => p.slug === x.slug && !p.pausado);
  if (!produto) return { motivo: "indisponivel" };
  return montarValidado(
    x, produto.slug, produto.nome, produto.preco,
    (produto.grupos?.length ? produto.grupos : gruposDe(produto.slug, produto.categoria)),
    produto.foto === undefined ? fotoDe(produto.slug) : produto.foto,
    exigirMinimos
  );
}

export function normalizarItem(bruto: unknown): ItemCarrinho[] {
  const r = normalizarItemDetalhado(bruto);
  return "item" in r ? [r.item] : [];
}

// Recalcula tudo a partir do catálogo. Usado ao finalizar o pedido: se
// algum item sumiu ou o preço mudou, o cliente confere antes de enviar.
// Fase B: no servidor, as rotas (/api/pedido, /api/cupom) passam o
// catálogo do banco (lerCatalogoServidor, com fallback do código) e os
// mínimos obrigatórios dos grupos são impostos — preço nunca vem do
// navegador. No navegador, busca /api/catalogo com fallback para o
// catálogo do código; a recusa final é sempre do servidor.
export async function revalidarItens(
  itens: ItemCarrinho[],
  catalogoServidor?: Produto[]
): Promise<{
  itens: ItemCarrinho[];
  mudou: boolean;
  removidos: string[];
  semMinimo: string[];
}> {
  const noServidor = typeof window === "undefined";
  let catalogo = catalogoServidor;
  if (!catalogo && !noServidor) {
    // Import dinâmico: catalogo-cliente é do navegador e não pode
    // entrar no pacote do servidor (e vice-versa).
    const { buscarCatalogoCliente } = await import("@/lib/catalogo-cliente");
    catalogo = (await buscarCatalogoCliente()) ?? undefined;
  }
  const novos: ItemCarrinho[] = [];
  const removidos: string[] = [];
  const semMinimo: string[] = [];
  for (const i of itens) {
    const r = normalizarItemDetalhado(i, noServidor, catalogo);
    if ("item" in r) novos.push(r.item);
    else if (r.motivo === "sem-minimo") semMinimo.push(i.slug);
    else removidos.push(i.slug);
  }
  const chave = (lista: ItemCarrinho[]) =>
    JSON.stringify(lista.map((i) => [i.slug, i.nome, i.preco, i.quantidade, i.montagem ?? []]));
  return { itens: novos, mudou: chave(novos) !== chave(itens), removidos, semMinimo };
}
