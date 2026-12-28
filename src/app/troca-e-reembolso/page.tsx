import type { Metadata } from "next";
import { PaginaLegal } from "@/components/PaginaLegal";
import { loja } from "@/config/loja";

export const metadata: Metadata = {
  title: "Troca e reembolso",
  description: `Cancelamento, troca e reembolso na ${loja.nome}.`,
};

export default function TrocaEReembolso() {
  return (
    <PaginaLegal titulo="Troca e reembolso">
      <section className="bloco">
        <h2 className="bloco-titulo">Confira na hora</h2>
        <p>
          Nossos produtos são alimentos perecíveis, feitos para consumo
          próximo. Confira os itens na retirada ou assim que a entrega
          por Uber chegar: se algo vier trocado, faltando ou com problema
          de qualidade, chame a loja no WhatsApp no mesmo dia, de
          preferência com foto do produto, que a gente resolve com você.
        </p>
        <h2 className="bloco-titulo">Cancelamento</h2>
        <p>
          Para cancelar, chame a loja no WhatsApp o quanto antes. Se o
          pedido ainda não entrou em preparo, o cancelamento é feito sem
          custo e, se você já pagou o Pix, o valor é devolvido. Se o
          pedido já estiver em preparo ou a corrida do Uber já tiver sido
          chamada, a loja combina com você a melhor saída, podendo
          descontar o que já foi gasto no preparo ou na corrida.
        </p>
        <h2 className="bloco-titulo">Troca e reembolso</h2>
        <p>
          Produto com defeito, estragado ou diferente do pedido: a loja
          troca o item ou devolve o valor pago por ele, conforme o caso e
          a disponibilidade. Reembolso é feito por Pix para a chave que
          você indicar no WhatsApp, depois que a loja confirmar o
          problema. Guarde o comprovante do pagamento para agilizar.
        </p>
        <h2 className="bloco-titulo">Arrependimento</h2>
        <p>
          Como são alimentos perecíveis e preparados sob encomenda, não
          aceitamos devolução de produto já entregue e em boas condições
          só por arrependimento. Isso não afeta seus direitos quando o
          produto tem defeito ou veio diferente do anunciado: nesses
          casos, fale com a loja pelo WhatsApp abaixo.
        </p>
      </section>
    </PaginaLegal>
  );
}
