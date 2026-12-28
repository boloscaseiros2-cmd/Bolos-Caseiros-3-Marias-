import { randomUUID } from "crypto";
import { CATEGORIAS, PRODUTOS, type Categoria, type Produto } from "@/data/catalogo";
import { gruposDe } from "@/data/adicionais";
import {
  cabecalhosServidor, supabaseServidor,
} from "@/lib/conta-servidor";
import {
  fetchComTimeout, TIMEOUT_ESCRITA_MS, TIMEOUT_LEITURA_MS,
  TIMEOUT_UPLOAD_MS,
} from "@/lib/fetch-timeout";
import {
  produtoDaLinha, produtosPublicos, slugUnico, slugValido,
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
  /** Categorias na ordem do trilho (banco, com fallback do código). */
  categorias: Categoria[];
  /** Todos os produtos, inclusive pausados, na ordem do cardápio. */
  produtos: Produto[];
  /** true = tabela existe e a edição pode salvar. */
  liberado: boolean;
  origem: "banco" | "codigo";
};

// Cache com stale-while-revalidate (performance, 28/12/2026): fresco
// por 30s; vencido, continua servindo a cópia por até 5 min enquanto
// UMA atualização roda em segundo plano (single-flight) — sob muita
// gente simultânea, quase nenhuma visita espera o Supabase. Edição da
// dona zera o cache (cache = null nas escritas) e aparece na hora.
const CACHE_MS = 30_000;
const CACHE_VELHO_MS = 5 * 60_000;
let cache: { valor: CatalogoServidor; expira: number } | null = null;
let atualizando: Promise<CatalogoServidor> | null = null;

const COLUNAS = "slug,nome,categoria,preco,observacao,pendente,foto,pausado,destaque,selo,preco_antigo,ordem,grupos";
// Antes dos SQL 011/012 as colunas novas não existem: lê sem elas.
const COLUNAS_SEM_012 = "slug,nome,categoria,preco,observacao,pendente,foto,pausado,destaque,ordem,grupos";
const COLUNAS_SEM_DESTAQUE = "slug,nome,categoria,preco,observacao,pendente,foto,pausado,ordem,grupos";

// Linhas de produtos tentando as colunas novas e degradando sem elas.
async function lerLinhasProdutos(
  sb: { url: string; chave: string }
): Promise<Response> {
  for (const colunas of [COLUNAS, COLUNAS_SEM_012, COLUNAS_SEM_DESTAQUE]) {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/produtos?select=${colunas}&order=ordem.asc,slug.asc&limit=500`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (r.ok) return r;
  }
  return fetchComTimeout(
    `${sb.url}/rest/v1/produtos?select=${COLUNAS_SEM_DESTAQUE}&order=ordem.asc,slug.asc&limit=500`,
    { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
    TIMEOUT_LEITURA_MS
  );
}

function doCodigo(liberado: boolean): CatalogoServidor {
  return {
    liberado,
    origem: "codigo",
    categorias: CATEGORIAS,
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
  if (!opcoes?.forcar && cache) {
    const agora = Date.now();
    if (cache.expira > agora) return cache.valor;
    if (cache.expira + CACHE_VELHO_MS > agora) {
      // Vencido mas utilizável: serve já e renova em segundo plano.
      if (!atualizando) {
        atualizando = atualizarCatalogo().finally(() => { atualizando = null; });
      }
      return cache.valor;
    }
  }
  if (!atualizando) {
    atualizando = atualizarCatalogo().finally(() => { atualizando = null; });
  }
  return atualizando;
}

async function atualizarCatalogo(): Promise<CatalogoServidor> {
  let valor: CatalogoServidor;
  const sb = supabaseServidor();
  if (!sb) {
    valor = doCodigo(false);
  } else {
    try {
      // Produtos e categorias em paralelo, nunca em fila.
      const [r, categorias] = await Promise.all([
        lerLinhasProdutos(sb),
        lerCategoriasBanco(sb),
      ]);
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
          ? { produtos, categorias, liberado: true, origem: "banco" }
          : { ...doCodigo(true), categorias };
      }
    } catch {
      valor = doCodigo(false);
    }
  }
  cache = { valor, expira: Date.now() + CACHE_MS };
  return valor;
}

// Categorias do banco (010_categorias.sql) mescladas com as do
// código: as do banco mandam na ordem/nome; categoria do código que
// ainda não está no banco continua aparecendo. Sem tabela (SQL não
// rodado), valem só as do código.
async function lerCategoriasBanco(
  sb: { url: string; chave: string }
): Promise<Categoria[]> {
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/categorias?select=slug,nome,emoji,ordem&order=ordem.asc,slug.asc&limit=100`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) return CATEGORIAS;
    const linhas = await r.json().catch(() => null);
    if (!Array.isArray(linhas)) return CATEGORIAS;
    const doBanco: Categoria[] = [];
    for (const l of linhas as Record<string, unknown>[]) {
      if (slugValido(l?.slug) && typeof l?.nome === "string" && l.nome.trim()) {
        doBanco.push({
          slug: l.slug,
          nome: l.nome.trim().slice(0, 80),
          emoji: typeof l.emoji === "string" && l.emoji ? l.emoji.slice(0, 8) : undefined,
        });
      }
    }
    if (!doBanco.length) return CATEGORIAS;
    const slugs = new Set(doBanco.map((c) => c.slug));
    return [...doBanco, ...CATEGORIAS.filter((c) => !slugs.has(c.slug))];
  } catch {
    return CATEGORIAS;
  }
}

