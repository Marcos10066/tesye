/* Dados fictícios do protótipo.
 * BANCO DE DADOS: em produção, tudo isto viria de uma API (ex.: Node/PHP + PostgreSQL/MySQL).
 * Tabelas sugeridas: modelos, lojas, pedidos, itens_pedido, pagamentos, garantias.
 */
const DATA = {
  modelos: [
    { id: 'cancun8',   nome: 'Cancun 8',   linha: 'Cancun',  medida: '6,00 x 3,00 x 1,40 m', litros: 21000, preco: 18900 },
    { id: 'cancun10',  nome: 'Cancun 10',  linha: 'Cancun',  medida: '7,50 x 3,50 x 1,40 m', litros: 31000, preco: 23400 },
    { id: 'bonaire8',  nome: 'Bonaire 8',  linha: 'Bonaire', medida: '6,00 x 3,20 x 1,35 m', litros: 22000, preco: 19700 },
    { id: 'bonaire6',  nome: 'Bonaire 6',  linha: 'Bonaire', medida: '5,00 x 2,60 x 1,30 m', litros: 14500, preco: 15200 },
    { id: 'aruba5',    nome: 'Aruba 5',    linha: 'Aruba',   medida: '4,50 x 2,30 x 1,20 m', litros: 10500, preco: 11900 },
    { id: 'aruba7',    nome: 'Aruba 7',    linha: 'Aruba',   medida: '5,80 x 2,80 x 1,30 m', litros: 18000, preco: 16800 },
    { id: 'marajo9',   nome: 'Marajó 9',   linha: 'Marajó',  medida: '7,00 x 3,30 x 1,40 m', litros: 28000, preco: 21500 },
    { id: 'marajo12',  nome: 'Marajó 12',  linha: 'Marajó',  medida: '8,50 x 4,00 x 1,50 m', litros: 45000, preco: 29800 },
    { id: 'spa22',     nome: 'Spa Tapajós',linha: 'Spa',     medida: '2,20 x 2,20 x 0,90 m', litros: 3200,  preco: 9400 },
    { id: 'prainha4',  nome: 'Prainha 4',  linha: 'Prainha', medida: '4,00 x 2,00 x 0,60 m', litros: 4300,  preco: 7600 }
  ],
  cores: [ { id: 'azul', nome: 'Azul Caribe', extra: 0 }, { id: 'verde', nome: 'Verde Amazônia', extra: 600 }, { id: 'areia', nome: 'Areia', extra: 600 }, { id: 'grafite', nome: 'Grafite', extra: 900 } ],
  pastilha: { nome: 'Faixa de pastilha (borda)', preco: 1350 },
  lojas: [
    { id: 'L01', nome: 'Piscinas Rio Negro', cidade: 'Manaus',    uf: 'AM', cnpj: '12.345.678/0001-01', prazoDias: 12 },
    { id: 'L02', nome: 'Lazer Roraima',      cidade: 'Boa Vista', uf: 'RR', cnpj: '23.456.789/0001-02', prazoDias: 15 },
    { id: 'L03', nome: 'AquaMeio do Mundo',  cidade: 'Macapá',    uf: 'AP', cnpj: '34.567.890/0001-03', prazoDias: 9 },
    { id: 'L04', nome: 'Ilha Piscinas',      cidade: 'São Luís',  uf: 'MA', cnpj: '45.678.901/0001-04', prazoDias: 7 },
    { id: 'L05', nome: 'Tapajós Lazer',      cidade: 'Santarém',  uf: 'PA', cnpj: '56.789.012/0001-05', prazoDias: 8 }
  ],
  pedidos: [
    { num: 1001, loja: 'L01', data: '2026-11-03', itens: [{ modelo: 'cancun10', cor: 'azul', pastilha: true, qtd: 2 }], pagamento: 'Pago', metodo: 'Pix', producao: 'Entregue', obs: '' },
    { num: 1002, loja: 'L02', data: '2026-11-10', itens: [{ modelo: 'bonaire8', cor: 'verde', pastilha: false, qtd: 1 }], pagamento: 'Pago', metodo: 'Boleto', producao: 'Em transporte', obs: 'Entregar após 14h' },
    { num: 1003, loja: 'L03', data: '2026-11-18', itens: [{ modelo: 'aruba5', cor: 'azul', pastilha: false, qtd: 3 }], pagamento: 'Aguardando pagamento', metodo: 'Boleto', producao: 'Recebido', obs: '' },
    { num: 1004, loja: 'L04', data: '2026-11-22', itens: [{ modelo: 'marajo12', cor: 'grafite', pastilha: true, qtd: 1 }, { modelo: 'spa22', cor: 'azul', pastilha: false, qtd: 1 }], pagamento: 'Pago', metodo: 'Cartão', producao: 'Pronto', obs: '' },
    { num: 1005, loja: 'L05', data: '2026-11-29', itens: [{ modelo: 'cancun8', cor: 'areia', pastilha: true, qtd: 2 }], pagamento: 'Recusado', metodo: 'Cartão', producao: 'Recebido', obs: 'Cliente pediu urgência' },
    { num: 1006, loja: 'L01', data: '2026-12-04', itens: [{ modelo: 'prainha4', cor: 'azul', pastilha: false, qtd: 4 }], pagamento: 'Pago', metodo: 'Pix', producao: 'Em produção', obs: '' },
    { num: 1007, loja: 'L02', data: '2026-12-09', itens: [{ modelo: 'cancun10', cor: 'azul', pastilha: false, qtd: 1 }], pagamento: 'Aguardando pagamento', metodo: 'Pix', producao: 'Recebido', obs: '' },
    { num: 1008, loja: 'L04', data: '2026-12-15', itens: [{ modelo: 'aruba7', cor: 'verde', pastilha: true, qtd: 2 }], pagamento: 'Aguardando pagamento', metodo: 'Boleto', producao: 'Recebido', obs: '' }
  ],
  statusProducao: ['Recebido', 'Em produção', 'Pronto', 'Em transporte', 'Entregue'],
  statusPagamento: ['Aguardando pagamento', 'Pago', 'Recusado']
};
