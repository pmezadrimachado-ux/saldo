// A busca que responde: "delivery em novembro", "quanto gastei com iFood este mês?".
// Entende categoria, nome, conta e período. O que não entende continua sendo a busca de sempre.
// Funções puras, sem tela.
import * as R from './regras.js';
import * as C from './categorias.js';
import * as B from './busca.js';

const { norm } = C;
const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const LIGA = '(?:em|no|na|nos|nas|de|do|da|dos|das|com|pelo|pela|o|a|os|as)';
const VERBO = new RegExp(`^(?:quanto |quantas vezes )?(?:eu )?(?:ja )?(gastei|gasto|gastos|paguei|comprei|saiu|recebi|entrou)(?: (?=${LIGA} )| |$)`);
const CONTA = { cartao: 'cartao', credito: 'cartao', vale: 'vale', corrente: 'corrente', 'conta corrente': 'corrente' };
const limpa = s => s.replace(/\s+/g, ' ').trim();
const semLiga = s => { let a; do { a = s; s = limpa(s.replace(new RegExp(`^${LIGA}(?= |$)`), '').replace(new RegExp(`(?:^| )${LIGA}$`), '')); } while (s !== a); return s; };

// Sem ano, "novembro" é o último que já começou. Se ele não tem nada e o próximo tem (parcelas), vale o próximo.
function mesDito(i, ano, st, atual) {
  if (ano) return `${ano}-${String(i + 1).padStart(2, '0')}`;
  let m = `${atual.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`; if (m > atual) m = R.somaMeses(m, -12);
  const prox = R.somaMeses(m, 12), tem = k => st.tx.some(x => mesDe(st, x) === k);
  return !tem(m) && tem(prox) ? prox : m;
}
// O mês em que o lançamento conta, com a mesma regra de Relatórios.
const mesDe = (st, x) => (x.t === 'd' || R.ehEstorno(x) ? R.mesDoGasto(x, st.cfg) : R.mesFin(x.d, st.cfg));

export function entender(q, st, hoje, contas = ['corrente']) {
  let s = limpa(norm(q).replace(/[?!]+/g, ' ')), per = null;
  const atual = R.mesFin(hoje, st.cfg), ano = +atual.slice(0, 4), meses = (de, ate = de) => ({ de, ate }), dias = (a, b) => ({ d1: R.somaDias(hoje, a), d2: R.somaDias(hoje, b) });
  const v = s.match(VERBO), quer = v ? (/recebi|entrou/.test(v[1]) ? 'r' : 'd') : null; if (v) s = limpa(s.slice(v[0].length));
  const tira = (re, f) => { if (per) return; const m = s.match(new RegExp(`(?:^| )(?:${LIGA} )?(?:${re})(?= |$)`)); if (!m) return; const p = f(m); if (p) { per = p; s = limpa(s.replace(m[0], ' ')); } };
  tira('(?:n?este|n?esse|deste|desse) mes|mes atual', () => meses(atual));
  tira('mes passado', () => meses(R.somaMeses(atual, -1)));
  tira('(?:n?este|n?esse|deste|desse) ano', () => meses(`${ano}-01`, `${ano}-12`));
  tira('ano passado', () => meses(`${ano - 1}-01`, `${ano - 1}-12`));
  tira('hoje', () => dias(0, 0));
  tira('ontem', () => dias(-1, -1));
  tira('(?:n?esta|n?essa|desta|dessa) semana', () => dias(-6, 0));
  tira('semana passada', () => dias(-13, -7));
  tira('ultimos (\\d{1,3}) dias', m => (+m[1] ? dias(1 - m[1], 0) : null));
  tira('ultimos (\\d{1,2}) meses', m => (+m[1] ? meses(R.somaMeses(atual, 1 - m[1]), atual) : null));
  // "nov" só vale com algo junto: sozinho, pode ser o começo de um nome.
  tira(`(${MESES.join('|')}|${MESES.map(m => m.slice(0, 3)).join('|')})(?:(?: de | |/)(20\\d\\d)|/(\\d\\d))?`, m => {
    const a = m[2] || (m[3] && '20' + m[3]), curto = m[1].length === 3; if (curto && !a && !v && limpa(m[0]) === s) return null;
    return meses(mesDito(MESES.findIndex(x => x.startsWith(m[1])), a, st, atual));
  });
  if (!per) { const m = s.match(/(?:^| )(?:em|de) (20\d\d)$/); if (m) { per = meses(m[1] + '-01', m[1] + '-12'); s = limpa(s.replace(m[0], '')); } }
  let ac = null; const c = s.match(/(?:^| )(?:no|na|do|da|pelo|pela|com o) (conta corrente|cartao|credito|vale|corrente)(?: de credito)?(?= |$)/);
  if (c && contas.includes(CONTA[c[1]])) { ac = CONTA[c[1]]; s = limpa(s.replace(c[0], ' ')); }
  if (!per && !ac && !v) return null;
  const termo = semLiga(s).replace(/^(tudo|total)$/, ''), so = t => norm(t).replace(/s$/, '');
  const cat = termo && (quer === 'r' ? [...C.RECEITAS] : [...C.DESPESAS, ...C.RECEITAS]).find(k => so(C.cat(k)[1]) === so(termo));
  return { termo, cat: cat || null, ac, per, quer };
}

// Os lançamentos da pergunta e quanto deram. saiu já desconta o que foi estornado.
export function responder(p, st, hoje) {
  const { per, cat, ac, quer } = p, desp = cat && C.DESPESAS.includes(cat);
  let xs = st.tx.filter(x => {
    const est = x.t === 'r' && x.ac === 'cartao';
    if (quer === 'd' ? x.t !== 'd' && !est : quer === 'r' && (x.t !== 'r' || est)) return false;
    if (ac && x.ac !== ac && x.de !== ac && x.para !== ac) return false;
    if (cat && !((x.cat === cat && !(x.t === 'r' && desp)) || x.orig === cat)) return false;
    if (!per) return x.d <= hoje;
    if (per.d1) return x.d >= per.d1 && x.d <= per.d2;
    const m = mesDe(st, x); return m >= per.de && m <= per.ate;
  }), parecidos = false;
  if (p.termo && !cat) ({ xs, parecidos } = B.buscar(p.termo, xs));
  const abate = x => (p.termo && !cat ? x.t === 'r' && x.ac === 'cartao' : R.ehEstorno(x)), soma = f => xs.reduce((a, x) => a + (f(x) ? x.v : 0), 0);
  return { xs, parecidos, saiu: soma(x => x.t === 'd') - soma(abate), entrou: soma(x => x.t === 'r' && x.ac !== 'cartao'), n: xs.filter(x => x.t === 'd').length };
}
