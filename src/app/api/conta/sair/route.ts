import { jsonApi, origemPermitida } from "@/lib/servidor-seguranca";
import { cookieSair } from "@/lib/conta-servidor";

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  return jsonApi({ ok: true }, { headers: { "Set-Cookie": cookieSair() } });
}
