// Timeout em toda chamada externa (banco, storage, e-mail): sem isso uma
// busca travada segura a função até o limite da plataforma e o cliente
// fica sem resposta. Quem chama trata a falha com erro genérico —
// detalhe de rede/banco nunca vai para a resposta.
//
// Tempos por tipo de chamada (ms): leitura curta, escrita um pouco mais,
// upload de arquivo o maior. O limite de taxa e a revogação de sessão já
// usam 800ms próprios (fail-open controlado) e não passam por aqui.
export const TIMEOUT_LEITURA_MS = 5000;
export const TIMEOUT_ESCRITA_MS = 8000;
export const TIMEOUT_UPLOAD_MS = 15000;

export function fetchComTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  return fetch(url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
}

// Tabela ainda não criada (SQL da funcionalidade não rodado): o PostgREST
// responde 404 com código PGRST205 (ou 42P01 do Postgres). Só nesse caso
// a leitura pode cair para "funcionalidade ausente"; timeout, 5xx ou
// outro erro NÃO viram lista vazia em silêncio nas rotas de venda.
export function tabelaAusente(status: number, dados: unknown): boolean {
  if (status !== 404) return false;
  const codigo = String((dados as { code?: unknown } | null)?.code ?? "");
  return codigo === "PGRST205" || codigo === "42P01";
}
