// =====================================================================
// CONFIGURAÇÃO DA LOJA — o único lugar para preencher os dados da loja.
//
// Loja: Bolos Caseiros 3 Marias (Vila Ré, São Paulo/SP). Dados fiéis ao
// cardápio fonte de 28/12/2026; o que ainda não foi fornecido (chave
// Pix, Instagram, e-mail) fica vazio, sem nada inventado.
// Todo o resto do código (cabeçalho, rodapé, entrada, checkout, Pix,
// WhatsApp, horários, cores principais) lê daqui — não espalhe dado da
// loja por outros arquivos.
//
// Nenhum segredo entra aqui: chave de API/senha fica só em variável de
// ambiente no servidor (ver .env.example). O que está aqui é público
// (vai para o navegador), como nome, WhatsApp e chave Pix de exibição.
// =====================================================================

export type ConfigLoja = {
  /** Nome completo da loja, como aparece no título, cabeçalho e rodapé. */
  nome: string;
  /** Nome curto para o ícone do celular (manifest). */
  nomeCurto: string;
  /** Linha curta abaixo do nome (ex.: cidade/bairro). Pode ficar vazia. */
  assinatura: string;
  /** Frase de efeito exibida na entrada, no hero e no rodapé. */
  slogan: string;
  /** Descrição curta para buscadores/compartilhamento (meta description). */
  descricao: string;
  /** Logo em public/ (ex.: "/logo.svg") ou URL pública. Troque o arquivo. */
  logo: string;
  /**
   * Imagem grande da tela de entrada, em public/ (ex.: "/foto-exemplo.svg").
   * Deixe "" para a entrada mostrar só logo, nome e botão.
   */
  fotoEntrada: string;
  /** WhatsApp da loja só com dígitos, com DDI+DDD (ex.: "5511999999999"). */
  whatsapp: string;
  /** WhatsApp como texto para exibição (ex.: "+55 (11) 99999-9999"). */
  whatsappExibicao: string;
  /** Usuário do Instagram sem @ (ex.: "minhaloja"). Vazio esconde o link. */
  instagram: string;
  /** E-mail público de contato exibido no rodapé. Vazio esconde. */
  email: string;
  /** Endereço completo da loja (retirada no balcão e rodapé). */
  endereco: string;
  /** Cidade já preenchida nos formulários de endereço (ex.: "Cidade - UF"). */
  cidadePadrao: string;
  /**
   * Bairros atendidos na entrega, na ordem do seletor do checkout.
   * Ex.: ["Centro", "Jardim Exemplo"]. Lista vazia = campo de texto livre
   * para o cliente digitar o bairro.
   */
  bairrosAtendidos: string[];
  /** Taxa de entrega em reais (0 = entrega grátis). Retirada não paga taxa. */
  taxaEntrega: number;
  /**
   * Pedido mínimo em produtos (depois do cupom) para poder entregar.
   * Abaixo disso, o checkout só permite retirar no balcão. 0 desliga a regra.
   */
  pedidoMinimoEntrega: number;
  pix: {
    /** Tipo da chave exibido no checkout (ex.: "E-mail", "CPF/CNPJ", "Celular"). */
    tipoChave: string;
    /** Chave Pix que o cliente copia para pagar. */
    chave: string;
    /** Nome do recebedor exibido junto da chave (confere com o banco). */
    recebedor: string;
  };
  horarios: {
    /** Abertura no formato "HH:MM" (24h). Fechamento menor = vira a madrugada. */
    abertura: string;
    /** Fechamento no formato "HH:MM" (24h). Não pode ser igual à abertura. */
    fechamento: string;
    /** Fuso da loja para abrir/fechar na hora certa (ex.: "America/Sao_Paulo"). */
    fusoHorario: string;
    /** Texto dos dias exibido junto do horário (ex.: "Todos os dias"). */
    diasTexto: string;
    /** Recado extra exibido quando a loja está fechada. Pode ficar vazio. */
    mensagemFechada: string;
    /**
     * null = abre/fecha sozinha pelo horário acima.
     * true = força aberta; false = força fechada (feriado, manutenção etc.).
     * A dona pode mudar horário/status dentro da própria loja (botão
     * Editar, só admin) quando o SQL 007 estiver rodado; o que ela
     * salvar no banco manda, e estes valores daqui são o padrão de
     * reserva enquanto a edição não está liberada.
     */
    forcarAberta: boolean | null;
    /**
     * Dias da semana em que a loja abre: 0 = domingo, 1 = segunda,
     * ..., 6 = sábado. Ex.: [1, 2, 3] = segunda a quarta. Fora desses
     * dias a loja fica fechada o dia todo. Lista vazia ou com os 7
     * dias = abre todos os dias.
     */
    diasSemana: number[];
  };
  /** Prefixo do código curto do pedido (ex.: "PED" gera PED-AB12CD). */
  prefixoCodigoPedido: string;
  /**
   * Cores principais do tema. São aplicadas como variáveis CSS no layout
   * (src/app/layout.tsx); os tons derivados ficam em src/app/globais.css e
   * src/app/redesign.css — ajuste lá se trocar a paleta por completo.
   */
  cores: {
    /** Cor principal da marca (botões, destaques, trilho de categorias). */
    principal: string;
    /** Cor principal escura (cabeçalho, hero, rodapé). */
    principalEscura: string;
    /** Cor de destaque/contraste (preços de destaque, chamadas). */
    destaque: string;
    /** Fundo geral da página. */
    fundo: string;
    /** Fundo de cartões/blocos sobre o fundo geral. */
    superficie: string;
    /** Texto principal. */
    texto: string;
    /** Texto secundário (descrições, ajudas). */
    textoSuave: string;
  };
};

