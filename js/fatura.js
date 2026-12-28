// Importar a fatura do cartão. Funções puras, sem tela.
// Aqui fica o que vale para qualquer banco: o que é novo, o que já está no
// Saldo, as parcelas e os estornos. O leitor de cada banco entrega uma leitura:
//   { banco, comp, total, linhas: [{ d, desc, v, pn?, pt? }] }
//   comp  = fatura (mês de vencimento 'AAAA-MM')
//   total = quanto a fatura soma de compras e estornos, em centavos
//   d     = dia da compra; na parcela, o dia da compra original
//   v     = centavos: + compra, − estorno; na parcela, o valor dela
//   pn/pt = parcela 3/10: pn = 3, pt = 10
import * as R from './regras.js';
import * as P from './parcelas.js';
import { norm, sugerir } from './categorias.js';
import { limparNome } from './extrato.js';

const PERTO = 3; // dias de diferença entre o que você lançou e a data do banco
// O pagamento da fatura anterior já entra pela conta corrente, como transferência.
export const ehPagamento = l => l.v < 0 && /^(pagamento|pagto|pgto)\b/.test(norm(l.desc));
const ehParcela = l => l.v > 0 && l.pt > 1;
const naFatura = x => (x.t === 'd' || x.t === 'r') && x.ac === 'cartao' && !x.pre;

// "IFOOD *RESTAURANTE" e "iFood" são a mesma loja: basta a primeira palavra
// com 3 letras ou mais aparecer no outro nome.
export function mesmaLoja(a, b) {
  const ps = s => norm(limparNome(String(s || ''))).split(/[^a-z0-9]+/).filter(p => p.length >= 3);
  const pa = ps(a), pb = ps(b);
  return !!pa.length && !!pb.length && (pb.includes(pa[0]) || pa.includes(pb[0]));
}
const lojaDo = (x, desc) => [x.loja, x.desc, x.ext].some(n => n && mesmaLoja(n, desc));

// Confere a leitura: a soma das linhas tem que dar o total da fatura.
export function conferir({ linhas, total }) {
  const soma = linhas.filter(l => !ehPagamento(l)).reduce((a, l) => a + l.v, 0);
  return { ok: total != null && soma === total, soma, total: total ?? null, dif: total == null ? null : total - soma };
}

// O que já estava no valor da fatura que você informou no cadastro.
function jaNoInicio(st, d, comp) {
  const ini = st.cfg.criado || '0000-00-00';
  return d <= ini && (comp < R.faturaDe(ini, st.cfg.cartao) || (st.cfg.faturasIni?.[comp] || 0) > 0);
}

