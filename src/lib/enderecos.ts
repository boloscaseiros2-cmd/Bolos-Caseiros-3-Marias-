"use client";
import type { SupabaseClient } from "@supabase/supabase-js";

// Endereços salvos do cliente logado (tabela enderecos_clientes, supabase/005_enderecos_salvos.sql).
// RLS no banco garante que cada cliente só vê os próprios; aqui também
// filtramos pelo usuario_id da sessão. Antes do supabase/005_enderecos_salvos.sql rodar, a tabela
// não existe: a lista cai para os endereços usados nos pedidos anteriores
// da própria conta e nada quebra no checkout (visitante nem chama isto).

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
  // "salvo" = linha da tabela (dá para remover); "pedido" = endereço de
  // pedido anterior mostrado enquanto o supabase/005_enderecos_salvos.sql não rodou.
  origem: "salvo" | "pedido";
};

export function formatarEndereco(c: CamposEndereco): string {
  return `${c.rua}, ${c.numero}${c.complemento ? ` - ${c.complemento}` : ""} - ${c.bairro} - ${c.cidade}${
    c.referencia ? ` (Ref.: ${c.referencia})` : ""
  }`;
}

const CAMPOS_VAZIOS: CamposEndereco = {
  rotulo: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", referencia: "",
};

export async function listarEnderecosSalvos(
  sb: SupabaseClient,
  usuarioId: string
): Promise<EnderecoSalvo[]> {
  const lista: EnderecoSalvo[] = [];
  const vistos = new Set<string>();

  try {
    const { data, error } = await sb
      .from("enderecos_clientes")
      .select("id,rotulo,rua,numero,complemento,bairro,cidade,referencia,texto")
      .eq("usuario_id", usuarioId)
      .order("atualizado_em", { ascending: false })
      .limit(20);
    if (!error && Array.isArray(data)) {
      for (const l of data as Record<string, unknown>[]) {
        const texto = String(l.texto ?? "").trim();
        if (!texto || vistos.has(texto.toLowerCase())) continue;
        vistos.add(texto.toLowerCase());
        lista.push({
          id: String(l.id),
          rotulo: String(l.rotulo ?? ""),
          rua: String(l.rua ?? ""),
          numero: String(l.numero ?? ""),
          complemento: String(l.complemento ?? ""),
          bairro: String(l.bairro ?? ""),
          cidade: String(l.cidade ?? ""),
          referencia: String(l.referencia ?? ""),
          texto,
          origem: "salvo",
        });
      }
    }
  } catch {
    // Tabela ainda não criada (supabase/005_enderecos_salvos.sql pendente): segue para os pedidos.
  }

  // Endereços de pedidos anteriores da própria conta que ainda não estão
  // salvos: aparecem para escolher mesmo antes do supabase/005_enderecos_salvos.sql.
  try {
    const { data, error } = await sb
      .from("pedidos")
      .select("endereco,modo_entrega")
      .eq("usuario_id", usuarioId)
      .eq("modo_entrega", "entrega")
      .order("criado_em", { ascending: false })
      .limit(50);
    if (!error && Array.isArray(data)) {
      for (const l of data as Record<string, unknown>[]) {
        const texto = String(l.endereco ?? "").trim();
        if (texto.length < 5 || vistos.has(texto.toLowerCase())) continue;
        vistos.add(texto.toLowerCase());
        lista.push({
          ...CAMPOS_VAZIOS,
          id: `pedido:${texto}`,
          texto,
          origem: "pedido",
        });
      }
    }
  } catch {
    // Sem pedidos acessíveis: lista fica só com os salvos (ou vazia).
  }

  return lista.slice(0, 20);
}

export async function adicionarEndereco(
  sb: SupabaseClient,
  usuarioId: string,
  campos: CamposEndereco
): Promise<{ ok: boolean; erro?: string }> {
  const texto = formatarEndereco(campos);
  try {
    const { data, error } = await sb.from("enderecos_clientes").insert({
      usuario_id: usuarioId,
      rotulo: campos.rotulo.trim().slice(0, 60),
      rua: campos.rua.trim().slice(0, 500),
      numero: campos.numero.trim().slice(0, 20),
      complemento: campos.complemento.trim().slice(0, 200),
      bairro: campos.bairro.trim().slice(0, 120),
      cidade: campos.cidade.trim().slice(0, 120),
      referencia: campos.referencia.trim().slice(0, 250),
      texto: texto.slice(0, 600),
    }).select("id");
    if (error) {
      if (String(error.code ?? "") === "23505") {
        return { ok: false, erro: "Esse endereço já está salvo na sua conta." };
      }
      return { ok: false, erro: "Não foi possível salvar o endereço agora. Tente de novo em instantes." };
    }
    // Sem linha de volta, não salvou de verdade: avisa em vez de fingir.
    if (!Array.isArray(data) || data.length === 0) {
      return { ok: false, erro: "Não foi possível salvar o endereço agora. Tente de novo em instantes." };
    }
    return { ok: true };
  } catch {
    return { ok: false, erro: "Não foi possível salvar o endereço agora. Tente de novo em instantes." };
  }
}

// Edita um endereço já salvo na conta, sem duplicar: update na mesma
// linha, só do próprio dono (RLS do supabase/005_enderecos_salvos.sql + filtro por usuario_id).
export async function editarEndereco(
  sb: SupabaseClient,
  usuarioId: string,
  id: string,
  campos: CamposEndereco
): Promise<{ ok: boolean; erro?: string }> {
  const texto = formatarEndereco(campos);
  try {
    const { data, error } = await sb
      .from("enderecos_clientes")
      .update({
        rotulo: campos.rotulo.trim().slice(0, 60),
        rua: campos.rua.trim().slice(0, 500),
        numero: campos.numero.trim().slice(0, 20),
        complemento: campos.complemento.trim().slice(0, 200),
        bairro: campos.bairro.trim().slice(0, 120),
        cidade: campos.cidade.trim().slice(0, 120),
        referencia: campos.referencia.trim().slice(0, 250),
        texto: texto.slice(0, 600),
      })
      .eq("id", id)
      .eq("usuario_id", usuarioId)
      .select("id");
    if (error) {
      if (String(error.code ?? "") === "23505") {
        return { ok: false, erro: "Você já tem outro endereço salvo igual a esse." };
      }
      return { ok: false, erro: "Não foi possível salvar a alteração agora. Tente de novo em instantes." };
    }
    if (!Array.isArray(data) || data.length === 0) {
      return { ok: false, erro: "Não foi possível salvar a alteração agora. Tente de novo em instantes." };
    }
    return { ok: true };
  } catch {
    return { ok: false, erro: "Não foi possível salvar a alteração agora. Tente de novo em instantes." };
  }
}

export async function removerEndereco(
  sb: SupabaseClient,
  usuarioId: string,
  id: string
): Promise<boolean> {
  try {
    const { error } = await sb
      .from("enderecos_clientes")
      .delete()
      .eq("id", id)
      .eq("usuario_id", usuarioId);
    return !error;
  } catch {
    return false;
  }
}
