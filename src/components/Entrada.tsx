"use client";
import { useEffect, useRef, useState } from "react";
import { loja } from "@/config/loja";

// Animação 20 — entrada com o bolo de pote (removível, ver
// docs/ANIMACOES.md; substitui a 19, montagem→tampa, aposentada).
// Ao carregar: bolo de pote com a logo em cima, um pouco de longe
// e completo no quadro; câmera aproxima, sobe e os pedaços somem
// um, dois, três, até sumir o bolo todo. Botão
// "Ver cardápio" visível desde o início — o cardápio já está carregado
// por baixo, nada espera o vídeo.
// Fonte do vídeo: primeiro /fotos/animacao-entrada.mp4 (arquivo que o
// dono sobe pelo GitHub em public/fotos/); se der erro/404, cai
// automaticamente para a cópia embutida /videos/animacao-entrada.mp4;
// se as duas falharem, fica foto de reserva + botão, sem tela
// travada nem mensagem técnica.
// Fim da animação (vídeo termina, clique no botão ou toque na tela):
// o bolo de pote minimiza devagar e voa para o atalho do carrinho
// (FLIP com posição real).
// O motivo ("fim" natural ou "clique") vai para quem chamou decidir o
// destino (cardápio ou cadastro uma única vez — ver Abertura.tsx).
// prefers-reduced-motion: sem vídeo, entrada direta pelo botão.
const FONTES_VIDEO = ["/fotos/animacao-entrada.mp4", "/videos/animacao-entrada.mp4"];

export type MotivoEntrada = "fim" | "clique";

export function Entrada({ aoEntrar }: { aoEntrar: (motivo: MotivoEntrada) => void }) {
  const [saindo, setSaindo] = useState(false);
  const [fonte, setFonte] = useState(0);
  const [videoOk, setVideoOk] = useState(true);
  const [semVideo, setSemVideo] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const produto = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);
  const saiu = useRef(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setSemVideo(true);
    }
    const pendentes = timers.current;
    return () => pendentes.forEach((t) => window.clearTimeout(t));
  }, []);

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

  // Voo final (~1,4 s, devagar e fluido): bolo minimizando para o
  // carrinho, fundo recua e o
  // cardápio já pronto aparece por baixo.
  function voar(motivo: MotivoEntrada) {
    if (saiu.current) return;
    saiu.current = true;
    if (semVideo) {
      aoEntrar(motivo);
      return;
    }
    mirar(produto.current, ".carrinho-atalho", "produto");
    setSaindo(true);
    timers.current.push(window.setTimeout(() => aoEntrar(motivo), 1400));
  }

  function aoFalharVideo() {
    // /fotos/animacao-entrada.mp4 ainda não subiu (404): usa a cópia
    // embutida. Se ela também falhar, fica a foto de reserva.
    if (fonte < FONTES_VIDEO.length - 1) {
      setFonte(fonte + 1);
    } else {
      setVideoOk(false);
    }
  }

  return (
    <div
      ref={raiz}
      className={`entrada entrada-v1${saindo ? " entrada-saindo" : ""}`}
      role="dialog"
      aria-label={`${loja.nome} — entrada`}
      onClick={() => voar("clique")}
    >
      <div className="entrada-luz" aria-hidden="true" />
      <span className="entrada-orbe entrada-orbe-a" aria-hidden="true" />
      <span className="entrada-orbe entrada-orbe-b" aria-hidden="true" />
      <div className="entrada-fundo" aria-hidden="true" />
      <div className="entrada-conteudo">
        <div ref={produto} className="entrada-produto">
          {/* Reserva atrás do vídeo: se o vídeo falhar, fica a foto. */}
          {loja.fotoEntrada ? (
            <img
              className="entrada-foto entrada-foto-reserva"
              src={loja.fotoEntrada}
              alt=""
              width={420}
              height={560}
              decoding="async"
            />
          ) : null}
          {!semVideo && videoOk ? (
            <video
              key={FONTES_VIDEO[fonte]}
              className="entrada-video"
              src={FONTES_VIDEO[fonte]}
              poster={loja.fotoEntrada || undefined}
              autoPlay
              muted
              playsInline
              preload="auto"
              aria-hidden="true"
              tabIndex={-1}
              onEnded={() => voar("fim")}
              onError={aoFalharVideo}
            />
          ) : null}
        </div>
        <button
          type="button"
          className="entrada-botao"
          onClick={(e) => {
            e.stopPropagation();
            voar("clique");
          }}
          autoFocus
        >
          Ver cardápio
        </button>
      </div>
    </div>
  );
}
