"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";
import { buscarConta } from "@/lib/conta";
import type { Categoria, Produto } from "@/data/catalogo";

// Porta leve dos controles da dona (performance, 28/12/2026): o
// EditarProduto inteiro (folhas de edição, ordem, categorias) só é
// baixado pelo navegador de quem está logado como admin. Cliente
// comum não carrega esse código na primeira visita — a conferência
// de verdade continua no servidor (APIs /api/admin/*).
function useAdmin(): boolean {
  const [admin, setAdmin] = useState(false);
  const conferir = useCallback(() => {
    void buscarConta().then((c) => setAdmin(c?.admin === true));
  }, []);
  useEffect(() => {
    conferir();
    window.addEventListener("conta-mudou", conferir);
    return () => window.removeEventListener("conta-mudou", conferir);
  }, [conferir]);
  return admin;
}

const LazyEditar = dynamic(
  () => import("@/components/EditarProduto").then((m) => m.BotaoEditarProduto),
  { ssr: false }
);
const LazyPausar = dynamic(
  () => import("@/components/EditarProduto").then((m) => m.BotaoPausarProduto),
  { ssr: false }
);
const LazySetinhas = dynamic(
  () => import("@/components/EditarProduto").then((m) => m.SetinhasProduto),
  { ssr: false }
);
const LazyAdicionarProduto = dynamic(
  () => import("@/components/EditarProduto").then((m) => m.BotaoAdicionarProduto),
  { ssr: false }
);
const LazyAdicionarCategoria = dynamic(
  () => import("@/components/EditarProduto").then((m) => m.BotaoAdicionarCategoria),
  { ssr: false }
);
const LazyControlesCategoria = dynamic(
  () => import("@/components/EditarProduto").then((m) => m.ControlesCategoria),
  { ssr: false }
);

export function BotaoEditarProduto({ produto }: { produto: Produto }) {
  return useAdmin() ? <LazyEditar produto={produto} /> : null;
}
export function BotaoPausarProduto({ produto }: { produto: Produto }) {
  return useAdmin() ? <LazyPausar produto={produto} /> : null;
}
export function SetinhasProduto({ produto }: { produto: Produto }) {
  return useAdmin() ? <LazySetinhas produto={produto} /> : null;
}
export function BotaoAdicionarProduto({ categoria }: { categoria: string }) {
  return useAdmin() ? <LazyAdicionarProduto categoria={categoria} /> : null;
}
export function BotaoAdicionarCategoria() {
  return useAdmin() ? <LazyAdicionarCategoria /> : null;
}
export function ControlesCategoria({ categoria }: { categoria: Categoria }) {
  return useAdmin() ? <LazyControlesCategoria categoria={categoria} /> : null;
}
