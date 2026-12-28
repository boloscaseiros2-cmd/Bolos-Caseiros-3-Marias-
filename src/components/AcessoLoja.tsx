"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { buscarConta } from "@/lib/conta";

// Porta das páginas da dona dentro da loja (fase C: pedidos e
// cupons). Quem não está logado como admin não vê dado nenhum — só
// o convite amigável para entrar na conta ou voltar ao cardápio,
// sem detalhe técnico. A proteção de verdade é do servidor (as
// APIs /api/admin/* recusam sem sessão e sem ser admin); aqui é só
// a tela não mostrar o que não deve.

export type AcessoLoja = "carregando" | "admin" | "visitante";

export function useAcessoLoja(): AcessoLoja {
  const [acesso, setAcesso] = useState<AcessoLoja>("carregando");
  const conferir = useCallback(() => {
    void buscarConta().then((c) =>
      setAcesso(c?.admin === true ? "admin" : "visitante")
    );
  }, []);
  useEffect(() => {
    conferir();
    window.addEventListener("conta-mudou", conferir);
    return () => window.removeEventListener("conta-mudou", conferir);
  }, [conferir]);
  return acesso;
}

export function ConviteAcessoLoja({ titulo }: { titulo: string }) {
  return (
    <section className="secao">
      <h1 className="titulo-pagina">{titulo}</h1>
      <div className="loja-admin-convite">
        <p>
          Esta parte é só da loja. Entre na sua conta para continuar —
          ou volte ao cardápio para ver os bolos de hoje.
        </p>
        <div className="loja-admin-convite-botoes">
          <Link href="/login" className="botao botao-principal">
            Entrar na conta
          </Link>
          <Link href="/" className="botao botao-secundario">
            Voltar ao cardápio
          </Link>
        </div>
      </div>
    </section>
  );
}
