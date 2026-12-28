// Regras de dinheiro do Saldo. Funções puras, sem tela e sem banco de dados.
// Todo valor é em centavos inteiros. Datas são 'AAAA-MM-DD' e meses são 'AAAA-MM'.
//
// Contas: corrente, cartao, reserva, vale.
// Lançamento (tx):
//   { id, d, t, v, desc, cat, ac?, de?, para?, comp? }
//   t = 'd' despesa (ac), 'r' receita (ac), 't' transferência (de → para),
//       'a' ajuste de saldo (ac, v com sinal)
//   comp = fatura (mês de vencimento 'AAAA-MM') de uma compra no cartão,
//          de um pagamento de fatura ou de um ajuste no cartão.
//   est, orig = estorno no cartão: a compra (id) e a categoria que ele devolve.
//   Data depois de hoje = agendado: só mexe no saldo quando o dia chega.

export const CONTAS = ['corrente', 'cartao', 'reserva', 'vale'];

// ---------- datas ----------
const pad = n => String(n).padStart(2, '0');
export const ymd = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
export const hoje = () => ymd(new Date());
export const mesKey = d => d.slice(0, 7);
export const ultimoDia = (y, m) => new Date(y, m, 0).getDate(); // m de 1 a 12
export function somaMeses(key, n) {
  const [y, m] = key.split('-').map(Number);
  const i = y * 12 + (m - 1) + n;
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`;
}
export function somaDias(d, n) {
  const [y, m, dd] = d.split('-').map(Number);
  return ymd(new Date(y, m - 1, dd + n));
}
export function diasEntre(a, b) { // b − a, em dias
  const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5);
}
export const diaNoMes = (key, dia) => {
  const [y, m] = key.split('-').map(Number);
  return `${key}-${pad(Math.min(dia, ultimoDia(y, m)))}`;
};

// ---------- fatura do cartão ----------
// A fatura leva o nome do mês em que vence. Compras a partir do dia de
// fechamento (o "melhor dia de compra") já caem na fatura seguinte.
const venceNoMesSeguinte = c => c.vence <= c.fecha;

export function faturaDe(d, cartao) {
  const k = mesKey(d), dia = Number(d.slice(8));
  const fech = Number(diaNoMes(k, cartao.fecha).slice(8));
  const mesFecha = dia < fech ? k : somaMeses(k, 1);
  return venceNoMesSeguinte(cartao) ? somaMeses(mesFecha, 1) : mesFecha;
}
export const fechamentoDe = (key, cartao) =>
  diaNoMes(venceNoMesSeguinte(cartao) ? somaMeses(key, -1) : key, cartao.fecha);
export const vencimentoDe = (key, cartao) => diaNoMes(key, cartao.vence);

// Quanto cada fatura soma: saldo inicial + compras + ajustes − pagamentos.
// Com "ate", ignora o que está agendado para depois desse dia.
export function faturas(st, ate) {
  const f = {};
  const add = (k, v) => { f[k] = (f[k] || 0) + v; };
  for (const [k, v] of Object.entries(st.cfg.faturasIni || {})) add(k, v);
  for (const x of st.tx) {
    if (x.pre || (ate && x.d > ate)) continue;
    if (x.t === 'd' && x.ac === 'cartao') add(x.comp, x.v);
    else if (x.t === 'a' && x.ac === 'cartao') add(x.comp, x.v);
    else if (x.t === 'r' && x.ac === 'cartao') add(x.comp, -x.v); // estorno
    else if (x.t === 't' && x.para === 'cartao') add(x.comp, -x.v);
  }
  return f;
}

// Situação do cartão hoje: a fatura aberta e as fechadas que ainda devem algo.
export function situacaoCartao(st, dia) {
  const c = st.cfg.cartao;
  const fs = faturas(st), agora = faturas(st, dia); // fs já conta um pagamento agendado
  const aberta = faturaDe(dia, c);
  const pagar = Object.keys(fs).filter(k => k < aberta && fs[k] > 0).sort().map(k => ({
    key: k, total: fs[k], vence: vencimentoDe(k, c), dias: diasEntre(dia, vencimentoDe(k, c)),
  }));
  const divida = Object.values(agora).reduce((a, b) => a + b, 0);
  // Compra futura no cartão já ocupa o limite; pagamento futuro ainda não libera.
  const futuro = st.tx.reduce((a, x) => a + (x.t === 'd' && x.ac === 'cartao' && !x.pre && x.d > dia ? x.v : 0), 0);
  return {
    aberta, total: agora[aberta] || 0, agendado: (fs[aberta] || 0) - (agora[aberta] || 0),
    fecha: fechamentoDe(aberta, c), vence: vencimentoDe(aberta, c),
    pagar, divida, disponivel: c.limite ? c.limite - divida - futuro : null,
  };
}

// Fatura que um pagamento quita por padrão: a mais antiga com valor a pagar.
export function faturaParaPagar(st, dia) {
  const fs = faturas(st), aberta = faturaDe(dia, st.cfg.cartao);
  const ks = Object.keys(fs).filter(k => fs[k] > 0 && k <= aberta).sort();
  return ks[0] || aberta;
}

// ---------- saldos ----------
// Com "ate", ignora o que está agendado para depois desse dia.
export function saldos(st, ate) {
  const ini = st.cfg.ini || {};
  const s = { corrente: ini.corrente || 0, reserva: ini.reserva || 0, vale: ini.vale || 0 };
  for (const x of st.tx) {
    if (x.pre) continue; // de antes do início: já está no saldo inicial
    if (ate && x.d > ate) continue; // agendado
    if (x.t === 'd' && x.ac !== 'cartao') s[x.ac] -= x.v;
    else if (x.t === 'r' && x.ac !== 'cartao') s[x.ac] += x.v;
    else if (x.t === 'a' && x.ac !== 'cartao') s[x.ac] += x.v;
    else if (x.t === 't') {
      if (x.de !== 'cartao') s[x.de] -= x.v;
      if (x.para !== 'cartao') s[x.para] += x.v;
    }
  }
  s.cartao = st.cfg.cartao ? Object.values(faturas(st, ate)).reduce((a, b) => a + b, 0) : 0;
  return s;
}

// O número principal: o que é "realmente seu" = corrente − o que deve no cartão.
export function saldoLivre(st, ate) {
  const s = saldos(st, ate);
  return s.corrente - Math.max(0, s.cartao);
}

// ---------- mês ----------
// O mês financeiro começa no dia cfg.mesDia (1 a 28; o padrão é 1). Ele leva o
// nome do mês em que tem mais dias: de 5 dez a 4 jan é dezembro, e de 25 dez
// a 24 jan é janeiro.
export const diaInicio = cfg => cfg?.mesDia || 1;
export function mesFin(d, cfg) {
  const ini = diaInicio(cfg), k = mesKey(d);
  return somaMeses(k, (Number(d.slice(8)) >= ini ? 0 : -1) + (ini > 15 ? 1 : 0));
}
export function periodo(mes, cfg) {
  const ini = diaInicio(cfg), k = ini > 15 ? somaMeses(mes, -1) : mes;
  return { de: diaNoMes(k, ini), ate: somaDias(diaNoMes(somaMeses(k, 1), ini), -1) };
}

// Em que mês uma despesa pesa: compra no cartão pesa no mês em que a fatura
// vence (e é paga); o resto pesa no mês da data.
export const mesDoGasto = (x, cfg) =>
  mesFin(x.ac === 'cartao' && x.comp ? (cfg?.cartao ? vencimentoDe(x.comp, cfg.cartao) : `${x.comp}-15`) : x.d, cfg);

// Estorno no cartão ligado a uma compra: devolve o gasto da categoria dela, no
// mês da fatura em que o crédito entra. Sem a compra, ele só abate a fatura.
export const ehEstorno = x => x.t === 'r' && x.ac === 'cartao' && !!x.orig;
// Quanto já voltou de cada compra: { id: centavos }.
export function estornado(st) {
  const o = {};
  for (const x of st.tx) if (x.est && ehEstorno(x)) o[x.est] = (o[x.est] || 0) + x.v;
  return o;
}

export function gastosPorCategoria(st, mes) {
  const o = {};
  for (const x of st.tx) {
    const volta = ehEstorno(x); if ((x.t !== 'd' && !volta) || mesDoGasto(x, st.cfg) !== mes) continue;
    const k = volta ? x.orig : x.cat; o[k] = (o[k] || 0) + (volta ? -x.v : x.v);
  }
  return o;
}

export function resumoMes(st, mes) {
  let entrou = 0, saiu = 0, reserva = 0;
  for (const x of st.tx) {
    if (x.t === 'r' && mesFin(x.d, st.cfg) === mes && x.ac !== 'cartao') entrou += x.v;
    else if (x.t === 'd' && mesDoGasto(x, st.cfg) === mes) saiu += x.v;
    else if (ehEstorno(x) && mesDoGasto(x, st.cfg) === mes) saiu -= x.v;
    else if (x.t === 't' && mesFin(x.d, st.cfg) === mes) {
      if (x.para === 'reserva') reserva += x.v;
      if (x.de === 'reserva') reserva -= x.v;
    }
  }
  return { entrou, saiu, sobrou: entrou - saiu, reserva };
}

// ---------- valores ----------
export function brl(c, semCentavos = false) {
  return (c / 100).toLocaleString('pt-BR', {
    style: 'currency', currency: 'BRL',
    ...(semCentavos ? { maximumFractionDigits: 0, minimumFractionDigits: 0 } : {}),
  });
}
// "1.234,56", "1234.5", "R$ 12" → centavos. Inválido → null.
export function centavos(txt) {
  if (typeof txt === 'number') return Number.isFinite(txt) ? Math.round(txt * 100) : null;
  let s = String(txt).replace(/[R$\s]/g, '');
  const neg = s.startsWith('-') || s.startsWith('−');
  s = s.replace(/^[-−]/, '');
  if (!/^[\d.,]+$/.test(s)) return null;
  const sep = Math.max(s.lastIndexOf(','), s.lastIndexOf('.'));
  let int = s, dec = '';
  if (sep >= 0 && s.length - sep - 1 <= 2) { int = s.slice(0, sep); dec = s.slice(sep + 1); }
  int = int.replace(/[.,]/g, '');
  const v = Number(int || '0') * 100 + Number((dec + '00').slice(0, 2));
  return neg ? -v : v;
}

// ---------- lançamentos ----------
let seq = 0;
export const novoId = () => Date.now().toString(36) + (seq++ % 1296).toString(36).padStart(2, '0') + Math.random().toString(36).slice(2, 6);

// Monta o lançamento final, com a fatura certa quando é cartão.
export function montarTx(st, dados) {
  const x = { id: dados.id || novoId(), criado: dados.criado || Date.now(), d: dados.d, t: dados.t, v: dados.v, desc: dados.desc, cat: dados.cat };
  if (x.t === 't') {
    x.de = dados.de; x.para = dados.para;
    if (x.para === 'cartao') x.comp = dados.comp || faturaParaPagar(st, x.d);
  } else {
    x.ac = dados.ac;
    if (x.ac === 'cartao') x.comp = dados.comp || faturaDe(x.d, st.cfg.cartao);
  }
  if (dados.imp) x.imp = dados.imp; // veio de um extrato
  if (dados.ext) x.ext = dados.ext; // texto do banco
  if (dados.car) { x.car = dados.car; x.loja = dados.loja; if (dados.av) x.av = dados.av; } // veio da Carteira
  if (dados.fix) { x.fix = dados.fix; x.fixm = dados.fixm; } // conta fixa e o mês dela
  if (x.t === 'r' && x.ac === 'cartao' && dados.orig) { x.orig = dados.orig; if (dados.est) x.est = dados.est; }
  if (dados.ent) { x.ent = dados.ent; x.entm = dados.entm; } // entrada esperada e o mês dela
  if (dados.par && x.ac === 'cartao') { x.par = dados.par; x.pn = dados.pn; x.pt = dados.pt; x.ptv = dados.ptv; } // parcela
  if (dados.pre) x.pre = true;      // antes do início: já está no saldo inicial
  return x;
}

export function ordenar(txs) {
  return [...txs].sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : (b.criado || 0) - (a.criado || 0)));
}

// ---------- backup ----------
export const BACKUP_APP = 'saldo';
export const BACKUP_VERSAO = 1;
export function gerarBackup(st, quando) {
  return { app: BACKUP_APP, versao: BACKUP_VERSAO, exportado: quando, cfg: st.cfg, tx: st.tx };
}
// Formatos que o próprio app grava. Um id ou uma categoria vai para dentro da tela e vira chave de
// objeto: por isso só letras, números e traço, e nunca um nome que o JavaScript já usa ("constructor").
export const ehChave = s => typeof s === 'string' && /^[\w-]{1,40}$/.test(s) && !(s in {});
export const ehMes = m => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export const ehData = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && ehMes(d.slice(0, 7)) && +d.slice(8) >= 1 && +d.slice(8) <= ultimoDia(+d.slice(0, 4), +d.slice(5, 7));
const objeto = o => !!o && typeof o === 'object' && !Array.isArray(o), inteiro = Number.isSafeInteger;
const positivo = n => inteiro(n) && n > 0, dia = n => inteiro(n) && n >= 1 && n <= 31, falta = v => v === undefined || v === null;
const texto = s => falta(s) || typeof s === 'string';

function txOk(x) {
  if (!objeto(x) || !ehChave(x.id) || !ehData(x.d) || !inteiro(x.v) || !['d', 'r', 't', 'a'].includes(x.t) || !ehChave(x.cat)) return false;
  if (![x.desc, x.loja, x.car, x.imp, x.ext].every(texto) || !(falta(x.criado) || Number.isFinite(x.criado))) return false;
  if (x.t === 't' ? !(CONTAS.includes(x.de) && CONTAS.includes(x.para)) : !CONTAS.includes(x.ac)) return false;
  const noCartao = x.t === 't' ? x.para === 'cartao' : x.ac === 'cartao';
  return (noCartao ? ehMes(x.comp) : !x.comp || ehMes(x.comp)) && (!x.orig || ehChave(x.orig)) && (!x.est || ehChave(x.est))
    && (!x.fix || (ehChave(x.fix) && ehMes(x.fixm))) && (!x.ent || (ehChave(x.ent) && ehMes(x.entm)))
    && (!x.par || (ehChave(x.par) && [x.pn, x.pt, x.ptv].every(positivo) && x.pn <= x.pt));
}
const fixaOk = f => objeto(f) && ehChave(f.id) && typeof f.nome === 'string' && ehChave(f.cat) && CONTAS.includes(f.ac) && positivo(f.v) && dia(f.dia) && ehMes(f.desde)
  && (f.pulos === undefined || (Array.isArray(f.pulos) && f.pulos.every(ehMes)))
  && (f.fora === undefined || (Array.isArray(f.fora) && f.fora.every(ehMes))) && (f.visto === undefined || ehMes(f.visto));
const pares = (o, f) => objeto(o) && Object.entries(o).every(([k, v]) => f(k, v));
function cfgOk({ ini, faturasIni, mesDia, fixas, cats, orc }) {
  return CONTAS.every(k => falta(ini[k]) || inteiro(ini[k]))
    && (falta(faturasIni) || pares(faturasIni, (k, v) => ehMes(k) && inteiro(v)))
    && (mesDia === undefined || (dia(mesDia) && mesDia <= 28))
    && (fixas === undefined || (Array.isArray(fixas) && fixas.every(fixaOk)))
    && (cats === undefined || pares(cats, (k, o) => ehChave(k) && objeto(o) && (o.off || (typeof o.e === 'string' && typeof o.n === 'string'))))
    && (orc === undefined || (objeto(orc) && (falta(orc.teto) || positivo(orc.teto)) && pares(orc.cats, (k, v) => ehChave(k) && positivo(v))));
}
// O que não mexe no dinheiro é consertado em vez de recusar o backup inteiro.
function consertarCfg(cfg, tx, exportado) {
  const c = { ...cfg };
  if (!ehData(c.criado)) c.criado = tx.reduce((a, x) => (x.d < a ? x.d : a), ehData(exportado) ? exportado : hoje());
  if (!ehData(c.ultimoBackup)) c.ultimoBackup = null;
  if (!CONTAS.includes(c.ultimaConta)) delete c.ultimaConta;
  for (const [k, f] of [['semGasto', ehData], ['semReg', ehData], ['fixasNao', s => typeof s === 'string'], ['cxVistos', s => typeof s === 'string']]) if (c[k] !== undefined) c[k] = Array.isArray(c[k]) ? c[k].filter(f) : [];
  return c;
}
// Confere um arquivo de backup antes de importar (as entradas e a planilha do Apple Pay são conferidas no app).
// Retorna { ok, st } ou { ok:false, erro }.
export function lerBackup(obj) {
  const falha = erro => ({ ok: false, erro });
  if (!objeto(obj) || obj.app !== BACKUP_APP) return falha('O arquivo não é um backup do Saldo.');
  if (obj.versao > BACKUP_VERSAO) return falha('Esse backup é de uma versão mais nova do Saldo. Atualize o app e tente de novo.');
  if (!objeto(obj.cfg) || !Array.isArray(obj.tx) || !objeto(obj.cfg.ini)) return falha('O backup está incompleto.');
  const c = obj.cfg.cartao;
  if (c && !(dia(c.fecha) && dia(c.vence) && (falta(c.limite) || (inteiro(c.limite) && c.limite >= 0)))) return falha('O backup tem um cartão com defeito. Nada foi importado.');
  if (!cfgOk(obj.cfg)) return falha('O backup tem uma configuração com defeito. Nada foi importado.');
  if (!obj.tx.every(txOk) || new Set(obj.tx.map(x => x.id)).size !== obj.tx.length) return falha('O backup tem um lançamento com defeito. Nada foi importado.');
  return { ok: true, st: { cfg: consertarCfg(obj.cfg, obj.tx, obj.exportado), tx: obj.tx } };
}
