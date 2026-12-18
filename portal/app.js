/* Portal B2B — protótipo. Sem backend: estado no localStorage. */
const KEY = 'portal_piscinas_v1';
const $ = s => document.querySelector(s);
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dt = s => new Date(s + 'T12:00').toLocaleDateString('pt-BR');
const hoje = () => new Date().toISOString().slice(0, 10);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// BANCO DE DADOS: substituir load/save por chamadas à API (GET/POST /pedidos etc.).
function load() {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s) return s;
  return { loja: null, cart: [], lojas: JSON.parse(JSON.stringify(DATA.lojas)), pedidos: JSON.parse(JSON.stringify(DATA.pedidos)), garantias: [], nextNum: 1009 };
}
let S = load();
if (!S.lojas) S.lojas = JSON.parse(JSON.stringify(DATA.lojas)); // migra dados salvos da versão anterior

const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); };

const modelo = id => DATA.modelos.find(m => m.id === id);
const loja = id => S.lojas.find(l => l.id === id) || { nome: '(loja removida)', cidade: '-', uf: '', cnpj: '', prazoDias: 10 };
const cor = id => DATA.cores.find(c => c.id === id);
const precoItem = i => (modelo(i.modelo).preco + cor(i.cor).extra + (i.pastilha ? DATA.pastilha.preco : 0)) * i.qtd;
const totalPedido = p => p.itens.reduce((s, i) => s + precoItem(i), 0);
const descItem = i => `${i.qtd}× ${modelo(i.modelo).nome} · ${cor(i.cor).nome}${i.pastilha ? ' · c/ pastilha' : ''}`;
const badge = s => `<span class="badge b-${s.split(' ')[0]}">${s}</span>`;
const previsao = (lojaId, base = hoje()) => { const d = new Date(base + 'T12:00'); d.setDate(d.getDate() + 10 + loja(lojaId).prazoDias); return d.toISOString().slice(0, 10); };

const TABS_LOJA = [['catalogo', 'Catálogo'], ['carrinho', 'Carrinho'], ['pedidos', 'Meus pedidos'], ['financeiro', 'Financeiro'], ['garantia', 'Garantia']];
const TABS_ADMIN = [['admin', 'Pedidos'], ['admin/novo', 'Novo pedido'], ['admin/lojas', 'Lojas'], ['admin/resumo', 'Resumo']];

