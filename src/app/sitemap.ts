import type { MetadataRoute } from "next";
import { CATEGORIAS, PRODUTOS } from "@/data/catalogo";
import { urlDoSite } from "@/lib/site";

// Somente páginas públicas. Áreas privadas (conta, checkout, APIs)
// ficam de fora.
export default function sitemap(): MetadataRoute.Sitemap {
  const base = urlDoSite();
  const agora = new Date();
  const fixas = ["", "/busca", "/avaliacoes"].map((c) => ({
    url: `${base}${c}`,
    lastModified: agora,
    changeFrequency: "weekly" as const,
    priority: c === "" ? 1 : 0.6,
  }));
  const cats = CATEGORIAS.map((c) => ({
    url: `${base}/categoria/${c.slug}`,
    lastModified: agora,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));
  const prods = PRODUTOS.map((p) => ({
    url: `${base}/produto/${p.slug}`,
    lastModified: agora,
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));
  return [...fixas, ...cats, ...prods];
}
