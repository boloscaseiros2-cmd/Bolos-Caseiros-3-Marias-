import Link from "next/link";
import { loja } from "@/config/loja";
import { HorarioLoja } from "@/components/HorarioLoja";

// Rodapé compacto com os dados da config (src/config/loja.ts).
// Links em três colunas (pedido do Gustavo, 28/12/2026):
// Meus pedidos/Termos, Avaliações/Cookies, Privacidade/Troca.
// Sem link de WhatsApp aqui: já existe o botão flutuante.
// Link vazio na config (instagram/e-mail) simplesmente não aparece.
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
      <nav className="rodape-bloco rodape-links" aria-label="Links do rodapé">
        <div className="rodape-coluna">
          <Link href="/conta">Meus pedidos</Link>
          <Link href="/termos">Termos de uso</Link>
        </div>
        <div className="rodape-coluna">
          <Link href="/avaliacoes">Avaliações</Link>
          <Link href="/cookies">Cookies</Link>
        </div>
        <div className="rodape-coluna">
          <Link href="/privacidade">Privacidade</Link>
          <Link href="/troca-e-reembolso">Troca e reembolso</Link>
        </div>
        {loja.instagram || loja.email ? (
          <div className="rodape-coluna">
            {loja.instagram ? (
              <a href={`https://instagram.com/${loja.instagram}`} target="_blank" rel="noopener noreferrer">
                Instagram
              </a>
            ) : null}
            {loja.email ? <a href={`mailto:${loja.email}`}>{loja.email}</a> : null}
          </div>
        ) : null}
      </nav>
    </footer>
  );
}
