import { LOGO_PNG_BASE64 } from "@/data/imagens";

// Logo servida do base64 versionado em src/data/imagens.ts (o binário
// public/logo.png não vai ao GitHub). Mesmo caminho público: /logo.png.
export function GET() {
  return new Response(Buffer.from(LOGO_PNG_BASE64, "base64"), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