export type ResultadoSalvarCategoria =
  | { ok: true; categoria: Categoria }
  | { ok: false; motivo: "nao-liberado" | "ja-existe" };

// Cria categoria nova pelo login especial, no fim do trilho.
export async function salvarCategoriaServidor(
  nome: string,
  emoji: string
): Promise<ResultadoSalvarCategoria> {
  const sb = supabaseServidor();
  if (!sb) return { ok: false, motivo: "nao-liberado" };
  try {
    const atuais = await lerCategoriasBanco(sb);
    const slug = slugUnico(nome, atuais.map((c) => c.slug));
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/categorias`,
      {
        method: "POST",
        headers: {
          ...cabecalhosServidor(sb.chave),
          "content-type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          slug,
          nome,
          emoji,
          ordem: atuais.length,
          atualizado_em: new Date().toISOString(),
        }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) {
      const dados = await r.json().catch(() => null);
      const codigo = String((dados as { code?: string } | null)?.code ?? "");
      return { ok: false, motivo: codigo === "23505" ? "ja-existe" : "nao-liberado" };
    }
    cache = null;
    return { ok: true, categoria: { slug, nome, emoji: emoji || undefined } };
  } catch {
    return { ok: false, motivo: "nao-liberado" };
  }
}


// --- Ordem, renomear e excluir (login especial) ---------------------

async function patchBanco(
  sb: { url: string; chave: string },
  caminho: string,
  corpo: Record<string, unknown>
): Promise<boolean> {
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/${caminho}`,
      {
        method: "PATCH",
        headers: {
          ...cabecalhosServidor(sb.chave),
          "content-type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({ ...corpo, atualizado_em: new Date().toISOString() }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) return false;
    const linhas = await r.json().catch(() => null);
    return Array.isArray(linhas) && linhas.length > 0;
  } catch {
    return false;
  }
}

// Setinha subir/descer produto dentro da própria categoria: troca a
// ordem com o vizinho. false = já é o primeiro/último ou não liberado.
export async function moverProdutoServidor(
  slug: string,
  direcao: -1 | 1
): Promise<boolean> {
  const sb = supabaseServidor();
  if (!sb) return false;
  try {
    const leitura = await lerLinhasProdutos(sb);
    if (!leitura.ok) return false;
    const linhas = await leitura.json().catch(() => null);
    if (!Array.isArray(linhas)) return false;
    const produtos = linhas
      .map((l) => produtoDaLinha(l))
      .filter((p): p is Produto => p !== null);
    const ordens = new Map<string, number>();
    for (const l of linhas as Record<string, unknown>[]) {
      if (typeof l?.slug === "string" && typeof l?.ordem === "number") {
        ordens.set(l.slug, l.ordem);
      }
    }
    const atual = produtos.find((p) => p.slug === slug);
    if (!atual) return false;
    const daCategoria = produtos.filter((p) => p.categoria === atual.categoria);
    const i = daCategoria.indexOf(atual);
    const vizinho = daCategoria[i + direcao];
    if (!vizinho) return false;
    const ordemAtual = ordens.get(atual.slug) ?? i;
    const ordemVizinho = ordens.get(vizinho.slug) ?? i + direcao;
    // Ordens iguais (seed antigo): usa a posição para desempatar.
    const [novaAtual, novaVizinho] = ordemAtual === ordemVizinho
      ? [ordemVizinho + direcao, ordemAtual]
      : [ordemVizinho, ordemAtual];
    const okA = await patchBanco(sb, `produtos?slug=eq.${encodeURIComponent(atual.slug)}`, { ordem: novaAtual });
    if (!okA) return false;
    const okB = await patchBanco(sb, `produtos?slug=eq.${encodeURIComponent(vizinho.slug)}`, { ordem: novaVizinho });
    if (!okB) return false;
    cache = null;
    return true;
  } catch {
    return false;
  }
}

type LinhaCategoria = { slug: string; nome: string; emoji: string; ordem: number };

async function lerLinhasCategorias(
  sb: { url: string; chave: string }
): Promise<LinhaCategoria[] | null> {
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/categorias?select=slug,nome,emoji,ordem&order=ordem.asc,slug.asc&limit=100`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) return null;
    const linhas = await r.json().catch(() => null);
    if (!Array.isArray(linhas)) return null;
    return (linhas as Record<string, unknown>[])
      .filter((l) => slugValido(l?.slug) && typeof l?.nome === "string")
      .map((l, i) => ({
        slug: l.slug as string,
        nome: String(l.nome),
        emoji: typeof l.emoji === "string" ? l.emoji : "",
        ordem: typeof l.ordem === "number" ? l.ordem : i,
      }));
  } catch {
    return null;
  }
}

// Setinha subir/descer categoria no trilho.
export async function moverCategoriaServidor(
  slug: string,
  direcao: -1 | 1
): Promise<boolean> {
  const sb = supabaseServidor();
  if (!sb) return false;
  const categorias = await lerLinhasCategorias(sb);
  if (!categorias) return false;
  const i = categorias.findIndex((c) => c.slug === slug);
  const vizinha = categorias[i + direcao];
  if (i < 0 || !vizinha) return false;
  const atual = categorias[i];
  const [novaAtual, novaVizinha] = atual.ordem === vizinha.ordem
    ? [vizinha.ordem + direcao, atual.ordem]
    : [vizinha.ordem, atual.ordem];
  const okA = await patchBanco(sb, `categorias?slug=eq.${encodeURIComponent(atual.slug)}`, { ordem: novaAtual });
  if (!okA) return false;
  const okB = await patchBanco(sb, `categorias?slug=eq.${encodeURIComponent(vizinha.slug)}`, { ordem: novaVizinha });
  if (!okB) return false;
  cache = null;
  return true;
}

export async function renomearCategoriaServidor(
  slug: string,
  nome: string,
  emoji: string
): Promise<boolean> {
  const sb = supabaseServidor();
  if (!sb) return false;
  const ok = await patchBanco(sb, `categorias?slug=eq.${encodeURIComponent(slug)}`, { nome, emoji });
  if (ok) cache = null;
  return ok;
}

export type ResultadoExcluirCategoria =
  | { ok: true }
  | { ok: false; motivo: "nao-liberado" | "com-produtos" };

// Excluir categoria só sem nenhum produto nela (pausado conta).
export async function excluirCategoriaServidor(
  slug: string
): Promise<ResultadoExcluirCategoria> {
  const sb = supabaseServidor();
  if (!sb) return { ok: false, motivo: "nao-liberado" };
  try {
    const leitura = await lerLinhasProdutos(sb);
    if (!leitura.ok) return { ok: false, motivo: "nao-liberado" };
    const linhas = await leitura.json().catch(() => null);
    if (!Array.isArray(linhas)) return { ok: false, motivo: "nao-liberado" };
    const temProduto = (linhas as Record<string, unknown>[])
      .some((l) => l?.categoria === slug);
    if (temProduto) return { ok: false, motivo: "com-produtos" };
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/categorias?slug=eq.${encodeURIComponent(slug)}`,
      {
        method: "DELETE",
        headers: { ...cabecalhosServidor(sb.chave), Prefer: "return=representation" },
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) return { ok: false, motivo: "nao-liberado" };
    const apagadas = await r.json().catch(() => null);
    if (!Array.isArray(apagadas) || !apagadas.length) {
      return { ok: false, motivo: "nao-liberado" };
    }
    cache = null;
    return { ok: true };
  } catch {
    return { ok: false, motivo: "nao-liberado" };
  }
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
    const leitura = await lerLinhasProdutos(sb);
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
      destaque: editado.destaque,
      selo: editado.selo,
      preco_antigo: editado.precoAntigo,
      ordem,
      // Grupos editados na folha valem; sem edição, preserva os atuais.
      grupos: editado.grupos ?? atual?.grupos ?? [],
      atualizado_em: new Date().toISOString(),
    };

    const enviar = (corpo: Record<string, unknown>) => atual
      ? fetchComTimeout(
          `${sb.url}/rest/v1/produtos?slug=eq.${encodeURIComponent(slug)}`,
          {
            method: "PATCH",
            headers: { ...cab, Prefer: "return=representation" },
            body: JSON.stringify(corpo),
            cache: "no-store",
          },
          TIMEOUT_ESCRITA_MS
        )
      : fetchComTimeout(
          `${sb.url}/rest/v1/produtos`,
          {
            method: "POST",
            headers: { ...cab, Prefer: "return=representation" },
            body: JSON.stringify(corpo),
            cache: "no-store",
          },
          TIMEOUT_ESCRITA_MS
        );
    let r = await enviar(linha);
    if (!r.ok) {
      // SQL 012 ainda não rodado: salva sem selo/preço antigo.
      const { selo: _selo, preco_antigo: _pa, ...sem012 } = linha;
      r = await enviar(sem012);
      if (!r.ok) {
        // SQL 011 também não: salva sem a coluna destaque.
        const { destaque: _destaque, ...semDestaque } = sem012;
        r = await enviar(semDestaque);
      }
    }
    if (!r.ok) return { ok: false, motivo: "nao-liberado" };
    const gravadas = await r.json().catch(() => null);
    const produto = Array.isArray(gravadas) ? produtoDaLinha(gravadas[0]) : null;
    cache = null;
    return { ok: true, produto: produto ?? { ...linha, grupos: linha.grupos } };
  } catch {
    return { ok: false, motivo: "nao-liberado" };
  }
}

