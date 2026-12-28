"use client";
import { createBrowserClient } from "@supabase/ssr";
import { supabasePublico } from "@/lib/supabase/publico";

// Cliente do navegador: usa SOMENTE a chave anon (pública).
// A service_role NUNCA chega aqui. Sem Supabase configurado, devolve
// null e os recursos de conta ficam indisponíveis sem quebrar a página.
export function criarClienteNavegador() {
  const cfg = supabasePublico();
  if (!cfg) return null;
  try {
    return createBrowserClient(cfg.url, cfg.chave);
  } catch {
    return null;
  }
}
