import { randomUUID } from "crypto";
import { PRODUTOS, type Produto } from "@/data/catalogo";
import { gruposDe } from "@/data/adicionais";
import {
  cabecalhosServidor, supabaseServidor,
} from "@/lib/conta-servidor";
import {
  fetchComTimeout, TIMEOUT_ESCRITA_MS, TIMEOUT_LEITURA_MS,
  TIMEOUT_UPLOAD_MS,
} from "@/lib/fetch-timeout";
import {
  produtoDaLinha, produtosPublicos, slugUnico,
  type ProdutoEditado,
} from "@/lib/produto-validacao";

// Catálogo editável dentro da própria loja (fase B): produtos moram na
// tabela public.produtos (supabase/008_produtos.sql, seed dos 21 atuais
// com os grupos de complementos em jsonb), lidos/escritos SOMENTE pelo
// servidor com a service_role (RLS ligado, sem policy pública; foto no
// bucket público produtos-fotos).
//
// Degradação total, igual à fase A: sem Supabase, sem a tabela (SQL
// ainda não rodado no projeto certo), tabela vazia ou qualquer falha de
// leitura, vale o catálogo do código (src/data/catalogo.ts +
// adicionais.ts) e o cliente nunca vê erro técnico nem cardápio vazio.
// liberado=false só aparece para a admin na folha de edição.

export type CatalogoServidor = {
  /** Todos os produtos, inclusive pausados, na ordem do cardápio. */
  produtos: Produto[];
  /** true = tabela existe e a edição pode salvar. */
  liberado: boolean;
  origem: "banco" | "codigo";
};

const CACHE_MS = 15_000;
let cache: { valor: CatalogoServidor; expira: number } | null = null;

const COLUNAS = "slug,nome,categoria,preco,observacao,pendente,foto,pausado,ordem,grupos";

function doCodigo(liberado: boolean): CatalogoServidor {
  return {
    liberado,
    origem: "codigo",
    produtos: PRODUTOS.map((p) => ({
      ...p,
      pausado: false,
      grupos: gruposDe(p.slug, p.categoria),
    })),
  };
}

