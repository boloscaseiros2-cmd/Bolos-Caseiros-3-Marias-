import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabasePublico } from "@/lib/supabase/publico";

type ItemCookie = { name: string; value: string; options?: CookieOptions };

// Cliente de servidor: lê a sessão dos cookies. A service_role só é usada em
// rotas de API que exigem privilégio — nunca no cliente.
export async function criarClienteServidor() {
  const cfg = supabasePublico();
  if (!cfg) return null;

  const jar = await cookies();
  return createServerClient(cfg.url, cfg.chave, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (lista: ItemCookie[]) => {
        try {
          lista.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Server Component: os cookies são somente leitura aqui; a sessão é
          // renovada na próxima rota que puder escrever.
        }
      },
    },
  });
}

export function supabaseConfigurado(): boolean {
  return supabasePublico() !== null;
}
