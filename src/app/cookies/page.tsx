import type { Metadata } from "next";
import { PaginaLegal } from "@/components/PaginaLegal";
import { loja } from "@/config/loja";

export const metadata: Metadata = {
  title: "Política de cookies",
  description: `Quais cookies e dados locais o site da ${loja.nome} usa.`,
};

export default function Cookies() {
  return (
    <PaginaLegal titulo="Política de cookies">
      <section className="bloco">
        <h2 className="bloco-titulo">Sem rastreadores</h2>
        <p>
          Este site não usa cookies de publicidade, não usa ferramentas
          de análise de visitas e não acompanha você em outros sites.
          Por isso não há nada para aceitar ou recusar além do
          necessário para o site funcionar.
        </p>
        <h2 className="bloco-titulo">O que fica no seu aparelho</h2>
        <ul>
          <li>
            <strong>Cookie de conta:</strong> mantém você logado depois de
            entrar com celular e senha. Sem ele, seria preciso entrar de
            novo a cada página. Ele some ao sair da conta ou ao vencer.
          </li>
          <li>
            <strong>Carrinho e último pedido:</strong> guardados no
            navegador para o carrinho não sumir ao trocar de página.
          </li>
          <li>
            <strong>Endereço lembrado neste aparelho:</strong> se você
            salvar um endereço sem conta, ele fica só neste navegador,
            ligado ao seu número, e aparece mascarado. Nada disso é
            buscado no servidor só pelo número digitado.
          </li>
          <li>
            <strong>Preferências do site:</strong> por exemplo, se a
            animação de abertura já foi vista nesta visita e a sua
            resposta ao aviso de cookies, para ele não aparecer toda
            hora.
          </li>
        </ul>
        <h2 className="bloco-titulo">Como apagar</h2>
        <p>
          Você pode apagar tudo isso a qualquer momento limpando os dados
          do site nas configurações do navegador. Ao apagar, o carrinho e
          o endereço lembrado somem deste aparelho e você sai da conta
          neste navegador; seus pedidos já feitos continuam registrados
          na loja.
        </p>
      </section>
    </PaginaLegal>
  );
}
