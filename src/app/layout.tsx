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
    <html lang="pt-BR" style={variaveisTema}>
      <body>
        <a className="pular" href="#conteudo">Pular para o conteúdo</a>
        <Abertura />
        <Cabecalho />
        <main id="conteudo" className="conteudo">{children}</main>
        <Rodape />
        <BotaoWhatsApp />
        <Interacoes />
        <ConfirmarHost />
      </body>
    </html>
  );
}
