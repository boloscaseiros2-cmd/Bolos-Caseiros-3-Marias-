"use client";
import { useLoja } from "@/lib/loja";

// Selo Aberto/Fechado no canto superior direito do hero, em frente
// ao nome da loja (pedido do Gustavo, 28/12/2026). Aberto: verde
// com pontinho verde piscando (animação 10). Fechado: cinza parado.
export function StatusLoja() {
  const status = useLoja();
  if (!status) return null;
  return (
    <span className={`status-loja hero-status ${status.aberta ? "aberto" : "fechado"}`}>
      <span className="ponto-status" aria-hidden="true" />
      {status.aberta ? "Aberto" : "Fechado"}
    </span>
  );
}
