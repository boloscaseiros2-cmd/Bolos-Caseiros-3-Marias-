"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { buscarConta } from "@/lib/conta";

// Tutorial da loja (só login especial): explica em linguagem simples
// como alterar tudo no site. Sem termos técnicos de bastidores.
const SECOES: { titulo: string; passos: string[] }[] = [
  {
    titulo: "Como entrar para editar",
    passos: [
      "Toque nos três tracinhos no canto superior e entre em Meus pedidos.",
      "Entre com o número e a senha da loja. Entrando com esse número, os botões de edição aparecem sozinhos no cardápio.",
      "Cliente comum nunca vê esses botões. Se você sair da conta, eles somem.",
    ],
  },
  {
    titulo: "Abrir, fechar e mudar o horário",
    passos: [
      "Na página inicial, toque em Editar, ao lado do horário da loja.",
      "Ali você muda os dias e os horários de funcionamento.",
      "Também dá para abrir ou fechar a loja na hora, fora do horário, e deixar um recado para os clientes.",
      "Com a loja fechada, o cliente ainda vê o cardápio e monta o carrinho; só não consegue finalizar o pedido.",
    ],
  },
  {
    titulo: "Editar um produto",
    passos: [
      "No cardápio, toque no botão de editar do produto que você quer mudar.",
      "Você pode trocar nome, preço, foto, descrição e categoria.",
      "Salvou, já vale para todo mundo na hora. Não precisa fazer mais nada.",
    ],
  },
  {
    titulo: "Adicionar um produto novo",
    passos: [
      "Na página inicial, com a conta da loja logada, toque em Adicionar produto.",
      "Preencha nome, preço, categoria e foto. A descrição é opcional, mas ajuda a vender.",
      "Se o produto tiver tamanhos ou complementos, monte ali mesmo, como explicado abaixo.",
    ],
  },
  {
    titulo: "Tamanhos P, G e outros",
    passos: [
      "Na folha do produto, toque em “+ Tamanhos P e G”.",
      "Preencha o preço do Pequeno (P) e do Grande (G). O cliente é obrigado a escolher um tamanho para pedir.",
      "Quer mais tamanhos? Toque em adicionar opção e crie, por exemplo, um tamanho família, com o preço dele.",
      "Para tirar um tamanho, exclua aquela opção. Para tirar todos, exclua o grupo inteiro.",
    ],
  },
  {
    titulo: "Complementos",
    passos: [
      "Na folha do produto, toque em “+ Complementos”.",
      "Escreva o nome de cada complemento e o preço dele. Preço vazio significa sem custo extra.",
      "Você pode deixar o complemento opcional ou marcar como obrigatório, quando o cliente precisa escolher.",
    ],
  },
  {
    titulo: "Pausar ou tirar um produto do cardápio",
    passos: [
      "Na folha do produto, pause o item. Ele some do cardápio do cliente na hora.",
      "Pausar não apaga nada: pedidos antigos continuam guardados e você pode reativar quando quiser.",
      "Acabou um bolo hoje? Pause. Voltou amanhã? Reative no mesmo lugar.",
    ],
  },
  {
    titulo: "Pedidos da loja",
    passos: [
      "No menu dos três tracinhos, toque em Pedidos da loja.",
      "Ali chegam os pedidos feitos no site, com itens, total e forma de recebimento.",
      "Você muda a situação de cada pedido conforme ele anda: confirmar, preparar, entregar e finalizar.",
      "O cliente acompanha a situação em Meus pedidos. Quando você finaliza, ele pode deixar uma avaliação.",
      "O pedido também chega no WhatsApp da loja, do jeito que o cliente enviou.",
    ],
  },
  {
    titulo: "Cupons de desconto",
    passos: [
      "No menu, toque em Cupons para criar um código de desconto.",
      "Você escolhe o código, o valor ou a porcentagem, o pedido mínimo e quantas vezes ele pode ser usado.",
      "Dá para pausar um cupom a qualquer momento, sem apagar.",
    ],
  },
  {
    titulo: "Usuários e senha esquecida",
    passos: [
      "No menu, toque em Usuários. Primeiro aparece só a lista de nomes de quem tem conta.",
      "Tocando num nome, você vê o número da pessoa, os últimos pedidos e as avaliações dela.",
      "A senha atual da pessoa não aparece, porque fica guardada de forma segura.",
      "Se alguém esquecer a senha, defina uma senha nova ali e passe para a pessoa pelo WhatsApp. Ela entra com o número dela e essa senha.",
    ],
  },
  {
    titulo: "Como o cliente pede",
    passos: [
      "O cliente escolhe os produtos, monta o carrinho e finaliza pelo WhatsApp.",
      "Ele escolhe retirar no balcão ou receber por Uber. No Uber, é o próprio cliente que chama o carro para retirar na loja.",
      "O pagamento é por Pix, combinado na conversa do WhatsApp depois que você confirmar o pedido.",
      "Ao finalizar, o carrinho do cliente esvazia e o pedido fica guardado em Meus pedidos como concluído, aguardando a sua confirmação.",
    ],
  },
  {
    titulo: "Dicas rápidas",
    passos: [
      "Foto bonita e preço certo vendem mais que qualquer texto.",
      "Confira o preço dos tamanhos antes de salvar: é ele que o cliente paga.",
      "Mudou algo e não viu diferença? Feche e abra a página de novo.",
      "Não compartilhe a senha da loja com quem não deve editar o site.",
    ],
  },
];

export default function Tutorial() {
  const [admin, setAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    void buscarConta().then((c) => setAdmin(c?.admin === true));
  }, []);
  if (admin === null) return <p className="carregando" role="status">Carregando…</p>;
  if (!admin) {
    return (
      <div className="estado" role="status">
        <h1 className="estado-titulo">Tutorial da loja</h1>
        <p className="estado-texto">Entre com a conta da loja para ver o tutorial.</p>
        <Link href="/conta" className="botao botao-principal">Entrar</Link>
      </div>
    );
  }
  return (
    <>
      <h1 className="titulo-pagina">Tutorial da loja</h1>
      <p className="ajuda">
        Como mexer no site e fazer cada alteração, passo a passo e sem
        complicação. Toque num assunto para abrir.
      </p>
      {SECOES.map((s, i) => (
        <details key={s.titulo} className="bloco" open={i === 0}>
          <summary><strong>{s.titulo}</strong></summary>
          <ol>
            {s.passos.map((p) => <li key={p}>{p}</li>)}
          </ol>
        </details>
      ))}
    </>
  );
}
