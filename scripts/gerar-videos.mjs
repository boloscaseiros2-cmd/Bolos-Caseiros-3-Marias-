// Gera src/data/videos.ts embutindo os vídeos de entrada como base64 (texto).
//
// Por quê: o conector do GitHub só sobe arquivos de texto; os binários
// public/videos/*.mp4 não vão para o repositório e um deploy via Git
// quebraria a animação de entrada. Com o base64 versionado, a rota
// src/app/videos/[arquivo]/route.ts serve o mesmo caminho público
// (/videos/animacao-entrada.mp4), cópia de reserva da animação 20: a
// fonte principal é /fotos/animacao-entrada.mp4, que o dono sobe pelo
// GitHub em public/fotos/; se ela faltar, a entrada usa esta cópia.
//
// Uso: node scripts/gerar-videos.mjs
// Lê public/videos/*.mp4 como estão (já leves, sem áudio, faststart) e
// embute sem recomprimir.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const dirVideos = join(raiz, "public", "videos");
const destino = join(raiz, "src", "data", "videos.ts");

const arquivos = readdirSync(dirVideos)
  .filter((nome) => nome.endsWith(".mp4"))
  .sort();

if (!arquivos.length) {
  console.error(`Nenhum .mp4 em ${dirVideos}`);
  process.exit(1);
}

const entradas = arquivos.map((nome) => {
  const dados = readFileSync(join(dirVideos, nome));
  console.log(`${nome}: ${(dados.length / 1024).toFixed(0)} KB`);
  return `  ${JSON.stringify(nome)}: ${JSON.stringify(dados.toString("base64"))},`;
});

const conteudo = `// GERADO por scripts/gerar-videos.mjs — não editar à mão.
// Vídeo da animação de entrada (20) embutido como base64 para
// sobreviverem a deploy via Git (só texto). Servidos pela rota
// src/app/videos/[arquivo]/route.ts em /videos/<arquivo>.mp4.
// Para trocar um vídeo: substitua o arquivo em public/videos/ e rode
// \`node scripts/gerar-videos.mjs\`.
export const VIDEOS_MP4_BASE64: Record<string, string> = {
${entradas.join("\n")}
};
`;

writeFileSync(destino, conteudo);
console.log(`OK: ${destino} (${(conteudo.length / 1024).toFixed(0)} KB de texto)`);
