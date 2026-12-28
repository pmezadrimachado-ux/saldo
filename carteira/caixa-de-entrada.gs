/**
 * Pede permissão só para esta planilha, e não para todas.
 * @OnlyCurrentDoc
 */

// Caixa de entrada do Saldo.
// Cole este código em Extensões > Apps Script, numa planilha nova do Google.
// O atalho do iPhone manda cada compra para cá; o Saldo busca quando abre.
// O endereço gerado em "Implantar" é secreto: quem tem, lê e escreve na caixa.

const ABA = 'Compras';
const COLUNAS = ['id', 'quando', 'valor', 'loja', 'cartao'];
const MAXIMO = 300; // quantas compras recentes o Saldo recebe

function aba_() {
  const p = SpreadsheetApp.getActiveSpreadsheet();
  let a = p.getSheetByName(ABA);
  if (!a) {
    a = p.insertSheet(ABA);
    a.getRange('A:E').setNumberFormat('@'); // tudo como texto
    a.getRange(1, 1, 1, COLUNAS.length).setValues([COLUNAS]);
    a.setFrozenRows(1);
  }
  return a;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// Rode esta função uma vez para criar a aba e dar a permissão.
function preparar() { aba_(); }

// O atalho manda { valor, loja, cartao }.
function doPost(e) {
  let c;
  try { c = JSON.parse(e.postData.contents); } catch (erro) { return json_({ ok: false, erro: 'formato' }); }
  // Aceita "Valor" e "cartão": o teclado do iPhone gosta de pôr maiúscula e acento.
  c = Object.fromEntries(Object.entries(c || {}).map(([k, v]) => [k.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(), v]));
  const texto = v => String(v == null ? '' : v).trim().slice(0, 200);
  const valor = texto(c.valor), loja = texto(c.loja), cartao = texto(c.cartao);
  if (!valor && !loja) return json_({ ok: true, teste: true }); // atalho rodado sem compra
  const trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    const a = aba_(), n = a.getLastRow() + 1;
    const quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', "yyyy-MM-dd'T'HH:mm:ss");
    a.getRange(n, 1, 1, COLUNAS.length).setNumberFormat('@').setValues([[Utilities.getUuid(), quando, valor, loja, cartao]]);
  } finally { trava.releaseLock(); }
  return json_({ ok: true });
}

// O Saldo lê as compras mais recentes.
function doGet() {
  const a = aba_(), ultima = a.getLastRow(), n = Math.min(MAXIMO, ultima - 1);
  const linhas = n > 0 ? a.getRange(ultima - n + 1, 1, n, COLUNAS.length).getDisplayValues() : [];
  const compras = linhas.filter(l => l[0]).map(l => ({ id: l[0], quando: l[1], valor: l[2], loja: l[3], cartao: l[4] }));
  return json_({ app: 'saldo-caixa', versao: 1, compras });
}
