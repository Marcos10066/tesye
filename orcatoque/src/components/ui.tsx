import { useEffect, useId, useRef, type ReactNode, type TextareaHTMLAttributes, type InputHTMLAttributes } from "react";
import { Link } from "react-router";
import { errorText, STATUS } from "../lib/format";
import type { Status } from "../lib/types";

export function Mark({ size = 28 }: { size?: number }) {
  return <img src="/icone.svg" width={size} height={size} alt="" />;
}
export function Brand({ to = "/" }: { to?: string }) {
  return <Link to={to} className="brand" aria-label="OrçaToque, início"><Mark /><span>OrçaToque</span></Link>;
}
export function useTitle(title: string) {
  useEffect(() => { document.title = `${title} · OrçaToque`; }, [title]);
}

type FieldProps = { label: string; hint?: string; error?: string; prefix?: string };
export function Field({ label, hint, error, prefix, ...input }: FieldProps & Omit<InputHTMLAttributes<HTMLInputElement>, "prefix">) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={prefix ? "prefixed" : undefined}>
        {prefix && <span aria-hidden="true">{prefix}</span>}
        <input id={id} aria-invalid={!!error} aria-describedby={hint || error ? `${id}-h` : undefined} {...input} />
      </div>
      {(error || hint) && <small id={`${id}-h`} className={error ? "err" : undefined}>{error || hint}</small>}
    </div>
  );
}
export function Area({ label, hint, ...area }: { label: string; hint?: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} rows={3} {...area} />
      {hint && <small>{hint}</small>}
    </div>
  );
}
export const Badge = ({ status }: { status: Status }) => <span className={`badge ${status}`}>{STATUS[status]}</span>;
export const Alert = ({ children, ok }: { children: ReactNode; ok?: boolean }) =>
  <p className={ok ? "alert ok" : "alert"} role={ok ? "status" : "alert"}>{children}</p>;
export const Loading = () => <p className="loading" role="status">Carregando…</p>;
export const Failed = ({ error, retry }: { error: unknown; retry: () => void }) => (
  <div className="empty"><p>{errorText(error)}</p><button className="btn line" onClick={retry}>Tentar de novo</button></div>
);

export function Dialog({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    if (open && !ref.current?.open) ref.current?.showModal();
    if (!open && ref.current?.open) ref.current.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()}>
      {open && <div className="dialog"><h2 id={id}>{title}</h2>{children}</div>}
    </dialog>
  );
}
