import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import { Alert, Area, Dialog, Failed, Field, Loading, useTitle } from "../components/ui";
import { brl, errorText, lineTotal, money, parseDecimal, parseMoney, qty, showPhone, today, totals, toWhatsapp } from "../lib/format";
import { must, useLoad } from "../lib/session";
import { db } from "../lib/supabase";
import type { CatalogItem, DiscountType, Quote } from "../lib/types";

interface Row { key: number; item_id: string | null; name: string; details: string; unit: string; quantity: string; price: string }
interface Form {
  title: string; client_name: string; phone: string; valid_until: string; discount_type: DiscountType; discount: string;
  execution_time: string; payment_terms: string; notes: string; rows: Row[];
}
let nextKey = 1;
const blank = (): Row => ({ key: nextKey++, item_id: null, name: "", details: "", unit: "un", quantity: "1", price: "" });
const isBlank = (r: Row) => !r.name.trim() && !r.details.trim() && !r.price.trim();
const discountValue = (f: Form) =>
  f.discount_type === "none" ? 0 : f.discount.trim() === "" ? 0 : parseMoney(f.discount); // 10% = 1000, R$ 10 = 1000

/** Devolve o primeiro problema que impede salvar, ou null. */
function problem(f: Form, issueDate: string): string | null {
  if (toWhatsapp(f.phone) === null) return "Confira o WhatsApp: use DDD e número.";
  if (!f.valid_until || f.valid_until < issueDate) return "Escolha uma validade a partir de hoje.";
  const d = discountValue(f);
  if (d === null || (f.discount_type === "percent" && d > 10000)) return "Confira o desconto.";
  for (const r of f.rows.filter((r) => !isBlank(r))) {
    const q = parseDecimal(r.quantity), p = r.price.trim() ? parseMoney(r.price) : 0;
    if (!r.name.trim()) return "Tem item sem nome.";
    if (q === null || Math.round(q * 1000) <= 0 || q > 100000) return `Confira a quantidade de “${r.name}”.`;
    if (p === null || p > 100000000) return `Confira o preço de “${r.name}”.`;
  }
  return null;
}
const payload = (f: Form) => ({
  title: f.title, client_name: f.client_name, client_whatsapp: toWhatsapp(f.phone) ?? "", valid_until: f.valid_until,
  discount_type: f.discount_type, discount_value: discountValue(f) ?? 0,
  execution_time: f.execution_time, payment_terms: f.payment_terms, notes: f.notes,
  items: f.rows.filter((r) => !isBlank(r)).map((r) => ({
    item_id: r.item_id, name: r.name, details: r.details, unit: r.unit,
    quantity: Math.round(parseDecimal(r.quantity)! * 1000) / 1000, unit_price_cents: r.price.trim() ? parseMoney(r.price) : 0,
  })),
});

export default function Editor() {
  const { id = "" } = useParams();
  useTitle("Editar orçamento");
  const { data, error, reload } = useLoad(async () => {
    const [quote, items, catalog] = await Promise.all([
      must(db.from("quotes").select("*").eq("id", id).single()) as Promise<Quote>,
      must(db.from("quote_items").select("*").eq("quote_id", id).order("position")),
      must(db.from("items").select("*").eq("is_active", true).order("name")) as Promise<CatalogItem[]>,
    ]);
    const form: Form = {
      title: quote.title, client_name: quote.client_name, phone: showPhone(quote.client_whatsapp), valid_until: quote.valid_until,
      discount_type: quote.discount_type, discount: quote.discount_value ? money(quote.discount_value) : "",
      execution_time: quote.execution_time ?? "", payment_terms: quote.payment_terms ?? "", notes: quote.notes ?? "",
      rows: items.map((i) => ({ key: nextKey++, item_id: i.item_id, name: i.name, details: i.details ?? "", unit: i.unit, quantity: qty(i.quantity).replace(/\./g, ""), price: money(i.unit_price_cents) })),
    };
    if (!form.rows.length) form.rows.push(blank());
    return { quote, form, catalog };
  }, [id]);
  if (error) return <Failed error={error} retry={reload} />;
  if (!data || data.quote.id !== id) return <Loading />;
  if (!["draft", "changes_requested"].includes(data.quote.status)) return <Navigate to={`/painel/orcamentos/${id}`} replace />;
  return <EditorForm key={id} {...data} />;
}