function route() {
  const r = location.hash.replace(/^#\/?/, '') || 'catalogo';
  const isAdmin = r.startsWith('admin');
  if (!isAdmin && !S.loja) return renderLogin();
  $('#top').hidden = $('#tabs').hidden = false;
  $('#who').textContent = isAdmin ? 'Área da fábrica · Belém/PA' : `${loja(S.loja).nome} · ${loja(S.loja).cidade}/${loja(S.loja).uf}`;
  $('#logout').textContent = isAdmin ? 'Ir p/ loja' : 'Sair';
  const tabs = isAdmin ? TABS_ADMIN : TABS_LOJA;
  $('#tabs').innerHTML = tabs.map(([h, t]) => `<a href="#/${h}" class="${r === h ? 'on' : ''}">${t}${h === 'carrinho' && S.cart.length ? ` (${S.cart.length})` : ''}</a>`).join('');
  const views = { catalogo: vCatalogo, carrinho: vCarrinho, pedidos: vPedidos, financeiro: vFinanceiro, garantia: vGarantia, admin: vAdmin, 'admin/resumo': vResumo, 'admin/lojas': vLojas, 'admin/novo': vNovoPedido };
  window.scrollTo(0, 0);
  if (r.startsWith('pagar/')) return vPagar(+r.split('/')[1]);
  (views[r] || vCatalogo)();
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
$('#logout').onclick = () => {
  if (location.hash.includes('admin')) { location.hash = '#/catalogo'; return; }
  S.loja = null; S.cart = []; save(); location.hash = '#/catalogo'; route();
};

/* ---------- LOGIN (visual) ---------- */
function renderLogin() {
  $('#top').hidden = $('#tabs').hidden = true;
  $('#app').innerHTML = `<div class="login card">
    <div class="logo">≈</div><h1>Portal do Revendedor</h1>
    <p class="muted">Pedidos de piscinas direto da fábrica em Belém/PA.</p>
    <label>Loja (simulação — escolha uma)</label>
    <select id="lg-loja">${S.lojas.filter(l => l.ativa !== false).map(l => `<option value="${l.id}">${l.nome} — ${l.cidade}/${l.uf}</option>`).join('')}</select>
    <label>CNPJ</label><input id="lg-cnpj" readonly>
    <label>Senha</label><input type="password" id="lg-senha" value="123456">
    <button id="lg-btn" style="width:100%;margin-top:1rem">Entrar</button>
    <p class="right"><a href="#/admin">Área da fábrica →</a></p>
    <span class="sim">Login apenas visual: não há autenticação real.</span></div>`;
  const sync = () => $('#lg-cnpj').value = loja($('#lg-loja').value).cnpj; sync();
  $('#lg-loja').onchange = sync;
  // AUTENTICAÇÃO REAL: POST /auth/login → token JWT/sessão no servidor.
  $('#lg-btn').onclick = () => {
    const l = loja($('#lg-loja').value); if (l.senha && $('#lg-senha').value !== l.senha) return toast('Senha incorreta'); S.loja = $('#lg-loja').value; save(); location.hash = '#/catalogo'; route(); };
}

/* ---------- CATÁLOGO ---------- */
function vCatalogo() {
  const linhas = [...new Set(DATA.modelos.map(m => m.linha))];
  $('#app').innerHTML = `<h1>Catálogo — tabela da fábrica</h1>
   <div class="row card"><input id="q" placeholder="Buscar modelo (ex.: Cancun)"><select id="fl"><option value="">Todas as linhas</option>${linhas.map(l => `<option>${l}</option>`).join('')}</select>
   <select id="fo"><option value="">Ordenar</option><option value="p">Menor preço</option><option value="P">Maior preço</option></select></div>
   <div class="grid" id="lista"></div>${S.cart.length ? `<a class="btn cartbtn" href="#/carrinho">Carrinho (${S.cart.length})</a>` : ''}`;
  const draw = () => {
    const q = $('#q').value.toLowerCase(), l = $('#fl').value, o = $('#fo').value;
    let ms = DATA.modelos.filter(m => (!l || m.linha === l) && (m.nome + m.medida).toLowerCase().includes(q));
    if (o) ms.sort((a, b) => o === 'p' ? a.preco - b.preco : b.preco - a.preco);
    $('#lista').innerHTML = ms.map(m => `<div class="card prod"><div class="pool"></div>
      <h3>${m.nome}</h3><div class="med">${m.medida} · ${m.litros.toLocaleString('pt-BR')} L</div>
      <div class="preco">${brl(m.preco)}</div>
      <label>Cor (opcional)</label><select data-cor="${m.id}">${DATA.cores.map(c => `<option value="${c.id}">${c.nome}${c.extra ? ' +' + brl(c.extra) : ''}</option>`).join('')}</select>
      <label><input type="checkbox" data-pas="${m.id}" style="width:auto"> ${DATA.pastilha.nome} +${brl(DATA.pastilha.preco)}</label>
      <div class="row" style="margin-top:.5rem"><input type="number" min="1" value="1" data-qtd="${m.id}" style="max-width:80px;min-width:60px"><button data-add="${m.id}">Adicionar</button></div></div>`).join('') || '<p class="muted">Nenhum modelo encontrado.</p>';
    document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
      const id = b.dataset.add;
      S.cart.push({ modelo: id, cor: $(`[data-cor="${id}"]`).value, pastilha: $(`[data-pas="${id}"]`).checked, qtd: Math.max(1, +$(`[data-qtd="${id}"]`).value || 1) });
      save(); toast(`${modelo(id).nome} adicionada ao carrinho`); route();
    });
  };
  ['#q', '#fl', '#fo'].forEach(s => $(s).oninput = draw); draw();
}

