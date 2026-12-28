"use client";

import type { Produto } from "@/data/catalogo";
import { produtoDaLinha, produtosPublicos } from "@/lib/produto-validacao";

// Catálogo público no navegador (fase B): busca /api/catalogo
// (produtos do banco, sem pausados) uma vez e reaproveita por 15s —
// busca e recálculo de preço leem daqui. Qualquer falha devolve null
// e quem chama usa o catálogo do código, sem erro para o cliente.
// Preço de verdade continua sendo o do servidor no pedido/cupom.

let cache: { promessa: Promise<Produto[] | null>; expira: number } | null = null;
const CACHE_MS = 15_000;

export function limparCacheCatalogo(): void {
  cache = null;
}

export function buscarCatalogoCliente(): Promise<Produto[] | null> {
  if (cache && cache.expira > Date.now()) return cache.promessa;
  const promessa = (async (): Promise<Produto[] | null> => {
    try {
      const r = await fetch("/api/catalogo", { cache: "no-store" });
      if (!r.ok) return null;
      const d = await r.json().catch(() => null);
      if (!d?.ok || !Array.isArray(d.produtos)) return null;
      const produtos = d.produtos
        .map((l: unknown) => produtoDaLinha(l))
        .filter((p: Produto | null): p is Produto => p !== null);
      // Resposta vazia não vira cardápio vazio: vale o código.
      return produtos.length ? produtosPublicos(produtos) : null;
    } catch {
      return null;
    }
  })();
  cache = { promessa, expira: Date.now() + CACHE_MS };
  return promessa;
}
