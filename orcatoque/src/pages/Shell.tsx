import { NavLink, Outlet } from "react-router";
import { Brand } from "../components/ui";

export default function Shell() {
  return (
    <>
      <header className="top panel"><div className="wrap">
        <Brand to="/painel" />
        <nav aria-label="Painel" className="tabs">
          <NavLink to="/painel" end>Orçamentos</NavLink><NavLink to="/painel/catalogo">Catálogo</NavLink><NavLink to="/painel/empresa">Empresa</NavLink>
        </nav>
      </div></header>
      <main className="work"><Outlet /></main>
    </>
  );
}
