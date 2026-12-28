// Configuração pública do Supabase (URL + chave anon), validada.
// Sem variáveis reais — ou com os placeholders do .env.example — devolve
// null e os recursos de conta/avaliações/pedidos simplesmente somem da
// tela, sem mensagem técnica para o cliente e sem quebrar o cardápio.
export function supabasePublico(): { url: string; chave: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !chave) return null;
  if (/SEU-PROJETO|exemplo|ficticio/i.test(url) || /exemplo|ficticio/i.test(chave)) {
    return null;
  }
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.hostname !== "localhost") return null;
  } catch {
    return null;
  }
  if (chave.length < 20) return null;
  return { url: url.replace(/\/$/, ""), chave };
}