/* ---------- CARRINHO / FINALIZAÇÃO ---------- */
function vCarrinho() {
  if (!S.cart.length) { $('#app').innerHTML = `<div class="card"><h2>Carrinho vazio</h2><a class="btn" href="#/catalogo">Ver catálogo</a></div>`; return; }
  const l = loja(S.loja), tot = S.cart.reduce((s, i) => s + precoItem(i), 0);
  $('#app').innerHTML = `<h1>Carrinho</h1><div class="card"><table>${S.cart.map((i, k) => `<tr><td>${descItem(i)}</td><td class="right">${brl(precoItem(i))}</td><td><button class="sm sec" data-del="${k}">✕</button></td></tr>`).join('')}
    <tr><td><b>Total</b></td><td class="right tot">${brl(tot)}</td><td></td></tr></table></div>
    <div class="card"><h2>Entrega</h2>
      <label>Cidade de entrega</label><select id="cid">${S.lojas.map(x => `<option value="${x.id}" ${x.id === S.loja ? 'selected' : ''}>${x.cidade}/${x.uf}</option>`).join('')}</select>
      <p>Previsão estimada: <b id="prev"></b> <span class="muted">(10 dias de produção + frete)</span></p>
      <label>Observação</label><textarea id="obs" placeholder="Ex.: entregar pela manhã, contato do recebedor..."></textarea></div>
    <div class="card"><h2>Resumo</h2><p>${S.cart.length} item(ns) · Loja ${esc(l.nome)} · CNPJ ${l.cnpj}</p><p class="tot">${brl(tot)}</p>
      <button id="fin" style="width:100%">Ir para pagamento</button></div>`;
  const upd = () => $('#prev').textContent = dt(previsao($('#cid').value)); upd(); $('#cid').onchange = upd;
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { S.cart.splice(+b.dataset.del, 1); save(); route(); });
  $('#fin').onclick = () => {
    // BANCO DE DADOS: POST /pedidos — o servidor recalcula preços (nunca confiar no valor do navegador).
    const p = { num: S.nextNum++, loja: S.loja, cidadeEntrega: $('#cid').value, data: hoje(), itens: S.cart, pagamento: 'Aguardando pagamento', metodo: '', producao: 'Recebido', obs: $('#obs').value };
    S.pedidos.push(p); S.cart = []; save(); location.hash = `#/pagar/${p.num}`;
  };
}

/* ---------- PAGAMENTO SIMULADO (imita um gateway) ---------- */
function vPagar(num) {
  const p = S.pedidos.find(x => x.num === num); if (!p) return vPedidos();
  const tot = totalPedido(p); let met = p.metodo || 'Pix';
  const qr = () => { let h = '', seed = num * 9301; for (let i = 0; i < 441; i++) { seed = (seed * 9301 + 49297) % 233280; const x = i % 21, y = (i / 21) | 0, f = (x < 7 && y < 7) || (x > 13 && y < 7) || (x < 7 && y > 13); const k = f ? ((x % 6 === 0 || y % 6 === 0 || (x % 21 > 1 && x % 21 < 5 && y % 21 > 1 && y % 21 < 5)) || (x > 15 && x < 19 && y > 1 && y < 5) || (x > 1 && x < 5 && y > 15 && y < 19) || x === 14 && y < 7 || y === 14 && x < 7 ? 1 : 0) : seed / 233280 > .5; h += `<i class="${k ? 'k' : ''}"></i>`; } return h; };
  const draw = () => {
    let body = '';
    if (p.pagamento === 'Pago') body = `<h2 style="color:var(--ok)">✓ Pagamento aprovado</h2><p>Pedido #${num} enviado para produção.</p><a class="btn" href="#/pedidos">Ver meus pedidos</a>`;
    else {
      if (met === 'Pix') body = `<p class="muted">Escaneie o QR Code ou use o copia-e-cola. Expira em 30 min.</p><div class="qr">${qr()}</div>
        <div class="code">00020126580014BR.GOV.BCB.PIX0136FICTICIO-${num}-PISCINAS5204000053039865406${tot.toFixed(2)}5802BR6005BELEM62070503***6304ABCD</div>
        <button class="sec sm" id="cp" style="margin:.5rem 0">Copiar código</button>`;
      if (met === 'Boleto') body = `<p class="muted">Vencimento: ${dt(previsao(p.loja).slice(0, 8) + '28')}</p><div class="code">34191.79001 01043.510047 91020.150008 8 ${String(9000 + num)}${String(Math.round(tot * 100)).padStart(10, '0')}</div><p>Compensação em até 2 dias úteis.</p>`;
      if (met === 'Cartão') body = `<label>Número do cartão</label><input placeholder="4242 4242 4242 4242"><div class="row"><div><label>Validade</label><input placeholder="12/29"></div><div><label>CVV</label><input placeholder="123"></div></div>
        <label>Parcelas</label><select>${[1, 2, 3, 6, 10].map(n => `<option>${n}× de ${brl(tot / n)}</option>`).join('')}</select>`;
      body = `${p.pagamento === 'Recusado' ? `<p style="color:var(--err)"><b>Pagamento recusado.</b> Tente outro método.</p>` : ''}
        <div class="methods">${['Pix', 'Boleto', 'Cartão'].map(m => `<button data-m="${m}" class="${m === met ? 'on' : ''}">${m}</button>`).join('')}</div>
        <div style="margin-top:1rem">${body}</div>
        <div class="row" style="margin-top:1rem"><button class="ok" id="ap">Simular pagamento aprovado</button><button class="err" id="rc">Simular recusa</button></div>
        <p class="sim" style="margin-top:.8rem">Simulação: nenhum valor é cobrado.</p>`;
    }
    $('#app').innerHTML = `<div class="gw"><div class="gwhead"><span>🔒 PagSimulado · checkout seguro</span><span>${badge(p.pagamento)}</span></div>
      <div class="card"><p class="muted" style="margin:0">Piscinas Guajará Ind. Ltda · Pedido #${num}</p><p class="tot">${brl(tot)}</p>${body}</div></div>`;
    document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { met = b.dataset.m; draw(); });
    $('#cp') && ($('#cp').onclick = () => { navigator.clipboard?.writeText('pix-ficticio'); toast('Código copiado'); });
    /* GATEWAY REAL (Mercado Pago / Asaas / Stripe):
     * 1. O servidor cria a cobrança na API do gateway (POST /payments) e devolve QR/linha digitável/token do cartão.
     * 2. A confirmação NÃO vem do navegador: o gateway chama um WEBHOOK no servidor (ex.: POST /webhooks/pagamento),
     *    que valida a assinatura, atualiza o pedido para "Pago" no banco e só então libera a produção.
     * 3. A tela consulta o status (polling ou websocket). Os botões abaixo substituem esse fluxo. */
    $('#ap') && ($('#ap').onclick = () => { p.pagamento = 'Pago'; p.metodo = met; p.pagoEm = hoje(); save(); toast('Pagamento aprovado'); draw(); });
    $('#rc') && ($('#rc').onclick = () => { p.pagamento = 'Recusado'; p.metodo = met; save(); toast('Pagamento recusado'); draw(); });
  };
  draw();
}

