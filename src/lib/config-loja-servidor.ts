import {
  cabecalhosServidor, supabaseServidor,
} from "@/lib/conta-servidor";
import {
  fetchComTimeout, TIMEOUT_ESCRITA_MS, TIMEOUT_LEITURA_MS,
} from "@/lib/fetch-timeout";
import {
  configHorarioPadrao, horarioValido,
  type ConfigHorarioLoja, type ConfigLojaEditada,
} from "@/lib/loja-horario";

// Horário/status editável dentro da própria loja (fase A): a dona,
// logada com o telefone de ADMIN_TELEFONES, edita na faixa do
// cabeçalho e a config mora numa linha única do banco
// (supabase/007_configuracoes_loja.sql), lida/escrita SOMENTE pelo
// servidor com a service_role (RLS ligado, sem policy pública).
//
// Degradação total: sem Supabase, sem a tabela (SQL ainda não rodado
// no projeto certo) ou com qualquer falha de leitura, vale a config
// do código (src/config/loja.ts) e o site funciona como sempre —
// liberado=false só aparece para a admin na folha de edição, nunca
// como mensagem técnica para o cliente.

export type ConfigLojaServidor = {
  config: Required<Omit<ConfigHorarioLoja, "diasTexto">>;
  /** true = tabela existe e a edição pode salvar. */
  liberado: boolean;
  origem: "banco" | "codigo";
};

// Fresco por 15s; vencido, serve a cópia por até 60s renovando em
// segundo plano (single-flight). Salvar zera o cache.
const CACHE_MS = 15_000;
const CACHE_VELHO_MS = 60_000;
let atualizando: Promise<ConfigLojaServidor> | null = null;
let cache: { valor: ConfigLojaServidor; expira: number } | null = null;

function doCodigo(liberado: boolean): ConfigLojaServidor {
  const { diasTexto: _diasTexto, ...config } = configHorarioPadrao();
  return { config, liberado, origem: "codigo" };
}

// Linha do banco conferida campo a campo: valor estranho (edição
// manual errada no Supabase) cai no padrão do código, nunca quebra
// o status da loja.
function configDaLinha(linha: Record<string, unknown>): ConfigLojaServidor {
  const padrao = doCodigo(true).config;
  const abertura = typeof linha.abertura === "string" ? linha.abertura.trim() : "";
  const fechamento =
    typeof linha.fechamento === "string" ? linha.fechamento.trim() : "";
  const horariosOk =
    horarioValido(abertura) && horarioValido(fechamento) && abertura !== fechamento;
  const diasBrutos = Array.isArray(linha.dias_semana) ? linha.dias_semana : null;
  return {
    liberado: true,
    origem: "banco",
    config: {
      abertura: horariosOk ? abertura : padrao.abertura,
      fechamento: horariosOk ? fechamento : padrao.fechamento,
      diasSemana: diasBrutos
        ? [...new Set(diasBrutos.filter(
            (d): d is number =>
              typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6
          ))].sort((a, b) => a - b)
        : padrao.diasSemana,
      forcarAberta:
        linha.forcar_aberta === true || linha.forcar_aberta === false
          ? linha.forcar_aberta
          : null,
      mensagemFechada:
        typeof linha.mensagem_fechada === "string"
          ? linha.mensagem_fechada.slice(0, 200)
          : "",
    },
  };
}

// Config efetiva do servidor, com cache curto em memória (o status
// público não bate no banco a cada visita). forcar=true ignora o
// cache (folha de edição precisa saber se já liberou de verdade).
export async function lerConfigLojaServidor(
  opcoes?: { forcar?: boolean }
): Promise<ConfigLojaServidor> {
  if (!opcoes?.forcar && cache) {
    const agora = Date.now();
    if (cache.expira > agora) return cache.valor;
    if (cache.expira + CACHE_VELHO_MS > agora) {
      if (!atualizando) {
        atualizando = atualizarConfig().finally(() => { atualizando = null; });
      }
      return cache.valor;
    }
  }
  if (!atualizando) {
    atualizando = atualizarConfig().finally(() => { atualizando = null; });
  }
  return atualizando;
}

async function atualizarConfig(): Promise<ConfigLojaServidor> {
  let valor: ConfigLojaServidor;
  const sb = supabaseServidor();
  if (!sb) {
    valor = doCodigo(false);
  } else {
    try {
      const r = await fetchComTimeout(
        `${sb.url}/rest/v1/configuracoes_loja?select=abertura,fechamento,dias_semana,forcar_aberta,mensagem_fechada&id=eq.1&limit=1`,
        { headers: cabecalhosServidor(sb.chave), cache: "no-store" },
        TIMEOUT_LEITURA_MS
      );
      if (!r.ok) {
        // Tabela ainda não criada (404) ou outra falha: código manda.
        valor = doCodigo(false);
      } else {
        const linhas = await r.json().catch(() => null);
        const linha = Array.isArray(linhas) ? linhas[0] : null;
        // Tabela existe mas a linha sumiu: edição liberada (salvar
        // recria a linha) e, até lá, vale o padrão do código.
        valor = linha && typeof linha === "object"
          ? configDaLinha(linha as Record<string, unknown>)
          : doCodigo(true);
      }
    } catch {
      valor = doCodigo(false);
    }
  }
  cache = { valor, expira: Date.now() + CACHE_MS };
  return valor;
}

// Salva a config editada (linha única id=1, upsert). false = edição
// ainda não liberada nesta loja (sem banco/tabela ou falha) — quem
// chama mostra o recado amigável, sem detalhe técnico.
export async function salvarConfigLojaServidor(
  config: ConfigLojaEditada
): Promise<boolean> {
  const sb = supabaseServidor();
  if (!sb) return false;
  try {
    const r = await fetchComTimeout(
      `${sb.url}/rest/v1/configuracoes_loja?on_conflict=id`,
      {
        method: "POST",
        headers: {
          ...cabecalhosServidor(sb.chave),
          "content-type": "application/json",
          Prefer: "resolution=merge-duplicates,return=minimal",
        },
        body: JSON.stringify({
          id: 1,
          abertura: config.abertura,
          fechamento: config.fechamento,
          dias_semana: config.diasSemana,
          forcar_aberta: config.forcarAberta,
          mensagem_fechada: config.mensagemFechada,
          atualizado_em: new Date().toISOString(),
        }),
        cache: "no-store",
      },
      TIMEOUT_ESCRITA_MS
    );
    if (!r.ok) return false;
    cache = null;
    return true;
  } catch {
    return false;
  }
}
