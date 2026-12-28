"use client";

// Conta do cliente no navegador: só nome, telefone e senha (sem
// e-mail, sem SMS, sem código). A sessão é um cookie httpOnly que o
// servidor mantém — aqui só perguntamos quem está logado.
// admin=true só para o telefone da dona (ADMIN_TELEFONES no
// servidor); é o que libera o botão Editar dentro da própria loja.

export type ContaCliente = {
  id: string;
  nome: string;
  telefone: string;
  admin: boolean;
};

// Promise única em cache: cabeçalho, checkout e conta perguntam ao
// mesmo tempo sem repetir a busca. O cache é curto e cai na hora ao
// entrar, cadastrar ou sair (limparCacheConta), para nunca mostrar
// visitante depois do login nem admin depois de sair.
let cacheConta: { promessa: Promise<ContaCliente | null>; expira: number } | null =
  null;
const CACHE_CONTA_MS = 30_000;

export function limparCacheConta(): void {
  cacheConta = null;
  // Cabeçalho (botão Editar da dona) reconfere quem está logado sem
  // recarregar a página ao entrar/sair.
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("conta-mudou"));
  }
}

export function buscarConta(): Promise<ContaCliente | null> {
  if (cacheConta && cacheConta.expira > Date.now()) return cacheConta.promessa;
  const promessa = (async (): Promise<ContaCliente | null> => {
    try {
      const r = await fetch("/api/conta", { cache: "no-store" });
      if (!r.ok) return null;
      const d = await r.json().catch(() => null);
      const c = d?.cliente;
      if (!c?.id) return null;
      return {
        id: String(c.id),
        nome: String(c.nome ?? ""),
        telefone: String(c.telefone ?? ""),
        admin: c.admin === true,
      };
    } catch {
      return null;
    }
  })();
  cacheConta = { promessa, expira: Date.now() + CACHE_CONTA_MS };
  return promessa;
}

export async function sairDaConta(): Promise<void> {
  limparCacheConta();
  try {
    await fetch("/api/conta/sair", { method: "POST" });
  } catch {
    // Sem conexão: a tela volta para visitante do mesmo jeito.
  }
  limparCacheConta();
}
