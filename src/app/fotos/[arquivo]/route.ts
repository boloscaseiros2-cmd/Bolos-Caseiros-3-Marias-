import { FOTOS_JPG_BASE64 } from "@/data/imagens";

// Foto do produto servida do base64 versionado em src/data/imagens.ts
// (os binários de public/fotos não vão ao GitHub). Mesmo caminho público
// de antes: /fotos/<arquivo>.jpg. Nome desconhecido = 404, sem listagem.
export function GET(
  _req: Request,
  { params }: { params: Promise<{ arquivo: string }> },
) {
  return params.then(({ arquivo }) => {
    const base64 = FOTOS_JPG_BASE64[arquivo];
    if (!base64) return new Response("Não encontrado", { status: 404 });
    return new Response(Buffer.from(base64, "base64"), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  });
}
