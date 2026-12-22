import { Link } from "react-router";
import { QuoteSheet } from "../components/QuoteSheet";
import { Site } from "../components/Site";
import { useTitle } from "../components/ui";
import type { QuoteBody, QuoteLine } from "../lib/types";

const line = (name: string, details: string, unit: string, quantity: number, unit_price_cents: number): QuoteLine =>
  ({ name, details, unit, quantity, unit_price_cents, line_total_cents: quantity * unit_price_cents });
const items = [
  line("Chapa de MDF 18 mm amadeirado", "Corpo e portas. Padrão carvalho, com fita de borda.", "un", 3, 42000),
  line("Ferragens e corrediças", "Dobradiças com amortecedor e corrediças para 4 gavetas.", "un", 1, 89000),
  line("Puxador perfil de alumínio", "Acabamento preto fosco, 40 cm.", "un", 6, 4500),
  line("Mão de obra e instalação", "Corte, montagem na oficina e instalação no local.", "serviço", 1, 243000),
];
const quote: QuoteBody = {
  number: 42, title: "Armário planejado de cozinha", client_name: "Cláudia Ramos", issue_date: "2026-12-15", valid_until: "2027-01-29",
  discount_type: "none", discount_value: 0, subtotal_cents: 485000, discount_cents: 0, total_cents: 485000,
  execution_time: "15 dias úteis após a aprovação", payment_terms: "30% de sinal na aprovação e o restante na entrega. Pix ou cartão.",
  notes: "Medidas conferidas no local em visita técnica.\nGarantia de 1 ano para ferragens e montagem.", approved_at: null, approved_by_name: null,
};

export default function Example() {
  useTitle("Orçamento de exemplo");
  return (
    <Site>
      <div className="narrow page">
        <Alert />
        <QuoteSheet quote={quote} items={items} company={{ name: "Marcenaria Exemplo", tagline: "Móveis planejados sob medida", city: "Belém/PA", whatsapp: null, logo_path: null, brand_color: "#8a4527" }} />
        <div className="after"><h2>Quer um assim, com o seu logo?</h2><Link className="btn" to="/cadastrar">Criar orçamento grátis</Link></div>
      </div>
    </Site>
  );
}
const Alert = () => <p className="note">Exemplo com empresa e cliente fictícios. É assim que o seu cliente vê; no orçamento de verdade, ele aprova ou pede ajuste aqui mesmo.</p>;