// Pausar/despausar direto no card (sem abrir a folha de edição):
// só mexe na coluna pausado do produto.
export async function pausarProdutoServidor(
  slug: string,
  pausado: boolean
): Promise<boolean> {
  const sb = supabaseServidor();
  if (!sb) return false;
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/produtos?slug=eq.${encodeURIComponent(slug)}`,
      {
        method: "PATCH",
        headers: {
          ...cabecalhosServidor(sb.chave),
          "content-type": "application/json",
          Prefer: "return=representation",
        },
        body: JSON.stringify({
          pausado,
          atualizado_em: new Date().toISOString(),
        }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) {
      console.error("pausar produto: PATCH recusado", r.status,
        (await r.text().catch(() => "")).slice(0, 300));
      return false;
    }
    const linhas = await r.json().catch(() => null);
    if (Array.isArray(linhas) && linhas.length) {
      cache = null;
      return true;
    }
    // Produto ainda sem linha no banco (seed não entrou): cria a linha
    // a partir do catálogo do código já com o estado pedido, em vez de
    // recusar. Sem isso o botão Disponível/Pausado nunca funcionava
    // para produto que só existia no código.
    const base = PRODUTOS.find((p) => p.slug === slug);
    if (!base) return false;
    const linha: Record<string, unknown> = {
      slug: base.slug,
      nome: base.nome,
      categoria: base.categoria,
      preco: base.preco,
      observacao: base.observacao,
      pendente: base.pendente === true,
      foto: base.foto ?? null,
      pausado,
      ordem: PRODUTOS.indexOf(base),
      grupos: base.grupos ?? gruposDe(base.slug, base.categoria),
      atualizado_em: new Date().toISOString(),
    };
    const inserir = (corpo: Record<string, unknown>) => fetchComTimeout(
      `${sb.url}/rest/v1/produtos`,
      {
        method: "POST",
        headers: {
          ...cabecalhosServidor(sb.chave),
          "content-type": "application/json",
          Prefer: "return=representation,resolution=merge-duplicates",
        },
        body: JSON.stringify(corpo),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    let ri = await inserir({ ...linha, destaque: false, selo: "", preco_antigo: null });
    if (!ri.ok) ri = await inserir(linha);
    if (!ri.ok) {
      console.error("pausar produto: INSERT recusado", ri.status,
        (await ri.text().catch(() => "")).slice(0, 300));
      return false;
    }
    cache = null;
    return true;
  } catch {
    return false;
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
