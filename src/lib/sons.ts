// Animação 44 — sonzinhos do site (pedido do Gustavo, 28/12/2026).
// Tudo sintetizado no navegador (WebAudio), sem arquivo de áudio:
// leve, funciona offline depois de abrir e não pesa no celular.
// Só toca a partir de toque do cliente (regra dos navegadores) e
// sempre baixinho. Para desligar: apagar este arquivo e as chamadas
// tocarSom(...) nos componentes.
export type Som =
  | "adicionar" // plim subindo: item entrou no carrinho
  | "remover" // descendo suave: item saiu
  | "categoria" // tick curto ao trocar de categoria
  | "quantidade" // cliquezinho do +/-
  | "cupom" // arpejo alegre: desconto aplicado
  | "pedido" // sininho de sucesso: pedido enviado
  | "menu" // soprinho ao abrir/fechar o menu
  | "erro"; // dois tons baixos: algo não deu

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

// Uma nota curta e macia (seno com ataque e queda suaves).
function nota(
  ac: AudioContext,
  freq: number,
  inicio: number,
  duracao: number,
  volume: number,
  tipo: OscillatorType = "sine"
) {
  const osc = ac.createOscillator();
  const ganho = ac.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, inicio);
  ganho.gain.setValueAtTime(0, inicio);
  ganho.gain.linearRampToValueAtTime(volume, inicio + 0.012);
  ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
  osc.connect(ganho).connect(ac.destination);
  osc.start(inicio);
  osc.stop(inicio + duracao + 0.05);
}

export function tocarSom(som: Som) {
  if (typeof window === "undefined") return;
  const ac = contexto();
  if (!ac) return;
  const t = ac.currentTime;
  switch (som) {
    case "adicionar":
      nota(ac, 880, t, 0.16, 0.12);
      nota(ac, 1318, t + 0.07, 0.22, 0.1);
      break;
    case "remover": {
      // Papel rasgando: ruído filtrado descendo, com estalinhos.
      const dur = 0.18; // curto, poucos milissegundos
      const buffer = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
      const dados = buffer.getChannelData(0);
      for (let i = 0; i < dados.length; i++) {
        const k = i / dados.length;
        dados[i] = (Math.random() * 2 - 1) * (1 - k) * (0.55 + Math.random() * 0.45);
      }
      const fonte = ac.createBufferSource();
      fonte.buffer = buffer;
      const filtro = ac.createBiquadFilter();
      filtro.type = "bandpass";
      filtro.Q.value = 0.9;
      filtro.frequency.setValueAtTime(2400, t);
      filtro.frequency.exponentialRampToValueAtTime(650, t + dur);
      const ganho = ac.createGain();
      ganho.gain.setValueAtTime(0.0001, t);
      ganho.gain.exponentialRampToValueAtTime(0.22, t + 0.03);
      ganho.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      fonte.connect(filtro).connect(ganho).connect(ac.destination);
      fonte.start(t);
      break;
    }
    case "categoria":
      nota(ac, 1046, t, 0.07, 0.05, "triangle");
      break;
    case "quantidade":
      nota(ac, 1174, t, 0.06, 0.045, "triangle");
      break;
    case "cupom":
      nota(ac, 784, t, 0.16, 0.1);
      nota(ac, 988, t + 0.09, 0.16, 0.1);
      nota(ac, 1318, t + 0.18, 0.3, 0.11);
      break;
    case "pedido":
      nota(ac, 1046, t, 0.35, 0.11);
      nota(ac, 1568, t + 0.14, 0.5, 0.1);
      break;
    case "menu":
      nota(ac, 523, t, 0.1, 0.05, "triangle");
      nota(ac, 784, t + 0.05, 0.12, 0.045, "triangle");
      break;
    case "erro":
      nota(ac, 330, t, 0.18, 0.09, "triangle");
      nota(ac, 262, t + 0.14, 0.24, 0.09, "triangle");
      break;
  }
}