// Catálogo efetivo do servidor, com cache curto em memória (home,
// produto, categoria, busca e preço do pedido não batem no banco a
// cada visita). forcar=true ignora o cache (folha de edição e escrita
// precisam do estado real).
export async function lerCatalogoServidor(
  opcoes?: { forcar?: boolean }
): Promise<CatalogoServidor> {
  if (!opcoes?.forcar && cache && cache.expira > Date.now()) return cache.valor;
  let valor: CatalogoServidor;
  const sb = supabaseServidor();
  if (!sb) {
    valor = doCodigo(false);
  } else {
    try {
      const r = await fetchComTimeout(
        `${sb.url}/rest/v1/produtos?select=${COLUNAS}&order=ordem.asc,slug.asc&limit=500`,
        { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
        TIMEOUT_LEITURA_MS
      );
      if (!r.ok) {
        // Tabela ainda não criada (404) ou outra falha: código manda.
        valor = doCodigo(false);
      } else {
        const linhas = await r.json().catch(() => null);
        const produtos = Array.isArray(linhas)
          ? linhas
              .map((l) => produtoDaLinha(l))
              .filter((p): p is Produto => p !== null)
          : [];
        // Tabela existe mas está vazia (seed não rodou): edição
        // liberada, e até o seed entrar vale o catálogo do código —
        // cardápio vazio para o cliente, nunca.
        valor = produtos.length
          ? { produtos, liberado: true, origem: "banco" }
          : doCodigo(true);
      }
    } catch {
      valor = doCodigo(false);
    }
  }
  cache = { valor, expira: Date.now() + CACHE_MS };
  return valor;
}

// Catálogo que o cliente pode ver/comprar (sem pausados).
export async function lerCatalogoPublicoServidor(): Promise<Produto[]> {
  const { produtos } = await lerCatalogoServidor();
  return produtosPublicos(produtos);
}

export type ResultadoSalvarProduto =
  | { ok: true; produto: Produto }
  | { ok: false; motivo: "nao-liberado" | "nao-encontrado" };

// Cria ou edita um produto. Slug existente edita preservando foto,
// ordem e grupos de complementos (grupos não são editáveis nesta
// fase); slug novo/absente cria com slug único tirado do nome, sem
// grupos e no fim da categoria. Excluir não existe: pausar é o
// "esgotado" (nunca apaga linha nem histórico de pedido).
export async function salvarProdutoServidor(
  editado: ProdutoEditado
): Promise<ResultadoSalvarProduto> {
  const sb = supabaseServidor();
  if (!sb) return { ok: false, motivo: "nao-liberado" };
  const cab = {
    ...cabecalhosServidor(sb.chave),
    "content-type": "application/json",
  };
  try {
    // Estado real do banco (sem cache e sem fallback do código): é ele
    // que diz se a edição está liberada e quais slugs já existem.
    const leitura = await fetchComTimeout(
      `${sb.url}/rest/v1/produtos?select=${COLUNAS}&order=ordem.asc,slug.asc&limit=500`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!leitura.ok) return { ok: false, motivo: "nao-liberado" };
    const linhas = await leitura.json().catch(() => null);
    if (!Array.isArray(linhas)) return { ok: false, motivo: "nao-liberado" };
    const existentes = linhas
      .map((l) => produtoDaLinha(l))
      .filter((p): p is Produto => p !== null);
    const ordens = new Map<string, number>();
    for (const l of linhas as Record<string, unknown>[]) {
      if (typeof l?.slug === "string" && typeof l?.ordem === "number") {
        ordens.set(l.slug, l.ordem);
      }
    }

    const atual = editado.slug
      ? existentes.find((p) => p.slug === editado.slug) ?? null
      : null;
    if (editado.slug && !atual) return { ok: false, motivo: "nao-encontrado" };

    const slug = atual?.slug
      ?? slugUnico(editado.nome, existentes.map((p) => p.slug));
    const ordem = atual
      ? ordens.get(atual.slug) ?? existentes.indexOf(atual)
      : Math.max(-1, ...existentes.map((p) => ordens.get(p.slug) ?? -1)) + 1;

    const linha = {
      slug,
      nome: editado.nome,
      categoria: editado.categoria,
      preco: editado.preco,
      observacao: editado.observacao,
      pendente: editado.preco === null,
      foto: atual?.foto ?? null,
      pausado: editado.pausado,
      ordem,
      // Grupos editados na folha valem; sem edição, preserva os atuais.
      grupos: editado.grupos ?? atual?.grupos ?? [],
      atualizado_em: new Date().toISOString(),
    };

    const r = atual
      ? await fetchComTimeout(
          `${sb.url}/rest/v1/produtos?slug=eq.${encodeURIComponent(slug)}`,
          {
            method: "PATCH",
            headers: { ...cab, Prefer: "return=representation" },
            body: JSON.stringify(linha),
            cache: "no-store",
          },
          TIMEOUT_ESCRITA_MS
        )
      : await fetchComTimeout(
          `${sb.url}/rest/v1/produtos`,
          {
            method: "POST",
            headers: { ...cab, Prefer: "return=representation" },
            body: JSON.stringify(linha),
            cache: "no-store",
          },
          TIMEOUT_ESCRITA_MS
        );
    if (!r.ok) return { ok: false, motivo: "nao-liberado" };
    const gravadas = await r.json().catch(() => null);
    const produto = Array.isArray(gravadas) ? produtoDaLinha(gravadas[0]) : null;
    cache = null;
    return { ok: true, produto: produto ?? { ...linha, grupos: linha.grupos } };
  } catch {
    return { ok: false, motivo: "nao-liberado" };
  }
}

export type ResultadoFotoProduto =
  | { ok: true; foto: string }
  | { ok: false; motivo: "nao-liberado" | "nao-encontrado" };

// Sobe a foto já validada/limpa pela rota (magic bytes + sem
// metadados) para o bucket público produtos-fotos e grava a URL
// pública no produto. Caminho aleatório por troca: a foto nova nunca
// fica presa no cache da antiga.
export async function salvarFotoProdutoServidor(
  slug: string,
  bytes: Uint8Array,
  mime: string,
  ext: string
): Promise<ResultadoFotoProduto> {
  const sb = supabaseServidor();
  if (!sb) return { ok: false, motivo: "nao-liberado" };
  const cab = cabecalhosServidor(sb.chave);
  try {
    const leitura = await fetchComTimeout(
      `${sb.url}/rest/v1/produtos?select=slug&slug=eq.${encodeURIComponent(slug)}&limit=1`,
      { headers: cab, cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!leitura.ok) return { ok: false, motivo: "nao-liberado" };
    const linhas = await leitura.json().catch(() => null);
    if (!Array.isArray(linhas)) return { ok: false, motivo: "nao-liberado" };
    if (!linhas.length) return { ok: false, motivo: "nao-encontrado" };

    const caminho = `${slug}/${randomUUID()}.${ext}`;
    const subida = await fetchComTimeout(
      `${sb.url}/storage/v1/object/produtos-fotos/${caminho}`,
      {
        method: "POST",
        headers: { ...cab, "content-type": mime, "x-upsert": "false" },
        body: bytes as BodyInit,
        cache: "no-store",
      },
      TIMEOUT_UPLOAD_MS
    );
    if (!subida.ok) return { ok: false, motivo: "nao-liberado" };

    const foto = `${sb.url}/storage/v1/object/public/produtos-fotos/${caminho}`;
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/produtos?slug=eq.${encodeURIComponent(slug)}`,
      {
        method: "PATCH",
        headers: {
          ...cab,
          "content-type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          foto,
          atualizado_em: new Date().toISOString(),
        }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) {
      // Não deixa foto órfã no bucket se o produto não apontar para ela.
      await fetchComTimeout(
        `${sb.url}/storage/v1/object/produtos-fotos/${caminho}`,
        { method: "DELETE", headers: cab, cache: "no-store" },
        TIMEOUT_ESCRITA_MS
      ).catch(() => undefined);
      return { ok: false, motivo: "nao-liberado" };
    }
    cache = null;
    return { ok: true, foto };
  } catch {
    return { ok: false, motivo: "nao-liberado" };
  }
}
