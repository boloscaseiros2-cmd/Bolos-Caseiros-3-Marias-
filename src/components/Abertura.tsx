"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Entrada, type MotivoEntrada } from "@/components/Entrada";
import { criarClienteNavegador } from "@/lib/supabase/client";

// Entrada de produção (animação 20). Aparece uma vez por sessão na
// página inicial; o cardápio carrega por baixo, sem esperar o vídeo.
// Destino ao sair da entrada:
// - Clique em "Ver cardápio" (ou toque na tela): vai para o cardápio.
// - Vídeo termina sozinho sem clique: na PRIMEIRA visita (sem conta e
//   sem já ter passado por isso) vai automaticamente para /cadastro,
//   uma única vez na vida do aparelho (localStorage). Quem já tem
//   conta/logado ou já viu esse caminho vai direto ao cardápio.

const CHAVE_SESSAO = "entrada-vista";
const CHAVE_CADASTRO = "entrada-cadastro-oferecido";

export function Abertura() {
  const [mostrar, setMostrar] = useState(false);
  const caminho = usePathname();
  const router = useRouter();
  const logado = useRef(false);

  useEffect(() => {
    // A tela de entrada só aparece na página inicial. Em /login,
    // /cadastro e demais rotas ela nunca cobre a página.
    if (caminho !== "/") { setMostrar(false); return; }
    try {
      if (!sessionStorage.getItem(CHAVE_SESSAO)) setMostrar(true);
    } catch {
      setMostrar(true);
    }
    // Confere a conta em segundo plano (sem atrasar a entrada): até o
    // vídeo acabar (~9 s) a resposta já chegou.
    const sb = criarClienteNavegador();
    if (sb) {
      sb.auth.getSession()
        .then(({ data }) => { logado.current = Boolean(data.session); })
        .catch(() => { /* sem conta: segue o fluxo normal */ });
    }
  }, [caminho]);

  function aoEntrar(motivo: MotivoEntrada) {
    try { sessionStorage.setItem(CHAVE_SESSAO, "1"); } catch { /* segue sem gravar */ }
    let oferecerCadastro = false;
    try {
      oferecerCadastro = !localStorage.getItem(CHAVE_CADASTRO);
      // Marca já na primeira passagem, clique ou não: o cadastro
      // automático acontece no máximo uma vez e nunca volta a prender.
      localStorage.setItem(CHAVE_CADASTRO, "1");
    } catch { /* sem localStorage: não força cadastro */ }
    setMostrar(false);
    if (motivo === "fim" && oferecerCadastro && !logado.current) {
      router.push("/cadastro");
    }
  }

  if (!mostrar) return null;
  return <Entrada aoEntrar={aoEntrar} />;
}
