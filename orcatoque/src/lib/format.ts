import type { DiscountType, Status } from "./types";

export const money = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const brl = (cents: number) => `R$ ${money(cents)}`;

/** "1.234,56" ou "1234.5" em centavos; null se não for número. */
export function parseMoney(text: string): number | null {
  const n = parseDecimal(text.replace(/R\$/i, ""));
  return n === null ? null : Math.round(n * 100);
}

/** Aceita vírgula ou ponto decimal; "1.234" é mil duzentos e trinta e quatro. */
export function parseDecimal(text: string): number | null {
  let s = text.trim().replace(/\s/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  return /^\d+(\.\d*)?$|^\.\d+$/.test(s) ? Number(s) : null;
}

export const qty = (n: number) => Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
export const number4 = (n: number | null) => (n === null ? "" : String(n).padStart(4, "0"));

/** Datas "AAAA-MM-DD" sem passar por fuso horário. */
export const date = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

/** Telefone digitado para o formato do banco (55 + DDD + número). "" se vazio, null se inválido. */
export function toWhatsapp(text: string): string | null {
  const d = text.replace(/\D/g, "").replace(/^0+/, "");
  if (!d) return "";
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return /^55\d{10,11}$/.test(d) ? d : null;
}
export function showPhone(stored: string | null): string {
  if (!stored) return "";
  const d = stored.slice(2);
  return `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}`;
}

/** Mesma conta do banco (owner_save_quote), só para mostrar na tela enquanto a pessoa digita. */
export function totals(lines: { quantity: number; unit_price_cents: number }[], type: DiscountType, value: number) {
  const subtotal = lines.reduce((sum, l) => sum + lineTotal(l.quantity, l.unit_price_cents), 0);
  const discount =
    type === "percent" ? Math.round((subtotal * value) / 10000) : type === "amount" ? Math.min(value, subtotal) : 0;
  return { subtotal, discount, total: subtotal - discount };
}
export const lineTotal = (quantity: number, cents: number) => Math.round((Math.round(quantity * 1000) * cents) / 1000);

export const whatsappMessage = (client: string, n: number | null, company: string, url: string, validUntil: string) =>
  `Olá, ${client.split(" ")[0]}! Segue o orçamento Nº ${number4(n)} de ${company}: ${url} (válido até ${date(validUntil)}).`;
export const whatsappLink = (phone: string | null, text: string) =>
  `https://wa.me/${phone ?? ""}?text=${encodeURIComponent(text)}`;

export const STATUS: Record<Status, string> = {
  draft: "Rascunho", sent: "Enviado", viewed: "Visto", approved: "Aprovado",
  changes_requested: "Pediu ajuste", declined: "Recusado", expired: "Vencido",
};

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Texto legível em cima da cor da marca, e cor da marca legível em cima do branco. */
export const onBrand = (hex: string) => (luminance(hex) > 0.18 ? "#111111" : "#ffffff");
export const brandText = (hex: string) => (luminance(hex) > 0.18 ? "#111111" : hex);

const ERRORS: [RegExp, string][] = [
  [/TITLE_REQUIRED/, "Dê um título ao orçamento."],
  [/CLIENT_NAME_REQUIRED/, "Coloque o nome do cliente."],
  [/NO_ITEMS/, "Adicione pelo menos um item."],
  [/VALID_UNTIL_IN_PAST/, "A validade já passou. Escolha uma data a partir de hoje."],
  [/STALE_VERSION/, "O orçamento foi atualizado. Confira a nova versão antes de responder."],
  [/QUOTE_EXPIRED/, "Este orçamento venceu. Peça um novo prazo para quem enviou."],
  [/ALREADY_APPROVED/, "Este orçamento já foi aprovado."],
  [/RATE_LIMITED/, "Muitos pedidos de ajuste hoje. Fale direto com quem enviou."],
  [/PLAN_LIMIT_REACHED/, "O limite de envios deste mês foi atingido."],
  [/NOT_EDITABLE|INVALID_TRANSITION|QUOTE_LOCKED/, "Este orçamento mudou de situação. Atualize a página."],
  [/NOT_FOUND/, "Orçamento não encontrado."],
  [/NOT_AUTHENTICATED|JWT/, "Sua sessão terminou. Entre de novo."],
  [/Invalid login credentials/i, "E-mail ou senha incorretos."],
  [/already registered/i, "Este e-mail já tem conta. Tente entrar."],
  [/Email not confirmed/i, "Confirme seu e-mail pelo link que mandamos."],
  [/rate limit|too many|security purposes/i, "Muitas tentativas. Espere um pouco e tente de novo."],
  [/different from the old/i, "A senha nova precisa ser diferente da atual."],
  [/password/i, "Senha fraca. Use uma mais longa, com letra maiúscula e número."],
  [/fetch|network/i, "Sem conexão. Confira a internet e tente de novo."],
];
export function errorText(e: unknown): string {
  const m = e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : String(e);
  return ERRORS.find(([re]) => re.test(m))?.[1] ?? "Não deu certo. Tente de novo em instantes.";
}