function EditorForm({ quote, form: initial, catalog }: { quote: Quote; form: Form; catalog: CatalogItem[] }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(initial);
  const [state, setState] = useState<"saved" | "dirty" | "saving">("saved");
  const [error, setError] = useState("");
  const [picker, setPicker] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [sending, setSending] = useState(false);
  const latest = useRef(initial);
  const savedForm = useRef(initial);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const gone = useRef(false);

  const change = (patch: Partial<Form>) => { latest.current = { ...latest.current, ...patch }; setForm(latest.current); setState("dirty"); setError(""); };
  const row = (key: number, patch: Partial<Row>) => change({ rows: latest.current.rows.map((r) => (r.key === key ? { ...r, ...patch } : r)) });
  const bad = problem(form, quote.issue_date);

  // Os salvamentos andam em fila, para uma versão antiga nunca passar por cima da nova.
  const save = () => {
    const run = async () => {
      const f = latest.current;
      if (gone.current || f === savedForm.current || problem(f, quote.issue_date)) return;
      setState("saving");
      await must(db.rpc("owner_save_quote", { p_quote_id: quote.id, p_data: payload(f) }));
      savedForm.current = f;
      if (latest.current === f) setState("saved");
    };
    const next = queue.current.then(run);
    queue.current = next.catch(() => undefined);
    return next;
  };
  useEffect(() => {
    if (form === savedForm.current || bad) return;
    const t = setTimeout(() => save().catch((e) => { setState("dirty"); setError(errorText(e)); }), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form]);
  useEffect(() => () => { void save().catch(() => undefined); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (state === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [state]);

  async function send() {
    const f = latest.current;
    const missing = !f.client_name.trim() ? "Coloque o nome do cliente." : !f.title.trim() ? "Dê um título ao orçamento."
      : f.rows.every(isBlank) ? "Adicione pelo menos um item." : problem(f, quote.issue_date) ?? (f.valid_until < today() ? "A validade já passou. Escolha outra data." : null);
    if (missing) return setError(missing);
    setSending(true); setError("");
    try {
      await save();
      await must(db.rpc("owner_send_quote", { p_quote_id: quote.id }));
      gone.current = true;
      navigate(`/painel/orcamentos/${quote.id}?pronto=1`, { replace: true });
    } catch (e) { setState(latest.current === savedForm.current ? "saved" : "dirty"); setError(errorText(e)); setSending(false); }
  }
  async function remove() {
    gone.current = true;
    try { await queue.current; await must(db.rpc("owner_delete_quote", { p_quote_id: quote.id })); navigate("/painel", { replace: true }); }
    catch (e) { gone.current = false; setRemoving(false); setError(errorText(e)); }
  }
  const sum = totals(form.rows.map((r) => ({ quantity: parseDecimal(r.quantity) ?? 0, unit_price_cents: parseMoney(r.price) ?? 0 })), form.discount_type, discountValue(form) ?? 0);

  return (
    <div className="editor">
      <div className="head"><h1>{quote.first_sent_at ? "Ajustar orçamento" : "Novo orçamento"}</h1>
        <span className="muted" role="status">{state === "saving" ? "Salvando…" : state === "saved" ? "Salvo" : bad ?? "Salvando…"}</span></div>
      {quote.status === "changes_requested" && quote.client_comment && <p className="note"><b>O cliente pediu:</b> {quote.client_comment}</p>}

      <section className="card">
        <h2>Cliente e serviço</h2>
        <div className="two">
          <Field label="Nome do cliente" value={form.client_name} maxLength={120} onChange={(e) => change({ client_name: e.target.value })} />
          <Field label="WhatsApp do cliente" type="tel" inputMode="tel" placeholder="(91) 90000-0000" hint="Opcional. Abre a conversa certa na hora de mandar." value={form.phone} onChange={(e) => change({ phone: e.target.value })} />
        </div>
        <Field label="Título" placeholder="Ex.: Pintura do apartamento" value={form.title} maxLength={120} onChange={(e) => change({ title: e.target.value })} />
      </section>

      <section className="card">
        <h2>Itens</h2>
        {form.rows.map((r, i) => {
          const q = parseDecimal(r.quantity), p = parseMoney(r.price);
          return (
            <fieldset key={r.key} className="item"><legend>Item {i + 1}</legend>
              <Field label="Nome" value={r.name} maxLength={120} onChange={(e) => row(r.key, { name: e.target.value })} />
              <div className="three">
                <Field label="Quantidade" inputMode="decimal" value={r.quantity} onChange={(e) => row(r.key, { quantity: e.target.value })} />
                <Field label="Unidade" value={r.unit} maxLength={12} onChange={(e) => row(r.key, { unit: e.target.value })} />
                <Field label="Preço" prefix="R$" inputMode="decimal" placeholder="0,00" value={r.price} onChange={(e) => row(r.key, { price: e.target.value })} />
              </div>
              <Field label="Detalhes" placeholder="Opcional" value={r.details} maxLength={500} onChange={(e) => row(r.key, { details: e.target.value })} />
              <div className="item-foot"><button type="button" className="link danger" onClick={() => change({ rows: form.rows.filter((x) => x.key !== r.key) })}>Remover</button>
                <b>{q !== null && p !== null ? brl(lineTotal(q, p)) : "R$ 0,00"}</b></div>
            </fieldset>
          );
        })}
        <div className="actions">
          <button type="button" className="btn line" disabled={form.rows.length >= 100} onClick={() => change({ rows: [...form.rows, blank()] })}>Adicionar item</button>
          {catalog.length > 0 && <button type="button" className="btn line" disabled={form.rows.length >= 100} onClick={() => setPicker(true)}>Puxar do catálogo</button>}
        </div>
      </section>

      <section className="card">
        <h2>Desconto e condições</h2>
        <div className="two">
          <div className="field"><label htmlFor="desc-tipo">Desconto</label>
            <select id="desc-tipo" value={form.discount_type} onChange={(e) => change({ discount_type: e.target.value as DiscountType })}>
              <option value="none">Sem desconto</option><option value="percent">Porcentagem</option><option value="amount">Valor em reais</option>
            </select></div>
          {form.discount_type !== "none" && <Field label={form.discount_type === "percent" ? "Quantos por cento" : "Valor do desconto"} prefix={form.discount_type === "percent" ? "%" : "R$"} inputMode="decimal" value={form.discount} onChange={(e) => change({ discount: e.target.value })} />}
        </div>
        <div className="two">
          <Field label="Válido até" type="date" min={today()} value={form.valid_until} onChange={(e) => change({ valid_until: e.target.value })} />
          <Field label="Prazo do serviço" placeholder="Ex.: 5 dias úteis" value={form.execution_time} maxLength={200} onChange={(e) => change({ execution_time: e.target.value })} />
        </div>
        <Area label="Pagamento" placeholder="Ex.: 50% de sinal e o restante na entrega" value={form.payment_terms} maxLength={500} onChange={(e) => change({ payment_terms: e.target.value })} />
        <Area label="Observações" value={form.notes} maxLength={2000} onChange={(e) => change({ notes: e.target.value })} />
      </section>

      {!quote.first_sent_at && <button type="button" className="link danger" onClick={() => setRemoving(true)}>Apagar rascunho</button>}
      <div className="bar"><div>
        {error && <Alert>{error}</Alert>}
        <p><span>Total</span><strong>{brl(sum.total)}</strong>{sum.discount > 0 && <small>com {brl(sum.discount)} de desconto</small>}</p>
        <button className="btn" onClick={send} disabled={sending}>{sending ? "Gerando…" : "Gerar link"}</button>
      </div></div>

      <Dialog open={picker} title="Seu catálogo" onClose={() => setPicker(false)}>
        <ul className="pick">{catalog.map((c) => (
          <li key={c.id}><button onClick={() => {
            const add: Row = { key: nextKey++, item_id: c.id, name: c.name, details: c.description ?? "", unit: c.unit, quantity: "1", price: money(c.default_price_cents) };
            change({ rows: [...latest.current.rows.filter((r) => !isBlank(r)), add] }); setPicker(false);
          }}><span>{c.name}</span><b>{brl(c.default_price_cents)}</b></button></li>
        ))}</ul>
        <Link to="/painel/catalogo">Editar catálogo</Link>
      </Dialog>
      <Dialog open={removing} title="Apagar este rascunho?" onClose={() => setRemoving(false)}>
        <p>Não dá para desfazer.</p>
        <div className="actions"><button className="btn red" onClick={remove}>Apagar</button><button className="btn line" onClick={() => setRemoving(false)}>Voltar</button></div>
      </Dialog>
    </div>
  );
}