/* ---------- MEUS PEDIDOS ---------- */
function vPedidos() {
  const ps = S.pedidos.filter(p => p.loja === S.loja).sort((a, b) => b.num - a.num);
  $('#app').innerHTML = `<h1>Meus pedidos</h1>` + (ps.map(p => {
    const k = DATA.statusProducao.indexOf(p.producao);
    return `<div class="card"><div class="row"><h2 style="flex:2">#${p.num} <span class="muted" style="font-size:.85rem">${dt(p.data)}</span></h2><div class="right tot">${brl(totalPedido(p))}</div></div>
     <ul>${p.itens.map(i => `<li>${descItem(i)}</li>`).join('')}</ul>
     <p>Pagamento: ${badge(p.pagamento)} ${p.metodo ? `<span class="muted">(${p.metodo})</span>` : ''} &nbsp; Produção: ${badge(p.producao)}</p>
     <div class="steps">${DATA.statusProducao.map((_, j) => `<i class="${j <= k ? 'on' : ''}"></i>`).join('')}</div>
     <small class="muted">Previsão de entrega: ${dt(previsao(p.cidadeEntrega || p.loja, p.data))}</small>
     <div class="row" style="margin-top:.6rem">${p.pagamento !== 'Pago' ? `<a class="btn" href="#/pagar/${p.num}">Pagar agora</a>` : ''}<button class="sec" data-rep="${p.num}">Repetir pedido</button></div></div>`;
  }).join('') || '<p class="muted">Nenhum pedido ainda.</p>');
  document.querySelectorAll('[data-rep]').forEach(b => b.onclick = () => {
    S.cart.push(...JSON.parse(JSON.stringify(S.pedidos.find(x => x.num === +b.dataset.rep).itens))); save(); location.hash = '#/carrinho';
  });
}

