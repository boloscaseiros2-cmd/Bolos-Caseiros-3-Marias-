// Remoção de metadados (EXIF/GPS, XMP, comentários, textos) de imagem
// enviada ao servidor — comprovante do Pix anexado ao pedido.
// Sem biblioteca nova: só corta os segmentos/chunks de metadados e copia
// os dados da imagem byte a byte (sem recomprimir, sem mudar qualidade,
// dimensões nem cores). Perfis de cor (ICC) são mantidos.
//
// Devolve null se a estrutura não puder ser conferida: quem chama recusa
// o arquivo em vez de gravar metadados sem saber. PDF não passa por aqui.

function juntar(partes: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const total = partes.reduce((s, p) => s + p.length, 0);
  const saida = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) {
    saida.set(p, pos);
    pos += p.length;
  }
  return saida;
}

// JPEG: segmentos APP1 (EXIF/XMP), APP12, APP13 (Photoshop) e COM saem.
// APP0 (JFIF), APP2 (ICC), APP14 (Adobe, necessário p/ CMYK) e o resto
// ficam. Depois do SOS (início dos dados da imagem) copia tudo como está.
function limparJpeg(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const partes: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;
  while (i < bytes.length) {
    // Marcador: 0xFF + byte != 0x00/0xFF (preenchimento 0xFF é pulado).
    if (bytes[i] !== 0xff) return null;
    let j = i + 1;
    while (j < bytes.length && bytes[j] === 0xff) j++;
    if (j >= bytes.length) return null;
    const marcador = bytes[j];
    if (marcador === 0x00 || marcador === 0xd8) return null;
    if (marcador === 0xd9) {
      // EOI sem SOS: arquivo sem imagem, não é comprovante/foto válido.
      return null;
    }
    // Marcadores sem tamanho: RSTn (D0–D7) e TEM (01).
    if ((marcador >= 0xd0 && marcador <= 0xd7) || marcador === 0x01) {
      partes.push(bytes.subarray(i, j + 1));
      i = j + 1;
      continue;
    }
    if (j + 3 > bytes.length) return null;
    const tamanho = (bytes[j + 1] << 8) | bytes[j + 2]; // inclui os 2 bytes do tamanho
    if (tamanho < 2 || j + 1 + tamanho > bytes.length) return null;
    const fim = j + 1 + tamanho;
    if (marcador === 0xda) {
      // SOS: daqui até o fim são os dados comprimidos (+ EOI).
      partes.push(bytes.subarray(i));
      return juntar(partes);
    }
    const remover =
      marcador === 0xe1 || // APP1: EXIF (GPS/câmera) e XMP
      marcador === 0xec || // APP12: comentários de câmera
      marcador === 0xed || // APP13: Photoshop IRB / IPTC
      marcador === 0xfe; // COM: comentário livre
    if (!remover) partes.push(bytes.subarray(i, fim));
    i = fim;
  }
  return null; // acabou sem SOS
}

// PNG: chunks eXIf e de texto/tempo saem; imagem e cor ficam intactos.
const PNG_REMOVER = new Set(["eXIf", "tEXt", "iTXt", "zTXt", "tIME"]);

function limparPng(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const assinatura = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 8 || assinatura.some((b, k) => bytes[k] !== b)) return null;
  const partes: Uint8Array[] = [bytes.subarray(0, 8)];
  let i = 8;
  let viuIdat = false;
  let viuIend = false;
  while (i + 8 <= bytes.length) {
    const tamanho =
      ((bytes[i] << 24) | (bytes[i + 1] << 16) | (bytes[i + 2] << 8) | bytes[i + 3]) >>> 0;
    const tipo = String.fromCharCode(bytes[i + 4], bytes[i + 5], bytes[i + 6], bytes[i + 7]);
    const fim = i + 8 + tamanho + 4; // dados + CRC
    if (fim > bytes.length) return null;
    if (tipo === "IDAT") viuIdat = true;
    if (!PNG_REMOVER.has(tipo)) partes.push(bytes.subarray(i, fim));
    i = fim;
    if (tipo === "IEND") {
      viuIend = true;
      break;
    }
  }
  if (!viuIdat || !viuIend) return null;
  return juntar(partes);
}

// WebP: chunks EXIF e "XMP " saem, as flags do VP8X são limpas e o
// tamanho RIFF é recalculado. VP8/VP8L/ALPH/ICCP/animação ficam.
function limparWebp(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const texto = (ini: number, fim: number) =>
    String.fromCharCode(...bytes.subarray(ini, fim));
  if (bytes.length < 12 || texto(0, 4) !== "RIFF" || texto(8, 12) !== "WEBP") return null;
  const partes: Uint8Array[] = [];
  let i = 12;
  let viuImagem = false;
  while (i + 8 <= bytes.length) {
    const tipo = texto(i, i + 4);
    const tamanho =
      (bytes[i + 4] | (bytes[i + 5] << 8) | (bytes[i + 6] << 16) | (bytes[i + 7] << 24)) >>> 0;
    const fimDados = i + 8 + tamanho;
    const fim = fimDados + (tamanho % 2); // chunk ímpar tem 1 byte de preenchimento
    if (fimDados > bytes.length) return null;
    if (tipo === "VP8 " || tipo === "VP8L" || tipo === "ANMF") viuImagem = true;
    if (tipo !== "EXIF" && tipo !== "XMP ") {
      const chunk = new Uint8Array(bytes.subarray(i, Math.min(fim, bytes.length)));
      if (tipo === "VP8X" && tamanho >= 1) {
        // Flags: bit 3 (0x08) = XMP, bit 2 (0x04) = EXIF.
        chunk[8] &= ~(0x08 | 0x04);
      }
      partes.push(chunk);
    }
    i = fim;
  }
  if (!viuImagem || i < bytes.length - 1) return null;
  const corpo = juntar(partes);
  const saida = new Uint8Array(12 + corpo.length);
  saida.set(bytes.subarray(0, 12), 0);
  const riff = 4 + corpo.length; // "WEBP" + chunks
  saida[4] = riff & 0xff;
  saida[5] = (riff >> 8) & 0xff;
  saida[6] = (riff >> 16) & 0xff;
  saida[7] = (riff >> 24) & 0xff;
  saida.set(corpo, 12);
  return saida;
}

// mime já conferido pelos magic bytes (detectarArquivo). Imagem que não
// dá para conferir volta null e a rota recusa o envio com erro genérico.
export function removerMetadadosImagem(
  bytes: Uint8Array,
  mime: string
): Uint8Array<ArrayBuffer> | null {
  if (mime === "image/jpeg") return limparJpeg(bytes);
  if (mime === "image/png") return limparPng(bytes);
  if (mime === "image/webp") return limparWebp(bytes);
  return null;
}
