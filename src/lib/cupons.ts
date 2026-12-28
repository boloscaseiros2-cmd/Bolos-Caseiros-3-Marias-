// Cupons de desconto cadastrados pelo dono direto no Supabase
// (Table Editor > cupons; ver supabase/004_cupons.sql). Nesta base
// não há painel: criar/editar cupom é inserir/editar a linha lá.
// A conferência do código é sempre no servidor (/api/cupom): o navegador
// nunca decide o desconto, só mostra o valor que o servidor calculou.

export type Cupom = {
  id: number;
  codigo: string;
  tipo: "reais" | "porcentagem";
  valor: number;
  minimo: number;
  limite_usos: number | null; // null = sem limite
  usos: number;
  ativo: boolean;
};

export type CupomAplicado = {
  codigo: string;
  desconto: number;
  tipo: "reais" | "porcentagem";
  valor: number;
};

// Rótulo do extrato: cupom em % mostra a porcentagem ("Cupom X (-10%)");
// cupom em reais mostra só o código (o valor descontado vai na mesma linha).
export function rotuloCupom(codigo: string, tipo?: string, valor?: number): string {
  if (tipo === "porcentagem" && valor && valor > 0) {
    const pct = Number.isInteger(valor) ? String(valor) : String(valor).replace(".", ",");
    return `Cupom ${codigo} (-${pct}%)`;
  }
  return `Cupom ${codigo}`;
}

// Desconto sobre o subtotal dos itens: nunca maior que o subtotal.
export function descontoDoCupom(
  tipo: "reais" | "porcentagem",
  valor: number,
  subtotal: number
): number {
  const bruto = tipo === "porcentagem" ? (subtotal * valor) / 100 : valor;
  const desconto = Math.min(Math.max(0, bruto), Math.max(0, subtotal));
  return Math.round(desconto * 100) / 100;
}