/* ---------- FINANCEIRO ---------- */
function vFinanceiro() {
  const ps = S.pedidos.filter(p => p.loja === S.loja);
  const pagos = ps.filter(p => p.pagamento === 'Pago'), abertos = ps.filter(p => p.pagamento !== 'Pago');
  const soma = a => a.reduce((s, p) => s + totalPedido(p), 0);
  $('#app').innerHTML = `<h1>Financeiro</h1><div class="kpis"><div class="card kpi">Total pago<b>${brl(soma(pagos))}</b></div><div class="card kpi">Saldo em aberto<b style="color:var(--warn)">${brl(soma(abertos))}</b></div></div>
   <div class="card"><h2>Em aberto</h2>${abertos.length ? `<table>${abertos.map(p => `<tr><td>#${p.num}<br><small class="muted">${dt(p.data)}</small></td><td>${badge(p.pagamento)}</td><td class="right">${brl(totalPedido(p))}</td><td><button class="sm sec" data-bol="${p.num}">2ª via boleto</button></td></tr>`).join('')}</table>` : '<p class="muted">Nada em aberto.</p>'}</div>
   <div class="card"><h2>Pagamentos feitos</h2><table>${pagos.map(p => `<tr><td>#${p.num}</td><td>${p.metodo}</td><td>${dt(p.pagoEm || p.data)}</td><td class="right">${brl(totalPedido(p))}</td></tr>`).join('') || '<tr><td class="muted">Nenhum.</td></tr>'}</table></div><div id="bol"></div>`;
  document.querySelectorAll('[data-bol]').forEach(b => b.onclick = () => {
    const p = ps.find(x => x.num === +b.dataset.bol);
    // GATEWAY REAL: GET /payments/{id}/boleto → PDF gerado pelo gateway/banco.
    $('#bol').innerHTML = `<div class="card"><h2>2ª via — Pedido #${p.num}</h2><p>Beneficiário: Piscinas Guajará Ind. Ltda · Belém/PA</p><p>Pagador: ${esc(loja(p.loja).nome)} · ${loja(p.loja).cnpj}</p><p class="tot">${brl(totalPedido(p))}</p><div class="code">34191.79001 01043.510047 91020.150008 8 ${9000 + p.num}${String(Math.round(totalPedido(p) * 100)).padStart(10, '0')}</div><p class="sim">Boleto fictício — não pagar.</p><button onclick="print()">Imprimir</button></div>`;
    $('#bol').scrollIntoView({ behavior: 'smooth' });
  });
}

/* ---------- GARANTIA ---------- */
function vGarantia() {
  const gs = S.garantias.filter(g => g.loja === S.loja);
  $('#app').innerHTML = `<h1>Garantia</h1><form class="card" id="fg"><h2>Abrir pedido de garantia</h2>
   <label>Modelo</label><select name="modelo" required>${DATA.modelos.map(m => `<option value="${m.id}">${m.nome}</option>`).join('')}</select>
   <label>NF de origem</label><input name="nf" required placeholder="Ex.: 000123456">
   <label>Cliente final / endereço (opcional)</label><input name="cliente">
   <label>Defeito</label><textarea name="defeito" required placeholder="Descreva o problema, quando apareceu..."></textarea>
   <label>Foto do defeito</label><input type="file" name="foto" accept="image/*">
   <button style="margin-top:1rem;width:100%">Enviar solicitação</button></form>
   <div class="card"><h2>Solicitações abertas</h2>${gs.map(g => `<p><b>${g.protocolo}</b> · ${modelo(g.modelo).nome} · NF ${esc(g.nf)} · ${dt(g.data)} ${badge('Em análise')}<br><small class="muted">${esc(g.defeito)}${g.foto ? ' · 📷 ' + esc(g.foto) : ''}</small></p>`).join('') || '<p class="muted">Nenhuma.</p>'}</div>`;
  $('#fg').onsubmit = e => {
    e.preventDefault(); const f = new FormData(e.target);
    // BANCO/ARQUIVOS: a foto iria para um storage (S3, Supabase Storage etc.) e a solicitação para POST /garantias.
    // Aqui guardamos só o nome do arquivo.
    S.garantias.push({ protocolo: 'GAR-' + (2000 + S.garantias.length + 1), loja: S.loja, modelo: f.get('modelo'), nf: f.get('nf'), defeito: f.get('defeito'), foto: f.get('foto')?.name || '', data: hoje() });
    save(); toast('Garantia registrada'); route();
  };
}

