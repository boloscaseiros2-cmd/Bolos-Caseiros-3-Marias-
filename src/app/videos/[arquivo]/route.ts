import { VIDEOS_MP4_BASE64 } from "@/data/videos";

// Vídeo da entrada (animação 20, cópia de reserva) servido do base64 versionado em
// src/data/videos.ts (os binários de public/videos não vão ao GitHub).
// Mesmo caminho público: /videos/<arquivo>.mp4. Nome desconhecido = 404.
// Suporta Range (bytes=...) para o <video> tocar/buscar no Chrome/Android.
export function GET(
  req: Request,
  { params }: { params: Promise<{ arquivo: string }> },
) {
  return params.then(({ arquivo }) => {
    const base64 = VIDEOS_MP4_BASE64[arquivo];
    if (!base64) return new Response("Não encontrado", { status: 404 });
    const dados = Buffer.from(base64, "base64");
    const cabecalhos: Record<string, string> = {
      "Content-Type": "video/mp4",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Accept-Ranges": "bytes",
    };
    const faixa = req.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
    if (faixa) {
      const inicio = faixa[1] ? Number(faixa[1]) : 0;
      const fim = faixa[2] ? Math.min(Number(faixa[2]), dados.length - 1) : dados.length - 1;
      if (inicio > fim || inicio >= dados.length) {
        return new Response(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${dados.length}` },
        });
      }
      const trecho = dados.subarray(inicio, fim + 1);
      return new Response(trecho, {
        status: 206,
        headers: {
          ...cabecalhos,
          "Content-Range": `bytes ${inicio}-${fim}/${dados.length}`,
          "Content-Length": String(trecho.length),
        },
      });
    }
    return new Response(dados, {
      headers: { ...cabecalhos, "Content-Length": String(dados.length) },
    });
  });
}
