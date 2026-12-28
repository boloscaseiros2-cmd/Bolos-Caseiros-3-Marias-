import { fetchComTimeout, TIMEOUT_LEITURA_MS } from "@/lib/fetch-timeout";
import { supabasePublico } from "@/lib/supabase/publico";

// Avaliações embaixo do cardápio: só nome, nota e comentário de quem
// avaliou — nenhum outro dado pessoal. Sem banco/sem avaliações, some.
type Avaliacao = { nome: string; nota: number; comentario: string };

async function buscar(): Promise<Avaliacao[]> {
  const cfg = supabasePublico();
  if (!cfg) return [];
  const { url, chave } = cfg;
  try {
    const r = await fetchComTimeout(
      `${url}/rest/v1/avaliacoes?select=nome,nota,comentario&order=created_at.desc&limit=20`,
      { headers: { apikey: chave, Authorization: `Bearer ${chave}` }, next: { revalidate: 60 } },
      TIMEOUT_LEITURA_MS
    );
    if (!r.ok) return [];
    const dados = await r.json().catch(() => []);
    return Array.isArray(dados) ? dados : [];
  } catch { return []; }
}

export async function AvaliacoesHome() {
  const lista = await buscar();
  if (lista.length === 0) return null;
  return (
    <section className="grupo" id="avaliacoes" aria-labelledby="titulo-avaliacoes">
      <h2 id="titulo-avaliacoes">Avaliações dos clientes</h2>
      <ul className="resumo">
        {lista.map((a, i) => (
          <li key={i}>
            <strong>{a.nome || "Cliente"}</strong>{" "}
            <span aria-label={`${a.nota} de 5 estrelas`}>
              {"★".repeat(Math.max(0, Math.min(5, a.nota)))}{"☆".repeat(5 - Math.max(0, Math.min(5, a.nota)))}
            </span>
            {a.comentario ? <span className="resumo-obs">{a.comentario}</span> : null}
          </li>
        ))}
      </ul>
      <p><a href="/avaliacoes">Avaliar a loja</a> (liberado após pedido finalizado)</p>
    </section>
  );
}
