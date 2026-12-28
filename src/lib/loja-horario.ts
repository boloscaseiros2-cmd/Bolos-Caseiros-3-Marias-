import { loja } from "@/config/loja";

// Lógica pura do horário da loja, compartilhada entre navegador e servidor.
// Sem "use client": as rotas /api/pedido e /api/cupom usam a mesma regra
// do checkout para recusar pedido/cupom com a loja fechada mesmo se o
// navegador for alterado.
//
// Sem painel (/admin não existe): o padrão vem de src/config/loja.ts
// (horarios) e, quando a dona edita dentro da própria loja, a config
// salva no banco (supabase/007_configuracoes_loja.sql, lida por
// src/lib/config-loja-servidor.ts) entra como argumento opcional nas
// funções abaixo. Sem argumento, o comportamento é o da config do
// código, igual ao de antes. diasSemana: 0=domingo ... 6=sábado
// (ex.: [1,2,3] = segunda a quarta); dia fora da lista = fechada o
// dia todo. Na config do código, ausente ou vazio = todos os dias;
// na config editada, lista vazia explícita = nenhum dia (só vale com
// loja forçada aberta/fechada). Fechamento menor que a abertura
// significa virada da madrugada (ex.: abre 18:00, fecha 02:00).
export type HorariosLoja = { abertura: string; fechamento: string };

// Config de horário efetiva (código ou banco). Campo ausente cai no
// valor de src/config/loja.ts.
export type ConfigHorarioLoja = {
  abertura?: string;
  fechamento?: string;
  diasSemana?: number[];
  /** null = automático pelo horário; true/false = forçada. */
  forcarAberta?: boolean | null;
  mensagemFechada?: string;
  /** Texto dos dias; ausente = derivado de diasSemana. */
  diasTexto?: string;
};

// Config do código, no mesmo formato da editada (fallback total
// quando o banco/SQL ainda não está liberado).
export function configHorarioPadrao(): Required<
  Omit<ConfigHorarioLoja, "diasTexto">
> & { diasTexto: string } {
  return {
    abertura: loja.horarios.abertura,
    fechamento: loja.horarios.fechamento,
    diasSemana: [...(diasSemanaLoja() ?? [0, 1, 2, 3, 4, 5, 6])],
    forcarAberta: loja.horarios.forcarAberta,
    mensagemFechada: loja.horarios.mensagemFechada,
    diasTexto: loja.horarios.diasTexto,
  };
}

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

const NOMES_DIA_CURTOS = [
  "domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado",
];