export const loja: ConfigLoja = {
  nome: "Bolos Caseiros 3 Marias",
  nomeCurto: "3 Marias",
  assinatura: "Vila Ré - São Paulo/SP",
  slogan: "Bolos recheados e gelados",
  descricao: "Bolos caseiros recheados e gelados, sobremesas da vovó e bolos simples na Vila Ré, São Paulo/SP. Peça pelo WhatsApp.",
  logo: "/logo.png",
  fotoEntrada: "/fotos/06-brigadeiro-com-brigadeiro.jpg",
  whatsapp: "5511988272240",
  whatsappExibicao: "+55 (11) 98827-2240",
  instagram: "",
  email: "",
  endereco: "R. Itingucu, 1700 - Vila Ré, São Paulo/SP, 03658-010",
  cidadePadrao: "São Paulo - SP",
  bairrosAtendidos: [],
  // Sem taxa fixa: a entrega por Uber é combinada pelo WhatsApp
  // (frete não inventado). Retirada no balcão não paga taxa.
  taxaEntrega: 0,
  pedidoMinimoEntrega: 15,
  pix: {
    // PENDÊNCIA: a chave Pix ainda será fornecida pela loja. Não
    // inventar chave/recebedor; preencher aqui quando ela passar.
    tipoChave: "",
    chave: "",
    recebedor: "",
  },
  horarios: {
    abertura: "09:00",
    fechamento: "19:00",
    fusoHorario: "America/Sao_Paulo",
    diasTexto: "segunda a quarta",
    mensagemFechada: "No período de fim de ano, quinta a domingo estamos fechados.",
    // TEMPORÁRIO PARA TESTES (28/12/2026, pedido do Gustavo): loja
    // forçada aberta para testar o site completo. Voltar para null
    // para a loja seguir o horário seg–qua 09:00–19:00.
    forcarAberta: true,
    diasSemana: [1, 2, 3],
  },
  prefixoCodigoPedido: "BM",
  cores: {
    // Paleta da logo real: marrom escuro do texto, creme/amarelo
    // claro, dourado do bolo, terracota e a família vermelha do pano
    // xadrez/blusas (vinho, vermelho terracota e vermelho vivo,
    // definidos como variáveis em redesign.css). Tema escuro legível;
    // os tons derivados nos CSS seguem esta mesma família.
    principal: "#dd8446",
    principalEscura: "#2a1608",
    destaque: "#e8b34b",
    fundo: "#211207",
    superficie: "#37200f",
    texto: "#fdf3e3",
    textoSuave: "#ecd9ba",
  },
};

/**
 * Horário completo em texto único, ex.: "segunda a quarta, 09:00–19:00".
 * Fonte única para cabeçalho, home, rodapé e checkout: diasTexto traz
 * só os dias; abertura/fechamento entram aqui, uma vez só.
 */
export const horarioTextoLoja = loja.horarios.diasTexto
  ? `${loja.horarios.diasTexto}, ${loja.horarios.abertura}–${loja.horarios.fechamento}`
  : `${loja.horarios.abertura}–${loja.horarios.fechamento}`;