/* ---------- ADMIN: PEDIDOS ---------- */
function vAdmin() {
  const cidades = [...new Set(S.lojas.map(l => l.cidade))];
  $('#app').innerHTML = `<h1>Pedidos — todas as lojas</h1>
   <div class="card row"><select id="fl"><option value="">Todas as lojas</option>${S.lojas.map(l => `<option value="${l.id}">${l.nome}</option>`).join('')}</select>
   <select id="fc"><option value="">Todas as cidades</option>${cidades.map(c => `<option>${c}</option>`).join('')}</select>
   <select id="fs"><option value="">Todos os status</option><optgroup label="Pagamento">${DATA.statusPagamento.map(s => `<option>${s}</option>`).join('')}</optgroup><optgroup label="Produção">${DATA.statusProducao.map(s => `<option>${s}</option>`).join('')}</optgroup></select>
   <button id="csv" class="sec">Exportar CSV</button></div><div class="card tablewrap" id="tb"></div>
   <button class="sec sm" id="reset">Restaurar dados de exemplo</button>`;
  const filtrar = () => S.pedidos.filter(p => (!$('#fl').value || p.loja === $('#fl').value) && (!$('#fc').value || loja(p.cidadeEntrega || p.loja).cidade === $('#fc').value) && (!$('#fs').value || [p.pagamento, p.producao].includes($('#fs').value))).sort((a, b) => b.num - a.num);
  const draw = () => {
    $('#tb').innerHTML = `<table><tr><th>Nº</th><th>Loja / cidade</th><th>Itens</th><th>Valor</th><th>Pagamento</th><th>Produção</th></tr>${filtrar().map(p => `<tr>
      <td><b>#${p.num}</b><br><small class="muted">${dt(p.data)}</small></td>
      <td>${esc(loja(p.loja).nome)}<br><small class="muted">${loja(p.cidadeEntrega || p.loja).cidade}</small></td>
      <td><small>${p.itens.map(descItem).join('<br>')}</small>${p.obs ? `<br><small class="muted">Obs: ${esc(p.obs)}</small>` : ''}</td>
      <td>${brl(totalPedido(p))}</td>
      <td>${badge(p.pagamento)}<br><small class="muted">${p.metodo || '—'}</small>${p.pagamento !== 'Pago' ? `<br><button class="sm ok" data-conf="${p.num}">Conferir/baixar</button>` : ''}</td>
      <td><select data-prod="${p.num}">${DATA.statusProducao.map(s => `<option ${s === p.producao ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <br><button class="sm sec" data-ex="${p.num}" style="margin-top:.3rem">Excluir</button></td></tr>`).join('')}</table>`;
    document.querySelectorAll('[data-prod]').forEach(s => s.onchange = () => {
      const p = S.pedidos.find(x => x.num === +s.dataset.prod); p.producao = s.value; save(); toast(`#${p.num}: ${s.value}`);
      // NF-e: ao mudar para "Pronto"/"Em transporte", o servidor emitiria a NF-e via ERP ou API (ex.: Focus NFe, eNotas, NFE.io)
      // e anexaria XML/DANFE ao pedido. Também dispararia aviso à loja (e-mail/WhatsApp).
      if (s.value === 'Em transporte') toast(`#${p.num}: NF-e seria emitida aqui (simulação)`);
    });
    document.querySelectorAll('[data-conf]').forEach(b => b.onclick = () => {
      // Em produção, a conferência viria do webhook do gateway / conciliação bancária, não de um clique.
      const p = S.pedidos.find(x => x.num === +b.dataset.conf); p.pagamento = 'Pago'; p.pagoEm = hoje(); p.metodo ||= 'Boleto'; save(); toast(`#${p.num} marcado como pago`); draw();
    });
    document.querySelectorAll('[data-ex]').forEach(b => b.onclick = () => {
      if (!confirm(`Excluir o pedido #${b.dataset.ex}?`)) return;
      S.pedidos = S.pedidos.filter(x => x.num !== +b.dataset.ex); save(); toast('Pedido excluído'); draw();
    });
  };
  ['#fl', '#fc', '#fs'].forEach(s => $(s).onchange = draw); draw();
  $('#csv').onclick = () => {
    const rows = [['numero', 'data', 'loja', 'cidade', 'itens', 'valor', 'pagamento', 'metodo', 'producao', 'obs']].concat(filtrar().map(p => [p.num, p.data, loja(p.loja).nome, loja(p.cidadeEntrega || p.loja).cidade, p.itens.map(descItem).join(' | '), totalPedido(p).toFixed(2).replace('.', ','), p.pagamento, p.metodo, p.producao, p.obs]));
    const csv = '\uFEFF' + rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `pedidos-${hoje()}.csv`; a.click();
  };
  $('#reset').onclick = () => { if (confirm('Apagar tudo e voltar aos dados de exemplo?')) { localStorage.removeItem(KEY); S = load(); route(); } };
}

