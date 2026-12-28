import { lerConfigLojaServidor } from "@/lib/config-loja-servidor";
import { statusLojaAgora, type StatusLojaEfetivo } from "@/lib/loja-horario";

// Status da loja NO SERVIDOR, usado por /api/pedido, /api/cupom e
// /api/loja/status para barrar a finalização com a loja fechada e
// mostrar o ponto Aberto/Fechado certo. A config efetiva vem do
// banco quando a dona já editou dentro da loja; sem banco/SQL, cai
// para src/config/loja.ts sem quebrar nada (ver
// config-loja-servidor.ts). O formato { ok, status } fica igual ao
// de uma leitura externa para quem chama tratar erro de forma
// uniforme.
export async function lerStatusLojaServidor(): Promise<
  { ok: true; status: StatusLojaEfetivo } | { ok: false }
> {
  const { config } = await lerConfigLojaServidor();
  return { ok: true, status: statusLojaAgora(new Date(), config) };
}
