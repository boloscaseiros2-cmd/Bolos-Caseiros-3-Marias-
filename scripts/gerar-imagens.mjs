// Gera src/data/imagens.ts embutindo logo + fotos como base64 (texto).
//
// Por quê: o conector do GitHub só sobe arquivos de texto; os binários
// public/logo.png e public/fotos/*.jpg não vão para o repositório e um
// deploy via Git quebraria as imagens. Com o base64 versionado, as rotas
// src/app/logo.png/route.ts e src/app/fotos/[arquivo]/route.ts servem os
// mesmos caminhos públicos (/logo.png, /fotos/<arquivo>.jpg).
//
// Uso: node scripts/gerar-imagens.mjs
// Lê public/logo.png e public/fotos/*.jpg, recomprime (fotos: máx. 1000px
// no maior lado, JPEG qualidade 78; logo: 384px, PNG com transparência)
// usando python3 + Pillow quando disponíveis. Sem Pillow, embute os
// arquivos originais sem recomprimir (avisa no terminal).
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const dirFotos = join(raiz, "public", "fotos");
const caminhoLogo = join(raiz, "public", "logo.png");
const destino = join(raiz, "src", "data", "imagens.ts");

// Recomprime via Pillow e devolve Buffer; null se Pillow indisponível.
function recomprimir(caminho, tipo) {
  const codigo = `
import io, sys
from PIL import Image
img = Image.open(sys.argv[1])
if sys.argv[2] == "logo":
    img = img.convert("RGBA")
    img.thumbnail((384, 384), Image.LANCZOS)
    buf = io.BytesIO(); img.save(buf, "PNG", optimize=True)
else:
    img = img.convert("RGB")
    img.thumbnail((1000, 1000), Image.LANCZOS)
    buf = io.BytesIO(); img.save(buf, "JPEG", quality=78, optimize=True, progressive=True)
sys.stdout.buffer.write(buf.getvalue())
`;
  try {
    return execFileSync("python3", ["-c", codigo, caminho, tipo], {
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch {
    return null;
  }
}

function embutir(caminho, tipo) {
  const original = readFileSync(caminho);
  const comprimido = recomprimir(caminho, tipo);
  if (!comprimido) {
    console.warn(`aviso: Pillow indisponível, embutindo original ${caminho}`);
    return { base64: original.toString("base64"), bytes: original.length };
  }
  // Nunca embutir versão maior que a original.
  const escolhido = comprimido.length < original.length ? comprimido : original;
  return { base64: escolhido.toString("base64"), bytes: escolhido.length };
}

const logo = embutir(caminhoLogo, "logo");
const nomes = readdirSync(dirFotos)
  .filter((n) => n.toLowerCase().endsWith(".jpg"))
  .sort();
if (nomes.length === 0) throw new Error(`nenhuma foto .jpg em ${dirFotos}`);

const fotos = nomes.map((nome) => ({ nome, ...embutir(join(dirFotos, nome), "foto") }));
const totalBytes = logo.bytes + fotos.reduce((s, f) => s + f.bytes, 0);

const linhas = [
  "// GERADO por scripts/gerar-imagens.mjs — não edite à mão.",
  "// Logo e fotos embutidas em base64 (texto) para irem ao GitHub, já que",
  "// o conector só sobe texto e os binários de public/ não são versionados.",
  "// Servidas por src/app/logo.png/route.ts e src/app/fotos/[arquivo]/route.ts",
  "// nos mesmos caminhos públicos. Para trocar uma imagem: substitua o",
  "// arquivo em public/ e rode `node scripts/gerar-imagens.mjs`.",
  "",
  `export const LOGO_PNG_BASE64 =`,
  `  "${logo.base64}";`,
  "",
  "/** nome do arquivo (ex.: \"01-bolos-de-pote-200g.jpg\") -> JPEG em base64 */",
  "export const FOTOS_JPG_BASE64: Record<string, string> = {",
  ...fotos.map((f) => `  ${JSON.stringify(f.nome)}: "${f.base64}",`),
  "};",
  "",
];
writeFileSync(destino, linhas.join("\n"));
console.log(
  `imagens.ts: logo ${(logo.bytes / 1024).toFixed(0)}KB + ${fotos.length} fotos ` +
    `${((totalBytes - logo.bytes) / 1024).toFixed(0)}KB = ${(totalBytes / 1024).toFixed(0)}KB de imagem`,
);
