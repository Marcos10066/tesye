import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Alert, Badge, Failed, Loading, useTitle } from "../components/ui";
import { brl, date, errorText, number4 } from "../lib/format";
import { must, useLoad } from "../lib/session";
import { db } from "../lib/supabase";
import type { Quote, Status } from "../lib/types";

const FILTERS: [string, Status[]][] = [
  ["Todos", []], ["Rascunhos", ["draft"]], ["Aguardando", ["sent", "viewed"]], ["Pediu ajuste", ["changes_requested"]],
  ["Aprovados", ["approved"]], ["Encerrados", ["declined", "expired"]],
];
const PAGE = 200;

export default function Quotes() {
  useTitle("Orçamentos");
  const navigate = useNavigate();
  const [filter, setFilter] = useState(0);
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const { data, error, reload } = useLoad(
    () => must(db.from("quotes_overview").select("*").order("updated_at", { ascending: false }).limit(limit)) as Promise<Quote[]>, [limit]);

  async function create() {
    setBusy(true); setFail("");
    try { navigate(`/painel/orcamentos/${await must(db.rpc("owner_create_quote"))}/editar`); }
    catch (e) { setFail(errorText(e)); setBusy(false); }
  }
  if (error) return <Failed error={error} retry={reload} />;
  if (!data) return <Loading />;

  const term = search.trim().toLocaleLowerCase("pt-BR");
  const shown = data.filter((q) => (!filter || FILTERS[filter][1].includes(q.effective_status))
    && (!term || `${q.client_name} ${q.title} ${number4(q.number)}`.toLocaleLowerCase("pt-BR").includes(term)));
  return (
    <>
      <div className="head"><h1>Orçamentos</h1><button className="btn" onClick={create} disabled={busy}>Novo orçamento</button></div>
      {fail && <Alert>{fail}</Alert>}
      {data.length === 0 ? (
        <div className="empty"><h2>Seu primeiro orçamento começa aqui.</h2><p>Coloque o cliente, os itens e mande o link.</p><button className="btn" onClick={create} disabled={busy}>Criar o primeiro</button></div>
      ) : <>
        <input className="search" type="search" placeholder="Buscar por cliente, serviço ou número" aria-label="Buscar" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="chips" role="group" aria-label="Filtrar por situação">
          {FILTERS.map(([label], i) => <button key={label} aria-pressed={filter === i} onClick={() => setFilter(i)}>{label}</button>)}
        </div>
        <ul className="rows">
          {shown.map((q) => (
            <li key={q.id}><Link to={`/painel/orcamentos/${q.id}${q.effective_status === "draft" ? "/editar" : ""}`}>
              <div><b>{q.client_name || "Sem cliente"}</b><span>{q.title || "Sem título"}</span></div>
              <div className="right"><b>{brl(q.total_cents)}</b><span><Badge status={q.effective_status} /> {date(q.issue_date)}</span></div>
            </Link></li>
          ))}
        </ul>
        {shown.length === 0 && <p className="empty">Nada encontrado.</p>}
        {data.length === limit && <button className="btn line" onClick={() => setLimit(limit + PAGE)}>Carregar mais antigos</button>}
      </>}
    </>
  );
}
