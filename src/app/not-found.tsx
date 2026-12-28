import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <div className="estado" role="status">
      <h2 className="estado-titulo">Página não encontrada</h2>
      <p className="estado-texto">O endereço acessado não corresponde a nenhuma página deste site.</p>
      <Link href="/" className="botao botao-principal">Voltar ao cardápio</Link>
    </div>
  );
}
