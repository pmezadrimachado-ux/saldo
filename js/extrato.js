// Importar extrato do banco. Funções puras: recebem o texto do PDF já
// posicionado (x, y de cada pedaço) e devolvem o plano de importação.
// Por enquanto: extrato da conta corrente do Itaú em PDF.
import * as R from './regras.js';
import { ePix, norm, sugerir } from './categorias.js';

const DATA = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const VALOR = /^-?[\d.]+,\d{2}$/;
const cents = s => R.centavos(s);

// ---------- 1. ler as linhas do PDF ----------
// paginas: [[{ x, y, s }]] (y cresce para cima, como no PDF)
export function linhasItau(paginas) {
  const tudo = paginas.flat().map(i => i.s).join(' ');
  if (!/Extrato conta corrente/i.test(tudo) || !/Lançamentos/.test(tudo)) {
    return { ok: false, erro: 'Por enquanto o Saldo lê o extrato da conta corrente do Itaú, em PDF.' };
  }
  const linhas = [], saldos = [];
  let atual = null, fim = false;
  const fecha = () => {
    if (!atual) return;
    const desc = atual.desc.join(' ').replace(/\s+/g, ' ').trim(), tipo = atual.tipo.join(' ').replace(/\s+/g, ' ').trim();
    if (atual.valor != null && (tipo || desc)) linhas.push({ d: atual.d, tipo, desc, v: atual.valor });
    else if (atual.saldo != null && !tipo && !desc) saldos.push({ d: atual.d, v: atual.saldo });
    atual = null;
  };
  for (const pag of paginas) {
    if (fim) break;
    const cab = nome => pag.find(i => i.s.trim() === nome);
    const hTipo = cab('Lançamentos'), hDesc = cab('Descrição'), hValor = pag.find(i => /^Valor/.test(i.s.trim())), hSaldo = pag.find(i => /^Saldo \(R\$\)/.test(i.s.trim()));
    if (!hDesc || !hValor || !hSaldo) continue;
    // "Lançamentos" aparece 2 vezes na 1ª página (título e coluna): a coluna está na linha do "Descrição".
    const tipoX = pag.filter(i => i.s.trim() === 'Lançamentos' && Math.abs(i.y - hDesc.y) < 3)[0]?.x ?? hTipo?.x;
    const topo = hDesc.y - 3;
    const coluna = x => x < tipoX - 5 ? 'data' : x < hDesc.x - 5 ? 'tipo' : x < hValor.x - 5 ? 'desc' : x < hSaldo.x - 5 ? 'valor' : 'saldo';
    const itens = pag.filter(i => i.s.trim() && i.y < topo).sort((a, b) => b.y - a.y || a.x - b.x);
    for (const it of itens) {
      const s = it.s.trim();
      if (/^Posição consolidada/i.test(s)) { fim = true; break; }
      const c = coluna(it.x);
      const m = c === 'data' && s.match(DATA);
      if (m) { fecha(); atual = { d: `${m[3]}-${m[2]}-${m[1]}`, y: it.y, tipo: [], desc: [], valor: null, saldo: null }; continue; }
      if (!atual) continue;
      if (c === 'valor' && VALOR.test(s)) atual.valor = cents(s);
      else if (c === 'saldo' && VALOR.test(s)) atual.saldo = cents(s);
      else if (c === 'tipo') atual.tipo.push(s);
      else if (c === 'desc') atual.desc.push(s);
    }
  }
  fecha();
  if (!linhas.length) return { ok: false, erro: 'Não achei lançamentos nesse PDF.' };
  return { ok: true, banco: 'itau-cc', conta: 'corrente', linhas, saldos, total: saldoTotal(paginas) };
}

// O saldo de agora, como o app do banco mostra: o "saldo total disponível"
// do resumo no fim do extrato, no dia em que ele foi emitido.
function saldoTotal(paginas) {
  const tudo = paginas.flat();
  const em = tudo.map(i => i.s.match(/Emitido em:?\s*(\d{2})\/(\d{2})\/(\d{4})/)).find(Boolean);
  for (const pag of paginas) {
    const rot = pag.find(i => /saldo total disponível/i.test(i.s));
    if (!rot) continue;
    const val = pag.find(i => i !== rot && Math.abs(i.y - rot.y) < 3 && /^R\$\s*-?[\d.]+,\d{2}$/.test(i.s.trim()));
    if (val && em) return { d: `${em[3]}-${em[2]}-${em[1]}`, v: cents(val.s.replace(/R\$\s*/, '').trim()) };
  }
  return null;
}

