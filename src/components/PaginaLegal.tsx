import Link from "next/link";
import { horarioTextoLoja, loja } from "@/config/loja";
import { linkWhatsApp } from "@/lib/site";

// Moldura das páginas legais (privacidade, termos, cookies, troca e
// reembolso): texto honesto, só com os dados reais da config da loja
// (nome, endereço, WhatsApp, horário). Sem CNPJ/e-mail/Instagram
// inventados: o que a loja ainda não forneceu simplesmente não entra.
export function PaginaLegal({
  titulo, children,
}: {
  titulo: string; children: React.ReactNode;
}) {
  return (
    <article className="legal">
      <h1 className="titulo-pagina">{titulo}</h1>
      {children}
      <section className="bloco" aria-labelledby="legal-contato">
        <h2 id="legal-contato" className="bloco-titulo">Falar com a loja</h2>
        <p>
          {loja.nome} — {loja.endereco}. Funcionamento: {horarioTextoLoja}.
        </p>
        <p>
          WhatsApp:{" "}
          <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer">
            {loja.whatsappExibicao}
          </a>
          {loja.email ? <> · E-mail: <a href={`mailto:${loja.email}`}>{loja.email}</a></> : null}
        </p>
        <nav className="legal-links" aria-label="Páginas legais">
          <Link href="/privacidade">Privacidade</Link>
          <Link href="/termos">Termos de uso</Link>
          <Link href="/cookies">Cookies</Link>
          <Link href="/troca-e-reembolso">Troca e reembolso</Link>
        </nav>
      </section>
    </article>
  );
}
