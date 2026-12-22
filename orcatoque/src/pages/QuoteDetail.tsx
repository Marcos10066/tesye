import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { QuoteSheet } from "../components/QuoteSheet";
import { Alert, Badge, Dialog, Failed, Loading, useTitle } from "../components/ui";
import { dateTime, errorText, number4, whatsappLink, whatsappMessage } from "../lib/format";
import { loadCompany, must, useLoad } from "../lib/session";
import { db } from "../lib/supabase";
import type { Quote, QuoteEvent, QuoteLine } from "../lib/types";

const EVENTS: Record<string, string> = {
  created: "Criado", sent: "Link gerado", reopened: "Reaberto para edição", viewed: "Cliente abriu", approved: "Aprovado",
  changes_requested: "Cliente pediu ajuste", declined: "Marcado como recusado", token_regenerated: "Link trocado",
};
const CONFIRM = {
  owner_reopen_quote: ["Editar este orçamento?", "Enquanto você edita, o link fica fora do ar para o cliente. Ele volta, no mesmo endereço, quando você gerar de novo.", "Editar"],
  owner_decline_quote: ["Marcar como recusado?", "O link deixa de funcionar para o cliente. Não dá para desfazer, mas você pode duplicar o orçamento.", "Marcar como recusado"],
  owner_regenerate_quote_token: ["Trocar o link?", "O link antigo para de funcionar e você manda o novo. Use se o link foi parar com a pessoa errada.", "Trocar link"],
} as const;
type Action = keyof typeof CONFIRM;

export default function QuoteDetail() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [ask, setAsk] = useState<Action>();
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const [copied, setCopied] = useState(false);
  const { data, error, reload } = useLoad(async () => {
    const [quote, items, events, company] = await Promise.all([
      must(db.from("quotes_overview").select("*").eq("id", id).single()) as Promise<Quote>,
      must(db.from("quote_items").select("*").eq("quote_id", id).order("position")) as Promise<QuoteLine[]>,
      must(db.from("quote_events").select("*").eq("quote_id", id).order("id", { ascending: false })) as Promise<QuoteEvent[]>,
      loadCompany(),
    ]);
    return { quote, items, events, company };
  }, [id]);
  useTitle(data ? `Orçamento ${number4(data.quote.number)}` : "Orçamento");
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;

  const { quote, items, events, company } = data;
  const s = quote.effective_status;
  const url = `${location.origin}/o/${quote.public_token}`;
  const live = s !== "draft" && s !== "declined";
  const text = whatsappMessage(quote.client_name, quote.number, company.name, url, quote.valid_until);
  const canEditNow = quote.status === "draft" || quote.status === "changes_requested";

  async function run(fn: () => Promise<void>) {
    setBusy(true); setFail("");
    try { await fn(); } catch (e) { setFail(errorText(e)); } finally { setBusy(false); setAsk(undefined); }
  }
  const confirm = (a: Action) => run(async () => {
    await must(db.rpc(a, { p_quote_id: id }));
    if (a === "owner_reopen_quote") navigate(`/painel/orcamentos/${id}/editar`); else reload();
  });
  const duplicate = () => run(async () => navigate(`/painel/orcamentos/${await must(db.rpc("owner_duplicate_quote", { p_quote_id: id }))}/editar`));
  const copy = () => run(async () => {
    try { await navigator.clipboard.writeText(url); } catch { window.prompt("Copie o link:", url); return; }
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  });

  return (
    <div className="detail">
      <aside>
        <div className="head"><h1>Nº {number4(quote.number)}</h1><Badge status={s} /></div>
        {params.get("pronto") && s === "sent" && <Alert ok>Link pronto. Agora é só mandar.</Alert>}
        {s === "changes_requested" && <p className="note"><b>O cliente pediu:</b> {quote.client_comment}</p>}
        {s === "approved" && <p className="note good"><b>Aprovado por {quote.approved_by_name}</b> em {dateTime(quote.approved_at!)}.</p>}
        {s === "expired" && <p className="note">A validade passou e o cliente não consegue mais responder. Edite a data para reativar.</p>}
        {fail && <Alert>{fail}</Alert>}
        <div className="stack">
          {live && <a className="btn full" href={whatsappLink(quote.client_whatsapp, text)} target="_blank" rel="noreferrer">Mandar no WhatsApp</a>}
          {live && <button className="btn line full" onClick={copy}>{copied ? "Link copiado" : "Copiar link"}</button>}
          {canEditNow && <button className="btn line full" onClick={() => navigate(`/painel/orcamentos/${id}/editar`)}>Editar</button>}
          {(quote.status === "sent" || quote.status === "viewed") && <button className="btn line full" onClick={() => setAsk("owner_reopen_quote")}>Editar</button>}
          <button className="btn line full" onClick={() => window.print()}>Salvar em PDF</button>
          <button className="btn line full" onClick={duplicate} disabled={busy}>Duplicar</button>
        </div>
        <p className="muted">{quote.view_count > 0 ? `Aberto ${quote.view_count} ${quote.view_count === 1 ? "vez" : "vezes"}. Última em ${dateTime(quote.last_viewed_at!)}.` : live ? "O cliente ainda não abriu." : ""}</p>
        <h2>Histórico</h2>
        <ol className="events">{events.map((e) => <li key={e.id}><b>{EVENTS[e.type] ?? e.type}</b>{e.client_name && ` por ${e.client_name}`}<small>{dateTime(e.created_at)}</small></li>)}</ol>
        {live && <button className="link" onClick={() => setAsk("owner_regenerate_quote_token")}>Trocar o link</button>}
        {live && s !== "approved" && <button className="link danger" onClick={() => setAsk("owner_decline_quote")}>Marcar como recusado</button>}
      </aside>
      <QuoteSheet company={company} quote={quote} items={items} />
      <Dialog open={!!ask} title={ask ? CONFIRM[ask][0] : ""} onClose={() => setAsk(undefined)}>
        {ask && <><p>{CONFIRM[ask][1]}</p><div className="actions"><button className="btn" disabled={busy} onClick={() => confirm(ask)}>{CONFIRM[ask][2]}</button><button className="btn line" onClick={() => setAsk(undefined)}>Voltar</button></div></>}
      </Dialog>
    </div>
  );
}