// Confere a leitura: o saldo de cada dia do banco tem que bater com o
// saldo do dia anterior mais os lançamentos do dia.
export function conferir(linhas, saldos) {
  const s = [...saldos].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  const erros = [];
  for (let i = 1; i < s.length; i++) {
    const soma = linhas.filter(l => l.d > s[i - 1].d && l.d <= s[i].d).reduce((a, l) => a + l.v, 0);
    if (s[i - 1].v + soma !== s[i].v) erros.push({ d: s[i].d, esperado: s[i].v, lido: s[i - 1].v + soma });
  }
  return { ok: s.length >= 2 && !erros.length, dias: s.length, erros };
}

// ---------- 2. transformar em lançamentos ----------
const MIN = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'com']);
const titulo = s => s.toLowerCase().split(' ').filter(Boolean).map((w, i) => (i && MIN.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
export function limparNome(s) {
  let n = s.replace(/\s+/g, ' ').trim();
  n = n.replace(/^(MP|MEP|PG|PAG|EC)\s?\*\s?/i, '');
  if (n.includes('*')) { const a = n.split('*')[0].trim(); n = a || n.replace(/\*/g, ' '); }
  n = n.replace(/[\s-]*\d{3,}$/, '').replace(/\s+(S\.?\s?A\.?|LTDA\.?|ME|EIRELI)$/i, '').trim();
  const ws = n.split(' ');
  if (ws.length > 1 && ws.every(w => w === ws[0])) n = ws[0]; // "UBER UBER" → "UBER"
  return titulo(n || s);
}

// Converte uma linha do banco nos dados de um lançamento do Saldo.
// ctx.catDe(desc): categoria que você já usou para essa descrição.
export function paraTx(l, ctx) {
  const tipo = l.tipo.toUpperCase(), nome = limparNome(l.desc), v = Math.abs(l.v);
  const ext = `${l.tipo} ${l.desc}`.trim();
  const fatura = /PAGAMENTO DE FATURA/.test(tipo);
  if (l.v < 0) {
    if (fatura && ctx.temCartao) return { t: 't', v, de: 'corrente', para: 'cartao', cat: 'fatura', desc: 'Fatura do cartão', ext };
    if (/APLICA|COFRINHO/.test(tipo) && ctx.temReserva) return { t: 't', v, de: 'corrente', para: 'reserva', cat: 'reserva', desc: 'Para a reserva', ext };
    const pix = /PIX ENVIADO|TED ENVIADA|TRANSF/.test(tipo);
    const desc = pix ? `Pix para ${nome}` : fatura ? 'Fatura do cartão' : nome;
    const cat = ctx.catDe(desc) || (ePix(desc) && 'pix') || (!pix && !fatura && (sugerir(nome)?.cat || sugerir(l.desc)?.cat)) || 'outros';
    return { t: 'd', v, ac: 'corrente', cat, desc, ext };
  }
  if (/SAL[AÁ]RIO/.test(tipo)) return { t: 'r', v, ac: 'corrente', cat: 'salario', desc: 'Salário', ext };
  if (/RENDIMENTO/.test(tipo)) return { t: 'r', v, ac: 'corrente', cat: 'extra', desc: 'Rendimento da conta', ext };
  if (/ESTORNO|DEVOLVID/.test(tipo)) return { t: 'r', v, ac: 'corrente', cat: 'reembolso', desc: (/ESTORNO/.test(tipo) ? 'Estorno: ' : 'Devolvido: ') + nome, ext };
  if (/RESGATE|RESG\b/.test(tipo) && ctx.temReserva) return { t: 't', v, de: 'reserva', para: 'corrente', cat: 'resgate', desc: 'Resgate da reserva', ext };
  const desc = (/PIX/.test(tipo) ? 'Pix de ' : /TED|DOC|TRANSF/.test(tipo) ? 'TED de ' : '') + nome;
  return { t: 'r', v, ac: 'corrente', cat: ctx.catDe(desc) || (ePix(desc) ? 'pix' : 'extra'), desc, ext };
}

// O que o plano precisa saber do Saldo para escolher categorias.
function contexto(st) {
  const cats = new Map();
  for (const x of R.ordenar(st.tx)) if ((x.t === 'd' || x.t === 'r') && !cats.has(norm(x.desc))) cats.set(norm(x.desc), x.cat);
  return { temCartao: !!st.cfg.cartao, temReserva: !!st.cfg.reserva, catDe: d => cats.get(norm(d)) || null };
}

// Quanto um lançamento mexe na conta (+ entra, − sai).
function efeito(x, conta) {
  if (x.t === 'd') return x.ac === conta ? -x.v : 0;
  if (x.t === 'r') return x.ac === conta ? x.v : 0;
  if (x.t === 't') return (x.para === conta ? x.v : 0) - (x.de === conta ? x.v : 0);
  return 0;
}

// ---------- 3. o plano: o que é novo, o que já existe ----------
// grupos:
//   importado: essa mesma linha já entrou numa importação anterior
//   lancado:   você já lançou à mão (mesmo valor, mesma conta, até 3 dias)
//   anterior:  é de antes de você começar no Saldo; já está no saldo inicial,
//              então entra só para os relatórios e não muda o saldo
//   novo:      entra normalmente
export function planejar(st, leitura) {
  const { linhas, banco, conta } = leitura;
  const inicio = st.cfg.criado || '0000-00-00';
  const jaImp = new Set(st.tx.filter(x => x.imp).map(x => x.imp));
  const ctx = contexto(st);
  // chave de cada linha; linhas iguais no mesmo dia ganham um número
  const vistos = {};
  const itens = linhas.map(l => {
    const base = `${banco}|${l.d}|${l.v}|${norm(l.tipo + ' ' + l.desc)}`;
    vistos[base] = (vistos[base] || 0) + 1;
    return { l, key: `${base}|${vistos[base]}`, grupo: null, match: null };
  });
  for (const it of itens) if (jaImp.has(it.key)) it.grupo = 'importado';
  // lançados à mão: primeiro o mesmo dia, depois até 3 dias de diferença
  const livres = st.tx.filter(x => !x.imp && x.t !== 'a' && efeito(x, conta) !== 0);
  const usados = new Set();
  for (const dist of [0, 1, 2, 3]) {
    for (const it of itens) {
      if (it.grupo) continue;
      const c = livres.find(x => !usados.has(x.id) && efeito(x, conta) === it.l.v && Math.abs(R.diasEntre(x.d, it.l.d)) === dist);
      if (c) { usados.add(c.id); it.grupo = 'lancado'; it.match = c; }
    }
  }
  for (const it of itens) {
    if (it.grupo) continue;
    it.grupo = it.l.d <= inicio ? 'anterior' : 'novo';
  }
  for (const it of itens) if (it.grupo === 'novo' || it.grupo === 'anterior') it.dados = paraTx(it.l, ctx);
  return { itens, banco, conta, inicio };
}

// Monta as gravações. escolha: { novos: Set(keys) a importar, forcar: Set(keys) de "lancado" a importar mesmo assim, anteriores: bool }
export function executar(st, plano, escolha, quando = Date.now()) {
  const put = [], novos = [], originais = [];
  let n = 0;
  for (const it of plano.itens) {
    const criar = (it.grupo === 'novo' && escolha.novos.has(it.key))
      || (it.grupo === 'anterior' && escolha.anteriores)
      || (it.grupo === 'lancado' && escolha.forcar.has(it.key));
    if (criar) {
      const dados = it.dados || paraTx(it.l, contexto(st));
      const x = R.montarTx(st, { ...dados, d: it.l.d, criado: quando + n++, imp: it.key, pre: it.grupo === 'anterior' });
      put.push(x); novos.push(x.id);
    } else if (it.grupo === 'lancado') {
      originais.push(it.match);
      put.push({ ...it.match, imp: it.key, ext: `${it.l.tipo} ${it.l.desc}`.trim() });
    }
  }
  return { put, novos, originais };
}

// Compara o saldo do banco com o do Saldo (depois de importar).
// Usa o saldo de agora do resumo do extrato; sem ele, o último saldo do dia.
// Extrato que termina antes de você começar no Saldo não serve para isso:
// tudo dele já está no saldo inicial.
export function conciliar(st, leitura) {
  const ult = [...leitura.saldos].sort((a, b) => (a.d < b.d ? 1 : -1))[0];
  const ref = leitura.total || ult;
  if (!ref || ref.d < (st.cfg.criado || '')) return null;
  const nosso = saldoNoDia(st, leitura.conta, ref.d);
  return { d: ref.d, banco: ref.v, saldo: nosso, dif: ref.v - nosso, agora: !!leitura.total };
}

// Estornos e Pix devolvidos importados na v4.2 entraram como receita Extra
// (ou com a categoria da loja). O certo é Reembolso.
export const ESTORNO = /^(ESTORNO|PIX DEVOLVID|DEVOLU)/i;
export function estornosAntigos(st) {
  return st.tx.filter(x => x.t === 'r' && x.ext && ESTORNO.test(x.ext) && x.cat !== 'reembolso').map(x => ({ ...x, cat: 'reembolso' }));
}

// Ajustes de conferência com data de antes do início estão errados (vieram
// de um extrato antigo na v4.2): o saldo inicial já conta com esse período.
export function ajustesErrados(st) {
  return st.tx.filter(x => x.t === 'a' && x.desc === 'Ajuste com o extrato' && x.d < (st.cfg?.criado || ''));
}

// Saldo da conta no fim de um dia, contando só o que mexe no saldo.
export function saldoNoDia(st, conta, dia) {
  let s = st.cfg.ini?.[conta] || 0;
  for (const x of st.tx) if (!x.pre && x.d <= dia) s += x.t === 'a' ? (x.ac === conta ? x.v : 0) : efeito(x, conta);
  return s;
}
