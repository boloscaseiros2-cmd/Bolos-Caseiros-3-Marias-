import { escaparIlike } from "@/lib/servidor-seguranca";
import { fetchComTimeout, TIMEOUT_ESCRITA_MS, TIMEOUT_LEITURA_MS } from "@/lib/fetch-timeout";

// Consumo e estorno de uso de cupom NO SERVIDOR (service_role).
// Consumir: RPC atômica consumir_cupom (supabase/004_cupons.sql) — só incrementa se o
// cupom estiver ativo e abaixo do limite. "limite" = a RPC respondeu
// false (limite atingido/inativo); "erro" = não deu para saber (rede,
// timeout, RPC ausente) e quem chama responde erro genérico sem gravar
// pedido nem mudar status.
// Estornar: RPC atômica estornar_cupom (supabase/006_seguranca.sql); antes dela, decremento
// condicional otimista (só decrementa se `usos` ainda for o valor lido),
// com novas tentativas se outro estorno mexer no contador no meio.
// Nunca deixa `usos` negativo. Devolve false se não conseguiu estornar
// (quem chama registra no log; o cliente nunca vê detalhe do banco).

type Servidor = { url: string; chave: string };

function cabecalhos(s: Servidor) {
  return {
    apikey: s.chave,
    Authorization: `Bearer ${s.chave}`,
    "content-type": "application/json",
  };
}

export async function consumirUsoCupom(
  s: Servidor,
  codigo: string,
  identidade?: string
): Promise<"ok" | "limite" | "limite_cliente" | "erro"> {
  // Com identidade (hash do número): RPC do 009 confere limite total
  // E por cliente de forma atômica. Antes do 009 a RPC não existe
  // (404) e cai para o consumo só com limite total, como antes.
  if (identidade) {
    try {
      const r = await fetchComTimeout(
        `${s.url}/rest/v1/rpc/consumir_cupom_cliente`,
        {
          method: "POST",
          headers: cabecalhos(s),
          body: JSON.stringify({ p_codigo: codigo, p_identidade: identidade }),
          cache: "no-store",
        },
        TIMEOUT_ESCRITA_MS
      );
      if (r.ok) {
        const resultado = await r.json().catch(() => null);
        if (resultado === "ok" || resultado === "limite" || resultado === "limite_cliente") {
          return resultado;
        }
        return "erro";
      }
      if (r.status !== 404) return "erro";
      // 404 = SQL 009 ainda não rodado: segue para o consumo antigo.
    } catch {
      return "erro";
    }
  }
  try {
    const r = await fetchComTimeout(
      `${s.url}/rest/v1/rpc/consumir_cupom`,
      {
        method: "POST",
        headers: cabecalhos(s),
        body: JSON.stringify({ p_codigo: codigo }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) return "erro";
    const consumiu = (await r.json().catch(() => null)) === true;
    return consumiu ? "ok" : "limite";
  } catch {
    return "erro";
  }
}

export async function estornarUsoCupom(
  s: Servidor, codigo: string, identidade?: string
): Promise<boolean> {
  // Estorno pareado com o consumo por cliente (009): apaga o uso
  // daquele cliente e decrementa. Antes do 009, RPC ausente (404)
  // cai para o estorno antigo abaixo.
  if (identidade) {
    try {
      const r = await fetchComTimeout(
        `${s.url}/rest/v1/rpc/estornar_cupom_cliente`,
        {
          method: "POST",
          headers: cabecalhos(s),
          body: JSON.stringify({ p_codigo: codigo, p_identidade: identidade }),
          cache: "no-store",
        },
        TIMEOUT_ESCRITA_MS
      );
      if (r.ok) return true;
      if (r.status !== 404) return false;
    } catch {
      return false;
    }
  }
  try {
    const r = await fetchComTimeout(
      `${s.url}/rest/v1/rpc/estornar_cupom`,
      {
        method: "POST",
        headers: cabecalhos(s),
        body: JSON.stringify({ p_codigo: codigo }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    // RPC rodou: decrementou se havia uso contado (usos nunca fica
    // negativo nem estorna duas vezes o mesmo contador zerado).
    if (r.ok) return true;
    // RPC ausente (SQL de segurança não rodado) ou erro: tenta o decremento abaixo.
  } catch { /* tenta o decremento abaixo */ }

  const filtro = `codigo=ilike.${encodeURIComponent(escaparIlike(codigo))}`;
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      const busca = await fetchComTimeout(
        `${s.url}/rest/v1/cupons?select=usos&${filtro}&limit=1`,
        { headers: cabecalhos(s), cache: "no-store" },
        TIMEOUT_LEITURA_MS
      );
      if (!busca.ok) return false;
      const linhas = await busca.json().catch(() => []);
      const usos = Number(Array.isArray(linhas) ? linhas[0]?.usos : NaN);
      if (!Number.isFinite(usos)) return false;
      if (usos <= 0) return true; // nada para estornar; nunca fica negativo
      const r = await fetchComTimeout(
        `${s.url}/rest/v1/cupons?${filtro}&usos=eq.${usos}`,
        {
          method: "PATCH",
          headers: { ...cabecalhos(s), Prefer: "return=representation" },
          body: JSON.stringify({ usos: usos - 1 }),
          cache: "no-store",
        },
        TIMEOUT_ESCRITA_MS
      );
      if (!r.ok) return false;
      const atualizadas = await r.json().catch(() => []);
      if (Array.isArray(atualizadas) && atualizadas.length > 0) return true;
      // Outra escrita mudou o contador entre a leitura e o decremento:
      // relê e tenta de novo (sem decrementar duas vezes o mesmo uso).
    } catch {
      return false;
    }
  }
  return false;
}
