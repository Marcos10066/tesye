import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useParams } from "react-router";
import { brandVars, QuoteSheet } from "../components/QuoteSheet";
import { Alert, Area, Dialog, Failed, Field, Loading } from "../components/ui";
import { dateTime, errorText, number4, whatsappLink } from "../lib/format";
import { useLoad } from "../lib/session";
import { db } from "../lib/supabase";
import type { PublicQuote } from "../lib/types";

export default function PublicQuotePage() {
  const { token = "" } = useParams();
  const { data, error, reload } = useLoad(async () => {
    const r = await db.rpc("get_public_quote", { p_token: token });
    if (r.error) throw r.error;
    return { found: r.data as PublicQuote | null };
  }, [token]);
  const [ask, setAsk] = useState<"approve" | "change">();
  const [name, setName] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const counted = useRef("");
  const q = data?.found;

  useEffect(() => { document.title = q ? `${q.quote.title} · ${q.company.name}` : "Orçamento"; }, [q]);
  useEffect(() => {
    if (!q || counted.current === token) return;
    counted.current = token;
    void (async () => {
      // O próprio dono conferindo o link não conta como "cliente viu".
      const { data: auth } = await db.auth.getSession();
      if (auth.session) {
        const mine = await db.from("quotes").select("id").eq("public_token", token).maybeSingle();
        if (mine.data) return;
      }
      await db.rpc("mark_quote_viewed", { p_token: token });
    })();
  }, [q, token]);

  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  if (!q) return <main className="empty page"><h1>Orçamento indisponível</h1><p>Ele pode estar sendo atualizado ou ter sido encerrado. Fale com quem mandou o link.</p></main>;

  async function answer(e: FormEvent) {
    e.preventDefault();
    if (!q) return;
    if (ask === "approve" && name.trim().length < 2) return setFail("Escreva seu nome.");
    if (ask === "change" && !comment.trim()) return setFail("Conte o que precisa mudar.");
    setBusy(true); setFail("");
    const r = ask === "approve"
      ? await db.rpc("approve_quote", { p_token: token, p_client_name: name, p_version: q.version })
      : await db.rpc("request_quote_changes", { p_token: token, p_comment: comment, p_version: q.version, p_client_name: name || null });
    setBusy(false);
    if (r.error) { setFail(errorText(r.error)); if (/STALE|ALREADY|EXPIRED|TRANSITION/.test(r.error.message)) reload(); return; }
    setAsk(undefined); reload();
  }
  const open = q.status === "sent" || q.status === "viewed";
  const talk = q.company.whatsapp && whatsappLink(q.company.whatsapp, `Olá! É sobre o orçamento Nº ${number4(q.quote.number)}.`);
  const start = (a: "approve" | "change") => { setFail(""); setAsk(a); };

  return (
    <main className="public" style={brandVars(q.company.brand_color)}>
      <AnimatePresence>
        {!open && (
          <motion.div className={q.status === "approved" ? "note good" : "note"} role="status" initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
            {q.status === "approved" && <><b>Orçamento aprovado</b> por {q.quote.approved_by_name} em {dateTime(q.quote.approved_at!)}.</>}
            {q.status === "changes_requested" && <><b>Pedido de ajuste enviado.</b> Quando a nova versão ficar pronta, ela aparece neste mesmo link.</>}
            {q.status === "expired" && <><b>Este orçamento venceu.</b> Fale com {q.company.name} para renovar.</>}
          </motion.div>
        )}
      </AnimatePresence>
      <QuoteSheet company={q.company} quote={q.quote} items={q.quote.items} branding={q.show_branding} />
      <div className="actions no-print extras">
        {talk && <a className="btn line" href={talk} target="_blank" rel="noreferrer">Falar no WhatsApp</a>}
        <button className="btn line" onClick={() => window.print()}>Salvar em PDF</button>
      </div>
      {open && <div className="bar"><div><button className="btn line" onClick={() => start("change")}>Pedir ajuste</button><button className="btn brandbtn" onClick={() => start("approve")}>Aprovar orçamento</button></div></div>}
      <Dialog open={!!ask} title={ask === "approve" ? "Aprovar este orçamento?" : "O que precisa mudar?"} onClose={() => setAsk(undefined)}>
        <form onSubmit={answer}>
          {ask === "change" && <Area label="Seu pedido" value={comment} maxLength={1000} onChange={(e) => setComment(e.target.value)} placeholder="Ex.: dá para tirar o rodapé e parcelar em 3 vezes?" />}
          <Field label={ask === "approve" ? "Seu nome" : "Seu nome (opcional)"} value={name} maxLength={120} autoComplete="name" onChange={(e) => setName(e.target.value)} />
          {ask === "approve" && <p className="muted small">Fica registrado seu nome, a data e a hora. Não é uma assinatura digital.</p>}
          {fail && <Alert>{fail}</Alert>}
          <div className="actions"><button className="btn brandbtn" disabled={busy}>{busy ? "Enviando…" : ask === "approve" ? "Aprovar" : "Enviar pedido"}</button><button type="button" className="btn line" onClick={() => setAsk(undefined)}>Voltar</button></div>
        </form>
      </Dialog>
    </main>
  );
}
