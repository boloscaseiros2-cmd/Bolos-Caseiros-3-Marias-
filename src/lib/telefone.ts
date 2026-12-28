// Validação de celular brasileiro para cadastro/login por número.
// Aceita só: DDD válido + 9 dígitos começando com 9 (com ou sem +55).
// Recusa na tela, antes de qualquer envio: número incompleto, fixo,
// DDD inexistente e número de outro país.
// Isto confere o FORMATO (pedido do Gustavo: sem SMS, sem código de
// verificação — cadastro é só nome, telefone e senha).

const DDDS_VALIDOS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19,
  21, 22, 24, 27, 28,
  31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49,
  51, 53, 54, 55,
  61, 62, 63, 64, 65, 66, 67, 68, 69,
  71, 73, 74, 75, 77, 79,
  81, 82, 83, 84, 85, 86, 87, 88, 89,
  91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

export type ResultadoCelular =
  | { ok: true; nacional: string; e164: string }
  | { ok: false; erro: string };

const EXEMPLO = "Use o formato (11) 99999-9999: DDD válido + número de celular com 9 dígitos começando com 9.";

export function validarCelularBR(entrada: string): ResultadoCelular {
  const bruto = entrada.trim();
  if (!bruto) return { ok: false, erro: `Informe o celular com DDD. ${EXEMPLO}` };

  // Outro país: + seguido de código que não é 55, ou 00 + outro código.
  const semMascara = bruto.replace(/[\s()-]/g, "");
  if (bruto.startsWith("+") && !semMascara.startsWith("+55")) {
    return { ok: false, erro: `Só aceitamos celular do Brasil. ${EXEMPLO}` };
  }
  let digitos = bruto.replace(/\D/g, "");
  if (digitos.startsWith("00")) {
    if (!digitos.startsWith("0055")) {
      return { ok: false, erro: `Só aceitamos celular do Brasil. ${EXEMPLO}` };
    }
    digitos = digitos.slice(4);
  } else if (digitos.length === 13 && digitos.startsWith("55")) {
    digitos = digitos.slice(2);
  } else if (digitos.length === 12 && digitos.startsWith("0")) {
    // Zero de operadora antes do DDD (0 + DDD + número).
    digitos = digitos.slice(1);
  } else if (digitos.length > 11) {
    return { ok: false, erro: `Número com dígitos demais. Confira se não sobrou número. ${EXEMPLO}` };
  }

  if (digitos.length < 11) {
    // 10 dígitos = DDD + 8: fixo ou celular antigo sem o 9.
    if (digitos.length === 10) {
      return {
        ok: false,
        erro: `Esse número parece fixo ou está sem o 9 do celular. ${EXEMPLO}`,
      };
    }
    return { ok: false, erro: `Número incompleto. ${EXEMPLO}` };
  }
  if (digitos.length > 11) {
    return { ok: false, erro: `Número com dígitos demais. ${EXEMPLO}` };
  }

  const ddd = Number(digitos.slice(0, 2));
  if (!DDDS_VALIDOS.has(ddd)) {
    return { ok: false, erro: `DDD ${digitos.slice(0, 2)} não existe no Brasil. Confira o DDD e tente de novo. ${EXEMPLO}` };
  }
  const numero = digitos.slice(2);
  if (!numero.startsWith("9")) {
    return {
      ok: false,
      erro: `Celular no Brasil começa com 9 depois do DDD; esse parece fixo. ${EXEMPLO}`,
    };
  }
  return { ok: true, nacional: digitos, e164: `+55${digitos}` };
}

// Máscara automática ao digitar: (11) 98765-4321. Aceita colar com
// +55 na frente (o 55 sai da máscara) e nunca passa de 11 dígitos.
export function mascaraCelularBR(valor: string): string {
  let d = valor.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

// Telefone nacional (11 dígitos) já formatado para exibição.
export function formatarCelularBR(nacional: string): string {
  return mascaraCelularBR(nacional);
}
