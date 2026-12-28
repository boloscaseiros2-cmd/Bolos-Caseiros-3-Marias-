import { EDICAO_NAO_LIBERADA, exigirAdmin } from "@/lib/admin-servidor";
import { salvarFotoProdutoServidor } from "@/lib/catalogo-servidor";
import { removerMetadadosImagem } from "@/lib/imagem-servidor";
import { slugValido } from "@/lib/produto-validacao";
import {
  detectarArquivo, jsonApi, limitarTaxa, origemPermitida,
} from "@/lib/servidor-seguranca";

// Troca de foto do produto (fase B): multipart com slug + arquivo,
// só para a dona logada como admin. O tipo real vem dos magic bytes
// (JPG/PNG/WebP, até 5 MB — mesmo limite do bucket produtos-fotos),
// a imagem sobe sem metadados (EXIF/GPS) e a URL pública fica gravada
// no produto. Sem banco/bucket, recado amigável, sem detalhe técnico.

const FOTO_MAX = 5 * 1024 * 1024;
const TOTAL_MAX = Math.floor(5.5 * 1024 * 1024);
const TIPOS_FOTO = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function POST(req: Request) {
  if (!origemPermitida(req)) {
    return jsonApi({ ok: false, erro: "Origem não permitida." }, { status: 403 });
  }
  const declarado = Number(req.headers.get("content-length") ?? 0);
  if (Number.isFinite(declarado) && declarado > TOTAL_MAX) {
    return jsonApi(
      { ok: false, erro: "A foto passa de 5 MB. Envie uma foto menor." },
      { status: 413 }
    );
  }
  const limite = await limitarTaxa(req, {
    escopo: "admin-produto-foto", limite: 30, janelaSegundos: 600,
  });
  if (!limite.permitido) {
    return jsonApi(
      { ok: false, erro: "Muitas tentativas. Aguarde alguns minutos." },
      { status: 429, headers: { "Retry-After": "600" } }
    );
  }
  const admin = await exigirAdmin(req);
  if (!admin.ok) return admin.resposta;

  let forma: FormData;
  try {
    forma = await req.formData();
  } catch {
    return jsonApi({ ok: false, erro: "Foto inválida." }, { status: 400 });
  }
  const slug = forma.get("slug");
  const arquivo = forma.get("foto");
  if (!slugValido(slug) || !(arquivo instanceof File)) {
    return jsonApi({ ok: false, erro: "Foto inválida." }, { status: 400 });
  }
  if (arquivo.size === 0 || arquivo.size > FOTO_MAX) {
    return jsonApi(
      { ok: false, erro: "A foto passa de 5 MB. Envie uma foto menor." },
      { status: 400 }
    );
  }
  const brutos = new Uint8Array(await arquivo.arrayBuffer());
  const real = detectarArquivo(brutos);
  if (!real || !TIPOS_FOTO.has(real.mime) || real.mime !== arquivo.type) {
    return jsonApi(
      { ok: false, erro: "A foto precisa ser JPG, PNG ou WebP." },
      { status: 400 }
    );
  }
  const limpos = removerMetadadosImagem(brutos, real.mime);
  if (!limpos) {
    return jsonApi(
      { ok: false, erro: "A foto precisa ser JPG, PNG ou WebP." },
      { status: 400 }
    );
  }

  const resultado = await salvarFotoProdutoServidor(
    slug, limpos, real.mime, real.ext
  );
  if (!resultado.ok) {
    if (resultado.motivo === "nao-encontrado") {
      return jsonApi(
        { ok: false, erro: "Este produto não está mais no cardápio. Atualize a página." },
        { status: 404 }
      );
    }
    return jsonApi({ ok: false, erro: EDICAO_NAO_LIBERADA }, { status: 503 });
  }
  return jsonApi({ ok: true, foto: resultado.foto });
}
