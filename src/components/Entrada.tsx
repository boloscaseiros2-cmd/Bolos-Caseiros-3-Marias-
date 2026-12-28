"use client";
import { useEffect, useRef, useState } from "react";
import { loja } from "@/config/loja";

// Animação 19 — entrada com vídeo do bolo (removível, ver docs/ANIMACOES.md).
// Ao carregar: logo real + vídeo do bolo de brigadeiro montando
// (/videos/entrada-montagem.mp4) e botão "Ver cardápio" visível desde o
// início — o cardápio já está carregado por baixo, nada espera o vídeo.
// Ao tocar (botão ou qualquer lugar): toca o vídeo da tampa fechando
// (/videos/entrada-tampa.mp4, ~2,5 s a 1,25x) e depois a logo diminui e
// voa até a logo do cabeçalho/hero e o bolo diminui e voa até o atalho
// do carrinho (FLIP com as posições reais). Tocar de novo pula direto
// para o voo. prefers-reduced-motion ou vídeo que falhou: sem vídeo,
// logo + foto de reserva + botão, entrada direta, sem mensagem técnica.
const VIDEO_MONTAGEM = "/videos/entrada-montagem.mp4";
const VIDEO_TAMPA = "/videos/entrada-tampa.mp4";

type Fase = "montagem" | "tampa" | "saindo";

export function Entrada({ aoEntrar }: { aoEntrar: () => void }) {
  const [fase, setFase] = useState<Fase>("montagem");
  const [videoOk, setVideoOk] = useState(true);
  const [semVideo, setSemVideo] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const logoWrap = useRef<HTMLDivElement>(null);
  const produto = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const timers = useRef<number[]>([]);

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

  // Voo final (~1 s): logo para o cabeçalho, bolo para o carrinho,
  // fundo recua e o cardápio já pronto aparece por baixo.
  function voar() {
    if (fase === "saindo") return;
    timers.current.forEach((t) => window.clearTimeout(t));
    mirar(logoWrap.current, ".hero-logo", "logo");
    mirar(produto.current, ".carrinho-atalho", "produto");
    setFase("saindo");
    timers.current.push(window.setTimeout(aoEntrar, 1000));
  }

  function entrar() {
    if (fase === "saindo") return;
    // Toque durante a tampa (ou sem vídeo/reduzir movimento): pula.
    if (fase === "tampa" || semVideo || !videoOk) {
      if (semVideo) {
        setFase("saindo");
        timers.current.push(window.setTimeout(aoEntrar, 0));
        return;
      }
      voar();
      return;
    }
    // Tampa fecha o bolo e minimiza; ~2,5 s a 1,25x, fluido sem
    // parecer acelerado, e então o voo para cabeçalho/carrinho.
    setFase("tampa");
    const v = video.current;
    if (v) {
      v.src = VIDEO_TAMPA;
      v.playbackRate = 1.25;
      v.play().catch(() => voar());
    }
    timers.current.push(window.setTimeout(voar, 2500));
  }

  const saindo = fase === "saindo";
  return (
    <div
      ref={raiz}
      className={`entrada entrada-v1${saindo ? " entrada-saindo" : ""}`}
      role="dialog"
      aria-label={`${loja.nome} — entrada`}
      onClick={entrar}
    >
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
        <div ref={produto} className="entrada-produto">
          {/* Reserva atrás do vídeo: se o vídeo falhar, fica a foto. */}
          {loja.fotoEntrada ? (
            <img
              className="entrada-foto entrada-foto-reserva"
              src={loja.fotoEntrada}
              alt=""
              width={420}
              height={420}
              decoding="async"
            />
          ) : null}
          {!semVideo && videoOk ? (
            <video
              ref={video}
              className="entrada-video"
              src={VIDEO_MONTAGEM}
              poster={loja.fotoEntrada || undefined}
              autoPlay
              muted
              playsInline
              preload="auto"
              aria-hidden="true"
              tabIndex={-1}
              onError={() => {
                setVideoOk(false);
                if (fase === "tampa") voar();
              }}
            />
          ) : null}
          {/* Pré-carrega a tampa enquanto a montagem toca, para o
              toque responder sem espera. */}
          {!semVideo && fase === "montagem" ? (
            <video
              className="entrada-video-preload"
              src={VIDEO_TAMPA}
              muted
              playsInline
              preload="auto"
              aria-hidden="true"
              tabIndex={-1}
            />
          ) : null}
        </div>
        <button type="button" className="entrada-botao" onClick={entrar} autoFocus>
          Ver cardápio
        </button>
      </div>
    </div>
  );
}
