import type { Metadata } from "next";
import { CuponsLoja } from "@/components/CuponsLoja";

// Cupons da loja dentro da própria loja (fase C), sem painel
// (/admin continua não existindo). A página em si não carrega dado
// nenhum: a lista vem de /api/admin/cupons, que só responde para
// a dona logada como admin. Fora dos buscadores, como /conta.
export const metadata: Metadata = {
  title: "Cupons da loja",
  robots: { index: false, follow: false },
};

export default function PaginaCuponsLoja() {
  return <CuponsLoja />;
}
