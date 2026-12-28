// Animação 44 — sonzinhos do site (pedido do Gustavo, 28/12/2026).
// Nada de apito de robô: cada som imita um barulho real da confeitaria
// (colher no pote de vidro, folha do caderno de receitas, tampa do
// pote, sininho do balcão, pano do avental, forma na mesa), feito com
// ruído filtrado e harmônicos naturais no navegador (WebAudio), sem
// arquivo de áudio. Só toca a partir de toque do cliente e baixinho.
// Para desligar: apagar este arquivo e as chamadas tocarSom(...).
export type Som =
  | "adicionar" // colherinha tocando o pote de vidro: entrou no carrinho
  | "remover" // papel rasgando bem curto: item saiu
  | "categoria" // folha do caderno de receitas virando
  | "quantidade" // tampinha do pote fechando (toque seco e macio)
  | "cupom" // sininho antigo do balcão: desconto aplicado
  | "pedido" // sininho da porta da confeitaria: pedido enviado
  | "menu" // pano do avental balançando ao abrir/fechar o menu
  | "erro"; // forma de bolo pousando na mesa: algo não deu

let ctx: AudioContext | null = null;

function contexto(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

// Sopro/ruído natural (papel, pano, tampa): ruído branco passando por
// filtro que se move, com volume que nasce e morre como barulho real.
function ruido(
  ac: AudioContext, t: number, dur: number, volume: number,
  tipo: BiquadFilterType, de: number, para: number, q = 0.8,
) {
  const buffer = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate);
  const dados = buffer.getChannelData(0);
  let ultimo = 0;
  for (let i = 0; i < dados.length; i++) {
    // Suaviza o ruído (tira o chiado digital, fica orgânico).
    const branco = Math.random() * 2 - 1;
    ultimo = ultimo * 0.55 + branco * 0.45;
    dados[i] = ultimo;
  }
  const fonte = ac.createBufferSource();
  fonte.buffer = buffer;
  const filtro = ac.createBiquadFilter();
  filtro.type = tipo;
  filtro.Q.value = q;
  filtro.frequency.setValueAtTime(de, t);
  filtro.frequency.exponentialRampToValueAtTime(Math.max(40, para), t + dur);
  const ganho = ac.createGain();
  ganho.gain.setValueAtTime(0.0001, t);
  ganho.gain.exponentialRampToValueAtTime(volume, t + dur * 0.25);
  ganho.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  fonte.connect(filtro).connect(ganho).connect(ac.destination);
  fonte.start(t);
}

// Vidro/sino de verdade: fundamental + harmônicos fora da escala
// (parciais inarmônicos), cada um morrendo no seu tempo.
function sino(
  ac: AudioContext, t: number, base: number, volume: number, dur: number,
) {
  const parciais: Array<[number, number, number]> = [
    [1, 1, 1], [2.02, 0.55, 0.7], [2.94, 0.32, 0.45],
    [4.2, 0.16, 0.3], [5.43, 0.08, 0.18],
  ];
  for (const [mult, vol, tempo] of parciais) {
    const osc = ac.createOscillator();
    const ganho = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = base * mult;
    ganho.gain.setValueAtTime(0.0001, t);
    ganho.gain.exponentialRampToValueAtTime(volume * vol, t + 0.006);
    ganho.gain.exponentialRampToValueAtTime(0.0001, t + dur * tempo);
    osc.connect(ganho).connect(ac.destination);
    osc.start(t);
    osc.stop(t + dur * tempo + 0.05);
  }
}

// Toque seco e macio (tampa, forma na mesa): corpo grave curto.
function toque(
  ac: AudioContext, t: number, freq: number, volume: number, dur: number,
) {
  const osc = ac.createOscillator();
  const ganho = ac.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.62, t + dur);
  ganho.gain.setValueAtTime(0.0001, t);
  ganho.gain.exponentialRampToValueAtTime(volume, t + 0.008);
  ganho.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(ganho).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

export function tocarSom(som: Som) {
  if (typeof window === "undefined") return;
  const ac = contexto();
  if (!ac) return;
  const t = ac.currentTime;
  switch (som) {
    case "adicionar":
      // Colherinha encostando no pote de vidro + o pote pousando.
      ruido(ac, t, 0.05, 0.05, "highpass", 3200, 4200);
      sino(ac, t, 2093, 0.055, 0.5);
      toque(ac, t + 0.02, 210, 0.07, 0.12);
      break;
    case "remover":
      // Papel rasgando, bem curtinho.
      ruido(ac, t, 0.18, 0.2, "bandpass", 2400, 650, 0.9);
      break;
    case "categoria":
      // Folha do caderno de receitas virando.
      ruido(ac, t, 0.22, 0.09, "bandpass", 900, 2600, 0.7);
      ruido(ac, t + 0.1, 0.14, 0.05, "bandpass", 2600, 1200, 0.7);
      break;
    case "quantidade":
      // Tampinha do pote: clique seco com corpo macio.
      ruido(ac, t, 0.035, 0.08, "bandpass", 1800, 900, 1.4);
      toque(ac, t, 340, 0.06, 0.07);
      break;
    case "cupom":
      // Sininho antigo do balcão, duas batidinhas alegres.
      sino(ac, t, 1568, 0.09, 0.8);
      sino(ac, t + 0.13, 2093, 0.08, 0.9);
      break;
    case "pedido":
      // Sininho da porta da confeitaria: entrou pedido!
      sino(ac, t, 1318, 0.055, 1.1);
      sino(ac, t + 0.16, 1760, 0.05, 1.2);
      ruido(ac, t, 0.06, 0.015, "highpass", 4000, 5000);
      break;
    case "menu":
      // Pano do avental balançando.
      ruido(ac, t, 0.28, 0.07, "lowpass", 500, 1100, 0.6);
      break;
    case "erro":
      // Forma de bolo pousando na mesa: tum abafado, sem apito.
      toque(ac, t, 150, 0.14, 0.22);
      ruido(ac, t, 0.07, 0.05, "lowpass", 700, 300);
      toque(ac, t + 0.16, 120, 0.11, 0.26);
      break;
  }
}
