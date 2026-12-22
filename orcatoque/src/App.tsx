import { lazy, Suspense, useEffect } from "react";
import { Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router";
import { Loading, useTitle } from "./components/ui";
import { SessionProvider, useSession } from "./lib/session";
import { Home } from "./pages/Home";

const Example = lazy(() => import("./pages/Example"));
const Legal = lazy(() => import("./pages/Legal"));
const Auth = lazy(() => import("./pages/Auth"));
const PublicQuotePage = lazy(() => import("./pages/PublicQuote"));
const Shell = lazy(() => import("./pages/Shell"));
const Quotes = lazy(() => import("./pages/Quotes"));
const Editor = lazy(() => import("./pages/Editor"));
const QuoteDetail = lazy(() => import("./pages/QuoteDetail"));
const Catalog = lazy(() => import("./pages/Catalog"));
const CompanyPage = lazy(() => import("./pages/Company"));

function Private() {
  const { session, ready } = useSession();
  if (!ready) return <Loading />;
  return session ? <Outlet /> : <Navigate to="/entrar" replace />;
}
function ScrollTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}
function NotFound() {
  useTitle("Página não encontrada");
  return <main className="empty page"><h1>Página não encontrada</h1><p>O endereço pode ter mudado.</p><Link className="btn" to="/">Ir para o início</Link></main>;
}

export function App() {
  return (
    <SessionProvider>
      <ScrollTop />
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/exemplo" element={<Example />} />
          <Route path="/termos" element={<Legal doc="termos" />} />
          <Route path="/privacidade" element={<Legal doc="privacidade" />} />
          <Route path="/planos" element={<Navigate to="/" replace />} />
          <Route path="/entrar" element={<Auth key="in" mode="entrar" />} />
          <Route path="/cadastrar" element={<Auth key="up" mode="cadastrar" />} />
          <Route path="/recuperar-senha" element={<Auth key="rec" mode="recuperar" />} />
          <Route path="/nova-senha" element={<Auth key="new" mode="nova" />} />
          <Route path="/o/:token" element={<PublicQuotePage />} />
          <Route element={<Private />}>
            <Route path="/painel" element={<Shell />}>
              <Route index element={<Quotes />} />
              <Route path="orcamentos/:id" element={<QuoteDetail />} />
              <Route path="orcamentos/:id/editar" element={<Editor />} />
              <Route path="catalogo" element={<Catalog />} />
              <Route path="empresa" element={<CompanyPage />} />
            </Route>
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </SessionProvider>
  );
}
