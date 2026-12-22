import { useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Alert, Area, Dialog, Failed, Field, Loading, useTitle } from "../components/ui";
import { errorText, showPhone, toWhatsapp } from "../lib/format";
import { shrinkLogo } from "../lib/logo";
import { loadCompany, must, useLoad } from "../lib/session";
import { db, logoUrl } from "../lib/supabase";
import type { Company } from "../lib/types";

const COLORS = ["#111111", "#2563EB", "#14532D", "#8A4527", "#9A3412", "#115E59", "#831843", "#B45309"];

export default function CompanyPage() {
  useTitle("Empresa");
  const { data, error, reload } = useLoad(loadCompany, []);
  if (error) return <Failed error={error} retry={reload} />;
  return data ? <CompanyForm company={data} /> : <Loading />;
}

function CompanyForm({ company }: { company: Company }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const isNew = params.get("novo") === "1" && !company.onboarding_done;
  const [f, setF] = useState({
    name: company.name, tagline: company.tagline ?? "", city: company.city ?? "", phone: showPhone(company.whatsapp), brand_color: company.brand_color,
    validity: String(company.default_validity_days), terms: company.default_payment_terms ?? "", notes: company.default_notes ?? "",
  });
  const [logo, setLogo] = useState(company.logo_path);
  const [message, setMessage] = useState<{ ok: boolean; text: string }>();
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [typed, setTyped] = useState("");
  const set = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setMessage(undefined); };
  const bucket = db.storage.from("logos");

  async function guard(fn: () => Promise<void>) {
    setBusy(true); setMessage(undefined);
    try { await fn(); } catch (e) { setMessage({ ok: false, text: errorText(e) }); } finally { setBusy(false); }
  }
  const update = async (row: Partial<Company>) => { await must(db.from("companies").update(row).eq("id", company.id).select("id").single()); };

  function pickLogo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void guard(async () => {
      let png: Blob;
      try { png = await shrinkLogo(file); } catch { return setMessage({ ok: false, text: "Não consegui abrir essa imagem. Use PNG ou JPG." }); }
      const path = `${company.id}/${crypto.randomUUID()}.png`;
      const { error } = await bucket.upload(path, png, { contentType: "image/png" });
      if (error) throw error;
      await swapLogo(path);
    });
  }
  async function swapLogo(path: string | null) {
    const old = logo;
    await update({ logo_path: path });
    setLogo(path);
    if (old) await bucket.remove([old]);
  }
  function save(e: FormEvent) {
    e.preventDefault();
    const phone = toWhatsapp(f.phone), days = Number(f.validity);
    if (f.name.trim().length < 2) return setMessage({ ok: false, text: "Coloque o nome da empresa." });
    if (phone === null) return setMessage({ ok: false, text: "Confira o WhatsApp: use DDD e número." });
    if (!Number.isInteger(days) || days < 1 || days > 90) return setMessage({ ok: false, text: "A validade precisa ficar entre 1 e 90 dias." });
    void guard(async () => {
      await update({
        name: f.name.trim(), tagline: f.tagline.trim() || null, city: f.city.trim() || null, whatsapp: phone || null, brand_color: f.brand_color,
        default_validity_days: days, default_payment_terms: f.terms.trim() || null, default_notes: f.notes.trim() || null, onboarding_done: true,
      });
      if (isNew) navigate("/painel"); else setMessage({ ok: true, text: "Salvo. Vale para todos os seus orçamentos." });
    });
  }
  const leave = () => guard(async () => {
    if (logo) await bucket.remove([logo]);
    const { error } = await db.rpc("owner_delete_account");
    if (error) { setLeaving(false); throw error; }
    await db.auth.signOut({ scope: "local" });
    navigate("/", { replace: true });
  });
  const image = logoUrl(logo);
  return (
    <>
      <div className="head"><h1>{isNew ? "Deixe com a sua cara" : "Empresa"}</h1></div>
      {isNew && <p className="muted">É o que o cliente vê no topo do orçamento. Dá para mudar depois.</p>}
      <form onSubmit={save}>
        <section className="card">
          <h2>Sua marca</h2>
          <div className="logo-row">
            {image ? <img src={image} alt="Seu logo" /> : <span className="logo-empty" style={{ background: f.brand_color }} aria-hidden="true" />}
            <label className="btn line">{image ? "Trocar logo" : "Enviar logo"}<input type="file" accept="image/*" onChange={pickLogo} disabled={busy} /></label>
            {image && <button type="button" className="link danger" disabled={busy} onClick={() => guard(() => swapLogo(null))}>Tirar</button>}
          </div>
          <fieldset className="colors"><legend>Cor</legend>
            {COLORS.map((c) => <button type="button" key={c} style={{ background: c }} aria-label={`Cor ${c}`} aria-pressed={f.brand_color.toUpperCase() === c} onClick={() => set({ brand_color: c })} />)}
            <input type="color" aria-label="Outra cor" value={f.brand_color} onChange={(e) => set({ brand_color: e.target.value })} />
          </fieldset>
          <Field label="Nome" value={f.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} />
          <Field label="Frase curta" placeholder="Ex.: Pintura residencial e comercial" value={f.tagline} maxLength={80} onChange={(e) => set({ tagline: e.target.value })} />
          <div className="two">
            <Field label="WhatsApp" type="tel" placeholder="(91) 90000-0000" hint="O cliente usa para falar com você." value={f.phone} onChange={(e) => set({ phone: e.target.value })} />
            <Field label="Cidade" placeholder="Belém/PA" value={f.city} maxLength={60} onChange={(e) => set({ city: e.target.value })} />
          </div>
        </section>
        <section className="card">
          <h2>Já vem preenchido</h2>
          <Field label="Validade, em dias" type="number" min={1} max={90} value={f.validity} onChange={(e) => set({ validity: e.target.value })} />
          <Area label="Pagamento" value={f.terms} maxLength={500} onChange={(e) => set({ terms: e.target.value })} />
          <Area label="Observações" value={f.notes} maxLength={2000} onChange={(e) => set({ notes: e.target.value })} />
        </section>
        {message && <Alert ok={message.ok}>{message.text}</Alert>}
        <button className="btn" disabled={busy}>{isNew ? "Salvar e continuar" : "Salvar"}</button>
      </form>
      {!isNew && <section className="account"><button className="link" onClick={() => db.auth.signOut({ scope: "local" })}>Sair da conta</button><button className="link danger" onClick={() => { setTyped(""); setLeaving(true); }}>Excluir conta</button></section>}
      <Dialog open={leaving} title="Excluir sua conta?" onClose={() => setLeaving(false)}>
        <p>Empresa, catálogo e orçamentos são apagados, e os links enviados param de funcionar. Não dá para desfazer.</p>
        <Field label="Digite EXCLUIR para confirmar" value={typed} autoCapitalize="characters" onChange={(e) => setTyped(e.target.value)} />
        <div className="actions"><button className="btn red" disabled={busy || typed.trim().toUpperCase() !== "EXCLUIR"} onClick={leave}>Excluir de vez</button><button className="btn line" onClick={() => setLeaving(false)}>Voltar</button></div>
      </Dialog>
    </>
  );
}
