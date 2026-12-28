"use client";
import { horarioTextoLoja } from "@/config/loja";
import { useLoja } from "@/lib/loja";

// Horário exibido para o cliente, texto único com dias e horas
// (ex.: "segunda a quarta, 09:00–19:00"), vindo da config/status.
// Não concatenar dias aqui: já vêm dentro do texto.
export function HorarioLoja() {
  const status = useLoja();
  return <>{status ? status.horarioTexto : horarioTextoLoja}</>;
}
