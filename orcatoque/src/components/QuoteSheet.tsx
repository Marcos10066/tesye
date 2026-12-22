import type { CSSProperties } from "react";
import { brandText, brl, date, money, number4, onBrand, qty } from "../lib/format";
import { logoUrl } from "../lib/supabase";
import type { QuoteBody, QuoteLine, SheetCompany } from "../lib/types";

export const brandVars = (hex: string) =>
  ({ "--b": hex, "--b-on": onBrand(hex), "--b-text": brandText(hex) }) as CSSProperties;

export function QuoteSheet({ company, quote, items, branding = true }:
  { company: SheetCompany; quote: QuoteBody; items: QuoteLine[]; branding?: boolean }) {
  const logo = logoUrl(company.logo_path);
  const sub = [company.tagline, company.city].filter(Boolean).join(" · ");
  return (
    <article className="sheet" style={brandVars(company.brand_color)}>
      <header>
        {logo && <img src={logo} alt="" />}
        <div><strong>{company.name}</strong>{sub && <span>{sub}</span>}</div>
      </header>
      <p className="meta">Orçamento {quote.number !== null && `Nº ${number4(quote.number)} `}· {date(quote.issue_date)}</p>
      <h1>{quote.title || "Sem título"}</h1>
      <p className="muted">Para <b>{quote.client_name || "cliente"}</b></p>
      <div className="total">
        <span>Total</span>
        <strong>{brl(quote.total_cents)}</strong>
        <span>Válido até {date(quote.valid_until)}</span>
      </div>
      <h2>O que está incluso</h2>
      <ul className="lines">
        {items.map((l, i) => (
          <li key={i}>
            <div><b>{l.name}</b>{l.details && <p>{l.details}</p>}<small>{qty(l.quantity)} {l.unit} × {brl(l.unit_price_cents)}</small></div>
            <b>{money(l.line_total_cents)}</b>
          </li>
        ))}
      </ul>
      <dl className="sums">
        {quote.discount_cents > 0 && <>
          <div><dt>Subtotal</dt><dd>{money(quote.subtotal_cents)}</dd></div>
          <div><dt>Desconto{quote.discount_type === "percent" && ` (${qty(quote.discount_value / 100)}%)`}</dt><dd>− {money(quote.discount_cents)}</dd></div>
        </>}
        <div className="grand"><dt>Total</dt><dd>{brl(quote.total_cents)}</dd></div>
      </dl>
      {(quote.execution_time || quote.payment_terms) && <>
        <h2>Condições</h2>
        <dl className="terms">
          {quote.execution_time && <div><dt>Prazo</dt><dd>{quote.execution_time}</dd></div>}
          {quote.payment_terms && <div><dt>Pagamento</dt><dd>{quote.payment_terms}</dd></div>}
        </dl>
      </>}
      {quote.notes && <><h2>Observações</h2><p className="pre">{quote.notes}</p></>}
      {branding && <footer>Feito com OrçaToque</footer>}
    </article>
  );
}
