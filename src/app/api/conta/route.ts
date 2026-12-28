import { jsonApi } from "@/lib/servidor-seguranca";
import { clienteDaRequisicao } from "@/lib/conta-servidor";

// Quem está logado neste aparelho (cookie de sessão). Visitante ou
// conta indisponível: cliente null, sem erro técnico.
export async function GET(req: Request) {
  const cliente = await clienteDaRequisicao(req);
  return jsonApi({ cliente });
}
