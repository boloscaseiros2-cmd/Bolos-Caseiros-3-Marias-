import type { MetadataRoute } from "next";
import { CATEGORIAS } from "@/data/catalogo";
import { lerCatalogoPublicoServidor } from "@/lib/catalogo-servidor";
import { urlDoSite } from "@/lib/site";

// Somente páginas públicas (produto pausado fica de fora; catálogo do
// banco com fallback do código). Áreas privadas (conta, checkout,
// APIs) ficam de fora.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = urlDoSite();
  const agora = new Date();
  const fixas = ["", "/busca", "/avaliacoes", "/privacidade", "/termos", "/cookies", "/troca-e-reembolso"].map((c) => ({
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
  const produtos = await lerCatalogoPublicoServidor();
  const prods = produtos.map((p) => ({
    url: `${base}/produto/${p.slug}`,
    lastModified: agora,
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));
  return [...fixas, ...cats, ...prods];
}