// grupos:
//   pagamento: pagamento da fatura anterior; não entra
//   importado: essa linha já entrou numa importação anterior
//   lancado:   já está no Saldo (Apple Pay, à mão ou parcela prevista); fica o seu, com a fatura e a parcela do banco
//   dividir:   está no Saldo pelo valor inteiro, mas o banco cobrou em parcelas
//   anterior:  já está no valor da fatura informado no cadastro; só as próximas parcelas entram
//   novo:      entra normalmente
// sobra: o que está nessa fatura no Saldo e o banco não mostrou.
export function planejar(st, leitura) {
  const { banco, comp } = leitura, hist = R.ordenar(st.tx), vistos = {}, usados = new Set();
  const jaImp = new Set(st.tx.filter(x => x.imp).map(x => x.imp));
  const itens = leitura.linhas.map(l => {
    const base = `${banco}|${comp}|${l.d}|${l.v}|${l.pt > 1 ? `${l.pn}/${l.pt}` : ''}|${norm(l.desc)}`;
    vistos[base] = (vistos[base] || 0) + 1; // linhas iguais no mesmo dia ganham um número
    return { l, key: `${base}|${vistos[base]}`, grupo: null, match: null };
  });
  for (const it of itens) if (ehPagamento(it.l)) it.grupo = 'pagamento'; else if (jaImp.has(it.key)) it.grupo = 'importado';

  const livres = st.tx.filter(x => naFatura(x) && !x.imp);
  // Do mais certo para o menos: em cada rodada, a mesma loja antes de outro nome, e o dia mais próximo antes.
  const casar = (grupo, serve, serveLinha, longe = PERTO) => {
    const pares = [];
    for (const it of itens) if (!it.grupo && serveLinha(it.l)) for (const x of livres) {
      if (usados.has(x.id) || !serve(x, it.l)) continue;
      const dist = x.par && x.pn > 1 ? 0 : Math.abs(R.diasEntre(x.d, it.l.d)), loja = lojaDo(x, it.l.desc);
      if (dist <= longe) pares.push({ it, x, n: (loja ? 0 : 100) + dist });
    }
    for (const { it, x } of pares.sort((a, b) => a.n - b.n)) if (!it.grupo && !usados.has(x.id)) { usados.add(x.id); it.grupo = grupo; it.match = x; }
  };
  // Cada banco arredonda a parcela de um jeito: até 1 centavo por parcela não separa as duas.
  const quase = (a, b, n) => Math.abs(a - b) < n;
  casar('lancado', (x, l) => x.t === 'd' && x.par && x.pt === l.pt && x.pn === l.pn && x.comp === comp && quase(x.v, l.v, l.pt), ehParcela);
  casar('lancado', (x, l) => x.t === 'd' && x.par && x.pt === l.pt && x.pn === l.pn && quase(x.v, l.v, l.pt) && (l.pn === 1 || lojaDo(x, l.desc)), ehParcela);
  casar('dividir', (x, l) => x.t === 'd' && !x.par && quase(x.v, l.v * l.pt, l.pt), l => ehParcela(l) && l.pn === 1);
  casar('lancado', (x, l) => x.t === 'd' && !x.par && x.v === l.v, l => l.v > 0 && !ehParcela(l));
  casar('lancado', (x, l) => x.t === 'r' && x.v === -l.v, l => l.v < 0, 10);

  for (const it of itens) if (!it.grupo) it.grupo = it.l.v > 0 && jaNoInicio(st, it.l.d, comp) ? 'anterior' : 'novo';
  // Compra do Apple Pay que chegou sem valor e ainda espera você: a fatura diz quanto foi.
  const feitos = new Set(st.tx.filter(x => x.car).map(x => x.car));
  const espera = (st.cfg.caixa?.semValor || []).filter(c => !feitos.has(c.id));
  for (const it of itens) if (it.grupo === 'novo' && it.l.v > 0 && !(it.l.pn > 1)) {
    const i = espera.findIndex(c => Math.abs(R.diasEntre(c.quando.slice(0, 10), it.l.d)) <= PERTO && mesmaLoja(c.loja, it.l.desc));
    if (i >= 0) [it.semValor] = espera.splice(i, 1);
  }
  for (const it of itens) if (it.grupo === 'novo' || it.grupo === 'anterior') it.dados = paraTx(it.l, hist);
  const sobra = st.tx.filter(x => naFatura(x) && x.comp === comp && !x.imp && !usados.has(x.id));
  return { itens, banco, comp, sobra };
}

function paraTx(l, hist) {
  const nome = limparNome(l.desc), base = { d: l.d, v: Math.abs(l.v), ac: 'cartao', ext: l.desc };
  if (l.v < 0) return { ...base, t: 'r', cat: 'reembolso', desc: `Estorno: ${nome}` };
  const antes = hist.find(x => x.t === 'd' && [x.desc, x.loja].some(n => n && norm(n) === norm(nome)));
  return { ...base, t: 'd', desc: nome, cat: antes?.cat || sugerir(nome)?.cat || sugerir(l.desc)?.cat || 'outros' };
}

// As parcelas a partir de "de" (pn). A da fatura lida é a pn da linha; as outras vão nas faturas seguintes.
function parcelas(st, l, comp, dados, de, extra) {
  const par = R.novoId(), out = [];
  for (let n = de; n <= l.pt; n++) out.push(R.montarTx(st, {
    ...dados, ...(n === l.pn ? extra : { id: undefined, ext: undefined }), v: l.v, ac: 'cartao', t: 'd',
    d: n === 1 ? l.d : R.diaNoMes(R.somaMeses(R.mesKey(l.d), n - 1), +l.d.slice(8)),
    comp: R.somaMeses(comp, n - l.pn), par, pn: n, pt: l.pt, ptv: l.v * l.pt,
  }));
  return out;
}

