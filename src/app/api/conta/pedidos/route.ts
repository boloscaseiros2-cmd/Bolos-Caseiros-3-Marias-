import { jsonApi } from "@/lib/servidor-seguranca";
import {
  supabaseServidor, cabecalhosServidor, clienteDaRequisicao,
} from "@/lib/conta-servidor";
import { fetchComTimeout, TIMEOUT_LEITURA_MS } from "@/lib/fetch-timeout";

// Pedidos do cliente logado (só os dele), para "Meus pedidos" e para
// liberar a avaliação depois do pedido finalizado.
export async function GET(req: Request) {
  const sb = supabaseServidor();
  const cliente = sb ? await clienteDaRequisicao(req) : null;
  if (!sb || !cliente) return jsonApi({ pedidos: [] });
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/pedidos?select=id,codigo,nome,telefone,endereco,observacoes,modo_entrega,forma_pagamento,pagamento_detalhe,cupom_codigo,desconto,subtotal,taxa_entrega,total,status,itens,comprovante_path,criado_em&usuario_id=eq.${cliente.id}&order=criado_em.desc&limit=50`,
      { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) return jsonApi({ pedidos: [] });
    const linhas = await r.json().catch(() => []);
    return jsonApi({ pedidos: Array.isArray(linhas) ? linhas : [] });
  } catch {
    return jsonApi({ pedidos: [] });
  }
}
