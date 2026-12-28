const dev = process.env.NODE_ENV === "development";

// 'unsafe-inline' em script-src é exigido pelo Next sem nonce; usar nonce
// obrigaria todas as páginas a deixarem de ser estáticas.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.supabase.co",
  "font-src 'self' data:",
  `connect-src 'self' https://*.supabase.co wss://*.supabase.co${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'self'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Fotos de produto pelo otimizador do Next: o arquivo original em
  // public/fotos continua o mesmo, mas o navegador recebe AVIF/WebP no
  // tamanho exibido (card de 92px não baixa mais a foto de ~455 KB).
  // Tamanhos enxutos: só os que o layout usa (cards/carrinho e foto do
  // produto), para não gerar variante à toa. Cache de 30 dias da foto
  // otimizada; trocar uma foto mantendo o mesmo nome pode demorar até
  // esse prazo para aparecer para quem já visitou — foto nova, nome novo.
  images: {
    formats: ["image/avif", "image/webp"],
    imageSizes: [60, 76, 92, 120, 152, 184, 256, 384],
    deviceSizes: [360, 480, 640, 750, 828, 1080, 1200],
    minimumCacheTTL: 2592000,
    // Foto no Supabase Storage público também otimiza (se a loja usar).
    // Nenhum outro host remoto é liberado.
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
      // Arquivos estáticos do próprio site (fotos em public/fotos,
      // logo): cache longo no navegador/CDN em vez de revalidar a cada
      // visita. Sem "immutable": se um arquivo for trocado com o mesmo
      // nome, ele atualiza em até 30 dias (antes era a cada visita).
      // Os assets com hash do Next (/_next/static) já saem imutáveis.
      {
        source: "/fotos/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
        ],
      },
      {
        source: "/:arquivo(logo\\.svg|foto-exemplo\\.svg)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
        ],
      },
    ];
  },
};

export default nextConfig;