// Texto dos dias derivado da lista: [1,2,3] = "segunda a quarta",
// todos = "todos os dias", [1,3,5] = "segunda, quarta e sexta",
// lista vazia explícita = "" (só as horas aparecem).
export function diasTextoDeDias(dias: number[] | null | undefined): string {
  if (!dias) return "todos os dias";
  const unicos = [...new Set(dias.filter(
    (d) => Number.isInteger(d) && d >= 0 && d <= 6
  ))].sort((a, b) => a - b);
  if (unicos.length === 0) return "";
  if (unicos.length === 7) return "todos os dias";
  // Sequência corrida (inclusive virando a semana, ex.: sex–dom):
  // três ou mais dias seguidos viram "primeiro a último".
  if (unicos.length >= 3) {
    const conjunto = new Set(unicos);
    const inicio = unicos.find((d) => !conjunto.has((d + 6) % 7));
    if (inicio !== undefined) {
      let ultimo = inicio;
      let conta = 1;
      while (conjunto.has((ultimo + 1) % 7) && conta < 7) {
        ultimo = (ultimo + 1) % 7;
        conta += 1;
      }
      if (conta === unicos.length) {
        return `${NOMES_DIA_CURTOS[inicio]} a ${NOMES_DIA_CURTOS[ultimo]}`;
      }
    }
  }
  const nomes = unicos.map((d) => NOMES_DIA_CURTOS[d]);
  return nomes.length === 1
    ? nomes[0]
    : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

export function formatarHorariosLoja(
  h: HorariosLoja,
  config?: ConfigHorarioLoja | null
): string {
  // Texto único com os dias, ex.: "segunda a quarta, 09:00–19:00" —
  // quem exibe não concatena dias/horas de novo. Com config editada,
  // os dias vêm dela (texto próprio ou derivado da lista); sem
  // config, vale o diasTexto do código, como antes.
  const dias = config
    ? (config.diasTexto?.trim()
      ?? (config.diasSemana !== undefined
        ? diasTextoDeDias(config.diasSemana)
        : loja.horarios.diasTexto?.trim()))
    : loja.horarios.diasTexto?.trim();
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
  // Lista explícita (config editada) vale como está — vazia = nenhum
  // dia abre sozinho. Sem lista, valem os dias da config do código
  // (vazia/ausente lá = todos os dias, diasSemanaLoja devolve null).
  const dias = horarios && Array.isArray(horarios.diasSemana)
    ? [...new Set(horarios.diasSemana.filter(
        (d): d is number =>
          typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6
      ))]
    : diasSemanaLoja(horarios?.diasSemana);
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

// Próxima abertura calculada de verdade da config efetiva (dias +
// horário, no fuso da loja). Devolve o texto para a mensagem de
// loja fechada. Forçada aberta/fechada ou nenhum dia marcado: sem
// previsão (null).
export function proximaAberturaTexto(
  agora = new Date(),
  config?: ConfigHorarioLoja | null
): string | null {
  const forcar = config && "forcarAberta" in config
    ? config.forcarAberta ?? null
    : loja.horarios.forcarAberta;
  if (forcar !== null) return null;
  const h = normalizarHorariosLoja(config?.abertura, config?.fechamento);
  const abre = minutosDoHorario(h.abertura) ?? 8 * 60;
  const dias = config && Array.isArray(config.diasSemana)
    ? [...new Set(config.diasSemana.filter(
        (d) => Number.isInteger(d) && d >= 0 && d <= 6
      ))]
    : diasSemanaLoja();
  if (dias && dias.length === 0) return null;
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

// Status agora da config efetiva: forcarAberta true/false manda;
// null segue o horário de abertura/fechamento no fuso da loja. Sem
// config, lê src/config/loja.ts (comportamento de sempre); com
// config (banco), cada campo presente vale e o ausente cai no código.
export function statusLojaAgora(
  agora = new Date(),
  config?: ConfigHorarioLoja | null
): StatusLojaEfetivo {
  const horarios = normalizarHorariosLoja(config?.abertura, config?.fechamento);
  const forcar = config && "forcarAberta" in config
    ? config.forcarAberta ?? null
    : loja.horarios.forcarAberta;
  const paraCalculo = {
    ...horarios,
    diasSemana: config?.diasSemana,
  };
  const abertaHorario = abertaPorHorario(agora, paraCalculo);
  return {
    aberta: forcar === null ? abertaHorario : forcar,
    mensagem: config?.mensagemFechada ?? loja.horarios.mensagemFechada,
    automatico: forcar === null,
    horarioAbertura: horarios.abertura,
    horarioFechamento: horarios.fechamento,
    horarioTexto: formatarHorariosLoja(horarios, config),
    viraMadrugada: viraMadrugada(horarios),
    diasSemana: config && Array.isArray(config.diasSemana)
      ? [...new Set(config.diasSemana.filter(
          (d) => Number.isInteger(d) && d >= 0 && d <= 6
        ))]
      : diasSemanaLoja(),
    proximaAberturaTexto:
      forcar === null && !abertaHorario
        ? proximaAberturaTexto(agora, config)
        : null,
  };
}

// ---- Edição inline (dona logada como admin) ---------------------------
// Validação pura do formulário de horário/status, usada pela rota
// POST /api/admin/loja (o navegador nunca decide sozinho) e testável
// sem servidor (scripts/testar-horario-loja.mjs).

export type ModoLoja = "automatico" | "aberta" | "fechada";

export type ConfigLojaEditada = {
  abertura: string;
  fechamento: string;
  diasSemana: number[];
  modo: ModoLoja;
  forcarAberta: boolean | null;
  mensagemFechada: string;
};

export function modoDaConfig(forcarAberta: boolean | null): ModoLoja {
  return forcarAberta === null
    ? "automatico"
    : forcarAberta ? "aberta" : "fechada";
}

export function validarConfigLojaAdmin(
  corpo: Record<string, unknown>
): { ok: true; config: ConfigLojaEditada } | { ok: false; erro: string } {
  const abertura = typeof corpo.abertura === "string" ? corpo.abertura.trim() : "";
  const fechamento =
    typeof corpo.fechamento === "string" ? corpo.fechamento.trim() : "";
  if (!horarioValido(abertura) || !horarioValido(fechamento)) {
    return {
      ok: false,
      erro: "Confira os horários: abertura e fechamento com hora e minuto, por exemplo 09:00 e 19:00.",
    };
  }
  if (abertura === fechamento) {
    return {
      ok: false,
      erro: "O horário de abertura e o de fechamento não podem ser iguais.",
    };
  }
  const modo = corpo.modo;
  if (modo !== "automatico" && modo !== "aberta" && modo !== "fechada") {
    return { ok: false, erro: "Escolha como a loja fica: automática, aberta ou fechada." };
  }
  if (!Array.isArray(corpo.diasSemana)) {
    return { ok: false, erro: "Marque os dias em que a loja abre." };
  }
  const dias = corpo.diasSemana;
  if (
    dias.some(
      (d) => typeof d !== "number" || !Number.isInteger(d) || d < 0 || d > 6
    ) || new Set(dias).size !== dias.length
  ) {
    return { ok: false, erro: "Confira os dias marcados e tente de novo." };
  }
  if (modo === "automatico" && dias.length === 0) {
    return {
      ok: false,
      erro: "No modo automático, marque pelo menos um dia em que a loja abre.",
    };
  }
  const recadoBruto = corpo.mensagemFechada ?? "";
  if (typeof recadoBruto !== "string" || recadoBruto.trim().length > 200) {
    return { ok: false, erro: "O recado de loja fechada pode ter até 200 letras." };
  }
  return {
    ok: true,
    config: {
      abertura,
      fechamento,
      diasSemana: [...(dias as number[])].sort((a, b) => a - b),
      modo,
      forcarAberta: modo === "automatico" ? null : modo === "aberta",
      mensagemFechada: recadoBruto.trim(),
    },
  };
}
