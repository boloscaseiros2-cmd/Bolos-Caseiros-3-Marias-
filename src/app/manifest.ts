import type { MetadataRoute } from "next";
import { loja } from "@/config/loja";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: loja.nome,
    short_name: loja.nomeCurto,
    description: loja.descricao,
    start_url: "/",
    display: "standalone",
    background_color: loja.cores.fundo,
    theme_color: loja.cores.principalEscura,
    lang: "pt-BR",
    icons: [{ src: loja.logo, sizes: "512x512", type: "image/svg+xml", purpose: "any" }],
  };
}
