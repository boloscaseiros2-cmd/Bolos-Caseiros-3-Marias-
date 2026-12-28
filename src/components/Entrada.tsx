"use client";
import { useRef, useState } from "react";
import { loja } from "@/config/loja";

// Tela de entrada genérica: logo, nome, slogan, imagem da config
// (loja.fotoEntrada; vazia = sem imagem) e botão "Ver cardápio".
// Sem emojis/frutas caindo e sem vídeo: leve, o cardápio já está
// pronto por baixo e o botão nunca espera imagem nenhuma.
// Coreografia só com transform/opacity; com prefers-reduced-motion,
// tudo fica estático (entrada.css) e entra direto ao tocar.
export function Entrada({ aoEntrar }: { aoEntrar: () => void }) {
  const [saindo, setSaindo] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const logoWrap = useRef<HTMLDivElement>(null);
  const produto = useRef<HTMLDivElement>(null);

  // FLIP leve: mede uma vez (antes de animar) onde o elemento está e
  // onde deve pousar no site (logo do hero / atalho do carrinho) e
  // guarda o deslocamento em variáveis CSS. A animação em si é só
  // transform/opacity, sem medir layout durante o movimento.
  function mirar(origem: HTMLElement | null, seletorAlvo: string, prefixo: string) {
    if (!origem || !raiz.current) return;
    const alvo = document.querySelector<HTMLElement>(seletorAlvo);
    if (!alvo) return;
    const o = origem.getBoundingClientRect();
    const a = alvo.getBoundingClientRect();
    if (!o.width || !a.width) return;
    const dx = a.left + a.width / 2 - (o.left + o.width / 2);
    const dy = a.top + a.height / 2 - (o.top + o.height / 2);
    const escala = Math.max(0.08, Math.min(1, a.width / o.width));
    raiz.current.style.setProperty(`--${prefixo}-x`, `${dx.toFixed(1)}px`);
    raiz.current.style.setProperty(`--${prefixo}-y`, `${dy.toFixed(1)}px`);
    raiz.current.style.setProperty(`--${prefixo}-escala`, escala.toFixed(3));
  }

  function entrar() {
    if (saindo) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSaindo(true);
      window.setTimeout(aoEntrar, 0);
      return;
    }
    // Logo voa para o hero e a imagem voa encolhendo para o carrinho.
    mirar(logoWrap.current, ".hero-logo", "logo");
    mirar(produto.current, ".carrinho-atalho", "produto");
    // Abertura (~1s): tudo minimiza aos poucos, suave e gradual,
    // o cardápio já está pronto por baixo, sem revelação ao rolar.
    setSaindo(true);
    window.setTimeout(aoEntrar, 1000);
  }

  return (
    <div ref={raiz} className={`entrada entrada-v1${saindo ? " entrada-saindo" : ""}`} role="dialog" aria-label={`${loja.nome} — entrada`}>
      <div className="entrada-luz" aria-hidden="true" />
      <span className="entrada-orbe entrada-orbe-a" aria-hidden="true" />
      <span className="entrada-orbe entrada-orbe-b" aria-hidden="true" />
      <div className="entrada-fundo" aria-hidden="true" />
      <div className="entrada-conteudo">
        <div ref={logoWrap} className="entrada-logo-wrap">
          <svg className="entrada-anel-svg" viewBox="0 0 100 100" aria-hidden="true">
            <circle className="entrada-anel-trilha" cx="50" cy="50" r="47" />
            <circle className="entrada-anel-linha" cx="50" cy="50" r="47" />
          </svg>
          <img className="entrada-logo" src={loja.logo} alt={`Logo ${loja.nome}`} width={150} height={150} />
          <span className="entrada-brilho" aria-hidden="true" />
        </div>
        <div className="entrada-textos">
          <p className="entrada-nome">{loja.nome}</p>
          <p className="entrada-slogan">{loja.slogan}</p>
        </div>
        {loja.fotoEntrada ? (
          <div ref={produto} className="entrada-produto">
            <img
              className="entrada-foto entrada-foto-reserva"
              src={loja.fotoEntrada}
              alt=""
              width={420}
              height={420}
              decoding="async"
            />
          </div>
        ) : null}
        <button type="button" className="entrada-botao" onClick={entrar} autoFocus>
          Ver cardápio
        </button>
      </div>
    </div>
  );
}
