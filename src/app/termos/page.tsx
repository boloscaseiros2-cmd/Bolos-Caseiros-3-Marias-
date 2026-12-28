import type { Metadata } from "next";
import Link from "next/link";
import { PaginaLegal } from "@/components/PaginaLegal";
import { horarioTextoLoja, loja } from "@/config/loja";

export const metadata: Metadata = {
  title: "Termos de uso",
  description: `Como funciona pedir na ${loja.nome} pelo site.`,
};

export default function Termos() {
  const minimo = loja.pedidoMinimoEntrega.toLocaleString("pt-BR", {
    style: "currency", currency: "BRL",
  });
  return (
    <PaginaLegal titulo="Termos de uso">
      <section className="bloco">
        <h2 className="bloco-titulo">Como o pedido funciona</h2>
        <p>
          Você monta o pedido no cardápio e finaliza pelo site: o pedido
          fica registrado e abre uma conversa no WhatsApp da loja com a
          mensagem pronta para você conferir e enviar. O pedido só vale
          depois que a loja confirmar pelo WhatsApp. Preços, fotos e
          disponibilidade podem mudar e são confirmados pela loja na
          conversa.
        </p>
        <h2 className="bloco-titulo">Horário e pedido mínimo</h2>
        <p>
          Funcionamento: {horarioTextoLoja}. Fora do horário, você pode
          montar o carrinho, mas a finalização só é liberada quando a
          loja estiver aberta. O pedido mínimo é de {minimo} em produtos
          (depois do cupom, se houver), para retirada e para entrega.
        </p>
        <h2 className="bloco-titulo">Pagamento</h2>
        <p>
          O pagamento é só por Pix.
          {loja.pix.chave
            ? ` A chave Pix é exibida na finalização do pedido, em nome de ${loja.pix.recebedor || loja.nome}: confira o recebedor no aplicativo do seu banco antes de pagar.`
            : " As orientações e a chave Pix são enviadas pela loja na confirmação do pedido pelo WhatsApp: confira o recebedor no aplicativo do seu banco antes de pagar."}{" "}
          Se enviar o comprovante pelo site, ele vai junto do pedido para
          a loja conferir.
        </p>
        <h2 className="bloco-titulo">Retirada e entrega</h2>
        <p>
          Retirada no balcão: {loja.endereco}. Entrega por Uber: o valor
          da corrida não entra no total do site e é combinado pelo
          WhatsApp antes do envio; confira o endereço informado, pois a
          corrida é chamada para o endereço que você passou.
        </p>
        <h2 className="bloco-titulo">Cupons</h2>
        <p>
          Cupom vale nas condições dele (valor mínimo do pedido, limite
          de usos e limite por cliente, quando houver) e é conferido no
          servidor ao finalizar. Cupom vencido, esgotado ou já usado o
          máximo permitido neste número não aplica desconto.
        </p>
        <h2 className="bloco-titulo">Conta no site</h2>
        <p>
          A conta é opcional e serve para acompanhar pedidos, guardar
          endereços e avaliar depois do pedido finalizado. Você é
          responsável por manter sua senha em segredo e por informar
          nome e celular corretos.
        </p>
        <h2 className="bloco-titulo">Cancelamento, troca e reembolso</h2>
        <p>
          Veja a página de{" "}
          <Link href="/troca-e-reembolso">troca e reembolso</Link>. Em
          resumo: para cancelar, chame a loja no WhatsApp o quanto antes;
          se o pedido já estiver em preparo, a loja combina com você a
          melhor saída.
        </p>
      </section>
    </PaginaLegal>
  );
}
