import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Site } from "../components/Site";
import { useTitle } from "../components/ui";

const ease = [0.22, 1, 0.36, 1] as const;
const Reveal = ({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) => (
  <motion.div className={className} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "0px 0px -10% 0px" }} transition={{ duration: 0.6, delay, ease }}>{children}</motion.div>
);
const Line = ({ children, i }: { children: ReactNode; i: number }) => (
  <span className="mask"><motion.span initial={{ y: "110%" }} animate={{ y: 0 }} transition={{ duration: 0.8, delay: i * 0.09, ease }}>{children}</motion.span></span>
);

const STEPS = [
  ["Monte", "Puxe os serviços do seu catálogo e ajuste a quantidade. O total se calcula sozinho."],
  ["Mande no WhatsApp", "O link do orçamento vai com a mensagem pronta para o cliente."],
  ["Acompanhe", "Você vê quando o cliente abriu, se aprovou ou se pediu ajuste. Sem ficar perguntando."],
];
const JOBS = [
  ["Marceneiro", "Armário planejado de cozinha", "4.850", "#14532d"],
  ["Eletricista", "Troca do quadro e 8 tomadas", "1.180", "#1e3a8a"],
  ["Pintor", "Apartamento de 2 quartos", "2.300", "#9a3412"],
  ["Instalador de ar", "Instalação de 2 splits", "1.700", "#115e59"],
  ["Fotógrafo", "Ensaio de família, 1 h", "450", "#111111"],
  ["Decorador de festas", "Mesa e painel de 1 ano", "1.130", "#831843"],
];
const FAQ = [
  ["É grátis mesmo?", "É. Não tem mensalidade, não pede cartão e não limita quantos orçamentos você manda. O orçamento leva só um “Feito com OrçaToque” discreto no fim."],
  ["O cliente precisa baixar app ou criar conta?", "Não. Ele abre o link no navegador, vê o orçamento e responde ali mesmo."],
  ["Preciso instalar alguma coisa?", "Não. Funciona no navegador do celular ou do computador."],
  ["A aprovação vale como contrato?", "Não. Fica registrado quem aprovou, quando e qual versão, mas isso não é assinatura digital. Para contrato, use o documento próprio."],
  ["O OrçaToque recebe pagamentos?", "Não. O pagamento é combinado direto entre você e o seu cliente."],
  ["Funciona sem CNPJ?", "Funciona. Não pedimos CPF nem CNPJ."],
  ["Como eu saio?", "Em Empresa, toque em “Excluir conta”. Seus dados saem do sistema na hora."],
];

export function Home() {
  useTitle("Orçamento com a sua cara, em 2 minutos");
  return (
    <Site>
      <section className="hero wrap">
        <div>
          <h1><Line i={0}>Orçamento</Line><Line i={1}>com a <mark>sua cara</mark>,</Line><Line i={2}>em 2 minutos.</Line></h1>
          <Reveal delay={0.3}>
            <p className="lead">Monte pelo celular, mande o link no WhatsApp e veja quando o cliente abrir e aprovar.</p>
            <div className="actions"><Link className="btn" to="/cadastrar">Criar orçamento grátis</Link><Link className="btn line" to="/exemplo">Ver um exemplo</Link></div>
            <p className="muted">Grátis, sem mensalidade e sem cartão.</p>
          </Reveal>
        </div>
        <motion.div className="phone" aria-hidden="true" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, delay: 0.25, ease }}>
          <div className="phone-top"><b>Marcenaria Silva</b><span>Móveis sob medida</span></div>
          <div className="phone-body">
            <small>Orçamento Nº 0142</small><b className="t">Armário planejado de cozinha</b><small>Para Cláudia Ramos</small>
            <strong>R$ 4.850,00</strong>
            <p><span>MDF 18 mm amadeirado</span><span>1.260,00</span></p>
            <p><span>Ferragens e corrediças</span><span>890,00</span></p>
            <p><span>Mão de obra e instalação</span><span>2.700,00</span></p>
            <motion.div className="phone-btn" animate={{ scale: [1, 0.95, 1] }} transition={{ delay: 1.7, duration: 0.35 }}>Aprovar orçamento</motion.div>
          </div>
          <motion.div className="toast" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.1, duration: 0.5, ease }}>Cláudia aprovou o orçamento</motion.div>
        </motion.div>
      </section>

      <section id="como-funciona" className="band"><div className="wrap">
        <Reveal><h2>Do serviço combinado ao orçamento aprovado.</h2></Reveal>
        <ol className="steps">{STEPS.map(([t, d], i) => <li key={t}><Reveal delay={i * 0.08}><h3>{t}</h3><p>{d}</p></Reveal></li>)}</ol>
      </div></section>

      <section className="band"><div className="wrap">
        <Reveal><h2>Para quem vive de serviço bem feito.</h2></Reveal>
        <ul className="jobs">{JOBS.map(([job, title, price, color], i) => (
          <li key={job}><Reveal delay={(i % 3) * 0.06}><div style={{ borderTopColor: color }}><small>{job}</small><span>{title}</span><strong>R$ {price}</strong></div></Reveal></li>
        ))}</ul>
      </div></section>

      <section className="band free"><div className="wrap split">
        <Reveal><h2>Sem mensalidade.</h2></Reveal>
        <Reveal delay={0.08}>
          <p className="lead">Tudo liberado para todo mundo, desde o primeiro orçamento.</p>
          <ul className="ticks"><li>Orçamentos sem limite de envio</li><li>Seu logo, sua cor e seu catálogo</li><li>Link no WhatsApp e PDF</li><li>Aviso de visto, aprovado e ajuste no painel</li></ul>
        </Reveal>
      </div></section>

      <section className="band"><div className="wrap split">
        <Reveal><h2>Perguntas que a gente sempre ouve.</h2></Reveal>
        <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div></section>

      <section className="dark"><div className="wrap">
        <Reveal><h2>Seu próximo orçamento já sai com a sua marca.</h2><Link className="btn lime" to="/cadastrar">Criar meu primeiro orçamento</Link></Reveal>
      </div></section>
    </Site>
  );
}
