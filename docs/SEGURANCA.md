# Segurança — resumo da base

- **Preço sempre recalculado no servidor** a partir do catálogo do
  código (`src/lib/preco.ts`): o navegador nunca decide nome, preço,
  opção obrigatória nem desconto.
- **Loja aberta/fechada conferida no servidor** pelo horário da
  config (`src/config/loja.ts`), só na finalização do pedido
  (`/api/pedido`): fechada não bloqueia navegar, carrinho nem cupom;
  ao finalizar, a mensagem diz quando a loja volta a funcionar.
- **Cupons sem leitura pública**: conferência e consumo só no
  servidor, com consumo/estorno atômicos no banco
  (`supabase/004_cupons.sql`, `supabase/006_seguranca.sql`).
- **Conta do cliente**: só nome, telefone e senha (sem e-mail, sem
  SMS, sem código). Telefone brasileiro validado e único; senha só
  como hash scrypt; sessão em cookie httpOnly assinado. A tabela
  `clientes` só é acessada pelo servidor (service_role), sem policy
  para o navegador. Comprar pelo WhatsApp não exige conta.
- **Pedidos**: inserção só pela rota do servidor (service_role);
  cliente logado lê só os próprios pedidos, pela rota do servidor
  com a sessão do cookie. Idempotência evita pedido duplicado.
- **Comprovante do Pix**: bucket privado, validação por magic bytes e
  remoção de metadados da imagem antes de guardar
  (`src/lib/imagem-servidor.ts`); hash registrado no pedido.
- **Avaliações**: leitura pública sem `usuario_id`; escrever só pelo
  servidor, para o dono da conta e só com pedido finalizado.
- **Endereços salvos**: só pelo servidor, filtrados pelo dono da
  sessão; visitante não acessa.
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
