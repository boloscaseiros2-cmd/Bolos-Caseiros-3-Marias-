"use client";
import { horarioTextoLoja, loja } from "@/config/loja";
import { useLoja } from "@/lib/loja";

// Horário exibido para o cliente: vem da config (src/config/loja.ts).
// Enquanto o status não monta no navegador, mostra o texto da config.
export function HorarioLoja() {
  const status = useLoja();
  const texto = status ? status.horarioTexto : horarioTextoLoja;
  return <>{loja.horarios.diasTexto ? `${loja.horarios.diasTexto}, ${texto}` : texto}</>;
}
