"use client";
import { useState } from "react";
import type { ItemCarrinho } from "@/components/Carrinho";
import { validarCelularBR } from "@/lib/telefone";

// "Avisar quando abrir": embaixo da mensagem de loja fechada, a pessoa
// deixa nome + número e o retrato do carrinho vai junto, para o dono
// chamar quando a loja abrir. Não é pedido de verdade: nada é cobrado.
export function AvisoAbertura({
  itens, nomeInicial = "", celularInicial = "",
}: {
  itens: ItemCarrinho[];
  nomeInicial?: string;
  celularInicial?: string;
}) {
  const [nome, setNome] = useState(nomeInicial);
  const [celular, setCelular] = useState(celularInicial);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const [enviado, setEnviado] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setErro("");
    if (nome.trim().length < 2) {
      setErro("Informe seu nome para a loja saber quem chamar.");
      return;
    }
    const v = validarCelularBR(celular);
    if (!v.ok) { setErro(v.erro); return; }
    setEnviando(true);
    const r = await fetch("/api/aviso-abertura", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        nome: nome.trim(), telefone: celular,
        itens: itens.map((i) => ({
          slug: i.slug, quantidade: i.quantidade,
          montagem: i.montagem ?? [], obs: i.obs ?? "",
        })),
      }),
    }).catch(() => null);
    const d = r ? await r.json().catch(() => null) : null;
    setEnviando(false);
    if (!r || !r.ok) {
      setErro(d?.erro ?? "Ainda não conseguimos guardar seu número. Tente de novo mais tarde ou chame a loja no WhatsApp.");
      return;
    }
    setEnviado(true);
  }

  if (enviado) {
    return (
      <div className="aviso-abertura" role="status">
        <p className="estado-texto">
          ✅ <strong>Pronto, {nome.trim().split(" ")[0]}!</strong> Guardamos seu
          número e o pedido que você queria. Assim que a loja abrir, a gente
          entra em contato com você.
        </p>
      </div>
    );
  }

  return (
    <form className="aviso-abertura" onSubmit={enviar} noValidate>
      <p className="estado-texto">
        <strong>Deixe seu número para nós entrarmos em contato quando a
        nossa loja abrir.</strong> Seu pedido fica guardado junto, sem
        compromisso.
      </p>
      <div className="campo-grupo">
        <label className="rotulo" htmlFor="aviso-nome">Seu nome</label>
        <input id="aviso-nome" className="campo" value={nome} autoComplete="name"
          onChange={(e) => setNome(e.target.value)} placeholder="Como a loja pode te chamar" />
      </div>
      <div className="campo-grupo">
        <label className="rotulo" htmlFor="aviso-celular">Seu celular com DDD</label>
        <input id="aviso-celular" className="campo" value={celular} type="tel"
          inputMode="numeric" autoComplete="tel"
          onChange={(e) => setCelular(e.target.value)} placeholder="(00) 99999-9999" />
      </div>
      {erro ? <p className="erro" role="alert">{erro}</p> : null}
      <button type="submit" className="botao botao-principal" disabled={enviando}>
        {enviando ? "Enviando…" : "Enviar"}
      </button>
    </form>
  );
}
