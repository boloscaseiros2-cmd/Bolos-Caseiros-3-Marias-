import type { Metadata } from "next";
import { PaginaLegal } from "@/components/PaginaLegal";
import { loja } from "@/config/loja";

export const metadata: Metadata = {
  title: "Política de privacidade",
  description: `Como a ${loja.nome} usa os dados de quem pede pelo site.`,
};

export default function Privacidade() {
  return (
    <PaginaLegal titulo="Política de privacidade">
      <section className="bloco">
        <h2 className="bloco-titulo">Quais dados coletamos</h2>
        <p>
          Só os dados necessários para atender o pedido: nome, celular com
          DDD, endereço de entrega (quando a entrega é por Uber), itens e
          observações do pedido e, se você enviar, o comprovante do Pix.
          Quem cria conta informa nome, celular e senha; a senha fica
          guardada só como código embaralhado (hash), nunca em texto puro.
          Quem avalia a loja tem nome, nota e comentário exibidos na
          página de avaliações.
        </p>
        <h2 className="bloco-titulo">Para que usamos</h2>
        <p>
          Para registrar e confirmar o pedido, combinar pagamento e
          entrega pelo WhatsApp, guardar seus endereços na sua conta (se
          você tiver uma) e liberar a avaliação depois do pedido
          finalizado. Não vendemos seus dados e não usamos seus dados
          para publicidade de terceiros.
        </p>
        <h2 className="bloco-titulo">Com quem os dados passam</h2>
        <ul>
          <li>
            O site e o banco de dados ficam hospedados em serviços de
            nuvem (Vercel e Supabase), que guardam os dados para a loja
            funcionar.
          </li>
          <li>
            Ao finalizar, abre uma conversa no WhatsApp com a mensagem do
            pedido pronta: é você quem confere e envia, e a conversa
            segue as regras do WhatsApp.
          </li>
          <li>
            Na entrega por Uber, o endereço de entrega é usado para chamar
            a corrida, combinada com a loja pelo WhatsApp.
          </li>
        </ul>
        <h2 className="bloco-titulo">Por quanto tempo</h2>
        <p>
          Guardamos os dados do pedido e da conta pelo tempo necessário
          para atender você, cumprir obrigações legais e resolver
          eventuais problemas com o pedido. Endereços lembrados só neste
          aparelho ficam no seu navegador e você pode apagá-los limpando
          os dados do site no navegador.
        </p>
        <h2 className="bloco-titulo">Seus direitos</h2>
        <p>
          Pela Lei Geral de Proteção de Dados (LGPD), você pode pedir
          para ver, corrigir ou apagar seus dados, e saber com quem eles
          foram compartilhados. É só chamar a loja no WhatsApp pelo
          número abaixo, informando o celular usado no pedido ou na
          conta. A avaliação que você escreveu pode ser editada ou
          excluída por você na página de avaliações, logado na sua conta.
        </p>
        <h2 className="bloco-titulo">Cookies e rastreadores</h2>
        <p>
          Este site não usa rastreadores de publicidade nem ferramentas
          de análise de visitas. Usamos apenas o cookie necessário para
          manter você logado na sua conta e guardamos no seu aparelho o
          carrinho e preferências do próprio site. Detalhes na página de
          cookies.
        </p>
      </section>
    </PaginaLegal>
  );
}
