import { Link } from "react-router";
import { Site } from "../components/Site";
import { useTitle } from "../components/ui";
import { CONTACT_EMAIL } from "../lib/supabase";

const Mail = () => CONTACT_EMAIL ? <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> : <>o e-mail de contato que será publicado aqui antes do lançamento</>;

function Terms() {
  return <>
    <h1>Termos de Uso</h1>
    <p>Ao criar uma conta no OrçaToque, você concorda com estas regras. Elas são curtas de propósito. Leia também a <Link to="/privacidade">Política de Privacidade</Link>.</p>
    <h2>O que é o OrçaToque</h2>
    <p>Uma ferramenta para prestadores de serviço montarem orçamentos com a própria marca, enviarem um link ao cliente e acompanharem se ele viu, aprovou ou pediu ajuste.</p>
    <p>O OrçaToque não recebe nem intermedeia pagamentos. Preço, pagamento, prazo e execução são combinados direto entre você e o seu cliente.</p>
    <h2>A aprovação não é um contrato</h2>
    <p>Quando o cliente aprova, registramos o nome que ele digitou, a data e a hora. É um registro de que ele concordou com aquela versão do orçamento. Não é assinatura digital nem substitui um contrato.</p>
    <h2>Sua conta</h2>
    <ul><li>Use um e-mail seu e uma senha forte. Você é responsável pelo que for feito com a sua conta.</li><li>As informações da empresa e dos orçamentos devem ser verdadeiras.</li><li>Você pode excluir a conta a qualquer momento, no painel, em Empresa.</li></ul>
    <h2>Os dados dos seus clientes</h2>
    <p>Quando você coloca nome e WhatsApp de um cliente no orçamento, você é o controlador desses dados, nos termos da LGPD, e o OrçaToque é o operador. Cabe a você ter um motivo legítimo para usar esses dados (normalmente, o próprio pedido de orçamento) e atender aos pedidos do cliente sobre eles.</p>
    <h2>O que não é permitido</h2>
    <ul><li>Enviar spam ou mensagens em massa para quem não pediu orçamento.</li><li>Usar o OrçaToque para fraude, golpe ou para se passar por outra empresa ou pessoa.</li><li>Colocar conteúdo ilegal, ofensivo ou que viole direitos de terceiros, inclusive logos que não são seus.</li><li>Tentar acessar dados de outras contas ou sobrecarregar o sistema.</li></ul>
    <p>Se isso acontecer, podemos suspender ou encerrar a conta.</p>
    <h2>Preço</h2>
    <p>O OrçaToque é grátis e não cobra mensalidade. Se um dia existir algum recurso pago, avisaremos antes, e nada será cobrado sem você aceitar.</p>
    <h2>Disponibilidade</h2>
    <p>Trabalhamos para o OrçaToque ficar sempre no ar, mas pode haver falhas ou manutenção. Guarde uma cópia em PDF dos orçamentos importantes.</p>
    <h2>Mudanças e contato</h2>
    <p>Se estes termos mudarem, atualizamos a data no fim desta página. Estes termos seguem a lei brasileira. Dúvidas: <Mail />.</p>
  </>;
}
function Privacy() {
  return <>
    <h1>Política de Privacidade</h1>
    <p>Que dados o OrçaToque usa, para quê e o que você pode pedir. Coletamos só o necessário para o produto funcionar.</p>
    <h2>Quem é responsável pelos dados</h2>
    <p><b>Dados da sua conta e da sua empresa:</b> o OrçaToque é o controlador, nos termos da Lei Geral de Proteção de Dados (LGPD).</p>
    <p><b>Dados dos seus clientes:</b> quem decide coletar é você, prestador. Você é o controlador e o OrçaToque é o operador: guardamos e mostramos esses dados só para o orçamento funcionar.</p>
    <h2>Que dados coletamos e por quê</h2>
    <ul><li><b>E-mail e senha</b>, para criar e proteger sua conta. A senha é guardada de forma cifrada.</li><li><b>Dados da empresa</b>: nome, profissão, frase curta, WhatsApp, cidade, logo e cor, para o cabeçalho dos orçamentos.</li><li><b>Dados dos orçamentos</b>: título, itens, valores, prazos, condições e observações.</li><li><b>Dados do cliente final</b>: nome e, se você quiser, WhatsApp. Quando ele responde, guardamos o nome digitado e o comentário.</li><li><b>Registro de atividade</b>: quando o orçamento foi enviado, visto, aprovado ou teve ajuste pedido.</li></ul>
    <p>Não pedimos CPF, CNPJ, RG, endereço nem data de nascimento.</p>
    <h2>Onde os dados ficam</h2>
    <p>Usamos o Supabase (banco de dados, login e logos) e um serviço de hospedagem para o site. Os servidores podem ficar fora do Brasil, e esses fornecedores mantêm registros técnicos de acesso. Não vendemos nem compartilhamos seus dados com anunciantes.</p>
    <h2>Por quanto tempo guardamos</h2>
    <p>Enquanto sua conta existir. Ao excluir a conta, apagamos a empresa, o logo, o catálogo, os orçamentos e o histórico, e os links enviados deixam de funcionar. As cópias de segurança diárias somem em até 8 dias.</p>
    <h2>Cookies</h2>
    <p>Não usamos cookies de publicidade nem de análise. Guardamos no seu navegador apenas o que mantém você conectado.</p>
    <h2>Seus direitos</h2>
    <ul><li><b>Acesso e cópia</b> dos seus dados: escreva para nós.</li><li><b>Correção</b>: você mesmo corrige no painel, em Empresa.</li><li><b>Exclusão</b>: no painel, em Empresa, use “Excluir conta”.</li></ul>
    <p>É cliente de um prestador? Fale primeiro com quem enviou o link. Se precisar, escreva para nós.</p>
    <h2>Segurança</h2>
    <p>Cada conta só enxerga os próprios dados, os links usam códigos longos e aleatórios e a conexão é cifrada. Em caso de vazamento, avisamos as pessoas afetadas e, quando for o caso, a ANPD.</p>
    <h2 id="contato">Contato e encarregado de dados</h2>
    <p>Para qualquer pedido sobre seus dados, escreva para <Mail />.</p>
  </>;
}
export default function Legal({ doc }: { doc: "termos" | "privacidade" }) {
  useTitle(doc === "termos" ? "Termos de Uso" : "Política de Privacidade");
  return <Site><article className="prose page">{doc === "termos" ? <Terms /> : <Privacy />}<p className="muted">Atualizado em 22/12/2026.</p></article></Site>;
}
