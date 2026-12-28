import Link from "next/link";
import { linkWhatsApp } from "@/lib/site";
import { loja } from "@/config/loja";

// Sem e-mail e sem SMS não há como recuperar a senha sozinho com
// segurança — então nada de código nem formulário aqui: a orientação
// é falar com a loja no WhatsApp. E a conta é opcional: dá para
// pedir normalmente sem entrar.
export default function Recuperar() {
  return (
    <>
      <h1 className="titulo-pagina">Esqueci minha senha</h1>
      <div className="estado" role="status">
        <p className="estado-texto">
          Como o cadastro é só com telefone e senha, a recuperação é
          feita com a própria loja: chame a {loja.nome} no WhatsApp pelo
          número cadastrado e a gente te ajuda a voltar para a sua conta.
        </p>
        <p className="estado-texto">
          E não se preocupe: a conta é opcional. Você pode montar seu
          pedido e finalizar pelo WhatsApp sem entrar.
        </p>
        <div className="acoes-carrinho">
          <a
            href={linkWhatsApp("Olá! Esqueci a senha da minha conta no site e preciso de ajuda para entrar de novo.")}
            target="_blank" rel="noopener noreferrer"
            className="botao botao-principal"
          >
            Falar com a loja no WhatsApp
          </a>
          <Link href="/login" className="botao botao-secundario">Voltar para entrar</Link>
          <Link href="/" className="botao botao-limpar">Ver o cardápio</Link>
        </div>
      </div>
    </>
  );
}
