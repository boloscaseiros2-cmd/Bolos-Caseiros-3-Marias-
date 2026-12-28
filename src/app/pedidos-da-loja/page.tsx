import type { Metadata } from "next";
import { PedidosLoja } from "@/components/PedidosLoja";

// Pedidos da loja dentro da própria loja (fase C), sem painel
// (/admin continua não existindo). A página em si não carrega dado
// nenhum: a lista vem de /api/admin/pedidos, que só responde para
// a dona logada como admin. Fora dos buscadores, como /conta.
export const metadata: Metadata = {
  title: "Pedidos da loja",
  robots: { index: false, follow: false },
};

export default function PaginaPedidosLoja() {
  return <PedidosLoja />;
}
