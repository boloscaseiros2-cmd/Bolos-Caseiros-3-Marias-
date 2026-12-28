# Segurança — resumo da base

- **Preço sempre recalculado no servidor** a partir do catálogo do
  código (`src/lib/preco.ts`): o navegador nunca decide nome, preço,
  opção obrigatória nem desconto.
- **Loja aberta/fechada conferida no servidor** pelo horário da
  config (`src/config/loja.ts`), nas rotas de pedido e cupom.
- **Cupons sem leitura pública**: conferência e consumo só no
  servidor, com consumo/estorno atômicos no banco
  (`supabase/004_cupons.sql`, `supabase/006_seguranca.sql`).
- **Pedidos**: inserção só pela rota do servidor (service_role);
  cliente logado lê só os próprios pedidos (RLS). Idempotência evita
  pedido duplicado em retry.
- **Comprovante do Pix**: bucket privado, validação por magic bytes e
  remoção de metadados da imagem antes de guardar
  (`src/lib/imagem-servidor.ts`); hash registrado no pedido.
- **Avaliações**: leitura pública sem `usuario_id`; escrever só o
  dono, e só com pedido finalizado na conta.
- **Endereços salvos**: RLS por dono; visitante não acessa.
- **"Avisar quando abrir"**: tabela privada, escrita só pela rota do
  servidor com validação e limite de taxa; leitura só pela loja no
  Supabase.
- **Limite de taxa** compartilhado entre instâncias
  (`registrar_tentativa`), com IP guardado só como HMAC.
- **Cabeçalhos** de segurança e CSP em `next.config.mjs`.
- **Segredos só no servidor**: `SUPABASE_SERVICE_ROLE_KEY`,
  `BREVO_API_KEY` e `RATE_LIMIT_SECRET` nunca com prefixo
  `NEXT_PUBLIC_`. `.env.example` tem só placeholders.
- **Sem mensagem técnica para o cliente**: erro interno vira texto
  amigável; detalhe fica no servidor.

Não há painel administrativo nesta base: não existe rota de admin,
senha de admin nem sessão de admin para proteger. Quem tiver acesso
ao projeto Supabase administra pedidos/cupons por lá — proteja essa
conta (senha forte e verificação em duas etapas).
