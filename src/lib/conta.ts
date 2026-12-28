"use client";

// Conta do cliente no navegador: só nome, telefone e senha (sem
// e-mail, sem SMS, sem código). A sessão é um cookie httpOnly que o
// servidor mantém — aqui só perguntamos quem está logado.

export type ContaCliente = { id: string; nome: string; telefone: string };

export async function buscarConta(): Promise<ContaCliente | null> {
  try {
    const r = await fetch("/api/conta", { cache: "no-store" });
    if (!r.ok) return null;
    const d = await r.json().catch(() => null);
    return d?.cliente ?? null;
  } catch {
    return null;
  }
}

export async function sairDaConta(): Promise<void> {
  try {
    await fetch("/api/conta/sair", { method: "POST" });
  } catch {
    // Sem conexão: a tela volta para visitante do mesmo jeito.
  }
}
