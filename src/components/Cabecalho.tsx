"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useCarrinho } from "@/components/Carrinho";
import { horarioTextoLoja, loja } from "@/config/loja";
import { linkWhatsApp } from "@/lib/site";
import { useLoja } from "@/lib/loja";
import { EditarHorarioLoja } from "@/components/EditarHorarioLoja";
import { buscarConta } from "@/lib/conta";


export function Cabecalho() {
  const [menu, setMenu] = useState(false);
  const rota = usePathname();
  const { quantidade } = useCarrinho();
  const statusLoja = useLoja();
  const atual = (href: string) => (rota === href ? ("page" as const) : undefined);
  // Animação 5: sacola balança quando item entra (só quando a quantidade sobe).
  const [balancou, setBalancou] = useState(0);
  const qtdAnterior = useRef(quantidade);
  useEffect(() => {
    if (quantidade > qtdAnterior.current) setBalancou((n) => n + 1);
    qtdAnterior.current = quantidade;
  }, [quantidade]);
  // Fase C: só a dona logada como admin vê "Pedidos da loja" e
  // "Cupons" no menu. Cliente comum e visitante nem ficam sabendo
  // que essas páginas existem; a proteção de verdade é do servidor.
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    const conferir = () => {
      void buscarConta().then((c) => setAdmin(c?.admin === true));
    };
    conferir();
    window.addEventListener("conta-mudou", conferir);
    return () => window.removeEventListener("conta-mudou", conferir);
  }, []);

  return (
    <>
      <header className="cabecalho">
        <div className="cabecalho-topo">
          <Link href="/" className="marca" aria-label={`${loja.nome} — página inicial`}>
            <img className="marca-logo" src={loja.logo} alt="" />
            <span className="marca-nome">{loja.nome}</span>
            {loja.assinatura ? <span className="marca-assinatura">{loja.assinatura}</span> : null}
          </Link>
          <div className="topo-acoes">
            <Link
              href="/carrinho"
              className={`carrinho-atalho${balancou ? " sacola-balanca" : ""}`} key={balancou} style={{ "--nivel-carrinho": `${Math.min(quantidade * 20, 100)}%` } as React.CSSProperties}
              aria-label={`Carrinho: ${quantidade} ${quantidade === 1 ? "item" : "itens"}`}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 4h2l2.5 11h10L20 7H6" />
                <circle cx="9" cy="19" r="1.5" />
                <circle cx="17" cy="19" r="1.5" />
              </svg>
              <span key={quantidade} className="carrinho-numero" aria-hidden="true">
                {quantidade}
              </span>
            </Link>
            <button
              className="menu-botao"
              onClick={() => setMenu((v) => !v)}
              aria-expanded={menu}
              aria-controls="menu-principal"
              aria-label={menu ? "Fechar menu" : "Abrir menu"}
            >
              <span aria-hidden="true">☰</span>
            </button>
          </div>
        </div>

        <div className="faixa-loja">
          {statusLoja ? (
            <span className={statusLoja.aberta ? "status-loja aberto" : "status-loja fechado"}>
              <span className="ponto-status" aria-hidden="true" />
              {statusLoja.aberta ? "Aberto" : "Fechado"}
            </span>
          ) : null}
          <span>
            Horário de funcionamento: <strong>{statusLoja ? statusLoja.horarioTexto : horarioTextoLoja}</strong>
          </span>
          <EditarHorarioLoja />
        </div>
        <nav id="menu-principal" className={`menu${menu ? " menu-aberto" : ""}`} aria-label="Navegação principal">
          <Link href="/" aria-current={atual("/")} onClick={() => setMenu(false)}>Início</Link>
          <Link href="/#busca" onClick={() => setMenu(false)}>Pesquisar</Link>
          <Link href="/carrinho" aria-current={atual("/carrinho")} onClick={() => setMenu(false)}>Carrinho</Link>
          <Link href="/conta" aria-current={atual("/conta")} onClick={() => setMenu(false)}>Meus pedidos</Link>
          {admin && (
            <>
              <Link href="/pedidos-da-loja" aria-current={atual("/pedidos-da-loja")} onClick={() => setMenu(false)}>Pedidos da loja</Link>
              <Link href="/cupons-da-loja" aria-current={atual("/cupons-da-loja")} onClick={() => setMenu(false)}>Cupons</Link>
            </>
          )}
          <Link href="/#avaliacoes" onClick={() => setMenu(false)}>Avaliações</Link>
          <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer" onClick={() => setMenu(false)}>
            Chamar no WhatsApp
          </a>
        </nav>
      </header>

    </>
  );
}
