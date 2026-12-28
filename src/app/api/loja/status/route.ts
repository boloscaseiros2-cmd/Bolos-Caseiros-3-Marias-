import { lerStatusLojaServidor } from "@/lib/loja-servidor";
import { statusLojaAgora } from "@/lib/loja-horario";
import { jsonApi } from "@/lib/servidor-seguranca";

// Status efetivo da loja (Aberto/Fechado + horário), público e sem
// dado sensível: é o que a faixa do cabeçalho e o hero mostram.
// Vem da config editada no banco quando existe; sem banco/SQL, da
// config do código. Nunca quebra: qualquer falha cai no cálculo
// local da config.
export async function GET() {
  try {
    const leitura = await lerStatusLojaServidor();
    if (leitura.ok) return jsonApi(leitura.status);
  } catch {
    // Cai no status da config do código, sem erro para o cliente.
  }
  return jsonApi(statusLojaAgora());
}
