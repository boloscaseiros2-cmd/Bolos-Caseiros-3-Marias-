import { loja } from "@/config/loja";

// Lógica pura do horário da loja, compartilhada entre navegador e servidor.
// Sem "use client": as rotas /api/pedido e /api/cupom usam a mesma regra
// do checkout para recusar pedido/cupom com a loja fechada mesmo se o
// navegador for alterado.
//
// Nesta base NÃO há painel: abertura, fechamento, fuso, mensagem de
// fechada, força-aberta/fechada e diasSemana vêm de src/config/loja.ts
// (horarios). diasSemana: 0=domingo ... 6=sábado (ex.: [1,2,3] =
// segunda a quarta); dia fora da lista = fechada o dia todo. Ausente
// ou vazio = abre todos os dias (compatível com config antiga).
// Fechamento menor que a abertura significa virada da madrugada
// (ex.: abre 18:00, fecha 02:00 do dia seguinte).
export type HorariosLoja = { abertura: string; fechamento: string };

const HORARIO_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

// "HH:MM" válido (00:00–23:59) vira minutos do dia; qualquer outra
// coisa (vazio, "25:00", "14h", número) vira null.
export function minutosDoHorario(valor: unknown): number | null {
  if (typeof valor !== "string") return null;
  const m = HORARIO_RE.exec(valor.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function horarioValido(valor: unknown): valor is string {
  return minutosDoHorario(valor) !== null;
}

// Validação dos horários da config: os dois precisam ser "HH:MM" e não
// podem ser iguais. Inválido cai no padrão seguro 08:00–22:00 em vez de
// quebrar o site (corrija na config).
export function validarHorariosLoja(
  abertura: unknown,
  fechamento: unknown
): { ok: true; horarios: HorariosLoja } | { ok: false; erro: string } {
  const abre = minutosDoHorario(abertura);
  const fecha = minutosDoHorario(fechamento);
  if (abre === null || fecha === null) {
    return {
      ok: false,
      erro: "Confira os horários na configuração da loja: abertura e fechamento com hora e minuto, por exemplo 08:00 e 22:00.",
    };
  }
  if (abre === fecha) {
    return {
      ok: false,
      erro: "O horário de abertura e o de fechamento não podem ser iguais. Confira a configuração da loja.",
    };
  }
  return {
    ok: true,
    horarios: {
      abertura: (abertura as string).trim(),
      fechamento: (fechamento as string).trim(),
    },
  };
}

export function normalizarHorariosLoja(
  abertura?: unknown,
  fechamento?: unknown
): HorariosLoja {
  const v = validarHorariosLoja(
    abertura ?? loja.horarios.abertura,
    fechamento ?? loja.horarios.fechamento
  );
  return v.ok ? v.horarios : { abertura: "08:00", fechamento: "22:00" };
}

// Fecha depois da meia-noite (ex.: 18:00 às 02:00).
export function viraMadrugada(h: HorariosLoja): boolean {
  return (minutosDoHorario(h.fechamento) ?? 0)
    < (minutosDoHorario(h.abertura) ?? 0);
}

export function formatarHorariosLoja(h: HorariosLoja): string {
  // Texto único com os dias da config, ex.: "segunda a quarta,
  // 09:00–19:00" — quem exibe não concatena dias/horas de novo.
  const dias = loja.horarios.diasTexto?.trim();
  const horas = `${h.abertura}–${h.fechamento}`;
  return dias ? `${dias}, ${horas}` : horas;
}

// Dias da semana em que a loja abre, da config. Lido de forma segura:
// campo ausente/inválido/vazio vira null = todos os dias.
export function diasSemanaLoja(valor?: unknown): number[] | null {
  const bruto = valor !== undefined
    ? valor
    : (loja.horarios as { diasSemana?: unknown }).diasSemana;
  if (!Array.isArray(bruto)) return null;
  const dias = [...new Set(bruto.filter(
    (d): d is number => typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6
  ))];
  return dias.length > 0 ? dias : null;
}

const DIA_SEMANA_EN: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

// Dia da semana (0=domingo) agora, no fuso da loja.
function diaSemanaAgoraNaLoja(agora: Date): number {
  const dia = new Intl.DateTimeFormat("en-US", {
    timeZone: loja.horarios.fusoHorario, weekday: "short",
  }).format(agora);
  return DIA_SEMANA_EN[dia] ?? agora.getDay();
}

function minutosAgoraNaLoja(agora: Date): number {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: loja.horarios.fusoHorario, hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(agora);
  const h = Number(partes.find((x) => x.type === "hour")?.value ?? 0) % 24;
  const m = Number(partes.find((x) => x.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

// Aberta no horário informado (ou no da config, sem o segundo argumento).
// No minuto exato da abertura já está aberta; no do fechamento, fechada.
// Virada da madrugada: aberta da abertura até a meia-noite e da
// meia-noite até o fechamento.
export function abertaPorHorario(
  agora = new Date(),
  horarios?: { abertura?: unknown; fechamento?: unknown; diasSemana?: unknown } | null
): boolean {
  const h = normalizarHorariosLoja(horarios?.abertura, horarios?.fechamento);
  const abre = minutosDoHorario(h.abertura) ?? 8 * 60;
  const fecha = minutosDoHorario(h.fechamento) ?? 22 * 60;
  const min = minutosAgoraNaLoja(agora);
  const dias = diasSemanaLoja(horarios?.diasSemana);
  const dia = diaSemanaAgoraNaLoja(agora);
  if (abre < fecha) {
    // Horário no mesmo dia: dia fora da lista = fechada o dia todo.
    if (dias && !dias.includes(dia)) return false;
    return min >= abre && min < fecha;
  }
  // Virada da madrugada: a parte da noite vale pelo dia de hoje e a
  // parte depois da meia-noite, pelo dia em que a loja abriu (ontem).
  if (min >= abre) return !dias || dias.includes(dia);
  if (min < fecha) return !dias || dias.includes((dia + 6) % 7);
  return false;
}

export type StatusLojaEfetivo = {
  aberta: boolean;
  mensagem: string;
  /** true = abre/fecha sozinha pelo horário; false = forçado na config. */
  automatico: boolean;
  horarioAbertura: string;
  horarioFechamento: string;
  horarioTexto: string;
  viraMadrugada: boolean;
  /** Dias em que abre (0=domingo); null = todos os dias. */
  diasSemana: number[] | null;
  /**
   * Quando a loja volta a funcionar, em texto pronto para o cliente
   * (ex.: "amanhã, terça-feira, 30/12, às 09:00"). null quando está
   * aberta ou quando o fechamento é forçado na config (sem previsão).
   */
  proximaAberturaTexto: string | null;
};

const NOMES_DIA = [
  "domingo", "segunda-feira", "terça-feira", "quarta-feira",
  "quinta-feira", "sexta-feira", "sábado",
];

// Próxima abertura calculada de verdade da config (dias + horário, no
// fuso da loja). Devolve o texto para a mensagem de loja fechada.
export function proximaAberturaTexto(agora = new Date()): string | null {
  if (loja.horarios.forcarAberta !== null) return null;
  const h = normalizarHorariosLoja();
  const abre = minutosDoHorario(h.abertura) ?? 8 * 60;
  const dias = diasSemanaLoja();
  const diaHoje = diaSemanaAgoraNaLoja(agora);
  const minAgora = minutosAgoraNaLoja(agora);
  // Data de hoje no fuso da loja, para montar dd/mm dos próximos dias.
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: loja.horarios.fusoHorario,
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(agora);
  const parte = (t: string) => Number(partes.find((x) => x.type === t)?.value ?? 0);
  const base = Date.UTC(parte("year"), parte("month") - 1, parte("day"));
  for (let desloc = 0; desloc <= 7; desloc++) {
    const dia = (diaHoje + desloc) % 7;
    if (dias && !dias.includes(dia)) continue;
    // Hoje só vale se ainda não passou da abertura (e a loja está
    // fechada agora, senão nem estaríamos calculando isto).
    if (desloc === 0 && minAgora >= abre) continue;
    const data = new Date(base + desloc * 86_400_000);
    const dd = String(data.getUTCDate()).padStart(2, "0");
    const mm = String(data.getUTCMonth() + 1).padStart(2, "0");
    const quando = desloc === 0
      ? `hoje, ${NOMES_DIA[dia]}, ${dd}/${mm}`
      : desloc === 1
        ? `amanhã, ${NOMES_DIA[dia]}, ${dd}/${mm}`
        : `${NOMES_DIA[dia]}, ${dd}/${mm}`;
    return `${quando}, às ${h.abertura}`;
  }
  return null;
}

// Mensagem única de loja fechada para tela e servidor: diz que está
// fechada, quando volta a funcionar e o horário de funcionamento.
// O recado extra da config (mensagemFechada) entra no meio, se houver.
export function mensagemLojaFechada(status: StatusLojaEfetivo): string {
  const volta = status.proximaAberturaTexto
    ? ` Voltamos a funcionar ${status.proximaAberturaTexto}.`
    : "";
  const recado = status.mensagem?.trim() ? ` ${status.mensagem.trim()}` : "";
  return `Nossa loja está fechada no momento.${volta}${recado} Nosso horário de funcionamento é ${status.horarioTexto}. Seu pedido fica guardado no carrinho para finalizar quando abrirmos.`;
}

// Status agora, direto da config: forcarAberta true/false manda;
// null segue o horário de abertura/fechamento no fuso da loja.
export function statusLojaAgora(agora = new Date()): StatusLojaEfetivo {
  const horarios = normalizarHorariosLoja();
  const forcar = loja.horarios.forcarAberta;
  return {
    aberta: forcar === null ? abertaPorHorario(agora, horarios) : forcar,
    mensagem: loja.horarios.mensagemFechada,
    automatico: forcar === null,
    horarioAbertura: horarios.abertura,
    horarioFechamento: horarios.fechamento,
    horarioTexto: formatarHorariosLoja(horarios),
    viraMadrugada: viraMadrugada(horarios),
    diasSemana: diasSemanaLoja(),
    proximaAberturaTexto:
      forcar === null && !abertaPorHorario(agora, horarios)
        ? proximaAberturaTexto(agora)
        : null,
  };
}
