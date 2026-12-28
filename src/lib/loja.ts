"use client";
import { useEffect, useState } from "react";
import { loja } from "@/config/loja";
import { statusLojaAgora, type StatusLojaEfetivo } from "@/lib/loja-horario";

// Status da loja no navegador: busca o status efetivo em
// /api/loja/status (config editada pela dona no banco, quando
// existe) e, em qualquer falha, calcula da config do código
// (src/config/loja.ts) com a mesma regra do servidor
// (loja-horario.ts) — a faixa Aberto/Fechado nunca fica sem status
// nem mostra erro técnico. Ao salvar a edição inline, a folha
// dispara "loja-config-mudou" e todo mundo atualiza sem recarregar.
export {
  abertaPorHorario, validarHorariosLoja, normalizarHorariosLoja,
  formatarHorariosLoja,
} from "@/lib/loja-horario";

export type StatusLoja = StatusLojaEfetivo | null;

export const EVENTO_CONFIG_LOJA = "loja-config-mudou";

// Resposta da rota conferida campo a campo; formato estranho vira
// null e quem chamou usa o cálculo local.
function statusDaResposta(d: unknown): StatusLojaEfetivo | null {
  if (!d || typeof d !== "object") return null;
  const s = d as Record<string, unknown>;
  if (
    typeof s.aberta !== "boolean" ||
    typeof s.horarioTexto !== "string" ||
    typeof s.horarioAbertura !== "string" ||
    typeof s.horarioFechamento !== "string"
  ) {
    return null;
  }
  return {
    aberta: s.aberta,
    mensagem: typeof s.mensagem === "string" ? s.mensagem : "",
    automatico: s.automatico === true,
    horarioAbertura: s.horarioAbertura,
    horarioFechamento: s.horarioFechamento,
    horarioTexto: s.horarioTexto,
    viraMadrugada: s.viraMadrugada === true,
    diasSemana: Array.isArray(s.diasSemana)
      ? s.diasSemana.filter(
          (x): x is number => typeof x === "number" && Number.isInteger(x)
        )
      : null,
    proximaAberturaTexto:
      typeof s.proximaAberturaTexto === "string" ? s.proximaAberturaTexto : null,
  };
}

// Promise única com cache bem curto: cabeçalho, hero e horário
// montam juntos sem repetir a busca. Salvar a edição limpa o cache
// (evento) e a próxima leitura já vem nova.
let cacheStatus: { promessa: Promise<StatusLojaEfetivo>; expira: number } | null =
  null;
const CACHE_STATUS_MS = 5_000;

function buscarStatusEfetivo(): Promise<StatusLojaEfetivo> {
  if (cacheStatus && cacheStatus.expira > Date.now()) return cacheStatus.promessa;
  const promessa = (async (): Promise<StatusLojaEfetivo> => {
    try {
      const r = await fetch("/api/loja/status", {
        cache: "no-store",
        signal: AbortSignal.timeout(4_000),
      });
      if (r.ok) {
        const s = statusDaResposta(await r.json().catch(() => null));
        if (s) return s;
      }
    } catch {
      // Sem conexão/rota fora: status da config do código.
    }
    return statusLojaAgora();
  })();
  cacheStatus = { promessa, expira: Date.now() + CACHE_STATUS_MS };
  return promessa;
}

// Milissegundos até a próxima virada (abrir/fechar), para o status
// virar na hora certa mesmo com a página aberta. null = forçado,
// sem virada automática.
function msAteVirada(status: StatusLojaEfetivo): number | null {
  if (!status.automatico) return null;
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: loja.horarios.fusoHorario,
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
  }).formatToParts(new Date());
  const parte = (tipo: string) =>
    Number(partes.find((x) => x.type === tipo)?.value ?? 0);
  const agoraSeg = (parte("hour") % 24) * 3600 + parte("minute") * 60 + parte("second");
  const viradas = [status.horarioAbertura, status.horarioFechamento]
    .map((h) => {
      const [hh, mm] = h.split(":").map(Number);
      return ((hh * 60 + mm) * 60 - agoraSeg + 86_400) % 86_400;
    })
    .filter((s) => s > 0);
  if (!viradas.length) return null;
  // 2s depois da virada, para já ler o status novo.
  return Math.min(...viradas) * 1000 + 2_000;
}

// Começa null (primeira pintura igual à do servidor) e preenche ao
// montar; agenda a próxima conferência para a virada de horário (ou
// 5 min, o que vier antes), reconfere ao voltar para a aba e na
// hora em que a dona salva a edição inline.
export function useLoja(): StatusLoja {
  const [status, setStatus] = useState<StatusLoja>(null);
  useEffect(() => {
    let vivo = true;
    let timer: number | undefined;
    const atualizar = () => {
      if (!vivo) return;
      void buscarStatusEfetivo().then((s) => {
        if (!vivo) return;
        setStatus(s);
        window.clearTimeout(timer);
        if (document.hidden) return;
        const espera = Math.max(
          5_000,
          Math.min(5 * 60_000, msAteVirada(s) ?? 5 * 60_000)
        );
        timer = window.setTimeout(atualizar, espera);
      });
    };
    const aoMudarVisibilidade = () => {
      if (document.hidden) window.clearTimeout(timer);
      else atualizar();
    };
    const aoSalvarEdicao = () => {
      cacheStatus = null;
      atualizar();
    };
    atualizar();
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("focus", atualizar);
    window.addEventListener(EVENTO_CONFIG_LOJA, aoSalvarEdicao);
    return () => {
      vivo = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("focus", atualizar);
      window.removeEventListener(EVENTO_CONFIG_LOJA, aoSalvarEdicao);
    };
  }, []);
  return status;
}

// Consulta o status na hora (usado ao finalizar o pedido): rota do
// servidor primeiro, cálculo local da config em qualquer falha.
export async function buscarStatusLoja(): Promise<StatusLoja> {
  cacheStatus = null;
  return buscarStatusEfetivo();
}
