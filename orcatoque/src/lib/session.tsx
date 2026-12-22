import type { Session } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { db } from "./supabase";
import type { Company } from "./types";

interface Ctx { session: Session | null; ready: boolean }
const SessionContext = createContext<Ctx>({ session: null, ready: false });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Ctx>({ session: null, ready: false });
  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, session) => setState({ session, ready: true }));
    return () => data.subscription.unsubscribe();
  }, []);
  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}
export const useSession = () => useContext(SessionContext);

/** Carrega dados e guarda o erro para a tela mostrar com "Tentar de novo". */
export function useLoad<T>(load: () => PromiseLike<T>, deps: unknown[]) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<unknown>();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fn = useCallback(load, deps);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    setError(undefined);
    Promise.resolve(fn()).then((d) => alive && setData(d), (e) => alive && setError(e ?? "erro"));
    return () => { alive = false; };
  }, [fn, tick]);
  return { data, error, reload: useCallback(() => setTick((t) => t + 1), []), setData };
}

export async function must<T>(q: PromiseLike<{ data: T; error: unknown }>): Promise<NonNullable<T>> {
  const { data, error } = await q;
  if (error) throw error;
  return data as NonNullable<T>;
}
export const loadCompany = () => must(db.from("companies").select("*").single()) as Promise<Company>;