/* ---------- ADMIN: RESUMO ---------- */
function vResumo() {
  const aRec = S.pedidos.filter(p => p.pagamento !== 'Pago').reduce((s, p) => s + totalPedido(p), 0);
  const rec = S.pedidos.filter(p => p.pagamento === 'Pago').reduce((s, p) => s + totalPedido(p), 0);
  const porModelo = {}; S.pedidos.forEach(p => p.itens.forEach(i => porModelo[i.modelo] = (porModelo[i.modelo] || 0) + i.qtd));
  const max = Math.max(...Object.values(porModelo), 1);
  const emProd = S.pedidos.filter(p => p.producao === 'Em produção').length;
  $('#app').innerHTML = `<h1>Resumo da fábrica</h1><div class="kpis">
   <div class="card kpi">A receber<b style="color:var(--warn)">${brl(aRec)}</b></div><div class="card kpi">Recebido<b style="color:var(--ok)">${brl(rec)}</b></div>
   <div class="card kpi">Pedidos<b>${S.pedidos.length}</b></div><div class="card kpi">Em produção<b>${emProd}</b></div></div>
   <div class="card"><h2>Unidades por modelo</h2><table>${Object.entries(porModelo).sort((a, b) => b[1] - a[1]).map(([m, q]) => `<tr><td style="width:35%">${modelo(m).nome}</td><td><div class="bar" style="width:${q / max * 100}%"></div></td><td class="right" style="width:40px">${q}</td></tr>`).join('')}</table></div>`;
}

/* ---------- ADMIN: CADASTRO DE LOJAS ---------- */
// BANCO DE DADOS: tabela "lojas" (POST/PUT /lojas). Senha nunca em texto puro: guardar hash (bcrypt) no servidor.
function vLojas(editId) {
  const e = S.lojas.find(l => l.id === editId) || {};
  $('#app').innerHTML = `<h1>Lojas revendedoras</h1>
   <form class="card" id="fl"><h2>${e.id ? 'Editar ' + esc(e.nome) : 'Cadastrar nova loja'}</h2>
    <div class="row"><div><label>Nome da loja *</label><input name="nome" required value="${esc(e.nome)}"></div><div><label>CNPJ *</label><input name="cnpj" required placeholder="00.000.000/0001-00" value="${esc(e.cnpj)}"></div></div>
    <div class="row"><div><label>Cidade *</label><input name="cidade" required value="${esc(e.cidade)}"></div><div><label>UF *</label><input name="uf" required maxlength="2" value="${esc(e.uf)}"></div><div><label>Prazo de frete (dias)</label><input name="prazoDias" type="number" min="1" value="${e.prazoDias || 10}"></div></div>
    <div class="row"><div><label>Responsável</label><input name="contato" value="${esc(e.contato)}"></div><div><label>WhatsApp</label><input name="fone" value="${esc(e.fone)}"></div><div><label>E-mail</label><input name="email" type="email" value="${esc(e.email)}"></div></div>
    <label>Senha de acesso ao portal ${e.id ? '(deixe em branco para manter)' : ''}</label><input name="senha" type="text" placeholder="padrão: 123456">
    <div class="row" style="margin-top:1rem"><button>${e.id ? 'Salvar alterações' : 'Cadastrar loja'}</button>${e.id ? '<a class="btn sec" href="#/admin/lojas" id="cancel" style="background:var(--claro);color:var(--azul)">Cancelar</a>' : ''}</div></form>
   <div class="card tablewrap"><table><tr><th>Loja</th><th>Cidade</th><th>Contato</th><th>Pedidos</th><th>Situação</th><th></th></tr>
   ${S.lojas.map(l => `<tr><td><b>${esc(l.nome)}</b><br><small class="muted">${esc(l.cnpj)} · ${l.id}</small></td><td>${esc(l.cidade)}/${esc(l.uf)}<br><small class="muted">frete ${l.prazoDias} dias</small></td>
     <td>${esc(l.contato || '—')}<br><small class="muted">${esc(l.fone || '')}</small></td><td>${S.pedidos.filter(p => p.loja === l.id).length}</td>
     <td>${l.ativa === false ? '<span class="badge b-Recusado">Inativa</span>' : '<span class="badge b-Pago">Ativa</span>'}</td>
     <td><button class="sm sec" data-ed="${l.id}">Editar</button> <button class="sm sec" data-at="${l.id}">${l.ativa === false ? 'Ativar' : 'Desativar'}</button></td></tr>`).join('')}</table></div>`;
  $('#fl').onsubmit = ev => {
    ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target));
    f.uf = f.uf.toUpperCase(); f.prazoDias = +f.prazoDias || 10; if (!f.senha) delete f.senha;
    if (S.lojas.some(l => l.cnpj === f.cnpj && l.id !== e.id)) return toast('Já existe loja com esse CNPJ');
    if (e.id) Object.assign(e, f); else S.lojas.push({ id: 'L' + String(S.lojas.length + 1).padStart(2, '0') + Date.now().toString().slice(-3), ativa: true, ...f });
    save(); toast(e.id ? 'Loja atualizada' : 'Loja cadastrada'); location.hash = '#/admin/lojas'; vLojas();
  };
  document.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { vLojas(b.dataset.ed); window.scrollTo(0, 0); });
  document.querySelectorAll('[data-at]').forEach(b => b.onclick = () => { const l = loja(b.dataset.at); l.ativa = l.ativa === false; save(); vLojas(); });
}

