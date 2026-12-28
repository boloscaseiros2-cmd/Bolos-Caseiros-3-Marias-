export function EstadoVazio({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <div className="estado" role="status">
      <h2 className="estado-titulo">{titulo}</h2>
      <p className="estado-texto">{texto}</p>
    </div>
  );
}

export function EstadoErro({ texto }: { texto: string }) {
  return (
    <div className="estado estado-erro" role="alert">
      <h2 className="estado-titulo">Algo deu errado</h2>
      <p className="estado-texto">{texto}</p>
    </div>
  );
}