// A compra que um estorno devolve: a mesma loja, até o dia dele, e que ainda tenha esse valor para devolver.
function compraDo(st, txs, e) {
  const volta = R.estornado({ ...st, tx: txs }), nome = e.ext;
  const xs = R.ordenar(txs.filter(x => x.t === 'd' && x.ac === 'cartao' && x.d <= e.d && x.v - (volta[x.id] || 0) >= e.v && lojaDo(x, nome)));
  return xs.find(x => x.v === e.v) || (xs.length === 1 ? xs[0] : null);
}

const meses = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5) - +a.slice(5));

// Monta as gravações. escolha: { novos: Set(keys) a importar, forcar: Set(keys) de "lancado" ou "dividir" que são outra compra }
// novos: ids criados. originais: como estavam os que mudaram. Os dois juntos desfazem a importação.
export function executar(st, plano, escolha, quando = Date.now()) {
  const { comp } = plano, hist = R.ordenar(st.tx), put = [], novos = [], originais = [];
  let n = 0;
  const cria = xs => { for (const x of xs) { put.push(x); novos.push(x.id); } };
  const muda = (x, ...xs) => { originais.push(x); put.push(xs[0]); cria(xs.slice(1)); };
  for (const it of plano.itens) {
    const { l, match: m } = it, forca = escolha.forcar.has(it.key);
    if (it.grupo === 'anterior' && ehParcela(l) && l.pn < l.pt) {
      // A desta fatura já está no valor do cadastro. As próximas só entram se você ainda não as tem.
      const tem = st.tx.some(x => x.par && x.pt === l.pt && x.comp > comp && Math.abs(x.v - l.v) < l.pt && lojaDo(x, l.desc));
      if (!tem) {
        const xs = parcelas(st, l, comp, { ...it.dados, criado: quando + n++ }, l.pn + 1, {}).filter(x => !jaNoInicio(st, l.d, x.comp));
        cria(xs.map((x, i) => (i ? x : { ...x, ext: l.desc })));
      }
    } else if ((it.grupo === 'novo' && escolha.novos.has(it.key)) || forca) {
      const c = it.semValor, extra = { imp: it.key, ext: l.desc, ...(c ? { car: c.id, loja: c.loja } : {}) };
      const dados = { ...(it.dados || paraTx(l, hist)), criado: quando + n++ };
      cria(ehParcela(l) ? parcelas(st, l, comp, dados, l.pn, extra) : [R.montarTx(st, { ...dados, comp, ...extra })]);
    } else if (it.grupo === 'lancado') {
      muda(m, { ...m, v: l.pt > 1 ? l.v : m.v, comp, imp: it.key, ext: l.desc });
      // O banco pôs a parcela em outra fatura: as próximas andam junto.
      const anda = l.pt > 1 ? meses(m.comp, comp) : 0;
      if (anda) for (const x of st.tx) if (x.par === m.par && x.pn > m.pn && !x.imp) muda(x, { ...x, comp: R.somaMeses(x.comp, anda) });
    } else if (it.grupo === 'dividir') {
      const { id, d, desc, cat, criado, car, loja, fix, fixm } = m;
      muda(m, ...parcelas(st, l, comp, { desc, cat, criado }, 1, { id, car, loja, fix, fixm, imp: it.key, ext: l.desc }).map((x, i) => (i ? x : { ...x, d })));
    }
  }
  // Estornos por último: a compra pode ter vindo nesta mesma fatura.
  const ids = new Set(put.map(x => x.id)), txs = [...st.tx.filter(x => !ids.has(x.id)), ...put];
  for (const x of put) if (x.t === 'r' && !x.orig) {
    const c = compraDo(st, txs, x);
    if (c) { x.est = c.id; x.orig = c.cat; }
  }
  return { put, novos, originais };
}

// Compara o total da fatura no banco com o do Saldo (depois de importar).
export function conciliar(st, leitura) {
  if (leitura.total == null) return null;
  // Os pagamentos ficam de fora: o total do banco é só de compras e estornos.
  const pago = st.tx.reduce((a, x) => a + (x.t === 't' && x.para === 'cartao' && !x.pre && x.comp === leitura.comp ? x.v : 0), 0);
  const saldo = (R.faturas(st)[leitura.comp] || 0) + pago;
  return { comp: leitura.comp, banco: leitura.total, saldo, dif: leitura.total - saldo };
}
