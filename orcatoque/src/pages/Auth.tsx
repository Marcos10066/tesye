import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { Alert, Brand, Field, Loading, useTitle } from "../components/ui";
import { errorText } from "../lib/format";
import { useSession } from "../lib/session";
import { db } from "../lib/supabase";

type Mode = "entrar" | "cadastrar" | "recuperar" | "nova";
const TEXT: Record<Mode, [string, string, string]> = {
  entrar: ["Entrar", "Seus orçamentos estão te esperando.", "Entrar"],
  cadastrar: ["Criar conta", "Grátis, sem cartão. O primeiro orçamento sai em 2 minutos.", "Criar conta"],
  recuperar: ["Esqueci minha senha", "Mandamos um link para você criar uma senha nova.", "Enviar link"],
  nova: ["Criar senha nova", "Escolha a senha que você vai usar daqui em diante.", "Salvar senha"],
};
const weak = (p: string) => p.length < 7 || !/\p{Lu}/u.test(p);

export default function Auth({ mode }: { mode: Mode }) {
  const [title, sub, action] = TEXT[mode];
  useTitle(title);
  const { session, ready } = useSession();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  if (!ready) return <Loading />;
  if (session && (mode === "entrar" || mode === "cadastrar")) return <Navigate to={mode === "cadastrar" ? "/painel/empresa?novo=1" : "/painel"} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (mode === "cadastrar" && name.trim().length < 2) return setError("Coloque o nome da empresa, ou o seu.");
    if ((mode === "cadastrar" || mode === "nova") && weak(password)) return setError("A senha precisa de pelo menos 7 caracteres e 1 letra maiúscula.");
    setBusy(true);
    try {
      if (mode === "entrar") {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else if (mode === "cadastrar") {
        const { data, error } = await db.auth.signUp({ email, password, options: { data: { business_name: name.trim() } } });
        if (error) throw error;
        if (!data.session) setDone("Conta criada. Confirme pelo link que mandamos no seu e-mail e depois entre.");
      } else if (mode === "recuperar") {
        const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/nova-senha` });
        if (error) throw error;
        setDone("Se esse e-mail tiver conta, o link chega em alguns minutos. Olhe também o spam.");
      } else {
        const { error } = await db.auth.updateUser({ password });
        if (error) throw error;
        navigate("/painel", { replace: true });
      }
    } catch (e) { setError(errorText(e)); } finally { setBusy(false); }
  }

  const expired = mode === "nova" && !session;
  return (
    <main className="auth">
      <Brand />
      <h1>{title}</h1>
      <p className="muted">{expired ? "Este link venceu ou já foi usado." : sub}</p>
      {expired ? <Link className="btn" to="/recuperar-senha">Pedir outro link</Link> : done ? <Alert ok>{done}</Alert> : (
        <form onSubmit={submit}>
          {mode === "cadastrar" && <Field label="Nome da empresa" hint="Aparece no orçamento. Pode ser o seu nome." value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required autoComplete="organization" />}
          {mode !== "nova" && <Field label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />}
          {mode !== "recuperar" && <Field label={mode === "nova" ? "Senha nova" : "Senha"} type="password" value={password} onChange={(e) => setPassword(e.target.value)} required
            hint={mode === "entrar" ? undefined : "Pelo menos 7 caracteres e 1 letra maiúscula."} autoComplete={mode === "entrar" ? "current-password" : "new-password"} />}
          {error && <Alert>{error}</Alert>}
          <button className="btn full" disabled={busy}>{busy ? "Um instante…" : action}</button>
          {mode === "cadastrar" && <p className="muted small">Ao criar a conta você concorda com os <Link to="/termos">Termos</Link> e a <Link to="/privacidade">Política de Privacidade</Link>.</p>}
        </form>
      )}
      <p className="switch">
        {mode === "entrar" && <><Link to="/recuperar-senha">Esqueci minha senha</Link><Link to="/cadastrar">Criar conta</Link></>}
        {mode === "cadastrar" && <span>Já tem conta? <Link to="/entrar">Entrar</Link></span>}
        {(mode === "recuperar" || mode === "nova") && <Link to="/entrar">Voltar para o login</Link>}
      </p>
    </main>
  );
}
