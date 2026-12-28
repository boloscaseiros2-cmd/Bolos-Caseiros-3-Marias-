import Image from "next/image";

// Foto de produto otimizada pelo Next (WebP/AVIF no tamanho exibido,
// sem trocar o arquivo original em public/fotos). Só passam pelo
// otimizador as fotos do próprio site e as do Supabase Storage público;
// qualquer outra URL cai no <img> comum, para uma URL inesperada nunca
// quebrar a página.
function otimizavel(src: string): boolean {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const u = new URL(src);
    return (
      u.protocol === "https:" &&
      u.hostname.endsWith(".supabase.co") &&
      u.pathname.startsWith("/storage/v1/object/public/")
    );
  } catch {
    return false;
  }
}

export function FotoProduto({
  src,
  alt,
  largura,
  altura,
  sizes,
  prioridade = false,
}: {
  src: string;
  alt: string;
  largura: number;
  altura: number;
  sizes: string;
  prioridade?: boolean;
}) {
  if (!otimizavel(src)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} loading={prioridade ? "eager" : "lazy"} />;
  }
  return (
    <Image
      src={src}
      alt={alt}
      width={largura}
      height={altura}
      sizes={sizes}
      priority={prioridade}
    />
  );
}