/* ---------- ADMIN: LANÇAR PEDIDO (ex.: recebido por telefone/WhatsApp) ---------- */
function vNovoPedido() {
  const itens = [];
  $('#app').innerHTML = `<h1>Lançar pedido para uma loja</h1><div class="card">
    <label>Loja</label><select id="nl">${S.lojas.filter(l => l.ativa !== false).map(l => `<option value="${l.id}">${esc(l.nome)} — ${esc(l.cidade)}</option>`).join('')}</select>
    <div class="row"><div><label>Modelo</label><select id="nm">${DATA.modelos.map(m => `<option value="${m.id}">${m.nome} — ${brl(m.preco)}</option>`).join('')}</select></div>
    <div><label>Cor</label><select id="nc">${DATA.cores.map(c => `<option value="${c.id}">${c.nome}</option>`).join('')}</select></div>
    <div style="max-width:90px"><label>Qtd</label><input id="nq" type="number" min="1" value="1"></div></div>
    <label><input type="checkbox" id="np" style="width:auto"> Com pastilha</label>
    <button class="sec" id="nadd" style="margin-top:.5rem">+ Adicionar item</button>
    <div id="nlist" style="margin-top:1rem"></div>
    <div class="row"><div><label>Pagamento</label><select id="npg">${DATA.statusPagamento.map(s => `<option>${s}</option>`).join('')}</select></div><div><label>Método</label><select id="nmt"><option>Boleto</option><option>Pix</option><option>Cartão</option></select></div></div>
    <label>Observação</label><textarea id="nobs"></textarea>
    <button id="nsave" style="width:100%;margin-top:1rem">Salvar pedido</button></div>`;
  const draw = () => $('#nlist').innerHTML = itens.length ? `<table>${itens.map((i, k) => `<tr><td>${descItem(i)}</td><td class="right">${brl(precoItem(i))}</td><td><button class="sm sec" data-rm="${k}">✕</button></td></tr>`).join('')}<tr><td><b>Total</b></td><td class="right tot">${brl(itens.reduce((s, i) => s + precoItem(i), 0))}</td><td></td></tr></table>` : '<p class="muted">Nenhum item adicionado.</p>';
  $('#nlist').onclick = ev => { if (ev.target.dataset.rm) { itens.splice(+ev.target.dataset.rm, 1); draw(); } };
  $('#nadd').onclick = () => { itens.push({ modelo: $('#nm').value, cor: $('#nc').value, pastilha: $('#np').checked, qtd: Math.max(1, +$('#nq').value || 1) }); draw(); };
  $('#nsave').onclick = () => {
    if (!itens.length) return toast('Adicione ao menos um item');
    const pg = $('#npg').value;
    S.pedidos.push({ num: S.nextNum++, loja: $('#nl').value, data: hoje(), itens, pagamento: pg, metodo: $('#nmt').value, pagoEm: pg === 'Pago' ? hoje() : undefined, producao: 'Recebido', obs: $('#nobs').value });
    save(); toast('Pedido lançado'); location.hash = '#/admin';
  };
  draw();
}

// Mostra o erro na tela em vez de deixar a página em branco.
window.addEventListener('error', e => { $('#app').innerHTML = `<div class="card"><h2>Ops, algo deu errado</h2><p class="muted">${esc(e.message)}</p><button onclick="localStorage.removeItem(KEY);location.hash='';location.reload()">Limpar dados e recarregar</button></div>`; });
try { route(); } catch (err) { dispatchEvent(new ErrorEvent('error', { message: err.message })); }
