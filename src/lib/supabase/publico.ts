// Configuração pública do Supabase (URL + chave anon), validada.
// Sem variáveis reais — ou com os placeholders do .env.example — devolve
// null e os recursos de conta/avaliações/pedidos simplesmente somem da
// tela, sem mensagem técnica para o cliente e sem quebrar o cardápio.
// A variável pode ter sido colada como URL REST completa
// (https://projeto.supabase.co/rest/v1/), com barra final, espaços ou
// aspas — sem normalizar, o código monta /rest/v1/rest/v1/... e o
// PostgREST responde 404 PGRST125 (caminho inválido), derrubando
// cadastro/login/cupom/pedido. Só a origem interessa.
export function normalizarUrlSupabase(bruta: string | undefined): string | null {
  if (!bruta) return null;
  const limpa = bruta.trim().replace(/^["']|["']$/g, "").trim();
  if (!limpa) return null;
  try {
    const u = new URL(limpa);
    if (u.protocol !== "https:" && u.hostname !== "localhost") return null;
    return u.origin;
  } catch {
    return null;
  }
}

export function limparValorEnv(bruto: string | undefined): string {
  return (bruto ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

export function supabasePublico(): { url: string; chave: string } | null {
  const url = normalizarUrlSupabase(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const chave = limparValorEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (!url || !chave) return null;
  if (/SEU-PROJETO|exemplo|ficticio/i.test(url) || /exemplo|ficticio/i.test(chave)) {
    return null;
  }
  if (chave.length < 20) return null;
  return { url, chave };
}
