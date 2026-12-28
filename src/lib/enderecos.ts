"use client";

// Endereços salvos do cliente logado, pela rota do servidor
// (/api/conta/enderecos): a sessão do cookie diz quem é o dono e
// ninguém vê endereço de outro cliente. Sem conta ou sem o banco
// configurado, a lista vem vazia e o checkout segue normal.

export type CamposEndereco = {
  rotulo: string;
  rua: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  referencia: string;
};

export type EnderecoSalvo = CamposEndereco & {
  id: string;
  texto: string;
  // "salvo" = endereço guardado na conta (dá para editar/remover);
  // "pedido" = endereço de pedido anterior da própria conta.
  origem: "salvo" | "pedido";
};

export function formatarEndereco(c: CamposEndereco): string {
  return `${c.rua}, ${c.numero}${c.complemento ? ` - ${c.complemento}` : ""} - ${c.bairro} - ${c.cidade}${
    c.referencia ? ` (Ref.: ${c.referencia})` : ""
  }`;
}

export async function listarEnderecosSalvos(): Promise<EnderecoSalvo[]> {
  try {
    const r = await fetch("/api/conta/enderecos", { cache: "no-store" });
    if (!r.ok) return [];
    const d = await r.json().catch(() => null);
    const lista = Array.isArray(d?.enderecos) ? d.enderecos : [];
    return lista.map((l: Record<string, unknown>) => ({
      id: String(l.id ?? ""),
      rotulo: String(l.rotulo ?? ""),
      rua: String(l.rua ?? ""),
      numero: String(l.numero ?? ""),
      complemento: String(l.complemento ?? ""),
      bairro: String(l.bairro ?? ""),
      cidade: String(l.cidade ?? ""),
      referencia: String(l.referencia ?? ""),
      texto: String(l.texto ?? ""),
      origem: l.origem === "pedido" ? "pedido" as const : "salvo" as const,
    })).filter((e: EnderecoSalvo) => e.id && e.texto);
  } catch {
    return [];
  }
}

async function gravar(
  metodo: "POST" | "PATCH", corpo: Record<string, unknown>
): Promise<{ ok: boolean; erro?: string }> {
  try {
    const r = await fetch("/api/conta/enderecos", {
      method: metodo,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(corpo),
    });
    const d = await r.json().catch(() => null);
    if (!r.ok || !d?.ok) {
      return { ok: false, erro: d?.erro ?? "Não foi possível salvar o endereço agora. Tente de novo em instantes." };
    }
    return { ok: true };
  } catch {
    return { ok: false, erro: "Não foi possível salvar o endereço agora. Confira sua internet e tente de novo." };
  }
}

export async function adicionarEndereco(
  campos: CamposEndereco
): Promise<{ ok: boolean; erro?: string }> {
  return gravar("POST", { ...campos });
}

export async function editarEndereco(
  id: string, campos: CamposEndereco
): Promise<{ ok: boolean; erro?: string }> {
  return gravar("PATCH", { id, ...campos });
}

export async function removerEndereco(id: string): Promise<boolean> {
  try {
    const r = await fetch("/api/conta/enderecos", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const d = await r.json().catch(() => null);
    return r.ok && d?.ok === true;
  } catch {
    return false;
  }
}
