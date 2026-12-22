import { useState, type FormEvent } from "react";
import { Alert, Dialog, Failed, Field, Loading, useTitle } from "../components/ui";
import { brl, errorText, money, parseMoney } from "../lib/format";
import { must, useLoad } from "../lib/session";
import { db } from "../lib/supabase";
import type { CatalogItem } from "../lib/types";

type Draft = { id?: string; name: string; description: string; unit: string; price: string };
const EMPTY: Draft = { name: "", description: "", unit: "un", price: "" };

export default function Catalog() {
  useTitle("Catálogo");
  const { data, error, reload } = useLoad(() => must(db.from("items").select("*").eq("is_active", true).order("name")) as Promise<CatalogItem[]>, []);
  const [edit, setEdit] = useState<Draft>();
  const [fail, setFail] = useState("");
  const [busy, setBusy] = useState(false);
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;
  const open = (d: Draft) => { setFail(""); setEdit(d); };

  async function run(q: () => PromiseLike<{ error: unknown }>) {
    setBusy(true); setFail("");
    try { const { error } = await q(); if (error) throw error; setEdit(undefined); reload(); }
    catch (e) { setFail(errorText(e)); } finally { setBusy(false); }
  }
  function save(e: FormEvent) {
    e.preventDefault();
    if (!edit) return;
    const price = edit.price.trim() ? parseMoney(edit.price) : 0;
    if (!edit.name.trim()) return setFail("Dê um nome ao serviço.");
    if (price === null || price > 100000000) return setFail("Confira o preço.");
    const row = { name: edit.name.trim(), description: edit.description.trim() || null, unit: edit.unit.trim() || "un", default_price_cents: price };
    void run(() => (edit.id ? db.from("items").update(row).eq("id", edit.id) : db.from("items").insert(row)));
  }
  return (
    <>
      <div className="head"><h1>Catálogo</h1><button className="btn" onClick={() => open(EMPTY)}>Novo serviço</button></div>
      {data.length === 0 ? <div className="empty"><h2>Guarde aqui o que você sempre orça.</h2><p>Depois é só puxar para o orçamento, com nome e preço prontos.</p></div> : (
        <ul className="rows">{data.map((i) => (
          <li key={i.id}><button onClick={() => open({ id: i.id, name: i.name, description: i.description ?? "", unit: i.unit, price: money(i.default_price_cents) })}>
            <div><b>{i.name}</b><span>{i.description}</span></div><div className="right"><b>{brl(i.default_price_cents)}</b><span>por {i.unit}</span></div>
          </button></li>
        ))}</ul>
      )}
      <Dialog open={!!edit} title={edit?.id ? "Editar serviço" : "Novo serviço"} onClose={() => setEdit(undefined)}>
        {edit && <form onSubmit={save}>
          <Field label="Nome" value={edit.name} maxLength={120} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
          <div className="two">
            <Field label="Preço" prefix="R$" inputMode="decimal" placeholder="0,00" value={edit.price} onChange={(e) => setEdit({ ...edit, price: e.target.value })} />
            <Field label="Unidade" value={edit.unit} maxLength={12} hint="un, m², hora…" onChange={(e) => setEdit({ ...edit, unit: e.target.value })} />
          </div>
          <Field label="Detalhes" placeholder="Opcional" value={edit.description} maxLength={500} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
          {fail && <Alert>{fail}</Alert>}
          <div className="actions"><button className="btn" disabled={busy}>Salvar</button>
            {edit.id && <button type="button" className="btn line red-text" disabled={busy} onClick={() => run(() => db.from("items").delete().eq("id", edit.id!))}>Apagar</button>}
            <button type="button" className="btn line" onClick={() => setEdit(undefined)}>Voltar</button></div>
        </form>}
      </Dialog>
    </>
  );
}
