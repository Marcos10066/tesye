import type { ReactNode } from "react";
import { Link } from "react-router";
import { useSession } from "../lib/session";
import { Brand } from "./ui";

export function Site({ children }: { children: ReactNode }) {
  const { session } = useSession();
  return (
    <>
      <a className="skip" href="#conteudo">Pular para o conteúdo</a>
      <header className="top"><div className="wrap">
        <Brand />
        <nav aria-label="Principal">
          <Link className="wide" to="/#como-funciona">Como funciona</Link>
          {session ? <Link className="btn small" to="/painel">Meus orçamentos</Link> : <>
            <Link to="/entrar">Entrar</Link>
            <Link className="btn small wide" to="/cadastrar">Criar conta</Link>
          </>}
        </nav>
      </div></header>
      <main id="conteudo">{children}</main>
      <footer className="foot"><div className="wrap">
        <span>OrçaToque · orçamentos com a sua marca</span>
        <nav aria-label="Rodapé"><Link to="/termos">Termos de uso</Link><Link to="/privacidade">Privacidade</Link><Link to="/privacidade#contato">Contato</Link></nav>
      </div></footer>
    </>
  );
}
