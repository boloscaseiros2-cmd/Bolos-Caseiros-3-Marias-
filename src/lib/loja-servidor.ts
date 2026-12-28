import { statusLojaAgora, type StatusLojaEfetivo } from "@/lib/loja-horario";

// Status da loja NO SERVIDOR, usado por /api/pedido, /api/cupom e
// /api/aviso-abertura para barrar checkout/cupom com a loja fechada.
// Nesta base o status vem da config (src/config/loja.ts), com a mesma
// regra do navegador — sem banco de configuração e sem painel.
// O formato { ok, status } fica igual ao de uma leitura externa para
// quem chama tratar erro de forma uniforme.
export async function lerStatusLojaServidor(): Promise<
  { ok: true; status: StatusLojaEfetivo } | { ok: false }
> {
  return { ok: true, status: statusLojaAgora() };
}
