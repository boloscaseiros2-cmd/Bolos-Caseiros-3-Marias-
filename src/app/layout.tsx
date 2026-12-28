import type { Metadata } from "next";
import "./globais.css";
import "./checkout.css";
import "./redesign.css";
import "./entrada.css";
import { Cabecalho } from "@/components/Cabecalho";
import { Rodape } from "@/components/Rodape";
import { BotaoWhatsApp } from "@/components/WhatsApp";
import { loja } from "@/config/loja";
import { Interacoes } from "@/components/Interacoes";
import { Abertura } from "@/components/Abertura";
import { ConfirmarHost } from "@/components/Confirmar";
import { AvisoCookies } from "@/components/AvisoCookies";

export const metadata: Metadata = {
  icons: { icon: loja.logo, apple: loja.logo },
  title: {
    default: loja.assinatura ? `${loja.nome} — ${loja.assinatura}` : loja.nome,
    template: `%s · ${loja.nome}`,
  },
  description: loja.descricao,
  openGraph: {
    title: loja.assinatura ? `${loja.nome} — ${loja.assinatura}` : loja.nome,
    description: `${loja.descricao} ${loja.slogan}`,
    locale: "pt_BR",
    type: "website",
  },
};

// Cores principais do tema vêm da config e viram variáveis CSS aqui;
// os tons derivados ficam em globais.css/redesign.css.
const variaveisTema = {
  "--tema-principal": loja.cores.principal,
  "--tema-escuro": loja.cores.principalEscura,
  "--destaque": loja.cores.destaque,
  "--fundo-geral": loja.cores.fundo,
  "--superficie": loja.cores.superficie,
  "--texto": loja.cores.texto,
  "--texto-suave": loja.cores.textoSuave,
} as React.CSSProperties;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" style={variaveisTema} suppressHydrationWarning>
      <head>
        {/* 35. Intro desde o primeiro paint: este script roda antes de
            pintar o corpo e marca no <html> quando a intro NÃO deve
            aparecer (já vista na sessão, reduced-motion ou rota fora
            da inicial). Sem a marca, o overlay já nasce visível no
            HTML do servidor — nada de cardápio piscando antes. */}
        <style dangerouslySetInnerHTML={{ __html:
          ".entrada{position:fixed;inset:0;z-index:120;background:#211207}" +
          "html.sem-intro .entrada{display:none}" +
          "html.com-intro{overflow:hidden}" +
          /* 35. Logo do cardápio invisível até a voadora pousar nela. */
          "html.com-intro .hero-logo,html.com-intro .marca-logo{opacity:0;animation:none}"
        }} />
        <script dangerouslySetInnerHTML={{ __html:
          "(function(){try{var h=document.documentElement;" +
          "if(location.pathname!=='/'||matchMedia('(prefers-reduced-motion: reduce)').matches" +
          "||sessionStorage.getItem('intro-carregamento-vista')){h.classList.add('sem-intro')}" +
          "else{h.classList.add('com-intro');" +
          /* Rede de segurança: se algo travar, libera a página e as logos. */
          "setTimeout(function(){if(h.classList.contains('com-intro'))" +
          "{h.classList.remove('com-intro');h.classList.add('sem-intro')}},7600)}" +
          "}catch(e){}})();"
        }} />
        <noscript><style>{".entrada{display:none}"}</style></noscript>
      </head>
      <body>
        <a className="pular" href="#conteudo">Pular para o conteúdo</a>
        <Abertura />
        <Cabecalho />
        <main id="conteudo" className="conteudo">{children}</main>
        <Rodape />
        <BotaoWhatsApp />
        <Interacoes />
        <ConfirmarHost />
        <AvisoCookies />
      </body>
    </html>
  );
}
