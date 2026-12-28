import { PRODUTOS } from "@/data/catalogo";

// Foto do produto: o campo `foto` do catálogo (src/data/catalogo.ts) é
// a fonte — caminho em public/ (ex.: "/fotos/produto-1.jpg") ou URL
// pública. Produto sem foto devolve null e a tela mostra o marcador
// com o emoji da categoria (nunca foto de outro produto).
export const fotoDe = (slug: string): string | null =>
  PRODUTOS.find((p) => p.slug === slug)?.foto ?? null;
