import Link from "next/link";
import { loja } from "@/config/loja";
import { linkWhatsApp } from "@/lib/site";
import { HorarioLoja } from "@/components/HorarioLoja";

// Rodapé com os dados da config (src/config/loja.ts). Link vazio na
// config (instagram/e-mail) simplesmente não aparece.
export function Rodape() {
  return (
    <footer className="rodape">
      <div className="rodape-bloco">
        <h2 className="rodape-titulo">{loja.nome}</h2>
        <p className="rodape-texto">{loja.slogan}</p>
      </div>
      <address className="rodape-bloco rodape-endereco">
        <p>{loja.endereco}</p>
        <p>Funcionamento: <HorarioLoja /></p>
        <p>WhatsApp: {loja.whatsappExibicao}</p>
      </address>
      <nav className="rodape-bloco" aria-label="Links do rodapé">
        <Link href="/conta">Meus pedidos</Link>
        <Link href="/avaliacoes">Avaliações</Link>
        <Link href="/privacidade">Privacidade</Link>
        <Link href="/termos">Termos de uso</Link>
        <Link href="/cookies">Cookies</Link>
        <Link href="/troca-e-reembolso">Troca e reembolso</Link>
        <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        {loja.instagram ? (
          <a href={`https://instagram.com/${loja.instagram}`} target="_blank" rel="noopener noreferrer">
            Instagram
          </a>
        ) : null}
        {loja.email ? <a href={`mailto:${loja.email}`}>{loja.email}</a> : null}
      </nav>
      <p className="rodape-nota">
        Preços, disponibilidade e fotos sujeitos a confirmação pelo estabelecimento.
      </p>
    </footer>
  );
}
