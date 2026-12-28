import Link from "next/link";

// 404 amigável do produto: inexistente ou de categoria removida/desativada.
export default function ProdutoNaoEncontrado() {
  return (
    <div className="estado" role="status">
      <h2 className="estado-titulo">Produto não encontrado</h2>
      <p className="estado-texto">
        Esse produto não está mais disponível no cardápio. Confira as outras
        opções da loja.
      </p>
      <Link href="/" className="botao botao-principal">Voltar ao cardápio</Link>
    </div>
  );
}
