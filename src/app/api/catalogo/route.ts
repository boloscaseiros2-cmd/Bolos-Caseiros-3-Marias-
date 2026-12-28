import { lerCatalogoPublicoServidor } from "@/lib/catalogo-servidor";
import { jsonApi, limitarTaxa } from "@/lib/servidor-seguranca";

// Catálogo público (fase B): produtos do banco sem os pausados, com
// grupos de complementos — é daqui que busca e preço no navegador
// leem, sempre com fallback para o catálogo do código se esta rota
// falhar. Sem banco/tabela, devolve o catálogo do código (fallback do
// servidor), então a resposta nunca é cardápio vazio nem erro técnico.
// Preço de verdade continua sendo recalculado no servidor no pedido.
export async function GET(req: Request) {
  const limite = await limitarTaxa(req, {
    escopo: "catalogo", limite: 300, janelaSegundos: 600,
  });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const produtos = await lerCatalogoPublicoServidor();
  // Catálogo público igual para todo mundo: a CDN guarda por 30s e
  // serve a cópia enquanto renova (stale-while-revalidate), então
  // visita repetida nem chama a função nem bate no Supabase.
  return jsonApi(
    { ok: true, produtos },
    { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=300" } }
  );
}
