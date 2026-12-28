"use client";
import { useEffect, useState } from "react";
import { loja } from "@/config/loja";
import { statusLojaAgora, type StatusLojaEfetivo } from "@/lib/loja-horario";

// Status da loja no navegador, calculado da config (src/config/loja.ts)
// com a mesma regra do servidor (loja-horario.ts). Sem banco e sem
// painel nesta base: horário e força-aberta/fechada moram na config.
export {
  abertaPorHorario, validarHorariosLoja, normalizarHorariosLoja,
  formatarHorariosLoja,
} from "@/lib/loja-horario";

export type StatusLoja = StatusLojaEfetivo | null;

// Milissegundos até a próxima virada (abrir/fechar), para o status
// virar na hora certa mesmo com a página aberta. null = forçado na
// config, sem virada automática.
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
// 5 min, o que vier antes) e reconfere ao voltar para a aba.
export function useLoja(): StatusLoja {
  const [status, setStatus] = useState<StatusLoja>(null);
  useEffect(() => {
    let vivo = true;
    let timer: number | undefined;
    const atualizar = () => {
      if (!vivo) return;
      const s = statusLojaAgora();
      setStatus(s);
      window.clearTimeout(timer);
      if (document.hidden) return;
      const espera = Math.max(
        5_000,
        Math.min(5 * 60_000, msAteVirada(s) ?? 5 * 60_000)
      );
      timer = window.setTimeout(atualizar, espera);
    };
    const aoMudarVisibilidade = () => {
      if (document.hidden) window.clearTimeout(timer);
      else atualizar();
    };
    atualizar();
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("focus", atualizar);
    return () => {
      vivo = false;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("focus", atualizar);
    };
  }, []);
  return status;
}

// Consulta o status na hora (usado ao finalizar o pedido).
export async function buscarStatusLoja(): Promise<StatusLoja> {
  return statusLojaAgora();
}
