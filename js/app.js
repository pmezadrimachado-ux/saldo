// Saldo v4: telas e interação. As regras de dinheiro ficam em regras.js.
import * as R from './regras.js';
import * as C from './categorias.js';
import { norm, sugerir } from './categorias.js';
import * as M from './mes.js';
import * as B from './busca.js';
import * as Q from './pergunta.js';
import * as E from './entradas.js';
import * as P from './parcelas.js';
import * as A from './analise.js';
import * as FR from './frente.js';
import * as DB from './db.js';
import { juntar } from './juntar.js';
import * as EX from './extrato.js';
import * as CX from './carteira.js';
import * as CE from './cena.js';
import * as U from './ceu.js';
import * as CP from './copias.js';
import * as CF from './conferir.js';
import { planilha } from './planilha.js';
import * as G from './guia.js';

const VERSAO = '4.27';
const brl = R.brl;
const brl0 = c => R.brl(c, true);

// ---------- utilidades de tela ----------
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Nome e emoji podem ter sido escritos por você: na tela, sempre escapados.
const cat = k => C.cat(k).map(esc);
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESL = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMX = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const num0 = c => Math.round(c / 100).toLocaleString('pt-BR');
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const mesNome = k => MESL[+k.slice(5) - 1];
const mesAno = k => `${cap(mesNome(k))}${k.slice(0, 4) === HOJE.slice(0, 4) ? '' : ' ' + k.slice(0, 4)}`;
const diaMes = d => `${+d.slice(8)} ${MES[+d.slice(5, 7) - 1]}`;
const PT = {
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z', card: 'M3 6h18v12H3zM3 10h18M7 15h3', bank: 'M3 10h18L12 4zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18',
  ticket: 'M3 7h18v3a2 2 0 0 0 0 4v3H3v-3a2 2 0 0 0 0-4z', vault: 'M4 5h16v14H4zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', bell: 'M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  check: 'M5 12.5l4.5 4.5L19 7.5', alert: 'M12 4 2.5 20h19zM12 10v4M12 17h.01', chev: 'M9 6l6 6-6 6', down: 'M6 9l6 6 6-6', back: 'M15 6l-6 6 6 6',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5', x: 'M6 6l12 12M18 6 6 18', cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  phone: 'M7 3h10v18H7zM11 18h2', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', download: 'M12 4v11M7 10l5 5 5-5M5 20h14',
  upload: 'M12 20V9M7 14l5-5 5 5M5 4h14', trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3', share: 'M12 3v12M8 7l4-4 4 4M5 12v8h14v-8',
  plusb: 'M5 5h14v14H5zM12 9v6M9 12h6', plus: 'M12 5v14M5 12h14', edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4', target: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z', repeat: 'M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3', tag: 'M4 4h8l8 8-8 8-8-8zM8.5 8.5h.01', save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
};
const ic = (k, c = 'i') => `<svg class="${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PT[k]}"/></svg>`;
const K = { corrente: ['Corrente', 'bank', 'Conta corrente'], cartao: ['Cartão', 'card', 'Cartão de crédito'], reserva: ['Reserva', 'vault', 'Reserva'], vale: ['Vale', 'ticket', 'Vale (VR/VA)'] };
const instalado = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// ---------- estado ----------
let st = null; // { cfg, tx }
let HOJE = R.hoje();
const ui = { rel: 'sem', sem: 0, por: 'cat', rank: false, prox: false, todos: false, ceu: null, alt: null, dia: null, orcM: null, ios27: true, en: /^en/i.test(navigator.language || ''), lemMuda: false };
let L = { m: HOJE.slice(0, 7), q: '', cat: null, ac: null, comp: null };
let REL = HOJE.slice(0, 7);
let OB = { passo: 0 };

const mesAtual = () => R.mesFin(HOJE, st.cfg);
const mesProprio = () => R.diaInicio(st.cfg) > 1; // o mês não começa no dia 1
const faixa = m => { const p = R.periodo(m, st.cfg); return `${diaMes(p.de)} a ${diaMes(p.ate)}`; };
// "17 a 21 dez" quando os dias são seguidos; senão, só quantos são.
const nDias = n => `${n} ${n === 1 ? 'dia' : 'dias'}`;
const seguidos = ds => R.diasEntre(ds[0], ds.at(-1)) === ds.length - 1;
const faixaDias = (ds, a = seguidos(ds) ? 'a' : 'e') => (ds.length === 1 ? diaMes(ds[0]) : ds[0].slice(0, 7) === ds.at(-1).slice(0, 7) ? `${+ds[0].slice(8)} ${a} ${diaMes(ds.at(-1))}` : `${diaMes(ds[0])} ${a} ${diaMes(ds.at(-1))}`);
const faixaDe = ds => `${ds.length === 1 ? 'em' : seguidos(ds) ? 'de' : 'entre'} ${faixaDias(ds)}`;
const temCartao = () => !!st.cfg?.cartao;
const contas = () => ['corrente', temCartao() && 'cartao', st.cfg.reserva && 'reserva', st.cfg.vale && 'vale'].filter(Boolean);
const ontem = () => R.somaDias(HOJE, -1);
const saldo = () => R.saldoLivre(st, HOJE);
const ordenados = () => R.ordenar(st.tx);

// Aplica uma mudança: primeiro na memória, depois no aparelho.
async function aplicar({ put = [], del = [], cfg = false, calado = false } = {}) {
  const antes = [...st.tx], auto = [];
  for (const id of del) { const i = st.tx.findIndex(x => x.id === id); if (i >= 0) st.tx.splice(i, 1); }
  for (const x of put) { const i = st.tx.findIndex(y => y.id === x.id); if (i >= 0) st.tx[i] = x; else st.tx.push(x); }
  // Uma conta fixa que chegou por outro caminho conta como lançada.
  for (const x of [...M.vincular(st, HOJE), ...E.vincular(st, HOJE)]) { const i = st.tx.findIndex(y => y.id === x.id); if (put.some(y => y.id === x.id)) put = [...put.filter(y => y.id !== x.id), x]; else auto.push({ de: st.tx[i], para: x }); st.tx[i] = x; }
  C.usarCategorias(st.cfg.cats);
  try {
    if (await DB.gravar({ put, del, auto, cfg: cfg ? st.cfg : null })) await reler().catch(e => { console.error(e); FALTA = true; }); // outra janela também gravou
    return true;
  } catch (e) {
    FALHA = e.name;
    if (FALHA === 'Trocado') { await reler().catch(console.error); render(); toast(TROCOU, null, '', 8000); return false; }
    console.error(e);
    if (!calado) toast('Não deu para salvar no aparelho. Tente de novo.');
    st = await DB.carregar().catch(() => ({ cfg: st.cfg, tx: antes }));
    render();
    return false;
  }
}

// ---------- duas janelas abertas ----------
// Quando a outra janela grava, esta relê. Com uma folha aberta, espera ela fechar:
// ao salvar, o banco junta as mudanças das duas (juntar.js).
const TROCOU = 'Os dados foram trocados em outra janela do Saldo. Confira antes de continuar.';
let FALTA = false, FALHA = '', tRele = 0;
const ocupada = () => salvando || pagando || DB.gravando() || $('#sheet').classList.contains('on') || $('#panel').classList.contains('on');
const releLogo = (ms = 400) => { clearTimeout(tRele); tRele = setTimeout(sincroniza, ms); };
async function reler() {
  const antes = st, novo = await DB.carregar(); st = novo; FALTA = false;
  if (!antes?.cfg !== !novo.cfg) { // apagou tudo ou terminou o cadastro na outra
    closeSheet(); closePanel(); CAIXA.espera = []; CAIXA.erro = false; OB = { passo: 0 }; L = novoL(); await lerCopias();
    if (novo.cfg) { REL = mesAtual(); location.hash = 'inicio'; onRoute(true); } else { render(); scrollTo(0, 0); }
  }
  C.usarCategorias(st.cfg?.cats);
}
function buscaDepois(sim) { if (!sim && !CAIXA.depois) return; CAIXA.em = 0; CAIXA.depois = false; setTimeout(buscarCompras); }
// Devolve false se havia novidade e não deu para reler agora.
async function sincroniza() {
  if (!st) return true;
  try {
    if (!await DB.mudou()) { FALTA = false; buscaDepois(false); return true; }
    if (ocupada()) { FALTA = true; if (salvando || pagando || DB.gravando()) releLogo(); return false; } // com folha ou painel, quem chama de novo é o fechar
    const r = await DB.ler(); if (ocupada() || !!r.cfg !== !!st.cfg) { if (!ocupada()) await reler(); else { FALTA = true; releLogo(); } return !FALTA; }
    if (!DB.assumir(r)) { releLogo(); return false; }
    st = { cfg: r.cfg, tx: r.tx }; FALTA = false; render();
    buscaDepois(CAIXA.espera.length > 0);
    return true;
  } catch (e) { console.warn('Duas janelas', e); return false; }
}

// ---------- textos de lançamento ----------
function dayLabel(d) {
  if (d === HOJE) return 'Hoje';
  if (d === ontem()) return 'Ontem';
  const [y, m, dd] = d.split('-').map(Number);
  return `${dd} ${MES[m - 1]}${y !== +HOJE.slice(0, 4) ? ' ' + y : ''} · ${SEM[new Date(y, m - 1, dd).getDay()]}`;
}
function onde(x) {
  if (x.t === 't') {
    if (x.para === 'cartao') return 'fatura de ' + MES[+x.comp.slice(5) - 1];
    return `${K[x.de][0].toLowerCase()} → ${K[x.para][0].toLowerCase()}`;
  }
  if (x.t === 'a') return 'ajuste · ' + K[x.ac][0].toLowerCase() + (x.ac === 'cartao' ? ' · fatura de ' + MES[+x.comp.slice(5) - 1] : '');
  return K[x.ac][0].toLowerCase() + (x.ac === 'cartao' ? ' · fatura de ' + MES[+x.comp.slice(5) - 1] : '');
}
function valorTx(x) {
  if (x.t === 'd') return ['− ' + brl(x.v), ''];
  if (x.t === 'r') return ['+ ' + brl(x.v), 'pos'];
  if (x.t === 'a') return [(x.v >= 0 ? '+ ' : '− ') + brl(Math.abs(x.v)), 'mu'];
  return [brl(x.v), 'mu'];
}
const estornosDe = id => st.tx.filter(y => y.est === id), voltaDe = id => estornosDe(id).reduce((a, y) => a + y.v, 0);
let VOLTA = null; // quanto voltou de cada compra, somado uma vez só para a lista inteira
function txRow(x, withDay) {
  const [amt, cls] = valorTx(x);
  const volta = x.t === 'd' && x.ac === 'cartao' ? (VOLTA ? VOLTA.get(x.id) || 0 : voltaDe(x.id)) : 0;
  const marca = (x.pre ? ' · histórico' : '') + (x.par ? ` · ${x.pn}/${x.pt}` : x.d > HOJE ? ' · agendado' : '') + (volta ? (volta >= x.v ? ' · estornada' : ` · estorno de ${brl(volta)}`) : '');
  return `<button class="row" data-act="edit" data-id="${esc(x.id)}" data-tx="${esc(x.id)}"><span class="em" aria-hidden="true">${cat(x.cat)[0]}</span><span class="grow"><span class="t1">${esc(x.desc)}</span><span class="sub">${withDay ? dayLabel(x.d) + ' · ' : ''}${onde(x)}${marca}</span></span><span class="val ${cls}">${amt}</span></button>`;
}
const bar = (k, pct, warn, cls = '') => `<span class="bar ${cls} ${warn ? 'w' : ''}"><i data-k="${k}" data-w="${Math.max(0, Math.min(pct, 100)).toFixed(1)}%"></i></span>`;
const prazo = dias => dias > 1 ? `vence em ${dias} dias` : dias === 1 ? 'vence amanhã' : dias === 0 ? 'vence hoje' : dias === -1 ? 'venceu ontem' : `venceu há ${-dias} dias`;
const prazoE = dias => dias > 1 ? `cai em ${dias} dias` : dias === 1 ? 'cai amanhã' : dias === 0 ? 'cai hoje' : dias === -1 ? 'era para cair ontem' : `era para cair há ${-dias} dias`;

// ---------- telas ----------
const V = {};

// ---------- paisagem ----------
const ESCURO = matchMedia('(prefers-color-scheme: dark)');
let cresce = true; // a montanha só se ergue ao entrar na tela ou quando o valor muda
// Onde ficam os textos no céu de cada tela, para as estrelas desviarem.
const TXT = { inicio: [[0, 12, .6, 42], [0, 42, .84, 136]], rel: [[0, 0, 1, 62], [0, 62, .9, 168]], mes: [[0, 0, 1, 126], [0, 126, .94, 172]], abas: [[0, 0, 1, 62]], sem: [[0, 0, 1, 172]], nada: [[0, 0, 1, 62], [0, 78, .17, 124], [.28, 78, .72, 124], [.83, 78, 1, 124]] };
// A letra segue os Ajustes do iPhone (app.css). Quando ela fica grande, as linhas empilham.
const letra = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 17;
const medeLetra = () => document.documentElement.classList.toggle('grande', letra() >= 1.3);
medeLetra(); addEventListener('resize', medeLetra); addEventListener('pageshow', medeLetra); document.addEventListener('visibilitychange', medeLetra);
const larg = () => Math.max(300, Math.min(440, document.documentElement.clientWidth));
// O céu segue só o relógio, minuto a minuto. O tema claro ou escuro do celular não muda se é dia ou noite.
// ui.ceu: o minuto que o toque escolheu (dia, tarde ou noite); volta ao relógio quando você reabre o app.
const agoraMin = () => { const d = new Date(); return ui.ceu ?? d.getHours() * 60 + d.getMinutes(); };
let CZ = {}; // o céu deste minuto, pronto
function ceu() {
  const m = agoraMin(), k = [m, HOJE].join(); if (CZ.k === k) return CZ;
  const d = new Date(), l = U.lugar(d), s = U.sol(d, l), c = U.em(m, s);
  return CZ = { k, m, s, c, noite: c.noite, onde: { ...U.caminho(m, s), fase: U.lua(d), sul: l[0] <= 0 } };
}
const clCeu = () => `cena ${ceu().noite ? 'noite' : ''}" style="${U.vars(ceu().c)}`;
// O desenho do sol fica atrás da serra; o botão, por cima dela, recebe o toque.
const CENA0 = { H: 440, alto: 208 }, lugarSol = a => `left:${(a.x / larg() * 100).toFixed(2)}%;top:${a.y.toFixed(1)}px`;
const ondeAstro = r => ({ ...ceu().onde, ...CE.astro(r, larg(), CENA0.H, CENA0.alto, ceu().onde) });
const sol = a => `<button class="sol" data-act="ceu" aria-label="Mudar a hora do céu" style="${lugarSol(a)}"></button>`;
let mAnt = null; // o minuto que está na tela
function andaSol() {
  const el = $('.cena'); if (!el || document.visibilityState !== 'visible') return;
  const z = ceu(), pulo = Math.abs(z.m - (mAnt ?? z.m)); if (z.k === el.dataset.k) return;
  const g = $('.cena>.pais .astro'), b = $('.cena>.sol');
  if (g && (z.noite !== el.classList.contains('noite') || +g.dataset.lua !== +z.onde.lua || pulo > 5)) { if (!$('#sheet.on,#panel.on') && !document.activeElement?.matches('input,textarea,select')) paisagem(render); return; }
  for (const x of [el, $('.segt')]) x?.classList.toggle('noite', z.noite); // fora do Início nada é redesenhado: a busca e a rolagem ficam como estão
  el.style.cssText = U.vars(z.c); el.dataset.k = z.k; mAnt = z.m; barra();
  if (g) { const a = ondeAstro(A.ritmo(st, HOJE)), r = $('.cena>.pais .raio'); g.style.transform = `translate(${a.x.toFixed(1)}px,${a.y.toFixed(1)}px)`; r.setAttribute('cx', a.x); r.setAttribute('cy', a.y); b.style.cssText = lugarSol(a); }
}
// Tocar no sol leva ao próximo momento: meio do dia, pôr do sol, noite.
function outroMomento() {
  const { s, m, noite } = ceu(), t = [Math.round((s.nasce + s.poe) / 2), s.poe - 25, Math.min(1439, s.poe + 200)];
  ui.ceu = noite ? t[0] : m >= s.poe - 85 ? t[2] : t[1]; paisagem(render);
}
const faixaTopo = t => `<header class="${clCeu()}">${CE.faixa(larg(), 124)}<h1>${t}</h1></header>`;
// A bandeira marca o dia no alto da montanha.
const bandeira = (x, y, W, txt = '') => { const e = x > W * .86; x = Math.min(x, W - 3); return `<span class="band ${e ? 'esq' : ''}" id="ritD" style="left:${(x / W * 100).toFixed(2)}%;top:${y.toFixed(1)}px"><svg width="34" height="38" viewBox="0 0 34 38" aria-hidden="true"><path d="M2 38V2" stroke="currentColor" stroke-width="2.5"/><path d="M3 2l29 8.5L3 19Z" fill="#E8573A" stroke="#FFF6E0" stroke-width="1.6" stroke-linejoin="round"/></svg>${txt ? `<span class="placar ${x < W * .4 ? 'dir' : ''}">${txt}</span>` : ''}</span>`; };

// ---------- Início ----------
const diaExt = d => `${cap(SEMX[new Date(d + 'T12:00').getDay()])}, ${+d.slice(8)} de ${mesNome(d.slice(0, 7))}`;
const linhaTodo = (icone, w, titulo, sub, acao, attrs = '') => `<div class="todo alert" ${attrs}><span class="icw ${w ? 'w' : ''}">${ic(icone)}</span><span class="grow"><b class="t1">${titulo}</b><span class="sub ${w ? 'wtx' : ''}">${sub}</span></span>${acao}</div>`;

const quandoFoi = q => { const d = q.slice(0, 10), h = q.slice(11, 16); return (d === HOJE ? 'hoje' : d === ontem() ? 'ontem' : diaMes(d)) + (/^\d\d:\d\d$/.test(h) ? `, às ${h}` : ''); };
// A conta fixa veio com um valor diferente do cadastro.
const brlx = c => (c % 100 ? brl(c) : brl0(c)); // sem ",00"
const tituloMudou = d => `${esc(d.f.nome)} veio <span class="nb">${brlx(Math.abs(d.dif))}</span> a ${d.dif > 0 ? 'mais' : 'menos'}`;
const textoMudou = d => `<span class="nb">${brl(d.v)}</span> em ${mesNome(d.m)}. No cadastro, <span class="nb">${brl(d.f.v)}</span>`;
// Tudo o que pede uma ação, numa lista só e do mais urgente para o menos.
function pendencias(sit) {
  const out = [];
  if (sit) for (const p of sit.pagar) out.push([p.dias, linhaTodo(p.dias <= 2 ? 'alert' : 'card', p.dias <= 2, `Fatura de ${mesNome(p.key)}`, `<span class="nb">${brl(p.total)}</span> · ${prazo(p.dias)}`, `<button class="btn p" data-act="pagar" data-k="${p.key}">Pagar</button>`, `data-fat="${p.key}"`)]);
  for (const { f, m, dias: ds } of M.pendentes(st, HOJE)) {
    const c = M.candidata(st, f, m);
    out.push([ds, linhaTodo(ds < 0 ? 'alert' : 'repeat', ds < 0, esc(f.nome), c ? 'Parece que já entrou' : `<span class="nb">${f.varia ? 'cerca de ' : ''}${brl(f.v)}</span> · ${prazo(ds)}`, `<button class="btn p" data-act="${c || f.varia ? 'fixam' : 'fixa'}" data-id="${f.id}" data-m="${m}">${c ? 'Conferir' : 'Lançar'}</button>`, `data-fixa="${f.id}|${m}"`)]);
  }
  for (const { e, m, dias: ds } of E.pendentes(st, HOJE)) {
    const c = E.candidata(st, e, m);
    out.push([ds, linhaTodo('download', false, esc(e.nome), c ? 'Parece que já entrou' : `<span class="nb">${e.varia ? 'cerca de ' : ''}${brl(e.v)}</span> · ${prazoE(ds)}`, `<button class="btn p" data-act="${c || e.varia ? 'entm' : 'entra'}" data-id="${e.id}" data-m="${m}">${c ? 'Conferir' : 'Recebi'}</button>`, `data-ent="${e.id}|${m}"`)]);
  }
  out.sort((a, b) => a[0] - b[0]);
  const r = out.map(x => x[1]);
  for (const d of M.mudaram(st)) r.push(linhaTodo('repeat', false, tituloMudou(d), textoMudou(d), `<button class="btn p" data-act="fixamudou" data-id="${d.f.id}">Ver</button>`));
  for (const e of CAIXA.espera) r.unshift(`<div class="todo"><b class="t1">De onde sai o ${esc(e.nome)}?</b><span class="sub">${e.n === 1 ? `Chegou uma compra: ${esc(e.loja)}, ${brl(e.v)}` : `Chegaram ${e.n} compras nesse cartão`}. Responda uma vez só.</span><div class="wrap" style="margin-top:10px">${contasCartao().map(k => `<button class="btn s" data-act="cxcartao" data-k="${esc(e.k)}" data-a="${k}">${CXNOME[k]}</button>`).join('')}</div></div>`);
  const [sv, ...mais] = CX.semValorAbertas(st); // uma de cada vez, para não empurrar a fatura para fora da tela
  if (sv) r.unshift(`<div class="todo" data-sv="${esc(sv.id)}"><div class="alert"><span class="icw w">${ic('alert')}</span><span class="grow"><b class="t1">Quanto foi ${sv.loja ? `em ${esc(CX.nomeLoja(sv.loja))}` : 'a compra no Apple Pay'}?</b><span class="sub">${cap(quandoFoi(sv.quando))}. ${sv.valor ? `O Apple Pay mandou “${esc(sv.valor)}”` : 'O Apple Pay não mandou o valor'}, então ainda não está no saldo.${mais.length ? ` Depois desta, ${mais.length === 1 ? 'falta mais 1' : `faltam mais ${mais.length}`}.` : ''}</span></span></div><div class="duo"><button class="btn s" data-act="cxvalor" data-id="${esc(sv.id)}">Pôr o valor</button><button class="btn" data-act="cxdispensa" data-id="${esc(sv.id)}">Dispensar</button></div></div>`);
  const vz = st.tx.length >= 5 ? A.esquecidos(st, HOJE) : []; // só pausa maior que o costume: dia sem gasto é normal
  if (vz.length) r.push(`<div class="todo"><div class="alert"><span class="icw">${ic('cal')}</span><span class="grow"><b class="t1">${nDias(vz.length)} sem lançar</b><span class="sub">${cap(faixaDe(vz))}. Não gastou nada ou esqueceu?</span></span></div><div class="duo"><button class="btn s" data-act="semgasto" data-d="${vz.join()}">Não gastei</button><button class="btn" data-act="vazios" data-ds="${vz.join()}">Esqueci</button></div></div>`);
  if (st.tx.length >= 5 && (!st.cfg.ultimoBackup || R.diasEntre(st.cfg.ultimoBackup, HOJE) >= 14)) r.push(linhaTodo('save', false, 'Hora do backup', st.cfg.ultimoBackup ? `O último foi há ${R.diasEntre(st.cfg.ultimoBackup, HOJE)} dias` : 'Você ainda não fez nenhum', '<button class="btn s" data-act="exportar">Fazer</button>'));
  if (!instalado()) r.push(linhaTodo('phone', false, 'Instale o Saldo', 'Para o iPhone não apagar seus dados', '<button class="btn s" data-act="instalar">Como</button>'));
  return r;
}

V.inicio = () => {
  const s = R.saldos(st, HOJE), o = M.orcamento(st, HOJE), sit = temCartao() ? R.situacaoCartao(st, HOJE) : null;
  const livre = saldo(), deve = Math.max(0, s.cartao), last = ordenados().filter(x => x.d <= HOJE).slice(0, 3), agenda = ordenados().filter(x => x.d > HOJE && !x.par).reverse(), todo = pendencias(sit);
  const fora = [st.cfg.vale && ['Vale', s.vale], st.cfg.reserva && ['Reserva', s.reserva]].filter(Boolean);
  const r = A.ritmo(st, HOJE), W = larg(), { H, alto } = CENA0, e = CE.escala(r, W, H, alto), as = ondeAstro(r), de = cresce || ui.alt === null ? .4 : r.gasto ? Math.min(1.4, ui.alt / r.gasto) : 1;
  ui.alt = r.gasto;
  let h = `<section class="${clCeu()}">${CE.montanha(r, { W, H, alto, de, txt: TXT.inicio, astro: as })}
    <a class="irmont" href="#relatorios" data-act="reldia" aria-label="${r.gasto ? `Sua montanha: ${brl0(r.gasto)} em gastos do dia a dia neste mês${r.alta ? `. Comum até hoje: de ${brl0(r.baixa[r.dia - 1])} a ${brl0(r.alta[r.dia - 1])}` : ''}. Ver ritmo` : 'Ver relatórios'}"></a>
    ${sol(as)}${r.gasto ? bandeira(e.X(r.dia - 1), e.Y(r.gasto), W, `<b>${brl0(r.gasto)}</b>no dia a dia`) : ''}
    <div class="ctx"><span class="dt0">${diaExt(HOJE)}</span><span class="cl">Seu saldo</span><b class="big" id="saldoV">${brl(livre)}</b></div></section>
  <section class="chao">${sit ? `<div class="par"><button data-act="drill" data-ac="corrente"><span class="cl">Na corrente</span><b>${brl(s.corrente)}</b></button>
      <button data-act="drill" data-ac="cartao" data-comp="${sit.aberta}"><span class="cl">Cartão, fecha ${diaMes(sit.fecha)}</span><b>${deve ? '− ' : ''}${brl(deve)}</b>${limiteCartao(sit)}</button></div>` : '<span class="cl">Tudo na conta corrente</span>'}
    ${fora.length ? `<div class="fora"><span>Fora do saldo</span>${fora.map(([n, v]) => `<span class="nb">${n} <b>${brl0(v)}</b></span>`).join('')}</div>` : ''}
  </section><div class="corpo">`;
  const ateSal = ateSalarioHTML();
  h += ateSal;
  if (todo.length) {
    const max = ui.todos ? todo.length : 3;
    h += `<section class="sect"><h2>Para resolver</h2><div class="list bilhete">${todo.slice(0, max).join('')}${todo.length > max ? `<button class="mais" data-act="todos">Mais ${todo.length - max}</button>` : ''}</div></section>`;
  }
  if (!ateSal) h += previsaoInicio();
  if (st.tx.some(x => x.t === 'd')) h += semanaHTML();
  h += orcInicio(o);
  h += `<section class="sect"><div class="sp"><h2>Últimos lançamentos</h2>${last.length ? '<a class="ver" href="#lancamentos" data-act="clearL">Ver todos</a>' : ''}</div><div class="list">${last.length ? last.map(x => txRow(x, true)).join('') : `<div class="empty sm"><p>Lance o próximo gasto na hora de pagar. A sua montanha começa com ele.</p><button class="btn p" data-act="open">${ic('plus', 'i s')}Lançar o primeiro</button></div>`}</div></section>`;
  if (agenda.length) h += `<section class="sect"><h2>${agenda.length === 1 ? 'Um lançamento agendado' : `${agenda.length} lançamentos agendados`}</h2><span class="sub">Só ${agenda.length === 1 ? 'entra' : 'entram'} no saldo no dia marcado</span><div class="list">${agenda.slice(0, ui.agenda ? 99 : 3).map(x => txRow(x, true)).join('')}${agenda.length > 3 && !ui.agenda ? `<button class="mais" data-act="agendados">Mais ${agenda.length - 3}</button>` : ''}</div></section>`;
  return h + '</div>';
};

// O que deve ficar na corrente depois do salário e das contas.
const fraseContas = p => p.fica < 0 ? `Vão faltar ${brl0(-p.fica)} para as contas` : p.sai > 0 ? `${brl0(p.sai)} em contas até ${diaMes(p.fim)}` : `Nenhuma conta até ${diaMes(p.fim)}`;
const fraseEntra = p => `${p.entra > 0 ? `Entram ${brl0(p.entra)} no período. ` : ''}Os gastos do dia a dia não estão nesta lista`;
// O saldo final pode ser bom e ainda assim faltar dinheiro no meio do caminho.
function avisoFalta(p) {
  if (!p.pior || !(p.entra > 0)) return '';
  const vem = p.itens.slice(p.itens.indexOf(p.pior) + 1).find(x => x.v < 0), hoje = p.pior.d <= HOJE;
  return `<div class="placa x falta"><span class="pe">${ic('alert')}</span><span class="grow"><b>${hoje ? 'Hoje faltam' : `Em ${diaMes(p.pior.d)} vão faltar`} ${brl0(-p.pior.fica)}</b><span class="ps">${vem ? `O próximo dinheiro cai em ${diaMes(vem.d)}: ${esc(vem.e ? vem.e.nome : vem.tx.desc)}` : 'Nada mais entra até lá'}</span></span></div>`;
}
// Dá até o salário? O valor por dia só aparece quando a rotina não chega lá:
// com folga, mostrar "quanto ainda pode" seria um convite para gastar.
function nomeEntrada(e) {
  const n = e.nome.trim().toLowerCase();
  return e.cat !== 'salario' ? 'próximo dinheiro' : /^(sal[áa]rio|adiantamento|pagamento)$/.test(n) ? n.replace('salario', 'salário') : 'salário';
}
function ateSalarioHTML() {
  const l = A.ateEntrada(st, HOJE); if (!l) return '';
  const vz = A.esquecidos(st, HOJE), seNao = vz.length && ['justo', 'chega'].includes(l.estado); // numa pausa fora do costume, "chega" vem com a condição
  const quem = nomeEntrada(l.prox.e), ate = diaMes(l.ate), sin = (v, f = '') => `${v < 0 ? '− ' : f}${brl0(Math.abs(v))}`, cai = `cai em ${diaMes(l.prox.d)}`;
  const comum = l.comum ? `A sua rotina é de uns ${brl0(l.comum)} por dia` : '', uns = v => brl0(Math.max(1000, Math.round(v / 1000) * 1000));
  const [tit, sub] = {
    nada: [`Nada livre até o ${quem}`, `${l.v < 0 ? `${brl0(-l.v)} do ${quem} já têm destino` : 'As contas levam todo o saldo'}. Ele ${cai}`],
    sem: [`${brl0(l.v)} livres até o ${quem}`, `Já sem as contas. Com 2 semanas de uso, o app diz se o seu ritmo chega até lá`],
    falta: [l.porDia ? `Para chegar ao ${quem}, uns ${brl0(l.porDia)} por dia` : `Só ${brl0(l.v)} livres até o ${quem}`, `${comum}. Assim, ${l.dura ? `o que está livre dura até ${diaMes(R.somaDias(HOJE, l.dura - 1))}` : 'o que está livre não cobre um dia'}`],
    justo: [seNao ? `Se não faltou lançar, chega justo ao ${quem}` : `No seu ritmo, chega justo ao ${quem}`, `${comum}. Uma compra maior já pode fazer falta`],
    chega: [seNao ? `Se não faltou lançar, o dinheiro chega ao ${quem}` : `No seu ritmo, o dinheiro chega ao ${quem}`, l.sobra >= 1000 && l.comum ? `${comum}. Assim, devem sobrar uns ${uns(l.sobra)}` : `Ele ${cai}`],
  }[l.estado];
  const conta1 = l.antes.length ? `Já conta com ${lista(l.antes.map(x => `${x.e.cat === 'salario' ? 'o ' + nomeEntrada(x.e) : esc(x.e.nome)} ${x.d < HOJE ? 'atrasado' : x.d === HOJE ? 'de hoje' : `em ${diaMes(x.d)}`}`))}, a confirmar. ` : '';
  const lin = (n, v, k = '') => `<div class="cl2 ${k}"><span>${n}</span><b>${v}</b></div>`, alt = Math.min(40, Math.max(26, (larg() - 40) / l.dias * 1.5 - 8)), vivas = { nada: 0, falta: l.dura }[l.estado] ?? l.dias;
  const f = A.fimDoMes(st, HOJE), fim = HOJE !== f.ate && f.prev ? `<a class="fr prox" href="#relatorios" data-act="verprox"><span class="grow">${f.fim >= 0 ? `Saldo previsto de <b>${brl0(f.fim)}</b> em` : `Devem faltar <b>${brl0(-f.fim)}</b> até`} ${diaMes(f.ate)}</span>${ic('chev', 'i s')}</a>` : '';
  return `<section class="sect" id="ateSal"><h2>${tit}</h2><span class="sub">${conta1}${sub}</span>
    ${l.dias > 1 && l.estado !== 'sem' ? `<div class="tril" aria-hidden="true" style="grid-template-columns:repeat(${l.dias},minmax(0,1fr))">${Array.from({ length: l.dias }, (_, i) => `<span>${CE.pinheiro(i < vivas ? alt : 0, i === 0)}</span>`).join('')}</div><div class="sp sub pont"><span>hoje</span><span>${ate}, véspera do ${quem}</span></div>` : ''}
    <details class="como"><summary>Ver a conta${ic('down', 'i s')}</summary><div class="conta">${lin(temCartao() ? 'Saldo hoje<span class="sub">o cartão já está descontado</span>' : 'Saldo hoje', sin(l.saldo))}${l.antes.map(x => lin(`${esc(x.e.nome)}<span class="sub">${x.d <= HOJE ? 'ainda não confirmado' : `esperado em ${diaMes(x.d)}`}</span>`, sin(Math.round(x.e.v / 100) * 100, '+ '))).join('')}${l.contas ? lin(`Contas fixas até ${ate}`, `− ${brl0(l.contas)}`) : ''}${l.agendado ? lin('Agendado', sin(l.agendado, '+ ')) : ''}${lin(`Livre até ${ate}`, sin(l.v), 'tot')}</div>${l.comum ? `<p class="sub">A rotina é a média por dia das últimas 4 semanas na corrente e no cartão, sem contas fixas e sem compras muito acima das suas de sempre.</p>` : ''}</details>${fim}${avisoFalta(A.proximas(st, HOJE))}</section>`;
}
function previsaoInicio() {
  const f = A.fimDoMes(st, HOJE), falta = avisoFalta(A.proximas(st, HOJE)), vz = A.esquecidos(st, HOJE).length;
  if (HOJE === f.ate || !f.prev && !f.entra) return falta && `<section class="sect"><h2>Próximos dias</h2>${falta}</section>`;
  const sai = [f.gastos && `${brl0(f.gastos)} em gastos`, f.contas && `${brl0(f.contas)} em contas`].filter(Boolean);
  const frase = [sai.length && `Ainda devem sair ${lista(sai)}`, f.entra && `${sai.length ? 'entrar' : 'Ainda devem entrar'} ${brl0(f.entra)}`].filter(Boolean).join(' e ');
  return `<section class="sect"><div class="sp"><h2>${fraseFim(f)}</h2><a class="ver" href="#relatorios" data-act="verprox">Ver a conta</a></div><span class="sub">${frase || 'Nada mais deve sair até lá'}${f.prev ? '' : '. Os gastos do dia a dia entram quando houver um mês completo'}${vz ? `. A conta vale se você não gastou nada nos ${nDias(vz)} sem lançar` : ''}</span>${falta}${(st.cfg.entradas || []).length ? '' : `<a class="tint lk" href="#entradas"><span>Cadastre o salário para ver se o dinheiro chega até ele</span>${ic('chev', 'i s')}</a>`}</section>`;
}
const fraseFim = f => f.fim >= 0 ? `Saldo previsto de ${brl0(f.fim)} em ${diaMes(f.ate)}` : `Devem faltar ${brl0(-f.fim)} até ${diaMes(f.ate)}`;

// Relatórios: quanto ainda vai sair, com quanto o mês termina e de onde vem o número.
function previsaoHTML(r) {
  const f = A.fimDoMes(st, HOJE), p = r.previsao; if (!p || r.dia >= r.total) return '';
  const nm = m => MES[+m.slice(5) - 1], pc = x => `${Math.round(x.peso * 100)}%`, vale = p.resto - f.prev.resto;
  const fonte = x => x.k === 'media' ? [x.meses.length > 1 ? `Média de ${lista([...x.meses].reverse().map(nm))}` : cap(mesNome(x.meses[0])), x] : [x.k === 'ano' ? `${cap(mesNome(x.meses[0]))} de ${x.meses[0].slice(0, 4)}` : `Só ${mesNome(x.meses[0])}, o mais recente`, x];
  const lin = (n, v, s) => `<div class="cl2"><span>${n}</span><b>${s}${brl0(Math.abs(v))}</b></div>`, um = p.partes.length === 2 && p.partes[0].meses.length === 1;
  const xs = um ? [{ ...p.partes[0], peso: 1 }] : p.partes, ds = R.somaDias(HOJE, 1);
  const semHist = (r.base.fora || []).map(k => K[k][0].toLowerCase());
  return `<section class="sect" id="prev"><h2>Mais ${brl0(p.resto)} em gastos previstos até ${diaMes(f.ate)}</h2><span class="sub">Com o que já saiu, ${mesNome(r.mes)} deve somar ${brl0(r.fecha)} no dia a dia</span>
    <div class="conta">${lin('Seu saldo hoje', f.saldo, f.saldo < 0 ? '− ' : '')}${lin(`Gastos do dia a dia${vale >= 100 ? ', fora do vale' : ''}`, f.gastos, '− ')}${f.contas ? lin('Contas fixas que faltam', f.contas, '− ') : ''}${f.agendado ? lin('Já agendado', f.agendado, f.agendado < 0 ? '− ' : '+ ') : ''}${f.entra ? lin('Salário e entradas', f.entra, '+ ') : ''}
      <div class="cl2 tot"><span>Saldo em ${diaMes(f.ate)}</span><b class="${f.fim < 0 ? 'wtx' : ''}">${f.fim < 0 ? '− ' : ''}${brl0(Math.abs(f.fim))}</b></div></div>
    ${(st.cfg.entradas || []).length ? '' : `<a class="tint lk" href="#entradas"><span>O salário não está nesta conta. Cadastre para incluir</span>${ic('chev', 'i s')}</a>`}
    <details class="como"><summary>De onde vem essa previsão${ic('down', 'i s')}</summary><p class="sub">Quanto você gastou ${+ds.slice(8) === +f.ate.slice(8) ? `no dia ${+ds.slice(8)}` : `do dia ${+ds.slice(8)} ao fim do mês`}, e quanto cada período pesa:</p>
      <div class="conta">${xs.map(x => { const [n, y] = fonte(x); return `<div class="cl2"><span>${n}<span class="sub">pesa ${pc(y)}</span></span><b>${brl0(y.v)}</b></div>`; }).join('')}</div>
      <p class="sub">${p.partes.some(x => x.k === 'ano') ? '' : `${cap(mesNome(p.ano))} de ${p.ano.slice(0, 4)} entra na conta se houver registros do mês inteiro. `}${semHist.length ? `Compras novas ${semHist.includes('cartão') ? 'no cartão' : `em ${lista(semHist)}`} ainda não são previstas, por falta de histórico. ` : ''}Contas fixas não entram nessa média.</p></details></section>`;
}

// Quanto a previsão errou nos meses fechados. É história, não garantia: o mês pode passar do pior.
function errosHTML(r) {
  if (!r.previsao || r.dia >= r.total) return '';
  const es = A.erros(st, HOJE), n = es.length; if (n < 2 || es.every(e => !e.previsto && !e.foi)) return '';
  const f = A.fimDoMes(st, HOJE), tam = es.map(e => Math.abs(e.dif)).sort((a, b) => a - b), tip = n % 2 ? tam[n >> 1] : (tam[n / 2 - 1] + tam[n / 2]) / 2, pior = es.reduce((a, e) => (e.dif > a.dif ? e : a)), d = +HOJE.slice(8);
  const tit = n < 3 ? `A previsão errou ${lista(es.map(e => brl0(Math.abs(e.dif))))}` : tip < 1000 ? 'A previsão tem chegado perto' : `A previsão costuma errar uns ${brl0(Math.round(tip / 1000) * 1000)}`;
  const saldo = f.fim - Math.round(pior.dif / 100) * 100, fecho = v => (v < 0 ? `faltariam ${brl0(-v)}` : `sobrariam ${brl0(v)}`);
  const frase = n < 3 ? 'Com mais meses fechados, dá para ver se ela erra mais para cima ou para baixo.' : pior.dif < 1000 ? `Em nenhum desses ${n} meses você gastou bem mais que o previsto.` : `Em ${mesNome(pior.m)}, você gastou ${brl0(pior.dif)} além do previsto, o pior dos ${n} meses. Se repetir, em ${diaMes(f.ate)} <b>${fecho(saldo)}</b>, ${saldo < 0 && f.fim >= 0 ? 'em vez de sobrar' : 'e não'} ${brl0(Math.abs(f.fim))}. Pode passar disso.`;
  const sinal = v => (Math.abs(v) < 50 ? '0' : `${v > 0 ? '+' : '−'}${num0(Math.abs(v))}`), piso = es.reduce((a, e) => a + e.previsto, 0) / n * .4;
  const rl = CE.relevo(es.map(e => ({ nome: MES[+e.m.slice(5) - 1], dif: e.dif, rot: sinal(e.dif) })), larg(), 56 * Math.min(1.2, Math.max(1, letra())), Math.max(1, piso));
  return `<section class="sect" id="erro"><h2>${tit}</h2><span class="sub">A mesma conta, refeita no dia ${d} de cada mês${r.base.contas.includes('vale') ? ', sem o vale' : ''}. Morro: você gastou mais que o previsto. Lago: gastou menos</span>
    <div class="rola"><div class="relevo" style="width:${rl.w > larg() ? rl.w + 'px' : '100%'}">${rl.svg}<div class="toque" style="grid-template-columns:repeat(${n},1fr)">${es.map(e => `<button data-act="recerro" data-m="${e.m}" aria-label="${cap(mesNome(e.m))}: previsto ${brl0(e.previsto)}, saíram ${brl0(e.foi)}"></button>`).join('')}</div></div></div>
    <p class="fr">${frase}</p></section>`;
}

// Quanto ainda cabe no limite do cartão. Compra agendada já ocupa.
const limiteCartao = sit => sit.disponivel === null ? '' : `<span class="lim ${sit.disponivel < 0 ? 'x' : ''}">${sit.disponivel < 0 ? `${brl0(-sit.disponivel)} além do limite` : `${brl0(sit.disponivel)} livres no limite`}</span>`;

function semanaHTML() {
  const w = A.semana(st, HOJE), semReg = new Set(w.lugar === 'falta' ? w.vazios : []), mx = Math.max(...w.dias.map(x => x.v), 1), nr = w.raras.length, faixa = w.lugar && `${brl0(w.min)} a ${brl0(w.max)}`;
  const sem = nr ? `Sem ${nr === 1 ? `${esc(w.raras[0].desc)} (${brl0(w.raras[0].v)}), foram` : `as ${nr} compras fora do comum, foram`} ${brl0(w.rotina)}. ` : '';
  const frase = sem + ({ comum: `Comum para você: de ${faixa} por semana`, cara: `Mais que em cada uma das ${w.n} semanas anteriores (${faixa})`, leve: `Menos que em cada uma das ${w.n} semanas anteriores (${faixa})${w.parados > 1 ? `. Conta ${w.parados} dias sem lançamento como sem gasto` : ''}`, falta: `Uma pausa maior que o seu costume. Não gastou nada ou esqueceu de lançar?` }[w.lugar] || 'Sem contar as contas fixas');
  return `<section class="sect" id="sem7"><div class="sp"><h2>${brl0(w.total)} em 7 dias</h2><a class="ver" href="#relatorios" data-act="relsem">Ver a semana</a></div><span class="sub">${frase}</span>
    <div class="sem">${w.dias.map((x, i) => {
    const hj = x.d === HOJE, dia = SEM[new Date(x.d + 'T12:00').getDay()], alt = x.v ? Math.max(7, x.v / mx * (nr ? 98 : 124)) : 0;
    const q = semReg.has(x.d);
    return `<button data-act="${q ? 'vazios' : 'recdia'}" data-ds="${w.vazios.join()}" data-d="${x.d}" class="${hj ? 'hj' : ''}" style="--i:${i}" aria-label="${hj ? 'Hoje' : dayLabel(x.d)}: ${q ? 'nada lançado, toque para resolver' : x.v + x.rara ? brl(x.v + x.rara) : 'nenhum gasto'}"><span class="col">${x.rara ? `<u>+${num0(x.rara)}</u>` : ''}${x.v ? `<em>${num0(x.v)}</em>` : ''}${q ? '<b class="q">?</b>' : `<i style="height:${alt ? alt.toFixed(1) : 11}px">${CE.pinheiro(alt, hj)}</i>`}</span><span class="dn">${hj ? 'hoje' : dia}</span></button>`;
  }).join('')}</div></section>`;
}

// O que o cartão já gastou do mês que vem, para o limite não parecer parado.
function orcCartao(o) {
  if (!temCartao()) return '';
  const p = M.orcamento(st, HOJE, R.somaMeses(o.mes, 1)); if (p.gasto <= 0) return '';
  const nome = mesNome(p.mes), al = p.cats.filter(c => c.pct >= M.ALERTA);
  return `<a class="fr prox" href="#orcamentos" data-act="orcm" data-m="${p.mes}"><span class="grow"><b>${brl0(p.gasto)}</b> já contam no orçamento de ${nome}${al.length ? `. Atenção com ${lista(al.map(c => cat(c.k)[1]))}` : ''}</span>${ic('chev', 'i s')}</a>`;
}
function orcInicio(o) {
  const nome = mesNome(o.mes);
  if (!o.teto && !o.cats.length) return `<section class="sect"><h2>Orçamento de ${nome}</h2><div class="list"><a class="mrow" href="#orcamentos">${ic('target')}<span class="grow"><span class="t1">Defina um teto para o mês</span><span class="sub">O Saldo avisa antes de passar</span></span>${ic('chev', 'i s')}</a></div></section>`;
  const p = o.teto ? M.pct(o.gasto, o.teto) : 0, alerta = o.cats.filter(c => c.pct >= M.ALERTA), calmas = o.cats.filter(c => c.pct < M.ALERTA).map(c => cat(c.k)[1]);
  return `<section class="sect"><div class="sp"><h2>${o.teto ? `${o.gasto > o.teto ? `Passou ${brl0(o.gasto - o.teto)} do orçamento` : `Restam ${brl0(o.teto - o.gasto)} em ${nome}`}` : `Orçamento de ${nome}`}</h2><a class="ver" href="#orcamentos">Abrir</a></div>
    ${o.teto ? `${ritmo('h-teto', o).replace('bar lg', 'bar lg trilha')}<div class="sp sub" style="margin-top:10px"><span>${p}% de ${brl0(o.teto)}</span><span>O traço é hoje</span></div>` : ''}
    ${alerta.map(c => `<button class="placa ${c.v > c.lim ? 'x' : ''}" data-act="drill" data-cat="${c.k}" data-m="${o.mes}"><span class="pe" aria-hidden="true">${cat(c.k)[0]}</span><span class="grow"><b>${cat(c.k)[1]} ${c.v > c.lim ? `passou ${brl0(c.v - c.lim)} do limite` : `já usou ${c.pct}% do limite`}</b><span class="ps">${brl0(c.v)} de ${brl0(c.lim)}</span></span>${ic('chev', 'i s')}</button>`).join('')}
    ${calmas.length ? `<p class="fr ok">${ic('check', 'i s')}<span>${lista(calmas)} ${calmas.length > 1 ? 'dentro dos limites' : 'dentro do limite'}</span></p>` : ''}${orcCartao(o)}</section>`;
}

// ---------- organizar o mês: orçamento, contas fixas e categorias ----------
function porDia(o) {
  if (o.gasto > o.teto) return `Passou ${brl0(o.gasto - o.teto)} do teto`;
  if (o.livre <= 0) return 'O que resta já está separado para as contas fixas';
  if (o.futuro) return `Sobram ${brl0(o.porDia)} por dia para ${mesNome(o.mes)}`;
  return `Pode gastar ${brl0(o.porDia)} por dia até ${diaMes(o.ate)}`;
}
function ritmo(k, o) {
  const p = M.pct(o.gasto, o.teto);
  return `<span class="bar lg ${p >= M.ALERTA ? 'w' : ''}"><i data-k="${k}" data-w="${Math.min(p, 100)}%"></i>${o.futuro ? '' : `<span class="mark" style="left:${Math.min(o.marca, 99).toFixed(1)}%"></span>`}</span>`;
}
function limRow(c, pre, mes, prox = 0) {
  const w = c.pct >= M.ALERTA, passou = c.v > c.lim, det = pre === 'o-';
  return `<button class="crow" ${det ? `data-act="limite" data-c="${c.k}"` : `data-act="drill" data-cat="${c.k}" data-m="${mes}"`}><span class="sp"><span>${cat(c.k)[0]} ${cat(c.k)[1]}</span><span class="${w ? 'wt' : 'mu'}">${w ? ic('alert', 'i s') : ''}${passou ? 'Estourou' : c.pct + '%'}</span></span>${bar(pre + c.k, c.pct, w)}${det ? `<span class="sub" style="margin-top:6px">${brl0(c.v)} de ${brl0(c.lim)} · ${passou ? 'passou ' + brl0(c.v - c.lim) : 'restam ' + brl0(c.lim - c.v)}</span>${prox > 0 ? `<span class="sub">Mais ${brl0(prox)}, que contam em ${mesNome(R.somaMeses(mes, 1))}</span>` : ''}` : ''}</button>`;
}
function cardFixa({ f, m, vence, dias: ds }) {
  const w = ds < 0, c = M.candidata(st, f, m);
  return `<div class="card alert ${w ? 'w' : ''}" data-fixa="${f.id}|${m}"><button class="grow alert" data-act="fixam" data-id="${f.id}" data-m="${m}"><span class="icw">${ic(w ? 'alert' : 'bell')}</span><span class="grow"><h2>${esc(f.nome)}</h2><span class="sub ${w ? 'wtx' : ''}">${c ? 'Parece que já entrou. Confira' : `${f.varia ? 'cerca de ' : ''}<span class="val" style="font-size:inherit">${brl(f.v)}</span> · ${prazo(ds)}${ds < -1 || ds > 1 ? ', ' + diaMes(vence) : ''}`}</span></span></button><button class="btn p" data-act="${c || f.varia ? 'fixam' : 'fixa'}" data-id="${f.id}" data-m="${m}">${c ? 'Conferir' : 'Lançar'}</button></div>`;
}
const voltar = () => `<a class="back" href="#${de}">${ic('back')}Voltar</a>`;

V.orcamentos = () => {
  const atual = mesAtual(), o = M.orcamento(st, HOJE, ui.orcM && ui.orcM > atual ? ui.orcM : atual), g = R.gastosPorCategoria(st, o.mes), com = new Set(o.cats.map(c => c.k));
  const ult = st.tx.reduce((a, x) => { if (x.t !== 'd') return a; const m = R.mesDoGasto(x, st.cfg); return m > a ? m : a; }, temCartao() ? R.somaMeses(atual, 1) : atual);
  const gp = o.futuro ? {} : R.gastosPorCategoria(st, R.somaMeses(o.mes, 1)), seta = (d, l, off) => `<button data-act="orcnav" data-d="${d}" aria-label="${l}" ${off ? 'disabled' : ''}>${ic(d < 0 ? 'back' : 'chev')}</button>`;
  const sem = [...new Set([...Object.keys(g), ...C.DESPESAS])].filter(k => !com.has(k)).sort((a, b) => (g[b] || 0) - (g[a] || 0));
  const dif = o.teto ? o.gasto - o.ideal : 0;
  return `${voltar()}${ult > atual ? `<h1>Orçamento</h1><div class="mnav" id="onav" style="margin-top:12px">${seta(-1, 'Mês anterior', o.mes <= atual)}<b>${mesAno(o.mes)}${mesProprio() ? `<span class="sub">${faixa(o.mes)}</span>` : ''}</b>${seta(1, 'Próximo mês', o.mes >= ult)}</div>` : `<h1>Orçamento de ${mesNome(o.mes)}</h1>${mesProprio() ? `<span class="sub">${faixa(o.mes)}</span>` : ''}`}
  ${o.teto ? `<div class="card"><div class="sp"><span class="sub">Teto do mês</span><button class="lnk" data-act="teto">Mudar</button></div><div style="display:flex;align-items:baseline;gap:8px"><b class="big2" style="font-size:calc(30*var(--ut))">${brl0(o.gasto)}</b><span class="mu">de ${brl0(o.teto)}</span></div>
    ${ritmo('o-teto', o)}
    <p class="note">${o.futuro ? `Já comprometido antes de ${mesNome(o.mes)} começar: compras no cartão e gastos agendados.` : `A marca é o ritmo ideal para hoje: ${brl0(o.ideal)}. Você está ${brl0(Math.abs(dif))} ${dif > 0 ? 'acima' : 'abaixo'}.`}</p>
    <div class="tint">${porDia(o)}.${o.reservado && o.livre > 0 ? ` Já separei ${brl0(o.reservado)} das contas fixas que faltam.` : ''}</div></div>`
    : `<div class="card"><h2>Quanto você quer gastar por mês?</h2><p class="sub" style="margin-top:4px">Com um teto, o Saldo mostra quanto dá para gastar por dia.</p><button class="btn p full" style="margin-top:14px" data-act="teto">Definir o teto</button></div>`}
  ${o.cats.length ? `<p class="sec">Com limite · alerta a partir de ${M.ALERTA}%</p><div class="list" style="margin-top:6px">${o.cats.map(c => limRow(c, 'o-', o.mes, gp[c.k])).join('')}</div>` : ''}
  ${sem.length ? `<p class="sec">Sem limite · toque para definir</p><div class="list" style="margin-top:6px">${sem.map(k => `<button class="mrow" data-act="limite" data-c="${k}"><span class="em" aria-hidden="true">${cat(k)[0]}</span><span class="grow">${cat(k)[1]}</span><span class="val mu">${g[k] ? brl0(g[k]) : ''}</span>${ic('chev', 'i s')}</button>`).join('')}</div>` : ''}
  <p class="note" style="margin:8px 4px 0">Os limites valem para todos os meses.${temCartao() ? ' Compras no cartão contam no mês em que a fatura vence. Use as setas para ver o próximo.' : ''}</p>`;
};

V.fixas = () => {
  const m = HOJE.slice(0, 7), fs = M.fixasDoMes(st, m), atras = M.pendentes(st, HOJE).filter(p => p.m < m), sug = M.sugerirFixas(st, HOJE);
  const tot = fs.reduce((a, p) => a + p.f.v, 0), feitas = fs.filter(p => p.estado === 'lancada').length;
  const linha = p => {
    const dif = M.mudou(st, p.f), ds = R.diasEntre(HOJE, p.vence), k = K[p.f.ac][0].toLowerCase(), perto = p.estado === 'pendente' && ds <= 3;
    const sub = dif ? `Veio ${brlx(Math.abs(dif.dif))} a ${dif.dif > 0 ? 'mais' : 'menos'}. Toque para resolver` : p.estado === 'lancada' ? `Lançada ${diaMes(p.tx.d)} · ${k}` : p.estado === 'pulada' ? `Pulada em ${mesNome(p.m)} · ${k}` : p.estado === 'depois' ? `Dia ${p.f.dia} · lembra a partir de ${mesNome(p.f.desde)}` : ds <= 3 ? cap(prazo(ds)) : `Dia ${p.f.dia} · ${k}`;
    return `<div class="row"><button class="grow frow" data-act="${dif ? 'fixamudou' : 'fixaed'}" data-id="${p.f.id}"><span class="em" aria-hidden="true">${cat(p.f.cat)[0]}</span><span class="grow"><span class="t1">${esc(p.f.nome)}</span><span class="sub ${perto && ds < 0 ? 'wtx' : ''}">${sub}</span></span><span class="val">${brl(p.tx ? p.tx.v : p.f.v)}</span></button>${p.estado === 'lancada' ? `<span class="pos" aria-label="Lançada">${ic('check')}</span>` : p.estado === 'pendente' ? `<button class="btn ${perto ? 'p' : 's'}" data-act="fixam" data-id="${p.f.id}" data-m="${p.m}">Lançar</button>` : ''}</div>`;
  };
  return `${voltar()}<h1>Contas fixas</h1>${fs.length ? `<span class="sub">${brl(tot)} por mês · ${feitas} de ${fs.length} ${feitas === 1 ? 'lançada' : 'lançadas'} em ${mesNome(m)}</span>` : ''}
  ${atras.length ? `<p class="sec">De meses anteriores</p>${atras.map(cardFixa).join('')}` : ''}
  ${fs.length ? `<p class="sec">${cap(mesNome(m))} · toque para editar</p><div class="list" style="margin-top:6px">${fs.map(linha).join('')}</div>`
    : `<div class="card"><h2>Aluguel, internet, assinaturas…</h2><p class="sub" style="margin-top:4px">Cadastre uma vez. O Saldo lembra 3 dias antes e você lança com um toque.</p></div>`}
  <button class="btn s full" style="margin-top:12px" data-act="fixaed">${ic('plus', 'i s')}Adicionar conta fixa</button>
  ${sug.length ? `<p class="sec">Parecem fixas no seu histórico</p><div class="list" style="margin-top:6px">${sug.map((x, i) => `<div class="row"><span class="em" aria-hidden="true">${cat(x.cat)[0]}</span><span class="grow"><span class="t1">${esc(x.nome)}</span><span class="sub">${brl(x.v)} · por volta do dia ${x.dia}</span></span><button class="ib" data-act="sugnao" data-i="${i}" aria-label="Não é conta fixa">${ic('x', 'i s')}</button><button class="btn s" data-act="sugfixa" data-i="${i}">Adicionar</button></div>`).join('')}</div>` : ''}
  <p class="note" style="margin:8px 4px 0">Se a conta chegar pelo extrato ou pelo Apple Pay com o mesmo nome, o Saldo já marca como lançada.</p>`;
};

V.entradas = () => {
  const m = HOJE.slice(0, 7), es = E.doMes(st, m), tot = es.reduce((a, p) => a + p.e.v, 0);
  const linha = p => {
    const ds = R.diasEntre(HOJE, p.d), px = p.estado === 'depois' ? E.caiEm(p.e, p.e.desde) : p.d;
    const sub = p.estado === 'recebida' ? `Recebida ${diaMes(p.tx.d)}` : p.estado === 'pulada' ? `Pulada em ${mesNome(m)}` : p.estado === 'depois' ? `A próxima cai ${diaMes(px)}` : ds <= 3 ? cap(prazoE(ds)) : `Cai ${diaMes(p.d)}`;
    return `<div class="row"><button class="grow frow" data-act="ented" data-id="${p.e.id}"><span class="em" aria-hidden="true">${cat(p.e.cat)[0]}</span><span class="grow"><span class="t1">${esc(p.e.nome)}</span><span class="sub">${sub}</span></span><span class="val pos">${brl(p.tx ? p.tx.v : p.e.v)}</span></button>${p.estado === 'recebida' ? `<span class="pos" aria-label="Recebida">${ic('check')}</span>` : p.estado === 'pendente' ? `<button class="btn ${ds <= 1 ? 'p' : 's'}" data-act="entm" data-id="${p.e.id}" data-m="${m}">Recebi</button>` : ''}</div>`;
  };
  return `${voltar()}<h1>Salário e entradas</h1>${es.length ? `<span class="sub">${brl(tot)} por mês</span><p class="sec">${cap(mesNome(m))} · toque para editar</p><div class="list" style="margin-top:6px">${es.map(linha).join('')}</div>`
    : `<div class="card"><h2>Quanto entra, e quando?</h2><p class="sub" style="margin-top:4px">Com isso o Saldo mostra quanto deve sobrar depois das contas, e avisa se vai faltar antes de o dinheiro cair.</p></div>`}
  <button class="btn s full" style="margin-top:12px" data-act="ented">${ic('plus', 'i s')}${es.length ? 'Adicionar outra entrada' : 'Adicionar salário'}</button>
  <p class="note" style="margin:8px 4px 0">O seu saldo só sobe quando você tocar em Recebi, ou quando a entrada chegar pelo extrato. O Saldo lembra na véspera.</p>`;
};

V.parcelas = () => {
  const cs = P.abertas(st, HOJE), fs = P.porFatura(st, HOJE), tot = cs.reduce((a, c) => a + c.falta, 0), mx = Math.max(...fs.map(f => f.v), 1), max = ui.parc ? 99 : 6;
  return `${voltar()}<h1>Compras parceladas</h1>${cs.length ? `<span class="sub">Faltam ${brl(tot)} em ${cs.length} ${cs.length === 1 ? 'compra' : 'compras'}</span>
  <p class="sec">Quanto já está comprometido</p><div class="list" style="margin-top:6px">${fs.slice(0, max).map(f => `<button class="crow" data-act="drill" data-comp="${f.comp}" data-m="${f.comp}"><span class="sp"><span>Fatura de ${mesNome(f.comp)}</span><span class="val">${brl(f.v)}</span></span>${bar('p-' + f.comp, f.v / mx * 100)}</button>`).join('')}${fs.length > max ? `<button class="mais" data-act="parcmais">Mais ${fs.length - max}</button>` : ''}</div>
  <p class="sec">Compras · toque para ver ou mudar</p><div class="list" style="margin-top:6px">${cs.map(c => `<button class="row" data-act="edit" data-id="${c.prox.id}"><span class="em" aria-hidden="true">${cat(c.cat)[0]}</span><span class="grow"><span class="t1">${esc(c.desc)}</span><span class="sub">${c.n === 1 ? 'Falta 1' : `Faltam ${c.n}`} de ${c.pt} · até ${MES[+c.fim.slice(5) - 1]}${c.fim.slice(0, 4) !== HOJE.slice(0, 4) ? ' ' + c.fim.slice(0, 4) : ''}</span></span><span class="val">${brl(c.falta)}</span></button>`).join('')}</div>`
    : `<div class="card"><h2>Nenhuma parcela por vir</h2><p class="sub" style="margin-top:4px">Ao lançar uma compra no cartão, toque em “À vista” e escolha em quantas vezes foi.</p></div>`}
  <button class="btn s full" style="margin-top:12px" data-act="parcnova">${ic('plus', 'i s')}Lançar compra parcelada</button>
  <p class="note" style="margin:8px 4px 0">Compras antigas também entram: diga quantas parcelas você já pagou.</p>`;
};

// ---------- conferir com o banco ----------
// alvo: 'corrente' ou o mês da fatura. banco: o que foi digitado, em centavos; null até tocar em Conferir.
// txt e neg: o que está no campo e na caixa antes disso, para a tela poder ser redesenhada sem perder nada.
let CFR = { alvo: 'corrente', banco: null, d: null };
const dataLonga = d => `${+d.slice(8)} de ${mesNome(d.slice(0, 7))}${d.slice(0, 4) === HOJE.slice(0, 4) ? '' : ' de ' + d.slice(0, 4)}`;
const comSinal = v => `${v < 0 ? '− ' : ''}${brl(Math.abs(v))}`;
const statusConf = alvo => { const r = CF.situacao(st, alvo); return !r ? '' : r.vale ? `Conferido em ${dataLonga(r.d)}` : `Conferido em ${dataLonga(r.d)}, mas algo anterior mudou`; };
function abrirConferir(alvo) { CFR = { alvo, banco: null, d: HOJE }; go('conferir'); }
function alvoConf() { // a fatura escolhida pode ter sido paga, e o dia pode ter virado
  if (CFR.d !== HOJE) CFR = { ...CFR, banco: null, d: HOJE };
  if (CFR.alvo !== 'corrente' && !CF.faturasPara(st, HOJE).includes(CFR.alvo)) CFR = { alvo: temCartao() ? R.faturaDe(HOJE, st.cfg.cartao) : 'corrente', banco: null, d: HOJE };
  return CFR.alvo;
}
V.conferir = () => {
  const alvo = alvoConf(), fat = alvo !== 'corrente', s = CF.noSaldo(st, alvo, HOJE), fs = CF.faturasPara(st, HOJE), c = st.cfg.cartao, stt = statusConf(alvo), vale = CF.situacao(st, alvo)?.vale;
  const parc = !fat && !temCartao() ? '' : `<div class="seg" id="cfSeg" style="margin-top:14px"><span class="pill" style="width:calc(50% - 3px);transform:translateX(${fat ? 100 : 0}%)"></span><button data-act="cfalvo" data-k="corrente" aria-pressed="${!fat}">Conta corrente</button><button data-act="cfalvo" data-k="${fat ? alvo : fs.at(-1)}" aria-pressed="${fat}">Fatura</button></div>`;
  const chips = fat && fs.length > 1 ? `<div class="wrap" style="margin-top:14px">${fs.map(k => `<button class="chip" data-act="cfalvo" data-k="${k}" aria-pressed="${k === alvo}">${cap(mesNome(k))}, ${k === fs.at(-1) ? 'aberta' : 'fechada'}</button>`).join('')}</div>` : '';
  const neg = CFR.banco === null ? CFR.neg ?? (!fat && s.v < 0) : CFR.banco < 0;
  return `${voltar()}<h1>Conferir com o banco</h1>${parc}${chips}
  <section class="sect" style="margin-top:22px"><h2>${fat ? `Quanto o banco mostra na fatura de ${mesNome(alvo)}?` : 'Quanto o banco mostra na conta?'}</h2>
    <span class="sub">No Saldo: <b class="nb">${comSinal(s.v)}</b>${s.tudo !== s.v ? `, ou <b class="nb">${comSinal(s.tudo)}</b> com o que já está marcado até o fechamento` : ''}</span>
    ${stt ? `<p class="cfst ${vale ? '' : 'x'}">${ic(vale ? 'check' : 'alert', 'i s')}<span>${stt}</span></p>` : ''}
    <label class="fld"><span>${fat ? 'Valor da fatura no app do banco' : 'Saldo em conta, sem o limite e sem o dinheiro aplicado'}</span><input id="cfVal" class="f money" data-money data-zero inputmode="numeric" autocomplete="off" placeholder="R$ 0,00" value="${CFR.banco === null ? CFR.txt || '' : brl(Math.abs(CFR.banco))}"></label>
    ${fat ? '' : `<label class="ck"><input type="checkbox" id="cfNeg" ${neg ? 'checked' : ''}>Está no negativo</label>`}
    <p class="err esq" id="cfErr" role="alert"></p>
    <button class="btn ${CFR.banco === null ? 'p' : 's'} full" style="margin-top:12px" data-act="cfok">Conferir</button></section>
  <div id="cfRes" aria-live="polite">${resConferir()}</div>
  ${fat ? faturaHTML(alvo) : ''}`;
};
// O motivo de cada suspeito, em linguagem de gente, e o que o toque faz.
function linhaSuspeito(o) {
  const linha = (emoji, t1, sub, val, at) => `<button class="row" ${at}><span class="em" aria-hidden="true">${emoji}</span><span class="grow"><span class="cft"><span class="t1">${t1}</span><span class="val">${val}</span></span><span class="sub">${sub}</span></span>${ic('chev', 'i s')}</button>`;
  const dia = d => (d === HOJE ? 'hoje' : d === ontem() ? 'ontem' : diaMes(d));
  if (o.k === 'fixa') return linha(cat(o.f.cat)[0], esc(o.f.nome), `Conta fixa ainda não lançada, ${prazo(o.dias)}`, (o.f.varia ? '≈ ' : '') + brl(o.f.v), `data-act="fixam" data-id="${o.f.id}" data-m="${o.m}"`);
  if (o.k === 'entrada') return linha(cat(o.e.cat)[0], esc(o.e.nome), `Entrada ainda não confirmada, ${prazoE(o.dias)}`, (o.e.varia ? '≈ ' : '') + brl(o.e.v), `data-act="entm" data-id="${o.e.id}" data-m="${o.m}"`);
  if (o.k === 'pagar') return linha(cat('fatura')[0], `Fatura de ${mesNome(o.fat)}`, 'O banco pode já ter descontado. Toque para marcar como paga', brl(o.v), `data-act="pagar" data-k="${o.fat}"`);
  if (o.k === 'vazios') return linha('📅', `${nDias(o.ds.length)} sem lançar`, `${cap(faixaDe(o.ds))}. Pode ter faltado um gasto`, '', `data-act="vazios" data-ds="${o.ds.join()}"`);
  const x = o.x, sub = {
    dobro: () => `Lançado duas vezes, ${x.d === o.par.d ? `em ${dia(x.d)}` : `${dia(o.par.d)} e ${dia(x.d)}`}. Se foi uma só, exclua`,
    ajuste: () => `Ajuste de ${dia(x.d)}. Pode não ser mais necessário`,
    naocaiu: () => `Entrou no Saldo ${dia(x.d)}. ${R.diasEntre(x.d, HOJE) > 7 ? 'Veja se aparece no banco com esse valor' : 'O dinheiro pode não ter caído ainda'}`,
    naosaiu: () => `Lançado ${dia(x.d)}. ${R.diasEntre(x.d, HOJE) > 7 ? 'Veja se ele aparece no banco com esse valor' : CFR.alvo === 'corrente' ? 'Pode não ter saído ainda, ou foi por outra conta' : 'Pode não ter entrado na fatura ainda, ou foi por outra conta'}`,
    agendado: () => `Agendado para ${dia(x.d)}. O banco pode já ter descontado`,
    virada: () => `Compra de ${dia(x.d)}, perto do fechamento. Toque para passar para a fatura de ${mesNome(o.para)}`,
    outra: () => `Lançado ${dia(x.d)} em ${K[x.ac][0].toLowerCase()}. Se saiu ${CFR.alvo === 'corrente' ? 'da corrente' : 'no cartão'}, troque a conta`,
    parcela: () => `Compra de ${dia(x.d)}. Se foi em ${o.n}x, a parcela de ${brl(o.certoV)} fecha a conta`,
    digito: () => `Lançado ${dia(x.d)}. Se o valor for ${brl(o.certoV)}, a conta fecha`,
  }[o.k]();
  return linha(cat(x.cat)[0], esc(x.desc), sub, brl(Math.abs(x.v)), o.k === 'virada' ? `data-act="cfmover" data-id="${x.id}" data-k="${o.para}"` : `data-act="edit" data-id="${x.id}"`);
}
function resConferir() {
  if (CFR.banco === null) return '';
  const alvo = CFR.alvo, fat = alvo !== 'corrente', { ref, comAgendado, falta } = CF.comparar(st, alvo, CFR.banco, HOJE), r = CF.registro(st, alvo);
  if (!falta) {
    const ja = r && r.d === HOJE && r.v === CFR.banco;
    return `<section class="sect"><div class="cfok"><span class="icw">${ic('check')}</span><span class="grow"><b>Bate com o banco</b><span class="sub">${comAgendado ? 'Já contando o que está marcado até o fechamento. ' : ''}${ja ? `Conferido em ${dataLonga(HOJE)}` : 'Agora a conta fecha'}</span></span></div>${ja ? '' : '<button class="btn p full" style="margin-top:12px" data-act="cfmarca">Marcar como conferido</button>'}</section>`;
  }
  const v = brl(Math.abs(falta)), ss = CF.suspeitos(st, alvo, falta, HOJE), pr = CF.periodo(st, alvo, HOJE), n = pr.xs.length, um = ss.length === 1;
  const tit = fat ? `A fatura do banco tem ${v} ${falta > 0 ? 'a mais' : 'a menos'}` : `O banco tem ${v} ${falta > 0 ? 'a menos' : 'a mais'}`;
  const quer = falta > 0 ? (fat ? 'Deve faltar uma compra no Saldo, ou há um valor errado' : 'Deve faltar um gasto no Saldo, ou há um valor errado') : fat ? 'Deve haver uma compra a mais no Saldo, ou um valor errado' : 'Deve haver um gasto a mais no Saldo, ou faltar uma entrada';
  return `<section class="sect"><h2>${tit}</h2><span class="sub">${quer}.${comAgendado ? ` A comparação já conta o que está marcado até o fechamento, ${brl(ref)}.` : ''}</span>
    ${ss.length ? `<p class="sec">${ss.some(o => o.certo) ? (um ? 'Este explica a diferença exata' : 'O que pode ser') : 'Pode ter a ver'}</p><div class="list" style="margin-top:6px">${ss.map(linhaSuspeito).join('')}</div>`
      : `<div class="tint">Nenhum lançamento explica essa diferença sozinho. Pode ser mais de um. Compare a lista com o app do banco, do mais novo para o mais antigo.</div>`}
    <p class="sec">Se não for nada disso</p><div class="list" style="margin-top:6px">
      ${n ? `<button class="mrow" data-act="cflista">${ic('search')}<span class="grow"><span class="t1">${n === 1 ? 'Ver o lançamento' : `Ver os ${n} lançamentos`}</span><span class="sub">${pr.desde ? `Desde a última conferência, em ${diaMes(pr.desde)}` : fat ? `Da fatura de ${mesNome(alvo)}` : 'Da conta corrente, nos últimos 45 dias'}</span></span>${ic('chev', 'i s')}</button>` : ''}
      ${falta > 0 || !fat ? `<button class="mrow" data-act="cflanca">${ic('plusb')}<span class="grow"><span class="t1">${falta > 0 ? 'Lançar o gasto que faltou' : 'Lançar a entrada que faltou'}</span><span class="sub">Abre com ${v} preenchido</span></span>${ic('chev', 'i s')}</button>` : ''}
      <button class="mrow" data-act="cfajusta">${ic('edit')}<span class="grow"><span class="t1">Ajustar para ${comSinal(CFR.banco)}</span><span class="sub">Corrige o Saldo sem achar o motivo. Não conta como gasto nem entrada</span></span></button>
    </div></section>`;
}
function faturaHTML(alvo) {
  const c = st.cfg.cartao, sit = R.situacaoCartao(st, HOJE), fecha = R.fechamentoDe(alvo, c), vence = R.vencimentoDe(alvo, c), pc = CF.parcelasDa(st, alvo), px = CF.proximasFaturas(st, HOJE), max = ui.cfpx ? 99 : 4;
  const lin = (n, v, sub = '') => `<div class="cl2"><span>${n}${sub ? `<span class="sub">${sub}</span>` : ''}</span><b>${v}</b></div>`, em = d => { const n = R.diasEntre(HOJE, d); return n > 1 ? `em ${n} dias` : n === 1 ? 'amanhã' : n === 0 ? 'hoje' : n === -1 ? 'ontem' : `há ${-n} dias`; };
  return `<section class="sect"><div class="sp"><h2>Fatura de ${mesNome(alvo)}</h2><button class="ver lnk" data-act="drill" data-comp="${alvo}" data-m="${alvo}">Ver compras</button></div>
    <div class="conta">${lin(fecha > HOJE ? 'Fecha' : 'Fechou', diaMes(fecha), em(fecha))}${lin(vence >= HOJE ? 'Vence' : 'Venceu', diaMes(vence), em(vence))}${pc.n ? lin('Parcelas nesta fatura', brl(pc.v), pc.n === 1 ? '1 compra' : `${pc.n} compras`) : ''}${sit.disponivel === null ? '' : lin(sit.disponivel < 0 ? 'Além do limite' : 'Livre no limite', brl(Math.abs(sit.disponivel)), `de ${brl0(c.limite)}, contando todas as faturas`)}</div>
    <button class="btn s full" style="margin-top:14px" data-act="conta" data-k="cartao">Mudar datas ou limite</button></section>
  <section class="sect"><h2>Próximas faturas</h2><span class="sub">${px.length ? 'Só o que já está certo: parcelas e compras agendadas' : 'Nenhuma parcela nem compra agendada até agora'}</span>
    ${px.length ? `<div class="list">${px.slice(0, max).map(f => `<button class="mrow" data-act="drill" data-comp="${f.key}" data-m="${f.key}"><span class="grow">${mesAno(f.key)}</span><span class="val">${brl(f.v)}</span>${ic('chev', 'i s')}</button>`).join('')}${px.length > max ? `<button class="mais" data-act="cfpx">Mais ${px.length - max}</button>` : ''}</div>` : ''}</section>`;
}
async function conferirAgora() {
  const i = $('#cfVal'), e = $('#cfErr'); e.textContent = '';
  if (!i.value) { void e.offsetWidth; e.textContent = 'Digite o valor que aparece no banco'; i.focus(); return; }
  CFR.banco = centsDe('cfVal') * ($('#cfNeg')?.checked ? -1 : 1); CFR.d = HOJE; i.blur();
  if (!CF.comparar(st, CFR.alvo, CFR.banco, HOJE).falta) return marcarConferido();
  render(); mostraResultado();
}
function limpaConferir() { CFR.txt = $('#cfVal').value; CFR.neg = $('#cfNeg')?.checked; $('#cfErr').textContent = ''; if (CFR.banco === null) return; CFR.banco = null; $('#cfRes').innerHTML = ''; $('[data-act=cfok]').className = 'btn p full'; } // mudou o valor: o resultado antigo não vale
function mostraResultado() { fadeIn($('#cfRes')); $('#cfRes')?.scrollIntoView({ block: 'nearest', behavior: RM.matches ? 'auto' : 'smooth' }); }
async function marcarConferido() {
  const antes = st.cfg.conf; st.cfg.conf = CF.marcar(st, CFR.alvo, CFR.banco, HOJE);
  if (!await aplicar({ cfg: true })) { if (antes) st.cfg.conf = antes; else delete st.cfg.conf; return; }
  render(); mostraResultado();
}
async function ajustarConferido() {
  const { alvo, banco } = CFR, fat = alvo !== 'corrente', { falta } = CF.comparar(st, alvo, banco, HOJE); if (!falta) return;
  const antes = st.cfg.conf, x = R.montarTx(st, { d: HOJE, t: 'a', v: fat ? falta : -falta, ac: fat ? 'cartao' : 'corrente', cat: 'ajuste', comp: fat ? alvo : undefined, desc: fat ? 'Ajuste da fatura' : 'Ajuste de saldo' });
  st.cfg.conf = CF.marcar(st, alvo, banco, HOJE);
  if (!await aplicar({ put: [x], cfg: true })) return;
  render(); mostraResultado();
  toast(`${fat ? 'Fatura ajustada' : 'Saldo ajustado'} em ${x.v > 0 ? '+' : '−'} ${brl(Math.abs(x.v))}`, async () => { if (antes) st.cfg.conf = antes; else delete st.cfg.conf; if (await aplicar({ del: [x.id], cfg: true })) { render(); toast('Ajuste desfeito'); } }, 'Desfazer', 8000);
}
async function mudarFatura(id, comp) {
  const x = st.tx.find(y => y.id === id); if (!x) return;
  if (!await aplicar({ put: [{ ...x, comp }] })) return;
  render(); toast(`${esc(x.desc)} agora está na fatura de ${mesNome(comp)}`, async () => { if (await aplicar({ put: [x] })) { render(); toast('Mudança desfeita'); } });
}

V.categorias = () => {
  const usos = {}; for (const x of st.tx) usos[x.t + x.cat] = (usos[x.t + x.cat] || 0) + 1; // Pix existe nos gastos e nas entradas
  const lista = (ks, t) => `<div class="list" style="margin-top:6px">${ks.map(k => `<button class="mrow" data-act="cated" data-c="${k}"><span class="em" aria-hidden="true">${cat(k)[0]}</span><span class="grow">${cat(k)[1]}</span><span class="mu" style="font-size:calc(13*var(--u))">${usos[t + k] ? `${usos[t + k]} ${usos[t + k] === 1 ? 'lançamento' : 'lançamentos'}` : ''}</span>${ic('chev', 'i s')}</button>`).join('')}</div>`;
  return `${voltar()}<h1>Categorias</h1><span class="sub">Toque para mudar o nome ou o emoji.</span>
  <p class="sec">Gastos</p>${lista(C.DESPESAS, 'd')}<button class="btn s full" style="margin-top:12px" data-act="cated" data-t="d">${ic('plus', 'i s')}Nova categoria de gasto</button>
  <p class="sec">Entradas</p>${lista(C.RECEITAS, 'r')}<button class="btn s full" style="margin-top:12px" data-act="cated" data-t="r">${ic('plus', 'i s')}Nova categoria de entrada</button>`;
};

V.lancamentos = () => `${faixaTopo('Lançamentos')}
  <div class="mnav" id="mnav">${mnavHTML(L.m, 'lm')}</div>
  <label class="search">${ic('search', 'i s')}<span class="sr">Buscar</span><input id="q" type="search" value="${esc(L.q)}" placeholder="Nome, valor ou “iFood maio”" autocomplete="off" enterkeyhint="search"></label>
  <div id="lchips" class="chips" style="margin-top:12px">${chipsHTML()}</div>
  <div id="res">${resHTML()}</div>`;

function mnavHTML(m, act) {
  const max = st.tx.reduce((a, x) => { const k = R.mesFin(x.d, st.cfg); return k > a ? k : a; }, R.somaMeses(mesAtual(), 2)); // alcança o que foi agendado
  return `<button data-act="${act}" data-d="-1" aria-label="Mês anterior">${ic('back')}</button><b>${mesAno(m)}${mesProprio() ? `<span class="sub">${faixa(m)}</span>` : ''}</b><button data-act="${act}" data-d="1" aria-label="Próximo mês" ${m >= max ? 'disabled' : ''}>${ic('chev')}</button>`;
}
function chipsHTML() {
  const out = [];
  if (L.rec) out.push(`<button class="chip" aria-pressed="true" data-act="rmf" data-f="rec">${esc(L.rec.nome)} ${ic('x', 'i x')}</button>`);
  if (L.comp) out.push(`<button class="chip" aria-pressed="true" data-act="rmf" data-f="comp">Fatura de ${mesNome(L.comp)} ${ic('x', 'i x')}</button>`);
  if (L.cat) out.push(`<button class="chip" aria-pressed="true" data-act="rmf" data-f="cat">${cat(L.cat)[0]} ${cat(L.cat)[1]} ${ic('x', 'i x')}</button>`);
  if (!L.comp && !L.rec && contas().length > 1) for (const k of contas()) out.push(`<button class="chip" aria-pressed="${L.ac === k}" data-act="fac" data-ac="${k}">${ic(K[k][1], 'i s')}${K[k][0]}</button>`);
  if (L.comp || L.cat || L.ac || L.q || L.rec) out.push(`<button class="chip" data-act="clearAll">Limpar tudo</button>`);
  return out.join('');
}
const naConta = (x, k) => x.ac === k || x.de === k || x.para === k;
// "delivery em novembro": o total, e a lista que soma ele. Nome que existe do jeito que foi digitado vale mais.
const perTxt = p => { const r = p.per; if (!r) return 'até hoje'; const m = k => mesNome(k) + (k.slice(0, 4) === HOJE.slice(0, 4) ? '' : ' de ' + k.slice(0, 4));
  if (r.d1) return r.d1 === r.d2 ? (r.d1 === HOJE ? 'hoje' : r.d1 === ontem() ? 'ontem' : 'em ' + diaMes(r.d1)) : `de ${diaMes(r.d1)} a ${r.d2 === HOJE ? 'hoje' : diaMes(r.d2)}`;
  return r.de === r.ate ? 'em ' + m(r.de) : r.de.slice(5) === '01' && r.ate === r.de.slice(0, 4) + '-12' ? 'em ' + r.de.slice(0, 4) : `de ${m(r.de)} a ${m(r.ate)}`; };
function respostaHTML(p, r) {
  const nome = p.cat ? `${cat(p.cat)[0]} ${cat(p.cat)[1]}` : p.termo ? `“${esc(p.termo)}”` : p.quer === 'r' ? 'Entradas' : p.quer === 'd' ? 'Gastos' : 'Tudo', so = r.entrou && !r.n, v = so ? r.entrou : r.saiu, m = p.per?.de === p.per?.ate && p.per?.de;
  const media = p.termo && !p.cat && r.n > 1 && !r.xs.some(x => x.par) ? ` · ${brl(Math.round(r.saiu / r.n))} em média` : '';
  const fora = m && r.xs.some(x => x.ac === 'cartao' && x.comp && R.mesFin(x.d, st.cfg) !== m); // compra de um mês que pesa em outro
  return `<div class="resp" role="status"><span class="q">${nome} ${perTxt(p)}${p.ac ? `, ${p.ac === 'vale' ? 'no' : p.ac === 'cartao' ? 'no' : 'na'} ${K[p.ac][0].toLowerCase()}` : ''}</span>
    ${r.xs.length ? `<b>${brl(v)}</b><span class="sub">${so ? 'entrou' : 'saiu'}, em ${r.xs.length} ${r.xs.length > 1 ? 'lançamentos' : 'lançamento'}${media}${!so && r.entrou ? ` · entrou ${brl(r.entrou)}` : ''}${r.parecidos ? '. Nomes parecidos com o que você digitou' : ''}</span>${fora ? '<span class="sub">No cartão, a compra conta no mês em que a fatura vence</span>' : ''}` : '<b>Nada lançado</b>'}
    ${p.cat && m && m <= mesAtual() && C.DESPESAS.includes(p.cat) && !p.ac ? `<button class="btn s" data-act="hist" data-c="${p.cat}" data-m="${m}">Comparar com outros meses</button>` : ''}</div>`;
}
function resHTML() {
  const busca = !!norm(L.q);
  let { xs, parecidos } = B.buscar(L.q, ordenados().filter(x =>
    L.rec ? L.rec.ids.has(x.id) :
    (L.comp ? x.comp === L.comp && naConta(x, 'cartao') : busca || (L.cat && (x.t === 'd' || R.ehEstorno(x)) ? R.mesDoGasto(x, st.cfg) : R.mesFin(x.d, st.cfg)) === L.m)
    && (!L.cat || (x.cat === L.cat && !(x.t === 'r' && C.DESPESAS.includes(L.cat))) || x.orig === L.cat) && (!L.ac || naConta(x, L.ac)))), resp = '';
  if (busca && !L.rec && !L.comp && !L.cat && (parecidos || !xs.length)) {
    const p = Q.entender(L.q, st, HOJE, contas()); if (p && L.ac && !p.ac) p.ac = L.ac;
    const r = p && (!L.ac || p.ac === L.ac) ? Q.responder(p, st, HOJE) : null;
    if (r && (r.xs.length || !p.termo || p.cat || B.buscar(p.termo, st.tx).xs.length)) { xs = R.ordenar(r.xs); parecidos = false; resp = respostaHTML(p, r); if (!xs.length) return resp; }
  }
  if (!xs.length) {
    if (L.q || L.cat || L.ac || L.comp || L.rec) return `<div class="empty"><h2>Nada com esse filtro</h2><p>${L.q ? `Nenhum lançamento com “${esc(L.q)}”.` : 'Nenhum lançamento nesse recorte.'}</p><button class="btn s" data-act="clearAll">Limpar filtros</button></div>`;
    return `<div class="empty"><h2>Nada em ${mesNome(L.m)}</h2><p>${L.m > mesAtual() ? 'Esse mês ainda não chegou.' : 'Nenhum lançamento nesse mês.'}</p></div>`;
  }
  const out = xs.filter(x => x.t === 'd').reduce((a, x) => a + x.v, 0), inn = xs.filter(x => x.t === 'r' && x.ac !== 'cartao').reduce((a, x) => a + x.v, 0), est = xs.filter(x => x.t === 'r' && x.ac === 'cartao').reduce((a, x) => a + x.v, 0);
  let resumo = `${xs.length} ${xs.length > 1 ? 'lançamentos' : 'lançamento'}${busca && !L.rec ? ' em todos os meses' : ''} · saiu ${brl(out)}${inn ? ' · entrou ' + brl(inn) : ''}${est ? ' · estornado ' + brl(est) : ''}`;
  if (parecidos) resumo = `Nada com “${esc(L.q)}”. Estes são parecidos: ` + resumo;
  if (L.comp && !norm(L.q)) { const f = R.faturas(st)[L.comp] || 0, sit = R.situacaoCartao(st, HOJE), ag = L.comp === sit.aberta ? sit.agendado : 0; resumo = `Fatura de ${mesNome(L.comp)}: ${brl(f)} · vence ${diaMes(R.vencimentoDe(L.comp, st.cfg.cartao))}${st.cfg.faturasIni?.[L.comp] ? ` · inclui ${brl(st.cfg.faturasIni[L.comp])} de antes do Saldo` : ''}${ag > 0 ? ` · inclui ${brl(ag)} de compras agendadas` : ''}${sit.disponivel === null ? '' : ` · ${sit.disponivel < 0 ? `${brl(-sit.disponivel)} além do limite` : `${brl(sit.disponivel)} livres no limite`}`}`; }
  const alvo = L.rec || L.cat || norm(L.q) ? null : L.comp ? CF.faturasPara(st, HOJE).find(k => k === L.comp) : L.ac === 'corrente' && L.m === mesAtual() ? 'corrente' : null;
  if (resp) resumo = '';
  VOLTA = new Map(); for (const y of st.tx) if (y.est) VOLTA.set(y.est, (VOLTA.get(y.est) || 0) + y.v);
  const porDia = new Map(); let nl = 0; for (const x of xs) { if (!porDia.has(x.d)) { if (nl >= (L.lim || 200)) break; porDia.set(x.d, []); } porDia.get(x.d).push(x); nl++; } // lista longa sai em partes, sem cortar um dia
  const html = `${resp}${resumo && `<p class="summary">${resumo}</p>`}${alvo ? `<button class="btn s cfir" data-act="conferir" data-k="${alvo}">${ic('check', 'i s')}Conferir com o banco</button>` : ''}` + [...porDia].map(([d, ds]) => {
    const o = ds.filter(x => x.t === 'd').reduce((a, x) => a + x.v, 0);
    return `<div class="day"><span>${dayLabel(d)}</span><span class="val">${o ? '− ' + brl(o) : ''}</span></div><div class="list">${ds.map(x => txRow(x, false)).join('')}</div>`;
  }).join('') + (nl < xs.length ? `<button class="btn s full" style="margin-top:16px" data-act="maislin">Mostrar mais ${Math.min(400, xs.length - nl)}</button>` : '');
  VOLTA = null; return html;
}

// ---------- Relatórios ----------
const RELS = [['sem', 'Semana'], ['dia', 'Este mês'], ['mes', 'Meses']], relAtual = () => (ui.rel === 'mes' ? relMes() : ui.rel === 'sem' ? relSem() : relDia());
V.relatorios = () => `<h1 class="sr">Relatórios</h1><div class="segt ${ceu().noite ? 'noite' : ''}"><div class="seg" id="relSeg"><span class="pill" style="width:calc(33.333% - 2px);transform:translateX(${RELS.findIndex(x => x[0] === ui.rel) * 100}%)"></span>${RELS.map(([k, n], i) => `<button data-act="relmodo" data-m="${k}" data-i="${i}" aria-pressed="${ui.rel === k}">${n}</button>`).join('')}</div></div><div id="relC">${relAtual()}</div>`;

const lista = xs => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs.at(-1));
const vezes = n => (Number.isInteger(n) ? n : Math.round(n));

const semGastosHTML = () => `<section class="${clCeu()}">${CE.montanha(A.ritmo(st, HOJE), { W: larg(), H: 340, alto: 150, txt: TXT.abas })}</section><div class="corpo sch"><div class="empty"><h2>Ainda sem gastos</h2><p>Depois dos primeiros lançamentos, você vê aqui o ritmo do seu mês.</p><button class="btn p" data-act="open">${ic('plus', 'i s')}Lançar um gasto</button></div></div>`;

// Semana: o que aconteceu em 7 dias, onde você mais compra e o que vem aí.
function relSem() {
  if (!st.tx.some(x => x.t === 'd')) return semGastosHTML();
  const p = ui.sem, w = A.semana(st, R.somaDias(HOJE, p * 7), 8, HOJE), falta = w.lugar === 'falta', semReg = new Set(falta ? w.vazios : []), W = larg(), H = 470, nc = w.dias.reduce((a, x) => a + x.n, 0) - w.raras.length, rr = w.total - w.rotina;
  const ant = w.fora ? 'comparadas' : 'anteriores';
  const tit = !w.total ? (w.vazios.length > 1 ? 'Nada lançado nesta semana' : 'Nenhum gasto nesta semana') : { falta: `${brl0(w.total)} lançados em 7 dias`, cara: `Semana mais cara que as ${w.n} ${ant}`, leve: `Semana mais leve que as ${w.n} ${ant}`, comum: 'Uma semana comum para você' }[w.lugar] || `${brl0(w.total)} em 7 dias`;
  const mx = Math.max(...w.dias.map(d => d.v), 1), topo = Math.max(w.rotina, w.max || 0) * 1.08 || 1, pc = v => (v / topo * 100).toFixed(1) + '%', prim = st.tx.reduce((a, x) => (x.d < a ? x.d : a), HOJE);
  const cena = `<section class="${clCeu()}">${CE.clareira(W, H, TXT.sem)}<div class="ctx rel"><div class="mnav" id="snav"><button data-act="semp" data-p="-1" aria-label="Semana anterior" ${w.de <= prim ? 'disabled' : ''}>${ic('back')}</button><b>${diaMes(w.de)} a ${p ? diaMes(w.fim) : 'hoje'}</b><button data-act="semp" data-p="1" aria-label="Semana seguinte" ${p ? '' : 'disabled'}>${ic('chev')}</button></div><h2>${tit}</h2></div>
    <div class="sem cl7">${w.dias.map((x, i) => { const hj = x.d === HOJE, alt = x.v ? Math.max(8, x.v / mx * (rr ? 124 : 150)) : 0, v = x.v + x.rara, q = semReg.has(x.d); return `<button data-act="${q ? 'vazios' : 'recsem'}" data-ds="${w.vazios.join()}" data-d="${x.d}" style="--i:${i}" aria-label="${hj ? 'Hoje' : dayLabel(x.d)}: ${q ? 'nada lançado, toque para resolver' : v ? brl(v) : 'nenhum gasto'}"><span class="col">${x.rara ? `<u>+${num0(x.rara)}</u>` : ''}${x.v ? `<em>${num0(x.v)}</em>` : ''}${q ? '<b class="q">?</b>' : `<i style="height:${alt ? alt.toFixed(1) : 11}px">${CE.pinheiro(alt, hj)}</i>`}</span></button>`; }).join('')}</div></section>`;
  const chao = `<section class="chao s7"><div class="dn7" aria-hidden="true">${w.dias.map(x => `<span>${x.d === HOJE ? '<b>hoje</b>' : SEM[new Date(x.d + 'T12:00').getDay()]}</span>`).join('')}</div>
    <div class="leg"><button data-act="recsem"><span class="cl">${rr ? 'Rotina' : falta ? 'Lançado' : 'Gastou'}, ${nc} ${nc === 1 ? 'compra' : 'compras'}</span><b>${brl0(w.rotina)}</b></button>${w.lugar ? `<span><span class="cl">Comum por semana</span><b>${num0(w.min)} a ${num0(w.max)}</b></span>` : ''}</div>
    ${w.lugar && !falta ? `<div class="regua" aria-hidden="true"><i style="left:${pc(w.min)};width:${pc(w.max - w.min)}"></i><s style="left:${pc(w.rotina)}"></s></div>` : ''}</section>`;
  const raras = rr ? `<section class="sect"><h2>Fora do comum: ${brl0(rr)}</h2><span class="sub">Bem acima das suas compras de sempre. Com ${w.raras.length === 1 ? 'ela' : 'elas'}, a semana somou ${brl0(w.total)}</span><div class="list">${w.raras.map(x => txRow(st.tx.find(y => y.id === x.id), true)).join('')}</div></section>` : '';
  const velha = w.de < st.cfg.criado && temCartao(), nota = velha ? `<div class="tint">Parte desta semana é de antes de ${diaMes(st.cfg.criado)}, quando o Saldo começou. Dali para trás só aparece o que veio do extrato.</div>` : !w.lugar ? '<p class="fr gr">Com cerca de 5 semanas de uso, o app diz se a semana está comum para você.</p>' : w.fora ? `<p class="fr gr">A comparação deixa de fora ${w.fora} ${w.fora === 1 ? 'semana' : 'semanas'} com pausas longas sem lançar.</p>` : w.lugar === 'leve' && w.parados > 1 ? `<p class="fr gr">Conta ${w.parados} dias sem lançamento como dias sem gasto.</p>` : '';
  const pede = falta ? pedeDias(w.vazios) : '';
  return cena + chao + `<div class="corpo">${pede}${nota}${raras}${lugaresHTML(w.fim)}${p ? '' : vemAiHTML()}<p class="note" style="margin:22px 4px 0">A compra conta no dia em que você comprou, sem as contas fixas.</p></div>`;
}
const pedeDias = ds => `<button class="tint lk" data-act="vazios" data-ds="${ds.join()}"><span><b>${nDias(ds.length)} sem lançar, ${faixaDe(ds)}.</b> Não gastou nada ou esqueceu? Responda para o app comparar</span>${ic('chev', 'i s')}</button>`;
function lugaresHTML(fim) {
  const ls = A.lugares(st, fim).slice(0, 4); if (!ls.length) return '';
  return `<section class="sect" id="lugs"><h2>${esc(ls[0].nome)}: ${ls[0].n} vezes em 4 semanas</h2><span class="sub">${ui.sem ? `Até ${diaMes(fim)}. ` : ''}Cada árvore é uma compra. Toque para simular</span><div class="cats">${ls.map(l => `<button class="crow lug" data-act="lugar" data-k="${esc(l.k)}"><span class="sp"><span class="nome"><b>${esc(l.nome)}</b></span><span class="val"><b>${brl0(l.v)}</b></span></span>${CE.bosque(l.n, larg() - 32)}<span class="sub">${l.n} vezes, ${brl0(l.media)} em média</span></button>`).join('')}</div></section>`;
}
// O que foge da rotina é o que mais se esquece: por isso a pergunta, com o caminho para já agendar.
function vemAiHTML() {
  const xs = A.proximas(st, HOJE, 7).itens, sai = xs.filter(x => x.v > 0).reduce((a, x) => a + x.v, 0);
  return `<section class="sect" id="vem"><h2>${sai ? `Vêm aí ${brl0(sai)} em 7 dias` : 'Nenhuma conta nos próximos 7 dias'}</h2><div class="list">${xs.map(linhaAgenda).join('')}<div class="todo alert"><span class="icw">${ic('cal')}</span><span class="grow"><span class="t1">Algo diferente na próxima semana?</span><span class="sub">Presente, viagem, consulta, conserto</span></span><button class="btn s" data-act="agendar">Agendar</button></div></div></section>`;
}
function painelLugar(k) {
  const l = A.lugares(st, R.somaDias(HOJE, ui.sem * 7)).find(x => x.k === k); if (!l) return;
  const txt = n => (n === l.n ? 'Mova para ver a diferença' : `${n < l.n ? 'Sobrariam' : 'Seriam mais'} <b>${brl0(Math.abs(l.n - n) * l.media)}</b> em 4 semanas`);
  openPanel(`<h2>${esc(l.nome)}</h2><p class="sub">${l.n} vezes em 4 semanas, ${brl0(l.media)} em média. Total de ${brl0(l.v)}</p><p class="lnq">E se fossem <b id="lnV">${l.n}</b> <span id="lnU">vezes</span>?</p><input id="lnR" type="range" min="0" max="${l.n + 3}" value="${l.n}" aria-label="Quantas vezes em 4 semanas"><p class="fr gr" id="lnT" aria-live="polite" style="margin-top:14px">${txt(l.n)}</p><p class="note">É só uma simulação, com o valor médio. Nada muda no app.</p><div class="acts"><button class="btn p full" data-act="reclugar" data-k="${esc(k)}">Ver as ${l.n} compras</button><button class="btn" data-act="close">Fechar</button></div>`);
  $('#lnR').oninput = e => { const n = +e.target.value; $('#lnV').textContent = n; $('#lnU').textContent = n === 1 ? 'vez' : 'vezes'; $('#lnT').innerHTML = txt(n); };
}

// Este mês: a compra conta no dia em que você comprou.
function relDia() {
  if (!st.tx.some(x => x.t === 'd')) return semGastosHTML();
  return ritmoHTML() + mudancasHTML() + proximasHTML() + `<p class="note" style="margin:16px 4px 0">Aqui a compra conta no dia em que você comprou, sem as contas fixas. Em Meses e no Orçamento, a do cartão conta quando a fatura vence.</p></div>`;
}

const RIT = { H: 480, alto: 222 };
function ritmoHTML() {
  const r = A.ritmo(st, HOJE), b = r.base, W = larg(), { H, alto } = RIT, e = CE.escala(r, W, H, alto), sug = M.sugerirFixas(st, HOJE).filter(x => !b || b.contas.includes(x.ac));
  const nm = b?.meses.length, titulo = { caro: `Mês mais caro que os ${nm} anteriores`, leve: `Mês mais leve que os ${nm} anteriores`, comum: 'Dentro do que é comum para você', falta: `${brl0(r.gasto)} lançados em ${mesNome(r.mes)}` }[r.lugar] || `${brl0(r.gasto)} em ${mesNome(r.mes)} até agora`;
  const nomes = b ? lista([...b.meses].reverse().map(m => MES[+m.slice(5) - 1])) : '';
  const soDebito = b?.fora.length ? lista(b.contas.map(k => K[k][0].toLowerCase())) : '';
  return `<section class="${clCeu()}" id="rit">${CE.montanha(r, { W, H, alto, de: cresce ? .4 : 1, txt: TXT.rel, prev: true })}
    <div class="ctx rel"><h2>${titulo}</h2></div>
    <div id="ritP" class="area" tabindex="0" role="slider" aria-valuemin="1" aria-label="Gasto acumulado por dia do mês" aria-valuemax="${b ? r.total : r.dia}" aria-valuenow="${r.dia}"><span class="cur" id="ritC" style="left:${(e.X(r.dia - 1) / W * 100).toFixed(2)}%"></span></div>
    ${bandeira(e.X(r.dia - 1), e.Y(r.gasto), W)}<button class="ahoje" data-act="rithoje">Voltar para hoje</button></section>
  <section class="chao"><div class="leg" id="ritL">${ritLeg(r, r.dia - 1)}</div>
    <div class="passo"><button data-act="ritpasso" data-p="-1" aria-label="Dia anterior">${ic('chev', 'i volta')}</button><button class="dd" id="ritB" data-act="ritdia"></button><button data-act="ritpasso" data-p="1" aria-label="Próximo dia">${ic('chev')}</button></div></section>
  <div class="corpo">${r.vazios?.length ? pedeDias(r.vazios) : ''}${b ? previsaoHTML(r) : '<p class="fr gr">A previsão e a montanha de comparação aparecem quando houver um mês completo.</p>'}
    <p class="fr">${b ? `A linha pontilhada é a previsão. ${r.alta ? `A névoa atrás vai do mês mais leve ao mais caro dos últimos ${nm}` : `A montanha de trás é ${nm > 1 ? 'a média de ' : ''}${nm > 1 ? nomes : mesNome(b.meses[0])}. Com 3 meses completos, o app diz se o mês está comum`}${soDebito ? `. Só entra ${soDebito === 'corrente' ? 'a corrente' : soDebito}` : ''}. Toque ou arraste na montanha para ver cada dia.` : 'Toque ou arraste na montanha para ver cada dia.'}</p>
    ${soDebito ? `<div class="tint">${cap(lista(b.fora.map(k => K[k][0].toLowerCase())))} ${b.fora.length > 1 ? 'entram' : 'entra'} na comparação em ${mesNome(b.entra)}, quando houver um mês completo. Contando tudo, você já gastou ${brl0(r.geral)} em ${mesNome(r.mes)}.</div>` : ''}
    ${sug.length ? `<a class="tint lk" href="#fixas"><span>${sug.length === 1 ? `${esc(sug[0].nome)} parece conta fixa` : `${esc(sug[0].nome)} e mais ${sug.length - 1} parecem contas fixas`}. Cadastre para não distorcer o ritmo.</span>${ic('chev', 'i s')}</a>` : ''}${errosHTML(r)}`;
}
function ritLeg(r, i) {
  const quando = i === r.dia - 1 ? 'hoje' : `dia ${+R.somaDias(r.de, i).slice(8)}`;
  return `<span><span class="cl">${i < r.dia ? 'Gastou' : 'Previsto'} até ${quando}</span><b>${brl0(i < r.dia ? r.atual[i] : r.prev[i])}</b></span>${r.alta ? `<span><span class="cl">Comum até ${i === r.dia - 1 ? 'aqui' : 'esse dia'}</span><b>${num0(r.baixa[i])} a ${num0(r.alta[i])}</b></span>` : r.normal ? `<span><span class="cl">${r.base.meses.length > 1 ? `Média de ${lista([...r.base.meses].reverse().map(m => MES[+m.slice(5) - 1]))}` : cap(mesNome(r.base.meses[0]))}, atrás</span><b>${brl0(r.normal[i])}</b></span>` : ''}`;
}

function mudancasHTML() {
  const ms = A.mudancas(st, HOJE);
  if (!ms) { // ainda sem comparação: mostra o que pesou
    const g = {}, { de } = R.periodo(mesAtual(), st.cfg); for (const x of A.gastosDia(st, de, HOJE)) { const c = g[x.cat] || (g[x.cat] = { v: 0, n: 0 }); c.v += x.v; c.n++; }
    const top = Object.entries(g).sort((a, b) => b[1].v - a[1].v).slice(0, 5); if (!top.length) return '';
    return `<section class="sect"><h2>${cat(top[0][0])[1]} pesou mais até agora</h2><div class="cats">${top.map(([k, c]) => `<button class="crow" data-act="reccat" data-c="${k}"><span class="sp"><span>${cat(k)[0]} ${cat(k)[1]}</span><span class="val">${brl0(c.v)}</span></span><span class="sub">${c.n} ${c.n === 1 ? 'compra' : 'compras'}</span></button>`).join('')}</div></section>`;
  }
  const xs = ms.filter(c => c.notavel).slice(0, 5), resto = ms.filter(c => !xs.includes(c)).map(c => cat(c.k)[1]), mx = Math.max(...xs.map(c => Math.abs(c.dif)), 1);
  if (!xs.length) return `<section class="sect"><h2>Nenhuma categoria saiu do comum</h2><p class="sub">Até o dia ${+HOJE.slice(8)}, todas estão entre o menor e o maior valor dos meses anteriores.</p></section>`;
  const p = xs[0], pq = c => {
    const a = vezes(c.n), q = vezes(c.nNormal), nx = c.n === 0 ? 'Nenhuma compra' : `${a} ${a === 1 ? 'compra' : 'compras'}`;
    const cmp = q === 0 ? (c.nNormal > 0 ? 'quase nunca tem' : 'não costuma ter') : a === q || (a > q) !== (c.dif > 0) ? `${c.dif > 0 ? 'mais caras' : 'mais baratas'} que o normal` : `o normal é ${q}`;
    return `${nx}, ${a === 1 ? cmp.replace('caras', 'cara').replace('baratas', 'barata') : cmp}${c.loja && c.dif > 0 ? ` · mais em ${esc(c.loja)}` : ''}`;
  };
  const rl = CE.relevo(xs.map(c => ({ e: cat(c.k)[0], nome: cat(c.k)[1], dif: c.dif, rot: `${c.dif > 0 ? '+' : '−'} ${brl0(Math.abs(c.dif))}` })), larg(), 92 * Math.min(1.2, Math.max(1, letra())));
  return `<section class="sect"><h2>${cat(p.k)[1]} foi o que mais ${p.dif > 0 ? 'subiu' : 'caiu'}</h2><span class="sub">Só o que passou do seu mês mais caro (morro) ou ficou abaixo do mais leve (lago)</span>
    <div class="rola"><div class="relevo" style="width:${rl.w > larg() ? rl.w + 'px' : '100%'}">${rl.svg}<div class="toque" style="grid-template-columns:repeat(${xs.length},1fr)">${xs.map(c => `<button data-act="reccat" data-c="${c.k}" aria-label="${cat(c.k)[1]}: ${brl0(Math.abs(c.dif))} a ${c.dif > 0 ? 'mais' : 'menos'}"></button>`).join('')}</div></div></div>
    <div class="pqs">${xs.slice(0, 3).map(c => `<button class="mrow" data-act="reccat" data-c="${c.k}"><span class="em" aria-hidden="true">${cat(c.k)[0]}</span><span class="grow"><span class="t1"><b>${cat(c.k)[1]}</b></span><span class="sub">${pq(c)}</span></span>${ic('chev', 'i s')}</button>`).join('')}</div>
    ${resto.length ? `<p class="fr ok">${ic('check', 'i s')}<span>${lista(resto)} dentro do comum</span></p>` : ''}</section>`;
}

const linhaAgenda = x => { const [n, s, at] = x.tipo === 'fatura' ? [`Fatura de ${mesNome(x.key)}`, x.d < HOJE ? 'vencida' : x.aberta ? 'o que já tem nela' : 'fechada', `data-act="drill" data-ac="cartao" data-comp="${x.key}"`] : x.tipo === 'entrada' ? [esc(x.e.nome), x.d < HOJE ? 'ainda não confirmado' : x.e.varia ? 'valor aproximado' : 'esperado', `data-act="entm" data-id="${x.e.id}" data-m="${x.m}"`] : x.tipo === 'agendado' ? [esc(x.tx.desc), x.v < 0 ? 'entrada agendada' : 'agendado', `data-act="edit" data-id="${x.tx.id}"`] : [esc(x.f.nome), x.cartao ? 'vai na fatura' : x.f.varia ? 'valor aproximado' : 'conta fixa', `data-act="fixaed" data-id="${x.f.id}"`];
  return `<button class="ag" ${at}><span class="dt">${diaMes(x.d)}</span><span class="grow">${n}<span class="sub">${s}</span></span><span class="val">${x.v < 0 ? '+' : '−'} ${brl0(Math.abs(x.v))}<span class="sub ${x.fica < 0 ? 'wtx' : ''}">${x.fica < 0 ? 'faltam' : 'ficam'} ${brl0(Math.abs(x.fica))}</span></span></button>`;
};
function proximasHTML() {
  const p = A.proximas(st, HOJE); if (!p.itens.length) return '';
  const LIM = 5, xs = ui.prox ? p.itens : p.itens.slice(0, LIM);
  return `<section class="sect"><h2>${fraseContas(p)}</h2><span class="sub">${fraseEntra(p)}</span>${avisoFalta(p)}
    <div class="desce">${CE.descida([p.corrente, ...p.itens.map(x => x.fica)], larg())}<div class="agenda"><div class="ag ini"><span class="dt">hoje</span><span class="grow">Na corrente</span><span class="val"><b>${brl0(p.corrente)}</b></span></div>
    ${xs.map(linhaAgenda).join('')}${p.itens.length > xs.length ? `<button class="mais" data-act="proxmais">Mais ${p.itens.length - xs.length}</button>` : ''}</div></div>${(st.cfg.entradas || []).length || A.base(st, HOJE) ? '' : `<a class="tint lk" href="#entradas"><span>Cadastre o salário para ver como o mês fecha</span>${ic('chev', 'i s')}</a>`}</section>`;
}

// Meses: o dinheiro, com a mesma regra do orçamento.
function relMes() {
  const f = A.fechamento(st, REL), nome = mesNome(REL), atual = REL === mesAtual(), futuro = REL > mesAtual(), fr = futuro ? FR.frente(st, REL, HOJE) : null;
  if (fr) f.saiu = fr.total;
  const nav = `<div class="mnav" id="rnav">${mnavHTML(REL, 'rm')}</div>`, W = larg(), H = 480, alto = 176;
  if (futuro ? fr.total <= 0 : !f.saiu && !f.entrou) return `<section class="${clCeu()}">${CE.faixa(W, 230, TXT.nada)}<div class="ctx rel">${nav}</div></section><div class="corpo sch"><div class="empty"><h2>${futuro ? `Nada marcado para ${nome}` : `Sem movimento em ${nome}`}</h2><p>${futuro ? 'Contas fixas, parcelas e compras no cartão desse mês aparecem aqui.' : 'Não há lançamentos nesse mês.'}</p></div></div>`;
  const ok = f.sobrou >= 0, quando = atual ? ' até agora' : '';
  const tit = futuro ? `${cap(nome)} já tem ${brl0(f.saiu)} para pagar` : ok ? `${atual ? 'Sobram' : 'Sobraram'} ${brl0(f.sobrou)}${quando}` : `${atual ? 'Faltam' : 'Faltaram'} ${brl0(-f.sobrou)}${quando}`;
  const ate = futuro ? REL : R.somaMeses(REL, 5) < mesAtual() ? R.somaMeses(REL, 2) : mesAtual(), e = A.evolucao(st, ate, HOJE), ms = (e.meses.length ? e.meses : [{ ...f, cheio: false }]).map(m => (m.mes > mesAtual() ? { ...m, saiu: Math.max(0, FR.frente(st, m.mes, HOJE).total) } : m)), media = futuro ? null : e.media;
  const pc = CE.picos(ms, REL, media, { W, H, alto, de: cresce ? .6 : 1, txt: TXT.mes }), i = ms.findIndex(m => m.mes === REL);
  return `<section class="${clCeu()}">${pc.svg}<div class="ctx rel">${nav}<h2>${tit}</h2></div>
    ${media ? `<span class="avg2 ${i >= ms.length / 2 ? 'e' : ''}" style="top:${pc.Y(media).toFixed(1)}px"><em>média</em></span>` : ''}${i >= 0 ? bandeira(pc.x(i) / 100 * W, pc.Y(f.saiu), W) : ''}
    <div class="cs" style="grid-template-columns:repeat(${ms.length},1fr)">${ms.map(m => `<button data-act="relm" data-m="${m.mes}" aria-pressed="${m.mes === REL}" aria-label="${mesAno(m.mes)}: ${m.mes > mesAtual() ? `já tem ${brl0(m.saiu)} para pagar` : `saiu ${brl0(m.saiu)}${m.cheio ? '' : ', mês incompleto'}`}"><span>${MES[+m.mes.slice(5) - 1]}</span></button>`).join('')}</div></section>
  <section class="chao m"><div class="leg"><span><span class="cl">${futuro ? 'Deve entrar' : 'Entrou'}</span><b>${futuro && !fr.entra ? 'Sem cadastro' : brl0(futuro ? fr.entra : f.entrou)}</b></span><span><span class="cl">${futuro ? 'Já certo' : 'Saiu'}</span><b>${brl0(f.saiu)}</b></span></div></section>
  <div class="corpo">${futuro ? `${frenteMesHTML(fr)}</div>` : `${mediaHTML(e, f)}
    ${st.cfg.reserva && f.reserva ? `<p class="fr">${f.reserva > 0 ? `Você guardou <b>${brl0(f.reserva)}</b> na reserva${f.entrou ? `, ${Math.round(f.reserva / f.entrou * 100)}% do que entrou` : ''}.` : `Você tirou <b>${brl0(-f.reserva)}</b> da reserva.`}</p>` : st.cfg.reserva ? '<p class="fr">Nada foi para a reserva neste mês.</p>' : ''}
    ${rankingHTML(f)}${atual ? frenteHTML() + reajustesHTML() : ''}</div>`}`;
}
// ---- o que já está certo nos próximos meses ----
const dicaFrente = r => ((st.cfg.fixas || []).length ? r.entra ? '' : '<a class="tint lk" href="#entradas"><span>Cadastre o salário para comparar com o que entra</span>' + ic('chev', 'i s') + '</a>' : '<a class="tint lk" href="#fixas"><span>Cadastre as contas fixas: sem elas, o total fica menor que o real</span>' + ic('chev', 'i s') + '</a>');
const fraseAcaba = (xs, antes) => (xs.length ? `<p class="fr ok">${ic('check', 'i s')}<span>${antes}${lista(xs.map(x => esc(x.desc)))} já ${xs.length === 1 ? 'terminou' : 'terminaram'}: ${brl0(xs.reduce((a, x) => a + x.v, 0))} a menos por mês</span></p>` : '');
function frenteMesHTML(r) {
  const falta = r.total - r.entra, linha = (v, n, sub, at) => { const m = `<span class="grow"><span class="t1">${n}</span><span class="sub">${sub}</span></span><span class="val"><b>${v < 0 ? '− ' : ''}${brl0(Math.abs(v))}</b></span>`; return !v ? '' : at ? `<button class="mrow" ${at}>${m}${ic('chev', 'i s')}</button>` : `<div class="mrow">${m}</div>`; };
  const ns = r.contas.map(x => esc(x.nome)), n = r.ids.parc.length;
  return `<p class="fr gr">${!r.entra ? '' : falta > 0 ? `Passa <b class="wtx">${brl0(falta)}</b> do que deve entrar. ` : `É <b>${Math.round(r.total / r.entra * 100)}%</b> do que deve entrar. `}Só o que já está certo: mercado, transporte e o resto do dia a dia ainda vão somar.</p>
    ${fraseAcaba(FR.terminam(st, R.somaMeses(REL, -1)), '')}
    <section class="sect"><h2>De onde vem</h2><div class="list">${linha(r.fixas, 'Contas fixas', ns.length > 3 ? `${ns.slice(0, 2).join(', ')} e mais ${ns.length - 2}` : lista(ns), 'data-act="frfixas"')}
    ${linha(r.parc, 'Parcelas', n === 1 ? '1 compra em andamento' : `${n} compras em andamento`, 'data-act="frids" data-t="parc"')}
    ${linha(r.cartao, 'Já comprado no cartão', 'Entra na fatura deste mês', 'data-act="frids" data-t="cartao"')}
    ${linha(r.agenda, 'Agendado', 'Você marcou para este mês', 'data-act="frids" data-t="agenda"')}
    ${linha(r.antes, 'Fatura de antes do Saldo', 'O valor que você informou no começo')}
    ${linha(r.acerto, r.acerto < 0 ? 'Já pago da fatura' : 'Ajuste da fatura', 'Pagamentos e correções')}</div>${dicaFrente(r)}</section>`;
}
function frenteHTML() {
  const ms = FR.meses(st, HOJE).filter(m => m.total > 0); if (!ms.length) return '';
  const p = ms[0], mx = Math.max(...ms.map(m => Math.max(m.total, m.entra))), alivio = ms.slice(1).map(m => [m.mes, FR.terminam(st, R.somaMeses(m.mes, -1))]).find(x => x[1].length);
  return `<section class="sect" id="frente"><h2>${cap(mesNome(p.mes))} já tem ${brl0(p.total)} para pagar</h2><span class="sub">Contas fixas, parcelas e fatura. O dia a dia não está aqui</span>
    <div class="cats">${ms.map(m => `<button class="crow" data-act="relm" data-m="${m.mes}"><span class="sp"><span class="nome">${cap(mesNome(m.mes))}</span><span class="val">${brl0(m.total)}</span></span><span class="bx fin"><i data-k="fr-${m.mes}" data-w="${(m.total / mx * 100).toFixed(1)}%"></i>${m.entra ? `<span class="mark" style="left:${Math.min(99.4, m.entra / mx * 100).toFixed(1)}%"></span>` : ''}</span>${m.entra && m.total > m.entra ? `<span class="sub wtx">Passa ${brl0(m.total - m.entra)} do que deve entrar</span>` : ''}</button>`).join('')}</div>
    ${ms.some(m => m.entra) ? '<p class="note">O traço é o que deve entrar no mês.</p>' : ''}${alivio ? fraseAcaba(alivio[1], `Em ${mesNome(alivio[0])}, `) : ''}${dicaFrente(p)}</section>`;
}
// Conta fixa que mudou de preço nos últimos 3 meses. Sem mudança, a seção não aparece.
function reajustesHTML() {
  const xs = M.reajustes(st, HOJE); if (!xs.length) return '';
  const s = xs[0], soma = xs.reduce((a, x) => a + x.dif, 0), fs = (st.cfg.fixas || []).filter(f => f.ac !== 'vale'), tot = fs.reduce((a, f) => a + f.v, 0), ent = (st.cfg.entradas || []).filter(e => e.ac === 'corrente').reduce((a, e) => a + e.v, 0);
  const tit = xs.length === 1 ? `${esc(s.f.nome)} ${s.dif > 0 ? 'subiu' : 'caiu'} ${brlx(Math.abs(s.dif))}` : soma ? `Contas fixas ${soma > 0 ? 'subiram' : 'caíram'} ${brlx(Math.abs(soma))} por mês` : 'Contas fixas mudaram de preço';
  return `<section class="sect" id="reaj"><div class="sp"><h2>${tit}</h2><a class="ver" href="#fixas">Ver todas</a></div><span class="sub">${soma ? `São ${brlx(Math.abs(soma) * 12)} ${soma > 0 ? 'a mais' : 'a menos'} em um ano. ` : ''}Todas somam ${brl0(tot)} por mês${ent ? `, ${Math.round(tot / ent * 100)}% do que entra` : ''}</span>
    <div class="list">${xs.map(x => `<button class="mrow" data-act="${x.falta ? 'fixamudou' : 'fixaed'}" data-id="${x.f.id}"><span class="em" aria-hidden="true">${cat(x.f.cat)[0]}</span><span class="grow"><span class="t1">${esc(x.f.nome)}</span><span class="sub">Era ${brl(x.antes)}${x.falta ? '. Falta confirmar' : `, ${x.m > HOJE.slice(0, 7) ? 'muda' : 'mudou'} em ${mesNome(x.m)}`}</span></span><span class="val">${brl(x.v)}</span>${ic('chev', 'i s')}</button>`).join('')}</div></section>`;
}
function painelFrenteFixas() { // a lista soma o mesmo valor da linha tocada
  const r = FR.frente(st, REL, HOJE);
  openPanel(`<h2>Contas fixas em ${mesNome(REL)}</h2><p class="sub">${brl(r.fixas)} no total</p><div class="list" style="margin-top:12px">${r.contas.map(x => `<div class="mrow"><span class="em" aria-hidden="true">${cat(x.cat)[0]}</span><span class="grow"><span class="t1">${esc(x.nome)}</span>${x.varia ? '<span class="sub">Valor aproximado</span>' : ''}</span><span class="val">${brl(x.v)}</span></div>`).join('')}</div>
    <div class="acts"><button class="btn p full" data-act="frfixas" data-ir="1">Mudar as contas fixas</button><button class="btn s full" data-act="close">Fechar</button></div>`);
}
// Cada pico é o que saiu no mês. A frase compara o mês escolhido com a média.
function mediaHTML(e, f) {
  const nome = mesNome(REL), sel = e.meses.find(m => m.mes === REL), dif = e.media && sel?.cheio ? f.saiu - e.media : null;
  const tit = dif === null ? `Cada pico é o que saiu no mês.` : Math.abs(dif) < e.media * .03 ? `${cap(nome)} ficou na média.` : `${cap(nome)} ficou <b>${brl0(Math.abs(dif))} ${dif > 0 ? 'acima' : 'abaixo'}</b> da média.`;
  return `<p class="fr gr">${tit} ${e.media ? `A média de ${e.base} meses é ${brl0(e.media)}.` : 'A média aparece com 2 meses completos.'}</p>`;
}
function rankingHTML(f) { // categorias e lojas do mês
  const cs = A.ranking(st, REL, ui.por, HOJE), tot = f.saiu; if (!tot) return '';
  const N = 5, xs = ui.rank ? cs : cs.slice(0, N), loja = ui.por === 'loja', temMedia = !loja && cs.some(c => c.media !== null), mx = Math.max(...cs.map(c => Math.max(c.v, temMedia ? c.media : 0)), loja ? 0 : f.semDetalhe, 1), p = cs[0];
  const nm = c => (loja ? `${cat(c.cat)[0]} ${esc(c.nome)}` : `${cat(c.k)[0]} ${cat(c.k)[1]}`);
  return `<section class="sect"><h2>${p ? loja ? `Você gastou mais em ${esc(p.nome)}` : `${cat(p.k)[1]} levou ${Math.round(p.v / tot * 100)}% do que saiu` : loja ? 'Só contas fixas neste mês' : 'Só o cartão, sem detalhe'}</h2>
    <div class="seg" id="porSeg" style="margin-top:12px"><span class="pill" style="width:calc(50% - 3px);transform:translateX(${loja ? 100 : 0}%)"></span><button data-act="relpor" data-p="cat" data-i="0" aria-pressed="${!loja}">Categorias</button><button data-act="relpor" data-p="loja" data-i="1" aria-pressed="${loja}">Lojas</button></div>
    <div class="cats">${xs.map(c => `<button class="crow" ${loja ? `data-act="recloja" data-l="${esc(c.k)}" data-n="${esc(c.nome)}"` : `data-act="hist" data-c="${c.k}"`}><span class="sp"><span class="nome">${nm(c)}</span><span class="val">${brl0(c.v)}</span></span><span class="bx fin"><i data-k="k-${esc(c.k)}" data-w="${(c.v / mx * 100).toFixed(1)}%"></i>${temMedia && c.media ? `<span class="mark" style="left:${Math.min(99.4, c.media / mx * 100).toFixed(1)}%"></span>` : ''}</span>${loja && c.n > 1 ? `<span class="sub">${c.n} compras de ${brl0(c.v / c.n)} em média</span>` : ''}</button>`).join('')}
    ${f.semDetalhe && !loja ? `<div class="crow"><span class="sp"><span>${ic('card', 'i s')} Cartão, antes do Saldo</span><span class="val">${brl0(f.semDetalhe)}</span></span><span class="bx fin mu2"><i data-k="k-sd" data-w="${(f.semDetalhe / mx * 100).toFixed(1)}%"></i></span><span class="sub">Fatura paga sem a lista de compras</span></div>` : ''}</div>
    ${cs.length > N ? `<button class="mais" data-act="rankmais">${ui.rank ? 'Mostrar menos' : `Ver todas (${cs.length})`}</button>` : ''}
    <p class="note">${loja ? 'Sem as contas fixas.' : 'Toque em uma categoria para ver os últimos meses dela.'}</p>${temMedia ? '<p class="note" style="margin-top:6px">O traço é a média dos meses anteriores.</p>' : ''}${temCartao() ? '<p class="note" style="margin-top:6px">Compra no cartão conta no mês em que a fatura vence.</p>' : ''}</section>`;
}

// Uma categoria mês a mês: isto é de agora ou já vinha de antes?
function histHTML(k, sel, ate) {
  const h = A.historia(st, k, ate, HOJE), r = A.contraAntes(st, k, sel, HOJE), { at, antes } = r, nome = cat(k)[1], m = mesNome(sel), i = h.findIndex(x => x.mes === sel), porMes = v => (v ? `Antes, ${brl0(v)} por mês` : 'Antes, nada');
  const tit = { pouco: `${nome} em ${m}`, caro: `${nome}: o mais caro em ${r.q + 1} meses`, leve: `${nome}: o mais leve em ${r.q + 1} meses`, comum: `${nome}: ${m} foi comum`, aberto: `${nome} em ${m}, até agora` }[r.tom];
  const ln = (n, v, sub) => `<div class="cl2"><span>${n}${sub ? `<span class="sub">${sub}</span>` : ''}</span><b>${v}</b></div>`, vz = v => (!v ? 'Antes, nenhuma' : v < .75 ? 'Antes, menos de 1 por mês' : `Antes, ${vezes(v)} por mês`);
  return `<h2>${cat(k)[0]} ${tit}</h2><p class="sub">${brl(at.v)} em ${m}. ${antes ? `Nos ${r.q} meses antes, ${Math.round(r.mn / 100) === Math.round(r.mx / 100) ? `sempre ${brl0(r.mn)}` : `de ${brl0(r.mn)} a ${brl0(r.mx)}`}` : 'Ainda não há 3 meses completos antes dele para comparar'}</p>
    <div class="hist">${CE.serrinha(h.map(x => ({ v: x.v, rot: num0(x.v), nome: MES[+x.mes.slice(5) - 1], meio: !x.cheio })), i)}<div class="toque" style="grid-template-columns:repeat(${h.length},1fr)">${h.map(x => `<button data-act="histm" data-c="${k}" data-m="${x.mes}" data-ate="${ate}" aria-pressed="${x.mes === sel}" aria-label="${mesAno(x.mes)}: ${brl0(x.v)}${x.cheio ? '' : ', mês incompleto'}"></button>`).join('')}</div></div>
    ${h.some(x => !x.cheio) ? `<p class="note" style="margin-top:6px">Tracejado: mês em andamento ou sem registro completo.</p>` : ''}
    <div class="conta">${at.fixas || antes?.fixas ? ln('Contas fixas', brl0(at.fixas), antes && porMes(antes.fixas)) : ''}${at.parc || antes?.parc ? ln('Parcelas', brl0(at.parc), antes && porMes(antes.parc)) : ''}${at.n || antes?.n ? ln(at.fixas || at.parc || antes?.fixas || antes?.parc ? 'Outras compras' : 'Compras', at.n, antes && vz(antes.n)) : ''}${at.n && at.soltas > 0 ? ln(at.n === 1 ? 'Valor dela' : 'Valor de cada uma, em média', brl0(at.soltas / at.n), antes?.cada > 0 && `Antes, ${brl0(antes.cada)}`) : ''}</div>
    <div class="acts">${at.itens ? `<button class="btn p full" data-act="drill" data-cat="${k}" data-m="${sel}">Ver ${at.itens === 1 ? 'o lançamento' : `os ${at.itens} lançamentos`} de ${m}</button>` : ''}<button class="btn s full" data-act="close">Fechar</button></div>`;
}
const painelHist = (k, m = REL) => openPanel(`<div id="hist">${histHTML(k, m, R.somaMeses(m, 5) < mesAtual() ? R.somaMeses(m, 2) : mesAtual())}</div>`);

// O dia escolhido na montanha: toque, arraste ou use as setas. Ele fica marcado ao soltar o dedo.
let RT = null; // números prontos do gráfico aberto, para o dedo não esperar conta
const prende = (v, a, z) => Math.max(a, Math.min(z, v));
const desliza = (el, dx, dy, ms = 260) => { if (!RM.matches && el?.animate && (dx || dy)) el.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.22,1,.36,1)' }); };
function noDia(f, salto) { // f pode cair entre dois dias enquanto o dedo anda
  const { r, W, e, ys, hoje, P, B } = RT, i = Math.round(f), x = e.X(f), y = CE.noContorno(ys, f), pc = x / W * 100, k = P.clientWidth / W;
  if (salto) desliza(B, (e.X(RT.f) - x) * k, CE.noContorno(ys, RT.f) - y);
  RT.f = f; B.style.left = RT.C.style.left = prende(x, 2, W - 3) / W * 100 + '%'; // nas pontas, a bandeira não sai da tela
  B.style.top = y + 'px';
  B.classList.toggle('esq', pc > 86);
  if (i === RT.i) return;
  RT.i = i;
  const d = R.somaDias(r.de, i), futuro = i > hoje, c = RT.dias[d], n = c?.n || 0;
  B.classList.toggle('fut', futuro);
  RT.S.className = `placar ${pc < 40 ? 'dir' : ''}`; RT.S.innerHTML = `<b>${brl0(futuro ? r.prev[i] : r.atual[i])}</b>${futuro ? 'previsto até ' : 'até '}${diaMes(d)}`;
  $('#ritL').innerHTML = ritLeg(r, i);
  $('#ritB').innerHTML = `<b>${i === hoje ? 'Hoje' : cap(SEMX[new Date(d + 'T12:00').getDay()])}, ${diaMes(d)}</b><span>${futuro ? 'Ainda não chegou' : n ? `${brl0(c.v)} em ${n} ${n === 1 ? 'compra' : 'compras'}` : 'Nenhuma compra'}</span>`;
  $('#ritB').disabled = !n; $('#ritB').dataset.d = d;
  $('[data-act=ritpasso][data-p="-1"]').disabled = i <= 0; $('[data-act=ritpasso][data-p="1"]').disabled = i >= RT.fim;
  P.setAttribute('aria-valuenow', i + 1); P.setAttribute('aria-valuetext', `${$('#ritB').innerText}. ${$('#ritL').innerText}`); P.dataset.i = i;
}
function irDia(i, salto = true) {
  i = prende(i, 0, RT.fim); ui.dia = i === RT.hoje ? null : i;
  $('#rit').classList.toggle('marca', i !== RT.hoje); noDia(i, salto);
}
function ligarRitmo() {
  const P = $('#ritP'); RT = null; if (!P) return;
  const r = A.ritmo(st, HOJE), W = larg(), e = CE.escala(r, W, RIT.H, RIT.alto), hoje = r.dia - 1, fim = (r.normal ? r.total : r.dia) - 1, contas = r.base?.contas || A.contasDeGasto(st), dias = {};
  for (const x of A.gastosDia(st, r.de, HOJE, contas)) { const c = dias[x.d] || (dias[x.d] = { v: 0, n: 0 }); c.v += x.v; c.n++; }
  RT = { r, W, e, hoje, fim, contas, dias, P, B: $('#ritD'), C: $('#ritC'), S: $('#ritD').appendChild(document.createElement('span')), i: null, f: hoje, ys: Array.from({ length: fim + 1 }, (_, i) => e.Y(i < r.dia ? r.atual[i] : r.prev[i])) };
  irDia(ui.dia ?? hoje, false);
  let ativo = false, andando = false, espera, quadro = 0, x0, y0, x, cx, antes;
  const f = () => prende((x - cx.left) / cx.width * (r.total - 1), 0, fim);
  const comeca = () => { if (!ativo || andando) return; andando = true; clearTimeout(espera); $('#rit').classList.add('marca', 'dedo'); noDia(f(), true); };
  const acaba = () => { ativo = andando = false; clearTimeout(espera); cancelAnimationFrame(quadro); quadro = 0; $('#rit')?.classList.remove('dedo'); };
  P.onpointerdown = ev => {
    if (!ev.isPrimary || ev.button) return;
    ativo = true; andando = false; cx = P.getBoundingClientRect(); x = x0 = ev.clientX; y0 = ev.clientY; antes = RT.i;
    try { P.setPointerCapture(ev.pointerId); } catch {}
    espera = setTimeout(comeca, 130); // dedo parado também vale; antes disso pode ser rolagem
  };
  P.onpointermove = ev => {
    if (!ativo) return; x = ev.clientX;
    if (!andando) { const dx = Math.abs(x - x0); if (dx > 5 && dx > Math.abs(ev.clientY - y0)) comeca(); return; }
    quadro ||= requestAnimationFrame(() => { quadro = 0; if (andando) noDia(f()); });
  };
  P.onpointerup = ev => { if (!ativo) return; x = ev.clientX; acaba(); irDia(Math.round(f())); };
  P.onpointercancel = () => { if (!ativo) return; acaba(); irDia(antes); }; // virou rolagem: nada muda
  P.onkeydown = ev => { const d = { ArrowLeft: -1, ArrowRight: 1, Home: -99, End: 99 }[ev.key]; if (d) { ev.preventDefault(); irDia(RT.i + d); } };
}

V.mais = () => {
  const s = R.saldos(st, HOJE), sit = temCartao() ? R.situacaoCartao(st, HOJE) : null, c = st.cfg.cartao;
  const ub = st.cfg.ultimoBackup;
  const faltam = ['cartao', 'reserva', 'vale'].filter(k => !(k === 'cartao' ? temCartao() : st.cfg[k]));
  const o = M.orcamento(st, HOJE), nf = (st.cfg.fixas || []).length, ini = R.diaInicio(st.cfg);
  return `${faixaTopo('Mais')}
  <p class="sec">Organizar o mês</p>
  <div class="list" style="margin-top:6px">
    <a class="mrow" href="#orcamentos">${ic('target')}<span class="grow">Orçamento</span><span class="mu val">${o.teto ? M.pct(o.gasto, o.teto) + '%' : o.cats.length ? `${o.cats.length} ${o.cats.length === 1 ? 'limite' : 'limites'}` : 'Definir'}</span>${ic('chev', 'i s')}</a>
    <a class="mrow" href="#fixas">${ic('repeat')}<span class="grow">Contas fixas e assinaturas</span><span class="mu">${nf || 'Adicionar'}</span>${ic('chev', 'i s')}</a>
    <a class="mrow" href="#entradas">${ic('download')}<span class="grow">Salário e entradas</span><span class="mu">${(st.cfg.entradas || []).length || 'Adicionar'}</span>${ic('chev', 'i s')}</a>
    ${c ? `<a class="mrow" href="#parcelas">${ic('card')}<span class="grow">Compras parceladas</span><span class="mu">${P.abertas(st, HOJE).length || ''}</span>${ic('chev', 'i s')}</a>` : ''}
    <a class="mrow" href="#categorias">${ic('tag')}<span class="grow">Categorias</span><span class="mu">${new Set([...C.DESPESAS, ...C.RECEITAS]).size}</span>${ic('chev', 'i s')}</a>
    <div class="mrow">${ic('cal')}<span class="grow"><span class="t1">O mês começa no dia</span><span class="sub">${ini > 1 ? `${cap(mesNome(o.mes))}: ${faixa(o.mes)}` : 'Vale para orçamento, lista e relatórios'}</span></span><label class="pick"><span class="sr">Dia em que o mês começa</span><select id="mesDia">${Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}"${ini === i + 1 ? ' selected' : ''}>Dia ${i + 1}</option>`).join('')}</select>${ic('down', 'i s')}</label></div>
  </div>
  <p class="sec">Contas e cartão</p>
  <div class="list" style="margin-top:6px">
    <button class="mrow" data-act="conferir" data-k="corrente">${ic('bank')}<span class="grow"><span class="t1">Conta corrente</span><span class="sub">${statusConf('corrente') || 'Toque para conferir com o banco'}</span></span><span class="val">${brl(s.corrente)}</span></button>
    ${c ? `<button class="mrow" data-act="conferir" data-k="${sit.aberta}">${ic('card')}<span class="grow"><span class="t1">Cartão de crédito</span><span class="sub">Fecha dia ${c.fecha} · vence dia ${c.vence}${c.limite ? `<br>${sit.disponivel < 0 ? `${brl0(-sit.disponivel)} além do` : `${brl0(sit.disponivel)} livres do`} limite de ${brl0(c.limite)}` : ''}<br>${statusConf(sit.aberta) || 'Toque para conferir com o banco'}</span></span><span class="val">${brl(Math.max(0, sit.divida))}</span></button>` : ''}
    ${st.cfg.reserva ? `<button class="mrow" data-act="conta" data-k="reserva">${ic('vault')}<span class="grow"><span class="t1">Reserva</span><span class="sub">Fora do saldo</span></span><span class="val">${brl(s.reserva)}</span></button>` : ''}
    ${st.cfg.vale ? `<button class="mrow" data-act="conta" data-k="vale">${ic('ticket')}<span class="grow"><span class="t1">Vale (VR/VA)</span><span class="sub">Saldo separado</span></span><span class="val">${brl(s.vale)}</span></button>` : ''}
    ${faltam.map(k => `<button class="mrow" data-act="addconta" data-k="${k}">${ic('plusb')}<span class="grow mu">Adicionar ${k === 'cartao' ? 'cartão de crédito' : k === 'vale' ? 'vale (VR/VA)' : 'reserva'}</span></button>`).join('')}
  </div>
  <p class="sec">Extrato do banco</p>
  <div class="list" style="margin-top:6px">
    <button class="mrow" data-act="extrato">${ic('bank')}<span class="grow"><span class="t1">Importar extrato</span><span class="sub">PDF da conta corrente do Itaú · não duplica o que você já lançou</span></span>${ic('chev', 'i s')}</button>
  </div>
  <p class="sec">Automático no iPhone</p>
  <div class="list" style="margin-top:6px">
    <button class="mrow" data-act="${st.cfg.caixa ? 'caixa' : 'guia'}">${ic('phone')}<span class="grow"><span class="t1">Lançar sozinho pelo Apple Pay</span><span class="sub">${st.cfg.caixa ? CAIXA.erro ? 'Não consegui buscar. Toque para ver' : 'Ligado' : 'Desligado · toque para ver como ligar'}</span></span>${ic('chev', 'i s')}</button>
    <a class="mrow" href="#lembrete">${ic('bell')}<span class="grow"><span class="t1">Lembrete diário</span><span class="sub">${st.cfg.lembrete ? `Todo dia às ${esc(st.cfg.lembrete.h)}` : 'Desligado · toque para ver como ligar'}</span></span>${ic('chev', 'i s')}</a>
  </div>
  <p class="sec">Backup</p>
  <div class="list" style="margin-top:6px">
    <button class="mrow" data-act="exportar">${ic('download')}<span class="grow"><span class="t1">Fazer backup</span><span class="sub">${ub ? 'Último: ' + dayLabel(ub).replace(/ · .*/, '').toLowerCase() : 'Nenhum ainda'} · salve o arquivo no iCloud Drive</span></span></button>
    <button class="mrow" data-act="importar">${ic('upload')}<span class="grow"><span class="t1">Restaurar backup</span><span class="sub">Troca tudo deste aparelho pelo arquivo</span></span></button>
    <button class="mrow" data-act="copias">${ic('repeat')}<span class="grow"><span class="t1">Cópias automáticas</span><span class="sub">${COPIAS.length ? `A última: ${quandoCopia(COPIAS[0])}` : 'Antes de atualizar, restaurar ou apagar'}</span></span>${ic('chev', 'i s')}</button>
    <button class="mrow" data-act="planilha">${ic('share')}<span class="grow"><span class="t1">Exportar planilha</span><span class="sub">Abre no Excel, no Numbers e no Google Planilhas</span></span></button>
  </div>
  <p class="sec">Aparelho</p>
  <div class="list" style="margin-top:6px">
    ${instalado() ? '' : `<button class="mrow" data-act="instalar">${ic('phone')}<span class="grow"><span class="t1">Instalar na Tela de Início</span><span class="sub">Protege seus dados e abre como app</span></span>${ic('chev', 'i s')}</button>`}
    <button class="mrow" data-act="apagar">${ic('trash', 'i')}<span class="grow wtx">Apagar todos os dados</span></button>
  </div>
  <p class="note" style="margin:8px 4px 0">${st.cfg.caixa ? 'Seus dados ficam neste aparelho. Só as compras da Carteira passam pela sua planilha do Google.' : 'Seus dados ficam só neste aparelho, sem conta e sem servidor.'} Para trocar de celular, faça um backup e restaure no novo.</p>
  <div class="brand"><svg class="logo" viewBox="0 0 100 100" aria-hidden="true"><use href="#logo"/></svg><div><b>Saldo</b><span class="sub">Versão ${VERSAO} · ${st.tx.length} ${st.tx.length === 1 ? 'lançamento' : 'lançamentos'}</span></div></div>`;
};

// ---------- guias do app Atalhos ----------
const passo = (t, i) => `<div class="step"><span>${i + 1}</span><span>${t}</span></div>`;
const escolha2 = (act, a, b, segundo) => `<div class="seg" style="margin-top:8px"><span class="pill" style="width:calc(50% - 3px);transform:translateX(${segundo ? 100 : 0}%)"></span><button data-act="${act}" data-v="0" aria-pressed="${!segundo}">${a}</button><button data-act="${act}" data-v="1" aria-pressed="${!!segundo}">${b}</button></div>`;
const modoGuia = () => ({ novo: ui.ios27, en: ui.en });
const seuIphone = () => `<p class="sec">Como é o seu iPhone?</p>${escolha2('gios', 'iOS 27', 'iOS 26 ou antes', !ui.ios27)}${escolha2('glin', 'Em português', 'Em inglês', ui.en)}
  <p class="note" style="margin:8px 4px 0">Para ver a versão: ${['ajustes', 'geral', 'sobre'].map(k => G.nome(k, ui.en)).join(' › ')}. Um nome ou outro pode mudar um pouco de um iPhone para outro. Escolha o mais parecido.</p>`;
const copiarBt = (k, t) => `<button class="btn s full" style="margin-top:12px" data-act="gcopia" data-k="${k}">${t}</button>`;

V.lembrete = () => {
  const l = st.cfg.lembrete, aj = `${G.nome('ajustes', ui.en)} › ${G.nome('notifs', ui.en)} › ${G.nome('app', ui.en)}`;
  if (l && !ui.lemMuda) return `${voltar()}<h1>Lembrete diário</h1>
    <div class="card"><h2>Todo dia às ${esc(l.h)}</h2><p class="sub" style="margin-top:4px">Quem avisa é o app Atalhos. O Saldo não consegue ver se a automação continua lá: este é o horário que você marcou aqui.</p></div>
    <button class="btn s full" style="margin-top:12px" data-act="lemmuda">Mudar o horário ou ver os passos</button>
    <button class="btn d full" style="margin-top:8px" data-act="lemsai">Desligar</button>
    <p class="sec">Se o aviso não aparecer</p><div class="card guia"><p>Em <b>${aj}</b>, veja se as notificações estão permitidas.</p><p>Com o modo Foco ou Não Perturbe ligado, o aviso pode chegar sem som.</p></div>`;
  return `${voltar()}<h1>Lembrete diário</h1><p class="sub intro">Um aviso por dia, para você não esquecer de lançar. Quem avisa é o app Atalhos, do próprio iPhone. Você configura uma vez.</p>
    <div class="list" style="margin-top:16px"><div class="mrow">${ic('bell')}<label class="grow" for="lemH">A que horas?</label><input id="lemH" class="hora" type="time" value="${esc(ui.lemH || l?.h || G.HORA)}"></div></div>
    ${seuIphone()}
    <p class="sec">Passo a passo</p>
    <div class="card guia"><p><b>Primeiro, copie a mensagem.</b> Você vai colar no Atalhos.</p><p class="cita">${G.TEXTO}</p>${copiarBt('texto', 'Copiar a mensagem')}
    ${l ? `<div class="tint">Você já tem a automação das ${esc(l.h)}. Para mudar só o horário, abra essa automação no Atalhos e troque a hora. Não crie outra, ou virão dois avisos.</div>` : ''}
    <div id="lemPassos">${passosLem()}</div></div>
    <button class="btn p full" style="margin-top:16px" data-act="lemok">${l ? 'Pronto, já mudei' : 'Pronto, já criei'}</button>
    ${l ? '<button class="btn full" style="margin-top:8px" data-act="lemvolta">Cancelar</button>' : ''}
    <p class="note" style="margin:8px 4px 0">Tocar no aviso não abre o Saldo. Abra pelo ícone, na Tela de Início.</p>`;
};
const passosLem = () => G.passosLembrete({ ...modoGuia(), h: ui.lemH || st.cfg.lembrete?.h }).map(passo).join('');

V.guia = () => {
  const on = !!st.cfg.caixa, parte = (n, t, ok) => `<p class="sec">Parte ${n} de 4${ok ? ' · feita' : ''}</p><h2 class="gh">${t}</h2>`;
  return `${voltar()}<h1>Lançar sozinho pelo Apple Pay</h1><p class="sub intro">Você paga aproximando o iPhone, e a compra aparece no Saldo quando você abrir o app. Você configura uma vez.</p>
    <div class="card guia"><h2>Você vai precisar de</h2><p>• Um computador, só na primeira parte</p><p>• Uma conta do Google (Gmail) pessoal, porque a do trabalho pode bloquear</p><p>• Um cartão já cadastrado no Apple Pay</p></div>
    <div class="tint">As compras passam por uma planilha no seu Google Drive: data, valor, loja e cartão. O resto continua só neste aparelho.</div>
    ${parte(1, 'Crie a planilha no computador', on)}
    <div class="card guia"><p>Abra este endereço no navegador do computador. Lá estão os passos e o código pronto para copiar.</p><p class="cita">${G.PAGINA.replace('https://', '')}</p>${copiarBt('pagina', 'Enviar para o computador')}
    <p>No fim, você terá um endereço secreto que termina em <b>/exec</b>. Mande para você mesmo, por e-mail, e abra o e-mail aqui no iPhone.</p></div>
    ${parte(2, 'Conecte a planilha ao Saldo', on)}
    <div class="card guia">${on ? `<p>${ic('check', 'i s')} A planilha está conectada.</p>` : '<p>Copie o endereço que termina em /exec, toque no botão e cole.</p><button class="btn p full" style="margin-top:12px" data-act="caixa">Colar o endereço</button>'}</div>
    ${parte(3, 'Ensine o iPhone a avisar de cada compra')}
    ${on ? `${seuIphone()}<div class="card guia" style="margin-top:16px"><p><b>Primeiro, copie o endereço da planilha.</b> Ele é secreto: cole só no Atalhos.</p>${copiarBt('url', 'Copiar o endereço da planilha')}
    ${G.passosPay(modoGuia()).map(passo).join('')}</div>`
    : '<div class="card guia"><p>Os passos aparecem aqui depois que a planilha estiver conectada.</p></div>'}
    ${parte(4, 'Confira com uma compra de verdade')}
    <div class="card guia"><p>Pague qualquer coisa aproximando o iPhone. Depois, abra o Saldo com internet.</p><p>Na primeira compra de cada cartão, o Saldo pergunta em Início se ele é débito ou crédito. Responda, e a compra é lançada.</p>${on ? '<button class="btn s full" style="margin-top:12px" data-act="cxbuscar">Buscar compras agora</button>' : ''}</div>
    <p class="sec">Se não funcionar</p>
    <div class="card guia">
    <p><b>O Saldo não conseguiu ler a planilha.</b> No computador, veja se em “Quem pode acessar” está “Qualquer pessoa”.</p>
    <p><b>Paguei e nada apareceu.</b> Abra a planilha no Google. Se a compra não está nela, confira no Atalhos as palavras valor, loja e cartao, e se a automação está ligada.</p>
    <p><b>Veio sem o valor.</b> Ela fica em Início, esperando você dizer quanto foi.</p>
    <p><b>Compra online, Pix e cartão de plástico</b> não entram por aqui. Lance pelo + ou importe o extrato.</p></div>`;
};
async function copiar(txt, msg) {
  try { await navigator.clipboard.writeText(txt); toast(msg); } catch (e) { console.warn(e); toast('Não deu para copiar. Toque e segure no texto para copiar.'); }
}
async function guiaCopia(k) {
  if (k === 'texto') return copiar(G.TEXTO, 'Mensagem copiada');
  if (k === 'url') return st.cfg.caixa && copiar(st.cfg.caixa.url, 'Endereço copiado. Cole só no Atalhos.');
  if (navigator.share) { try { await navigator.share({ title: 'Guia do Saldo', url: G.PAGINA }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copiar(G.PAGINA, 'Endereço copiado');
}
async function marcarLembrete(l, msg) {
  const antes = st.cfg.lembrete;
  if (l) st.cfg.lembrete = l; else delete st.cfg.lembrete;
  if (!await aplicar({ cfg: true })) return;
  ui.lemMuda = false; ui.lemH = null; render(); scrollTo(0, 0);
  toast(msg, async () => { if (antes) st.cfg.lembrete = antes; else delete st.cfg.lembrete; if (await aplicar({ cfg: true })) render(); }, 'Desfazer', 8000);
}

// ---------- primeira abertura ----------
const dias = (sel, lbl) => (sel ? '' : '<option value="" selected>Escolha</option>') + Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${sel === i + 1 ? ' selected' : ''}>${lbl} ${i + 1}</option>`).join('');
const moneyIn = (id, val, ph = 'R$ 0,00') => `<input id="${id}" class="f money" data-money inputmode="numeric" autocomplete="off" placeholder="${ph}" value="${val ? brl(Math.abs(val)) : ''}">`;
const centsDe = id => +(($('#' + id)?.value || '').replace(/\D/g, '')) || 0;
const toggle = (act, on, t1, sub) => `<button class="sw" data-act="${act}" role="switch" aria-checked="${!!on}" aria-label="${t1}"><span class="grow"><span class="t1">${t1}</span><span class="sub">${sub}</span></span><span class="tg" aria-hidden="true"></span></button>`;
function campoCartao(o) {
  const c = { fecha: o.fecha, vence: o.vence }, pronto = c.fecha && c.vence;
  const ab = pronto && R.faturaDe(HOJE, c), ant = pronto && R.somaMeses(ab, -1);
  const pendente = pronto && R.diasEntre(HOJE, R.vencimentoDe(ant, c)) >= 0;
  return `<div class="two"><label class="fld"><span>Fecha no dia</span><select id="cFecha" class="f">${dias(c.fecha, 'Dia')}</select></label>
    <label class="fld"><span>Vence no dia</span><select id="cVence" class="f">${dias(c.vence, 'Dia')}</select></label></div>
    <p class="err esq" id="cErr" role="alert"></p>
    <p class="note" style="margin:6px 4px 0">Os dois estão na tela da fatura, no app do banco. O fechamento às vezes aparece como “melhor dia de compra”.</p>
    <label class="fld"><span>Limite (opcional)</span>${moneyIn('cLim', o.limite)}</label>
    ${pronto ? `<label class="fld"><span>Fatura de ${mesNome(ab)}, a aberta agora (fecha ${diaMes(R.fechamentoDe(ab, c))})</span>${moneyIn('cAb', o.ab)}</label>` : ''}
    ${pendente ? `<label class="fld"><span>Fatura de ${mesNome(ant)}, que já fechou e vence ${diaMes(R.vencimentoDe(ant, c))}. Se já pagou, deixe zero.</span>${moneyIn('cAnt', o.ant)}</label>` : ''}`;
}
function lerCartao() {
  const c = { fecha: +$('#cFecha').value, vence: +$('#cVence').value, limite: centsDe('cLim') || null };
  if (!c.fecha || !c.vence) return { c, f: {}, ab: 0, ant: 0 };
  const ab = R.faturaDe(HOJE, c), ant = R.somaMeses(ab, -1), f = {};
  if (centsDe('cAb')) f[ab] = centsDe('cAb');
  if ($('#cAnt') && centsDe('cAnt')) f[ant] = centsDe('cAnt');
  return { c, f, ab: centsDe('cAb'), ant: $('#cAnt') ? centsDe('cAnt') : 0 };
}
// Sem os dois dias, cada compra poderia cair na fatura errada.
function faltaDia() {
  const v = id => $(id) && !$(id).value, f = v('#cFecha'), n = v('#cVence'); if (!f && !n) return false;
  const e = $('#cErr'); e.textContent = ''; void e.offsetWidth;
  e.textContent = f && n ? 'Escolha o dia em que a fatura fecha e o dia em que vence' : f ? 'Escolha o dia em que a fatura fecha' : 'Escolha o dia em que a fatura vence';
  $(f ? '#cFecha' : '#cVence').focus(); return true;
}

V.ob = () => {
  const p = OB.passo, dots = `<div class="dots" aria-label="Passo ${p} de 3">${[1, 2, 3].map(i => `<i class="${i <= p ? 'on' : ''}"></i>`).join('')}</div>`;
  if (p === 0) return `<div class="ob"><div class="grow">
    <svg class="logo" viewBox="0 0 100 100" aria-hidden="true"><use href="#logo"/></svg>
    <h1>Seu dinheiro, sem mistério</h1>
    <p class="lead">O Saldo mostra quanto é realmente seu: a conta corrente menos o que você já deve no cartão.</p>
    <ul class="pts">
      <li><span class="icw">${ic('lock')}</span><span><b>Só no seu iPhone.</b> Sem conta, sem login e sem servidor.</span></li>
      <li><span class="icw">${ic('plus')}</span><span><b>Lançar leva segundos.</b> Valor, categoria e pronto.</span></li>
      <li><span class="icw">${ic('card')}</span><span><b>Fatura certa.</b> Cada compra cai na fatura pelo dia de fechamento.</span></li>
    </ul>
    ${instalado() ? '' : `<button class="hint" data-act="instalar"><span class="icw">${ic('phone')}</span><span class="grow"><b>Antes, instale na Tela de Início</b>No Safari, o iPhone apaga dados de sites que você não abre por 7 dias. Instalado, não.</span>${ic('chev', 'i s')}</button>`}
    </div>
    <div class="acts"><button class="btn p full" data-act="ob" data-p="1">Começar</button>${COPIAS[0]?.motivo === 'apagar' ? `<button class="btn s full" data-act="copiavolta" data-id="${COPIAS[0].id}">Voltar com os dados apagados</button>` : ''}<button class="btn s full" data-act="importar">Tenho um backup</button><a class="btn" href="prototipo/app/">Só quero ver como é</a></div></div>`;
  if (p === 1) return `<div class="ob"><div class="grow">${dots}
    <h1>Quanto tem na conta corrente hoje?</h1><p class="lead">Confira no app do banco. Dá para ajustar depois.</p>
    <label class="fld"><span>Saldo da conta corrente</span>${moneyIn('oCor', OB.cor)}</label>
    <label class="ck"><input type="checkbox" id="oNeg" ${OB.neg ? 'checked' : ''}>Está no negativo (cheque especial)</label>
    </div><div class="acts"><button class="btn p full" data-act="ob" data-p="2">Continuar</button><button class="btn" data-act="ob" data-p="0">Voltar</button></div></div>`;
  if (p === 2) return `<div class="ob"><div class="grow">${dots}
    <h1>E o cartão de crédito?</h1><p class="lead">Com o fechamento, o Saldo sabe em que fatura cai cada compra.</p>
    <div class="card" style="padding:4px 16px">${toggle('obCartao', OB.cartao, 'Uso cartão de crédito', 'Um cartão por enquanto')}</div>
    ${OB.cartao ? `<div id="obCard">${campoCartao(OB)}</div>` : ''}
    </div><div class="acts"><button class="btn p full" data-act="ob" data-p="3">Continuar</button><button class="btn" data-act="ob" data-p="1">Voltar</button></div></div>`;
  return `<div class="ob"><div class="grow">${dots}
    <h1>Reserva e vale</h1><p class="lead">Os dois ficam fora do seu saldo. São opcionais.</p>
    <div class="card" style="padding:4px 16px">${toggle('obRes', OB.reserva, 'Tenho uma reserva', 'Poupança ou investimento para onde mando dinheiro')}</div>
    ${OB.reserva ? `<label class="fld"><span>Quanto tem na reserva</span>${moneyIn('oRes', OB.res)}</label>` : ''}
    <div class="card" style="padding:4px 16px">${toggle('obVale', OB.vale, 'Tenho vale (VR/VA)', 'Saldo separado, gasto só em comida')}</div>
    ${OB.vale ? `<label class="fld"><span>Saldo do vale</span>${moneyIn('oVal', OB.val)}</label>` : ''}
    </div><div class="acts"><button class="btn p full" data-act="obFim">Concluir</button><button class="btn" data-act="ob" data-p="2">Voltar</button></div></div>`;
};
// Guarda o que já foi digitado antes de trocar de passo.
function obLer() {
  if ($('#oCor')) { OB.cor = centsDe('oCor'); OB.neg = $('#oNeg').checked; }
  if ($('#cFecha')) { const r = lerCartao(); Object.assign(OB, { fecha: r.c.fecha, vence: r.c.vence, limite: r.c.limite, ab: r.ab, ant: r.ant, fIni: r.f }); }
  if ($('#oRes')) OB.res = centsDe('oRes');
  if ($('#oVal')) OB.val = centsDe('oVal');
}
async function obConcluir() {
  obLer();
  const c = OB.cartao ? { fecha: OB.fecha, vence: OB.vence, limite: OB.limite || null } : null;
  const cfg = {
    v: 1, criado: HOJE, pixOk: true,
    ini: { corrente: (OB.neg ? -1 : 1) * (OB.cor || 0), reserva: OB.reserva ? OB.res || 0 : 0, vale: OB.vale ? OB.val || 0 : 0 },
    cartao: c, faturasIni: OB.cartao ? OB.fIni || {} : {}, reserva: !!OB.reserva, vale: !!OB.vale,
    ultimaConta: c ? 'cartao' : 'corrente', ultimoBackup: null,
  };
  try { await DB.substituir({ cfg, tx: [] }, true); } catch (e) { if (e.name === 'Trocado') { await reler(); toast('O Saldo já foi configurado em outra janela. Seus dados estão aqui.', null, '', 8000); return; } console.error(e); toast('Não deu para salvar no aparelho. Tente de novo.'); return; }
  st = { cfg, tx: [] };
  DB.pedirPersistencia();
  OB = { passo: 0 };
  location.hash = 'inicio';
  onRoute(true);
  toast('Tudo pronto. Toque no + para lançar o primeiro gasto.');
}

// ---------- roteamento ----------
const TABS = ['inicio', 'lancamentos', 'relatorios', 'mais'], SUBS = ['orcamentos', 'fixas', 'entradas', 'parcelas', 'categorias', 'conferir', 'guia', 'lembrete'];
let route = 'inicio', de = 'mais'; // de: a aba de onde você entrou numa tela interna
const scrolls = {}, lastW = {};
function animateBars() {
  for (const el of $$('[data-k]')) {
    const k = el.dataset.k, w = el.dataset.w;
    if (lastW[k] != null && lastW[k] !== w) { el.style.width = lastW[k]; requestAnimationFrame(() => requestAnimationFrame(() => { el.style.width = w; })); } else el.style.width = w;
    lastW[k] = w;
  }
}
// Redesenha a tela sem tirar do lugar o campo em que você está digitando: o teclado continua aberto e o cursor não pula.
function desenha(tela, html) {
  const foco = document.activeElement, campo = foco?.id && tela.contains(foco) && foco.matches('input:not([type=checkbox]),textarea') ? foco : null;
  if (!campo) { tela.innerHTML = html; return; }
  const nova = document.createElement('div'); nova.innerHTML = html;
  const par = nova.querySelector('#' + CSS.escape(campo.id)), sobe = (el, ate) => { const c = []; for (; el && el !== ate; el = el.parentElement) c.push(el); return c; };
  const a = sobe(campo, tela), b = sobe(par, nova);
  if (!par || a.length !== b.length || a.some((el, i) => el.tagName !== b[i].tagName)) { tela.innerHTML = html; return; }
  if (campo.value !== par.value) campo.value = par.value;
  a.forEach((el, i) => { // em cada nível, troca o que vem antes e depois
    while (el.previousSibling) el.previousSibling.remove();
    while (el.nextSibling) el.nextSibling.remove();
    while (b[i].previousSibling) el.parentNode.prepend(b[i].previousSibling);
    while (b[i].nextSibling) el.parentNode.append(b[i].nextSibling);
  });
}
function render() {
  if (!st) return;
  C.usarCategorias(st.cfg?.cats);
  if (!st.cfg) { $('#view').innerHTML = V.ob(); $('#tabs').hidden = true; return; }
  $('#tabs').hidden = false;
  desenha($('#view'), V[route]());
  animateBars();
  if (route === 'relatorios') ligarRitmo();
  const el = $('.cena'); if (el) el.dataset.k = ceu().k; mAnt = ceu().m; barra();
}
function barra() {
  // A barra de status do iPhone acompanha o céu.
  // O relógio é preto no tema claro e branco no escuro: de dia no escuro, o alto do céu fica mais fundo para ele não sumir.
  const na = TABS.includes(route), c = ceu(), funda = na && ESCURO.matches && !c.noite, topo = funda ? U.fundo(c.c) : na && c.noite === ESCURO.matches ? c.c.c0 : null;
  document.body.classList.toggle('funda', funda);
  document.body.style.setProperty('--barra', topo || 'var(--bg)');
  for (const [m, c] of [['light', '#F1F5EA'], ['dark', '#0E1310']]) $(`meta[name=theme-color][media*=${m}]`)?.setAttribute('content', topo || c);
}
ESCURO.addEventListener('change', () => render());
let wAnt = larg(); addEventListener('resize', () => { if (larg() !== wAnt) { wAnt = larg(); if (st?.cfg) render(); } });
// A paisagem antiga se desfaz por cima da nova: o céu não pisca, e a montanha só se ergue quando não havia uma.
function paisagem(troca) {
  const a = $('.cena>.pais'), cores = $('.cena')?.getAttribute('style') || '', g0 = a?.querySelector('.astro'), t0 = g0?.style.transform; cresce = !a?.querySelector('.mont'); troca(); cresce = false;
  const n = $('.cena>.pais'); if (!a || !n || !a.animate) return;
  const g = n.querySelector('.astro'); if (t0 && g && g.style.transform !== t0 && !RM.matches) for (const x of [g, g0]) x.animate([{ transform: t0 }, { transform: g.style.transform }], { duration: 900, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'both' });
  const v = document.createElement('div'); v.className = 'velha'; v.style.cssText = cores; v.append(a); n.after(v);
  v.animate([{ opacity: 1 }, { opacity: 0 }], { duration: g && t0 && g.style.transform !== t0 ? 800 : 340, easing: 'ease-out', fill: 'forwards' }).onfinish = () => v.remove();
}
let tEntra;
function onRoute(force) {
  const r = location.hash.slice(1) || 'inicio', sub = SUBS.includes(r), nr = sub || TABS.includes(r) ? r : 'inicio';
  if (nr === route && !force) { render(); return; }
  scrolls[route] = scrollY;
  if (sub && TABS.includes(route) && !force) de = route;
  if (nr !== 'orcamentos') ui.orcM = null;
  if (nr !== 'lembrete') { ui.lemMuda = false; ui.lemH = null; }
  if (nr === 'relatorios' && !(route === 'lancamentos' && L.rec)) ui.dia = null; // voltando da lista de um dia, ele continua marcado
  route = nr; paisagem(render);
  const v = $('#view'); v.classList.remove('v-in', 'v-sub'); void v.offsetWidth; v.classList.add(sub ? 'v-sub' : 'v-in'); clearTimeout(tEntra); tEntra = setTimeout(() => v.classList.remove('v-in', 'v-sub'), 1200);
  scrollTo(0, sub ? 0 : scrolls[nr] || 0);
  for (const a of $$('#tabs a')) a.dataset.r === (sub ? de : nr) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
}
function go(r) { if ((location.hash.slice(1) || 'inicio') === r) { render(); scrollTo(0, 0); } else location.hash = r; }

// ---------- animações e avisos ----------
function countUp(el, a, b) {
  if (!el) return;
  if (a === b) { el.textContent = brl(b); return; }
  const t0 = performance.now(), D = RM.matches ? 220 : 520;
  const f = t => { const p = Math.min(1, (t - t0) / D), e = 1 - Math.pow(1 - p, 3); el.textContent = brl(Math.round(a + (b - a) * e)); if (p < 1) requestAnimationFrame(f); else { el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 400); } };
  requestAnimationFrame(f);
}
function flashTx(id) { const el = $(`[data-tx="${id}"]`); if (el) { el.classList.add('new'); setTimeout(() => el.classList.remove('new'), 1700); } }
function leave(id, cb) { const els = $$(`[data-tx="${id}"]`); if (!els.length) return cb(); for (const el of els) { el.style.maxHeight = el.offsetHeight + 'px'; el.classList.add('gone'); } setTimeout(cb, 240); }
function fadeIn(el) { if (!el) return; el.classList.remove('fade'); void el.offsetWidth; el.classList.add('fade'); }
function refreshList(fade) { L.lim = 0; $('#lchips').innerHTML = chipsHTML(); $('#res').innerHTML = resHTML(); if (fade) fadeIn($('#res')); }

let tTimer, undoFn = null;
function toast(msg, undo, label = 'Desfazer', ms = 5000) {
  const t = $('#toast'); undoFn = undo || null;
  t.innerHTML = `<span class="grow">${msg}</span>${undo ? `<button data-act="undo">${label}</button>` : ''}`;
  if (t.classList.contains('on')) { t.classList.remove('bump'); void t.offsetWidth; t.classList.add('bump'); }
  t.classList.add('on'); clearTimeout(tTimer);
  if (ms) tTimer = setTimeout(() => { t.classList.remove('on'); undoFn = null; }, ms);
}
function hideToast() { $('#toast').classList.remove('on'); clearTimeout(tTimer); }
function afterChange(prevSaldo, id) { render(); countUp($('#saldoV'), prevSaldo, saldo()); if (id) flashTx(id); }

// ---------- folha de lançamento ----------
const S = {};
let salvando = false, folha = 0; // folha: conta as aberturas, para um salvar antigo não fechar a folha nova
let REP = []; // os gastos que mais se repetem, calculados ao abrir a folha
let opener = null;
const lojas = () => { const m = new Map(); for (const x of ordenados()) if (x.t === 'd' && norm(x.desc) !== A.SEM_DETALHE && !m.has(norm(x.desc))) m.set(norm(x.desc), x); return [...m.values()]; };
const catsDo = t => t === 'd' ? C.DESPESAS : t === 'r' ? C.RECEITAS.filter(k => k !== 'recarga' || st.cfg.vale) : ['reserva', 'resgate', 'fatura'].filter(k => k === 'fatura' ? temCartao() : st.cfg.reserva);
const contasDo = t => t === 'd' ? contas().filter(k => k !== 'reserva') : contas().filter(k => k !== 'reserva'); // receita no cartão é estorno
const rotaTransf = c => c === 'reserva' ? ['corrente', 'reserva'] : c === 'resgate' ? ['reserva', 'corrente'] : ['corrente', 'cartao'];
const dataDe = () => S.date === 'hoje' ? HOJE : S.date === 'ontem' ? ontem() : S.date;

// Receita no cartão só pode ser estorno: abate a fatura e, com a compra escolhida, a categoria dela.
const ehEst = () => S.t === 'r' && S.ac === 'cartao' && temCartao();
function comprasParaEstorno(q) {
  const volta = R.estornado(st), v = +S.cents, nome = q.replace(/^estorno\s*/, '').replace(/^·\s*/, '');
  const xs = ordenados().filter(x => x.t === 'd' && x.ac === 'cartao' && x.d <= dataDe() && (x.id === S.est || (volta[x.id] || 0) < x.v));
  const nota = x => (x.id === S.est ? 8 : 0) + (v && x.v === v ? 4 : 0) + (nome.length >= 2 && norm(x.desc).includes(nome) ? 2 : 0);
  return xs.map((x, i) => [x, nota(x), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 8).map(a => a[0]);
}

// Compra no cartão em várias vezes: o valor digitado é o total da compra.
const parcelado = () => S.t === 'd' && S.ac === 'cartao' && S.n > 1;
function textoParcelas(d) {
  const vs = P.partes(+S.cents, S.n), falta = S.n - S.pg, ini = R.somaMeses(R.faturaDe(d, st.cfg.cartao), P.pulaAberta(st, d, S.pg) ? 1 : 0), fim = R.somaMeses(ini, falta - 1);
  const q = +S.cents ? `${S.pg ? `${falta === 1 ? 'Falta' : 'Faltam'} ${falta}` : S.n}x de ${brl(vs[1])}` : S.pg ? `${falta === 1 ? 'Falta 1 parcela' : `Faltam ${falta} parcelas`}` : `${S.n} parcelas`;
  return `${q}, ${falta === 1 ? `na fatura de ${mesNome(ini)}` : `de ${mesNome(ini)} a ${mesNome(fim)}${fim.slice(0, 4) !== ini.slice(0, 4) ? ' de ' + fim.slice(0, 4) : ''}`}`;
}
function escolheParcelas() {
  const op = (n, sel, txt) => Array.from({ length: n }, (_, i) => `<option value="${txt(i)[0]}"${txt(i)[0] === sel ? ' selected' : ''}>${txt(i)[1]}</option>`).join('');
  const um = i => [i + 1, i ? `${i + 1}x${+S.cents ? ' de ' + brl(P.partes(+S.cents, i + 1)[1]) : ''}` : 'À vista'], ja = i => [i, i ? `Já paguei ${i}` : 'Compra nova'];
  return `<span class="esc"><label class="chip dchip">${S.n > 1 ? S.n + 'x' : 'À vista'}${ic('down', 'i s')}<select id="sPar" aria-label="Em quantas vezes">${op(P.MAX, S.n, um)}</select></label>${S.n > 1 ? `<label class="chip dchip">${ja(S.pg)[1]}${ic('down', 'i s')}<select id="sPg" aria-label="Parcelas já pagas">${op(S.n, S.pg, ja)}</select></label>` : ''}</span>`;
}

// O Voltar do aparelho fecha a folha ou o painel de cima, sem trocar a tela de trás.
// Abrir deixa uma marca no histórico; fechar pelo app a retira depois, se ela ainda estiver no topo.
const aberta = () => $('#sheet.on,#panel.on');
let tCamada;
function marcaCamada() { clearTimeout(tCamada); if (!history.state?.camada) history.pushState({ camada: 1 }, ''); }
function tiraCamada() { clearTimeout(tCamada); tCamada = setTimeout(() => { if (!aberta() && history.state?.camada) history.back(); }, 350); }
addEventListener('popstate', () => {
  if (history.state?.camada) { if (!aberta()) history.back(); return; } // marca antiga no caminho: passa direto
  if ($('#panel.on')) { closePanel(); return; }
  if (!$('#sheet.on')) return;
  const r = !salvando && S.mode === 'new' && (+S.cents || S.desc.trim()) ? { ...S } : null;
  closeSheet();
  if (r) toast('Lançamento não salvo', () => { openSheet('new'); Object.assign(S, r); $('#sDesc').value = S.desc; renderSeg(); renderSheet(); }, 'Continuar', 8000);
});

function openSheet(mode, x) {
  viraDia(); folha++;
  opener = document.activeElement;
  Object.assign(S, { mode, id: null, x: null, t: 'd', cents: '', desc: '', cat: null, ac: st.cfg.ultimaConta || 'corrente', date: 'hoje', touched: false, comp: null, est: null, orig: null, n: 1, pg: 0, rep: null, auto: false, falta: null });
  REP = mode === 'new' ? A.repetidos(st, HOJE) : [];
  if (!contasDo('d').includes(S.ac)) S.ac = 'corrente';
  if (mode === 'edit') Object.assign(S, { id: x.id, x, t: x.t, cents: String(x.v), desc: x.desc, cat: x.cat, ac: x.ac || 'corrente', date: x.d === HOJE ? 'hoje' : x.d === ontem() ? 'ontem' : x.d, touched: true, comp: x.comp || null, est: x.est || null, orig: x.orig || null });
  $('#sDesc').value = S.desc; $('#sErr').textContent = '';
  $('#sSave').classList.remove('ok');
  renderSeg(); renderSheet(); hideToast();
  $('#sSug').scrollLeft = 0; mostraEscolhidos();
  const sh = $('#sheet'); sh.classList.remove('closing'); sh.setAttribute('aria-hidden', 'false'); sh.classList.add('on'); $('#scrim').classList.add('on'); marcaCamada();
  $('#app').inert = true; $('#tabs').inert = true;
  setTimeout(() => sh.focus({ preventScroll: true }), 50);
}
function mostraEscolhidos() { // a categoria e a conta escolhidas aparecem, mesmo no fim da fila
  for (const c of [$('#sCats'), $('#sAcc')]) {
    c.scrollLeft = 0;
    const el = c.querySelector('[aria-pressed=true]');
    if (el) { const a = el.getBoundingClientRect(), b = c.getBoundingClientRect(); c.scrollLeft = a.left - b.left - (b.width - a.width) / 2; }
  }
}
function closeSheet() {
  const sh = $('#sheet'); if (!sh.classList.contains('on')) return;
  if (FALTA) releLogo();
  sh.classList.add('closing'); sh.classList.remove('on'); sh.setAttribute('aria-hidden', 'true'); $('#scrim').classList.remove('on');
  $('#app').inert = false; $('#tabs').inert = false; $('#sDesc').blur(); tiraCamada();
  if (opener && opener.isConnected) opener.focus({ preventScroll: true });
}
function renderSeg() {
  const ts = [['d', 'Despesa'], ['r', 'Receita'], ['t', 'Transferir']], i = ts.findIndex(t => t[0] === S.t);
  $('#sSeg').innerHTML = `<span class="pill" style="width:calc((100% - 6px)/3);transform:translateX(${i * 100}%)"></span>` + ts.map(([k, l], j) => `<button data-act="tipo" data-t="${k}" data-i="${j}" aria-pressed="${k === S.t}">${l}</button>`).join('');
}
const fmtC = c => brl(parseInt(c || '0', 10));
function renderSheet() {
  const a = $('#sAmt'); a.textContent = fmtC(S.cents); a.classList.toggle('zero', !+S.cents);
  const cats = catsDo(S.t);
  $('#sCats').innerHTML = cats.length ? cats.map(k => `<button class="chip" data-act="cat" data-c="${k}" aria-pressed="${S.cat === k}">${cat(k)[0]} ${cat(k)[1]}</button>`).join('')
    : `<p class="note" style="margin:0 4px">Para transferir, adicione a reserva ou o cartão em Mais.</p>`;
  const d = dataDe(), dt = S.date === 'hoje' ? 'Hoje' : S.date === 'ontem' ? 'Ontem' : dayLabel(d).replace(/ · .*/, '');
  $('#sDt').innerHTML = `<button class="chip" data-act="date" aria-label="Data: ${dt}. Toque para alternar entre hoje e ontem">${dt}</button><label class="chip dchip">${ic('cal')}<input type="date" id="sDate" value="${d}" max="${R.somaDias(HOJE, 366)}" aria-label="Escolher outra data"></label>`;
  let info = '';
  if (S.t === 't') {
    $('#sAccL').textContent = 'De onde para onde';
    const [de, para] = S.cat ? rotaTransf(S.cat) : [null, null];
    $('#sAcc').innerHTML = (de ? `<span class="chip" aria-pressed="true">${ic(K[de][1], 'i s')}${K[de][0]} → ${K[para][0]}</span>` : '');
    if (S.cat === 'fatura') {
      const k = S.comp || R.faturaParaPagar(st, d), f = R.faturas(st)[k] || 0;
      info = `${ic('card', 'i s')}<span class="grow">Paga a fatura de ${mesNome(k)}${f > 0 ? `, que está em ${brl(f)}` : ''}</span>`;
    }
  } else {
    $('#sAccL').textContent = S.t === 'r' && S.ac === 'cartao' ? 'Estorno no cartão' : 'Conta';
    $('#sAcc').innerHTML = contasDo(S.t).map(k => `<button class="chip" data-act="acc" data-a="${k}" aria-pressed="${S.ac === k}">${ic(K[k][1], 'i s')}${K[k][0]}</button>`).join('');
    if (S.t === 'd' && S.ac === 'cartao' && temCartao()) {
      const k = S.mode === 'edit' && S.x?.ac === 'cartao' && S.x.d === d ? S.x.comp : R.faturaDe(d, st.cfg.cartao);
      info = `${ic('card', 'i s')}<span class="grow">${S.n > 1 ? textoParcelas(d) : `Entra na fatura de ${mesNome(k)}, que vence ${diaMes(R.vencimentoDe(k, st.cfg.cartao))}`}</span>${S.x?.fix ? '' : escolheParcelas()}`;
    }
    if (ehEst()) {
      const k = S.mode === 'edit' && S.x?.ac === 'cartao' && S.x.d === d ? S.x.comp : R.faturaDe(d, st.cfg.cartao);
      info = `${ic('card', 'i s')}<span class="grow">Abate da fatura de ${mesNome(k)}${S.orig ? ` e do gasto em ${cat(S.orig)[1]}` : '. De qual compra?'}</span>`;
    }
  }
  $('#sPay').innerHTML = info ? `<div class="pay">${info}</div>` : '';
  $('#sPay').style.display = info ? '' : 'none';
  const q = norm(S.desc);
  let sug = [];
  if (ehEst()) sug = comprasParaEstorno(q);
  if (q.length >= 2 && S.t === 'd') sug = lojas().filter(m => { const n = norm(m.desc); return n !== q && n.includes(q); }).slice(0, 3);
  $('#sSug').innerHTML = ehEst() ? sug.map(m => `<button class="chip" data-act="estde" data-id="${m.id}" aria-pressed="${S.est === m.id}">${cat(m.cat)[0]} ${esc(m.desc)}${m.par ? ` ${m.pn}/${m.pt}` : ''} · ${brl(m.v)}</button>`).join('') : sug.map(m => `<button class="chip" data-act="sug" data-id="${m.id}">${cat(m.cat)[0]} ${esc(m.desc)} · ${K[m.ac][0]}</button>`).join('');
  const rep = S.mode === 'new' && S.t === 'd' && REP.length > 0 && (S.rep || (!q && !S.touched));
  if (rep) $('#sSug').innerHTML = `<span class="replb">Repetir</span>${REP.map(r => `<button class="chip" data-act="rep" data-id="${r.x.id}" aria-pressed="${S.rep === r.x.id}">${cat(r.x.cat)[0]} ${esc(r.x.desc)}${r.v ? ` · ${brl(r.v)}` : ''}</button>`).join('')}`;
  $('#sSug').style.display = sug.length || rep ? '' : 'none';
  $('#sDel').hidden = S.mode !== 'edit';
  $('#sSave').innerHTML = S.mode === 'edit' ? 'Salvar alteração' : parcelado() && +S.cents >= S.n ? `Salvar em ${S.n}x` : +S.cents ? 'Salvar ' + fmtC(S.cents) : 'Salvar';
}
const sheetErr = m => { $('#sErr').textContent = m; };

// Primeiro grava, depois diz "Feito". Se não gravar, a folha fica aberta com tudo o que foi digitado.
async function save() {
  if (salvando) return; // segundo toque no mesmo lançamento
  if (!+S.cents) return sheetErr('Digite o valor no teclado');
  if (!S.cat) return sheetErr('Escolha uma categoria');
  if (ehEst() && S.est) { const c = st.tx.find(x => x.id === S.est), ja = st.tx.reduce((a, x) => a + (x.est === S.est && x.id !== S.id ? x.v : 0), 0); if (c && +S.cents + ja > c.v) return sheetErr(`O estorno passa do valor da compra, ${brl(c.v)}${ja ? `, que já teve ${brl(ja)} de volta` : ''}`); }
  const d = dataDe();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return sheetErr('Escolha uma data válida');
  if ((S.mode !== 'edit' || d !== S.x.d) && (d > R.somaDias(HOJE, 366) || d < '2000-01-01')) return sheetErr(d > HOJE ? `Essa data está longe demais. O limite é ${diaMes(R.somaDias(HOJE, 366))} ${R.somaDias(HOJE, 366).slice(0, 4)}` : 'Confira o ano dessa data');
  const dados = { d, t: S.t, v: +S.cents, cat: S.cat, desc: S.desc.trim() || C.cat(S.cat)[1] };
  if (S.t === 't') {
    [dados.de, dados.para] = rotaTransf(S.cat);
    if (S.cat === 'fatura') {
      dados.comp = S.comp || R.faturaParaPagar(st, d);
      if (!S.desc.trim()) dados.desc = 'Fatura de ' + mesNome(dados.comp);
    }
  } else {
    dados.ac = S.ac;
    if (ehEst() && S.orig) { dados.orig = S.orig; dados.est = S.est; }
    if (S.mode === 'edit' && S.x.ac === S.ac && S.x.d === d && S.x.comp) dados.comp = S.x.comp; // mantém a fatura original
  }
  if (S.mode === 'edit') Object.assign(dados, { id: S.id, criado: S.x.criado, imp: S.x.imp, ext: S.x.ext, pre: S.x.pre, ...(S.t === 'r' ? { ent: S.x.ent, entm: S.x.entm } : {}), car: S.x.car, loja: S.x.loja, ...(S.t === 'd' ? { fix: S.x.fix, fixm: S.x.fixm } : {}) });
  const falta = S.falta; // compra do Apple Pay que veio sem valor
  if (falta) Object.assign(dados, { car: falta.id, loja: CX.nomeLoja(falta.loja), ...(d === falta.quando.slice(0, 10) ? { criado: CX.rascunho(st, falta).criado } : {}) });
  if (parcelado() && +S.cents < S.n) return sheetErr('O valor é pequeno demais para tantas parcelas');
  const xs = parcelado() ? P.criar(st, dados, S.n, S.pg) : [R.montarTx(st, dados)], nx = xs[0], ids = xs.map(x => x.id);
  const volta = S.mode === 'edit' && S.x.t === 'd' ? voltaDe(S.id) : 0;
  if (volta && (nx.t !== 'd' || nx.ac !== 'cartao')) return sheetErr(`Esta compra tem estorno no cartão, de ${brl(volta)}. Para mudar a conta ou o tipo, exclua o estorno antes`);
  if (volta > nx.v) return sheetErr(`Esta compra já teve ${brl(volta)} de volta. ${nx.par ? 'Cada parcela' : 'O valor'} não pode ser menor que isso`);
  const btn = $('#sSave'), prev = saldo(), minha = folha, old = S.mode === 'edit' ? S.x : null;
  const vs = old && nx.t === 'd' && nx.cat !== old.cat ? st.tx.filter(x => x.est === nx.id) : []; // o estorno acompanha a categoria da compra
  salvando = true; $('#sErr').textContent = '';
  if (!old && nx.t !== 't') st.cfg.ultimaConta = nx.ac;
  const ok = await aplicar({ put: [...xs, ...vs.map(x => ({ ...x, orig: nx.cat }))], cfg: !old && nx.t !== 't', calado: true }).catch(e => { console.error(e); return false; });
  if (!ok) {
    salvando = false;
    if (FALHA === 'Trocado') { if ($('#sheet.on')) sheetErr('Os dados foram trocados em outra janela. Confira e salve de novo.'); return; }
    if (minha === folha && $('#sheet.on')) sheetErr('Não deu para salvar no aparelho. O que você digitou continua aqui: tente de novo.');
    else toast('Não deu para salvar no aparelho. Lance de novo.');
    return;
  }
  btn.innerHTML = ic('check') + ' Feito'; btn.classList.add('ok');
  setTimeout(() => {
    salvando = false;
    if (minha === folha) closeSheet();
    if (old) {
      afterChange(prev, nx.id);
      toast(xs.length > 1 ? `Agora em ${nx.pt}x de ${brl(xs[1].v)}` : 'Lançamento alterado', async () => { const p = saldo(); if (await aplicar({ put: [old, ...vs], del: ids.slice(1) })) { afterChange(p, old.id); toast('Alteração desfeita'); } });
    } else {
      afterChange(prev, nx.id);
      const where = nx.ac === 'cartao' ? (nx.t === 'r' ? ' abatido da fatura de ' : ' na fatura de ') + mesNome(nx.comp) : '', dup = M.repetido(st, nx);
      const quando = nx.par ? `<br>${xs.length === 1 ? 'Falta 1 parcela' : `${xs.length} parcelas de ${brl(xs[xs.length - 1].v)}`}, a partir da fatura de ${mesNome(nx.comp)}.` : nx.d > HOJE ? `<br>Agendado para ${diaMes(nx.d)}. Só entra no saldo nesse dia.` : '';
      toast(`${esc(nx.desc)} · ${nx.par ? `${brl(nx.ptv)} em ${nx.pt}x` : brl(nx.v) + where}${quando}${dup ? `<br><b>Já havia um igual ${nx.d === HOJE ? 'hoje' : nx.d === ontem() ? 'ontem' : 'em ' + diaMes(nx.d)}.</b> Se foi sem querer, desfaça.` : avisoLimite(xs)}`, () => leave(nx.id, async () => { const p = saldo(); if (falta) voltaFalta(falta); if (await aplicar({ del: ids, cfg: !!falta })) { afterChange(p); toast('Lançamento desfeito'); } }), 'Desfazer', dup || quando ? 9000 : 5000);
    }
  }, 260);
}
// Avisa quando os lançamentos novos cruzam 80% ou o limite.
function avisoLimite(novos) {
  const c = M.cruzados(st, novos, HOJE)[0];
  if (!c) return '';
  const nome = c.k ? cat(c.k)[1] : 'O mês', em = c.mes ? ` de ${mesNome(c.mes)}` : '';
  return `<br>${c.passou ? `${nome} passou ${brl0(c.passou)} do ${c.k ? 'limite' : 'teto'}${em}` : `${nome} já está em ${c.pct}% do ${c.k ? 'limite' : 'teto'}${em}`}`;
}
const eEstorno = vs => (vs.length ? `, com ${vs.length > 1 ? `os ${vs.length} estornos` : 'o estorno'} dela` : '');
function excluir(x, depois) {
  leave(x.id, async () => {
    const prev = saldo(), vs = estornosDe(x.id); // sem a compra, o estorno não tem do que abater
    if (!await aplicar({ del: [x.id, ...vs.map(y => y.id)] })) return;
    afterChange(prev);
    depois?.();
    toast(`Excluído · ${esc(x.desc)}${eEstorno(vs)}`, async () => { const p = saldo(); if (await aplicar({ put: [x, ...vs] })) { afterChange(p, x.id); toast('Lançamento restaurado'); } });
  });
}
function del() { if (salvando) return; const x = S.x; closeSheet(); setTimeout(() => excluir(x), 220); }

let pagando = false; // o segundo toque não paga de novo
async function pagarFatura(key) {
  if (pagando) return;
  const fs = R.faturas(st), v = fs[key] || 0;
  if (v <= 0) return;
  const prev = saldo();
  const x = R.montarTx(st, { d: HOJE, t: 't', v, de: 'corrente', para: 'cartao', cat: 'fatura', comp: key, desc: 'Fatura de ' + mesNome(key) });
  pagando = true;
  const go2 = async () => {
    const ok = await aplicar({ put: [x] }).finally(() => { pagando = false; });
    if (!ok) return;
    afterChange(prev, x.id);
    toast(`Fatura de ${mesNome(key)} paga · ${brl(v)}`, () => leave(x.id, async () => { const p = saldo(); if (await aplicar({ del: [x.id] })) { afterChange(p); toast('Pagamento desfeito'); } }));
  };
  const al = $(`[data-fat="${key}"]`);
  if (al) { al.classList.add('out'); setTimeout(go2, 190); } else go2();
}

// ---------- painel (ajustes, confirmações, ajuda) ----------
let panelOpener = null, panelSave = null;
function openPanel(html, onSave) { hideToast(); // o aviso cobriria os botões do painel
 
  panelOpener = document.activeElement; panelSave = onSave || null;
  const p = $('#panel');
  p.innerHTML = `<div class="grab"><div class="handle"></div></div>${html}`;
  p.setAttribute('aria-hidden', 'false'); p.classList.add('on'); $('#scrim').classList.add('on'); marcaCamada();
  $('#app').inert = true; $('#tabs').inert = true;
  setTimeout(() => p.focus({ preventScroll: true }), 50);
}
function closePanel() {
  const p = $('#panel'); if (!p.classList.contains('on')) return;
  if (FALTA) releLogo();
  p.classList.remove('on'); p.setAttribute('aria-hidden', 'true'); $('#scrim').classList.remove('on');
  $('#app').inert = false; $('#tabs').inert = false; panelSave = null; tiraCamada();
  if (panelOpener && panelOpener.isConnected) panelOpener.focus({ preventScroll: true });
}
const panelBtns = (ok, cls = 'p') => `<div class="acts"><button class="btn ${cls} full" data-act="pok">${ok}</button><button class="btn" data-act="close">Cancelar</button></div>`;

function painelConta(k) {
  const s = R.saldos(st, HOJE);
  if (k === 'cartao') {
    const c = st.cfg.cartao;
    openPanel(`<h2>Cartão de crédito</h2><p class="sub">Mudar o fechamento vale para as próximas compras.</p>
      <div class="two"><label class="fld"><span>Fecha no dia</span><select id="cFecha" class="f">${dias(c.fecha, 'Dia')}</select></label>
      <label class="fld"><span>Vence no dia</span><select id="cVence" class="f">${dias(c.vence, 'Dia')}</select></label></div>
      <label class="fld"><span>Limite (opcional)</span>${moneyIn('cLim', c.limite)}</label>
      ${panelBtns('Salvar')}`, async () => {
      st.cfg.cartao = { fecha: +$('#cFecha').value, vence: +$('#cVence').value, limite: centsDe('cLim') || null };
      const prev = saldo(); closePanel();
      if (await aplicar({ cfg: true })) { afterChange(prev); toast('Cartão salvo'); }
    });
    return;
  }
  openPanel(`<h2>${K[k][2]}</h2><p class="sub">Hoje o Saldo diz ${brl(s[k])}. Se o banco mostra outro valor, digite o valor real.</p>
    <label class="fld"><span>Saldo real hoje</span>${moneyIn('aVal', s[k])}</label>
    <p class="note" style="margin:6px 4px 0">A diferença vira um lançamento de ajuste, que não conta como gasto nem como receita.</p>${panelBtns('Ajustar saldo')}`, async () => {
    const real = centsDe('aVal'), dif = real - s[k];
    closePanel();
    if (!dif) { toast('O saldo já está certo'); return; }
    const prev = saldo(), x = R.montarTx(st, { d: HOJE, t: 'a', v: dif, ac: k, cat: 'ajuste', desc: 'Ajuste de saldo' });
    if (await aplicar({ put: [x] })) { afterChange(prev, x.id); toast(`Saldo ajustado em ${dif > 0 ? '+' : '−'} ${brl(Math.abs(dif))}`, () => leave(x.id, async () => { const p = saldo(); if (await aplicar({ del: [x.id] })) { afterChange(p); toast('Ajuste desfeito'); } })); }
  });
}
function painelAddConta(k) {
  if (k === 'cartao') {
    openPanel(`<h2>Adicionar cartão de crédito</h2><div id="obCard">${campoCartao({})}</div>${panelBtns('Adicionar cartão')}`, async () => {
      if (faltaDia()) return;
      const r = lerCartao();
      st.cfg.cartao = r.c; st.cfg.faturasIni = { ...(st.cfg.faturasIni || {}), ...r.f };
      closePanel();
      const prev = saldo();
      if (await aplicar({ cfg: true })) { afterChange(prev); toast('Cartão adicionado'); }
    });
    return;
  }
  openPanel(`<h2>Adicionar ${k === 'vale' ? 'vale (VR/VA)' : 'reserva'}</h2><p class="sub">${k === 'vale' ? 'Saldo separado, que não entra no seu saldo.' : 'Para onde você manda dinheiro guardado. Fica fora do seu saldo.'}</p>
    <label class="fld"><span>Quanto tem hoje</span>${moneyIn('aVal', 0)}</label>${panelBtns('Adicionar')}`, async () => {
    st.cfg[k] = true; st.cfg.ini = { ...st.cfg.ini, [k]: (st.cfg.ini?.[k] || 0) + centsDe('aVal') - R.saldos(st, HOJE)[k] };
    closePanel();
    if (await aplicar({ cfg: true })) { render(); toast(k === 'vale' ? 'Vale adicionado' : 'Reserva adicionada'); }
  });
}
function painelAjusteTx(x) {
  openPanel(`<h2>${esc(x.desc)}</h2><p class="sub">${dayLabel(x.d)} · ${onde(x)}</p>
    <div class="card" style="background:var(--bg)"><span class="sub">Valor do ajuste</span><b class="big2">${valorTx(x)[0]}</b></div>
    <p class="note" style="margin:8px 4px 0">Ajustes corrigem o saldo para bater com o banco. Para corrigir de novo, use Mais › ${K[x.ac][2]}.</p>
    <div class="acts"><button class="btn d full" data-act="pok">${ic('trash', 'i s')}Excluir ajuste</button><button class="btn" data-act="close">Fechar</button></div>`, () => { closePanel(); setTimeout(() => excluir(x), 220); });
}
function painelInstalar() {
  openPanel(`<h2>Instalar na Tela de Início</h2><p class="sub">No iPhone, pelo Safari:</p>
    <div class="step"><span>1</span><span>Toque em Compartilhar <span class="ios">${ic('share')}</span> na barra do Safari.</span></div>
    <div class="step"><span>2</span><span>Role e toque em “Adicionar à Tela de Início”.</span></div>
    <div class="step"><span>3</span><span>Toque em Adicionar. Depois, abra o Saldo pelo ícone novo.</span></div>
    <div class="tint" style="margin-top:16px">Por que importa: o Safari apaga dados de sites que você não abre por 7 dias. Um app instalado não sofre esse limite. Se você já lançou algo aqui no Safari, faça um backup e restaure no app instalado, porque os dois não compartilham dados.</div>
    <div class="acts"><button class="btn p full" data-act="close">Entendi</button></div>`);
}

// ---------- organizar o mês ----------
const cfgCopia = () => JSON.parse(JSON.stringify(st.cfg));
// Devolve só o que a mudança mexeu, sem apagar o que aconteceu depois, aqui ou em outra janela.
function desfazCfg(antes, depois, ks) { for (const k of ks) { const v = juntar(depois[k], antes[k], st.cfg[k]); if (v === undefined) delete st.cfg[k]; else st.cfg[k] = v; } }
// Muda a configuração (e lançamentos, se precisar), com desfazer.
async function mudarCfg(fn, msg, put = []) {
  const antes = cfgCopia(), velhos = put.map(x => st.tx.find(y => y.id === x.id)).filter(Boolean);
  fn(st.cfg); const depois = cfgCopia();
  if (!await aplicar({ put, cfg: true })) return;
  render();
  toast(msg, async () => {
    desfazCfg(antes, depois, ['orc', 'fixas', 'fixasNao', 'entradas', 'cats', 'mesDia', 'semGasto', 'semReg']);
    if (await aplicar({ put: velhos.filter(x => st.tx.some(y => y.id === x.id)), cfg: true })) { L.m = REL = mesAtual(); render(); toast('Desfeito'); }
  });
}
// ---------- dias sem lançar ----------
function marcarDias(c, ds, onde) {
  for (const k of ['semGasto', 'semReg']) c[k] = (c[k] || []).filter(d => !ds.includes(d));
  if (onde) c[onde] = [...c[onde], ...ds].sort().slice(-400);
}
let VZ = [];
function painelVazios(ds) {
  VZ = ds; const um = ds.length === 1, todos = ds.join(), op = (act, icone, t1, sub, at = `data-d="${todos}"`) => `<button class="mrow" data-act="${act}" ${at}>${ic(icone)}<span class="grow"><span class="t1">${t1}</span><span class="sub">${sub}</span></span>${ic('chev', 'i s')}</button>`;
  const recente = ds[0] >= R.somaDias(HOJE, -45), acerto = [...new Set([...ds, ...A.esquecidos(st, HOJE)])].sort(); // a diferença do banco é de todos os dias vazios, não só dos desta tela
  openPanel(`<h2>${nDias(ds.length)} sem lançar</h2><p class="sub">${cap(faixaDe(ds))}. O que aconteceu ${um ? 'nesse dia' : 'nesses dias'}?</p>
    <div class="list" style="margin-top:12px">
      ${op('semgasto', 'check', 'Não gastei nada', um ? 'O dia conta como zero' : 'Os dias contam como zero')}
      ${recente ? op('acerto', 'bank', 'Gastei, mas não lembro de tudo', 'Digite o saldo do banco e o app calcula o que saiu', `data-ds="${acerto.join()}"`) : ''}
      ${recente ? op('extrato', 'upload', 'Importar o extrato', 'PDF do Itaú, só da conta corrente', '') : ''}
      ${op('semreg', 'x', 'Deixar sem registro', 'O app para de perguntar e não compara esse período')}
    </div>
    <p class="sec">Ou dia por dia</p><div class="list" id="vzDias" style="margin-top:6px">${vzDiasHTML()}</div><div class="acts"><button class="btn" data-act="close">Fechar</button></div>`);
}
const vzDiasHTML = () => VZ.map(d => { const z = (st.cfg.semGasto || []).includes(d); return `<div class="mrow vzd"><span class="grow">${d === ontem() ? 'Ontem' : dayLabel(d)}</span><button class="btn s" data-act="lancarem" data-d="${d}">Lançar</button><button class="chip" data-act="vazio1" data-d="${d}" aria-pressed="${z}">${z ? ic('check', 'i s') : ''}Sem gasto</button></div>`; }).join('');
async function alternaVazio(d) {
  const z = (st.cfg.semGasto || []).includes(d); marcarDias(st.cfg, [d], z ? null : 'semGasto');
  if (!await aplicar({ cfg: true })) return;
  render(); if (!$('#vzDias')) return;
  if (VZ.every(x => st.cfg.semGasto.includes(x))) { closePanel(); toast('Pronto, todos os dias resolvidos'); return; }
  $('#vzDias').innerHTML = vzDiasHTML(); $(`#vzDias [data-act="vazio1"][data-d="${d}"]`)?.focus({ preventScroll: true });
}
// O banco diz quanto tem; a diferença para o Saldo é o que saiu sem ser lançado.
function painelAcerto(ds) {
  const s = R.saldos(st, HOJE), fs = A.faturasDos(st, ds, HOJE), aberta = temCartao() && R.faturaDe(HOJE, st.cfg.cartao);
  const cp = [{ id: 'acC', ac: 'corrente', v: s.corrente, nome: 'Saldo da conta corrente' }, ...fs.map((f, i) => ({ id: 'acF' + i, ac: 'cartao', comp: f.key, v: f.v, nome: `Fatura de ${mesNome(f.key)}${f.key === aberta ? ', a aberta' : ', já fechada'}` })), st.cfg.vale && { id: 'acV', ac: 'vale', v: s.vale, nome: 'Saldo do vale' }].filter(Boolean);
  const cairam = [...M.pendentes(st, HOJE).filter(p => p.dias <= 0).map(p => p.f.nome), ...E.pendentes(st, HOJE).filter(p => p.dias <= 0).map(p => p.e.nome)];
  // dif > 0: saiu mais do que está no Saldo. Na fatura, valor maior é gasto; nas contas, valor menor é gasto.
  const difs = () => cp.filter(c => $('#' + c.id).value).map(c => { const x = centsDe(c.id) * (c.ac === 'corrente' && $('#acNeg').checked ? -1 : 1); return { ...c, v: c.ac === 'cartao' ? x - c.v : c.v - x }; });
  const comum = A.gastoComum(st, HOJE);
  const conta = () => {
    const xs = difs(), g = xs.reduce((a, x) => a + Math.max(0, x.v), 0), mais = xs.filter(x => x.v < 0), b = $('#panel [data-act=pok]');
    b.disabled = !xs.length; b.textContent = g ? `Lançar ${brl(g)}` : mais.length ? 'Ajustar o saldo' : 'Confirmar';
    $('#acT').innerHTML = !xs.length ? 'Deixe em branco a conta que você não usou.' : [g ? `Saíram <b>${brl(g)}</b> que não estavam no Saldo${ds.length > 1 ? `, uns ${brl0(Math.round(g / ds.length))} por dia` : ''}.${comum && g > 5000 && g > comum * ds.length * 3 ? ` <b class="wtx">É bem mais que o seu comum, uns ${brl0(comum)} por dia. Confira os valores.</b>` : ''}` : '', ...mais.map(x => `${x.nome}: o Saldo tem ${brl(-x.v)} ${x.ac === 'cartao' ? 'a mais' : 'a menos'} que o banco. Isso vira um ajuste, que não conta como gasto nem como entrada.`), !g && !mais.length ? 'Bate com o banco. Os dias ficam como sem gasto.' : ''].filter(Boolean).join(' ');
  };
  openPanel(`<h2>Acertar pelo banco</h2><p class="sub">Abra o app do banco e copie os valores de hoje.</p>
    ${cairam.length ? `<div class="tint w">${ic('alert', 'i s')} Antes, confirme no Início o que já caiu no banco: ${esc(lista(cairam))}. Senão, a conta sai errada.</div>` : ''}
    <div id="acF">${cp.map(c => `<label class="fld"><span>${c.nome}. No Saldo: ${c.v < 0 ? '− ' : ''}${brl(Math.abs(c.v))}</span>${moneyIn(c.id, 0)}</label>${c.ac === 'corrente' ? `<label class="ck"><input type="checkbox" id="acNeg">Está no negativo</label>` : ''}`).join('')}</div>
    <p class="fr" id="acT" aria-live="polite"></p>
    <p class="note">O valor é dividido por igual entre ${ds.length === 1 ? 'as contas, nesse dia' : `os ${ds.length} dias`}, com o nome “Gastos sem detalhe”. Se você guardou dinheiro ou pagou uma conta nesse período, lance isso antes.</p>${panelBtns('Confirmar')}`, async () => {
    const xs = difs(); if (!xs.length) return;
    const prev = saldo(), put = [...A.repartir(st, ds, xs).map(x => R.montarTx(st, x)), ...xs.filter(x => x.v < 0).map(x => R.montarTx(st, { d: HOJE, t: 'a', v: x.ac === 'cartao' ? x.v : -x.v, ac: x.ac, cat: 'ajuste', comp: x.comp, desc: x.ac === 'cartao' ? 'Ajuste da fatura' : 'Ajuste de saldo' }))];
    const com = new Set(put.map(x => x.d)), resto = ds.filter(d => !com.has(d)), g = put.reduce((a, x) => a + (x.t === 'd' ? x.v : 0), 0), era = cfgCopia();
    closePanel(); marcarDias(st.cfg, ds, null); if (resto.length) marcarDias(st.cfg, resto, 'semGasto'); const ficou = cfgCopia();
    if (!await aplicar({ put, cfg: true })) return;
    afterChange(prev); toast(g ? `${brl(g)} lançados em ${nDias(new Set(put.filter(x => x.t === 'd').map(x => x.d)).size)}` : put.length ? 'Saldo ajustado pelo banco' : 'Tudo bate com o banco', async () => {
      const p = saldo(); desfazCfg(era, ficou, ['semGasto', 'semReg']);
      if (await aplicar({ del: put.map(x => x.id), cfg: true })) { afterChange(p); toast('Acerto desfeito'); }
    }, 'Desfazer', 8000);
  });
  $('#acF').addEventListener('input', conta); $('#acNeg').addEventListener('change', conta); conta();
}
const orc = c => c.orc || (c.orc = { teto: null, cats: {} });
function painelTeto() {
  const o = M.orcamento(st, HOJE), md = M.media(st, o.mes), soma = o.cats.reduce((a, c) => a + c.lim, 0);
  openPanel(`<h2>Teto do mês</h2><p class="sub">O máximo que você quer gastar por mês, somando tudo.</p>
    <label class="fld"><span>Teto</span>${moneyIn('aVal', o.teto)}</label>
    <p class="note" style="margin:8px 4px 0">${[md && `Sua média recente é ${brl0(md)} por mês.`, soma && `Seus limites por categoria somam ${brl0(soma)}.`].filter(Boolean).join(' ') || 'Dá para mudar quando quiser.'}</p>
    <div class="acts"><button class="btn p full" data-act="pok">Salvar</button>${o.teto ? '<button class="btn d" data-act="semteto">Tirar o teto</button>' : ''}<button class="btn" data-act="close">Cancelar</button></div>`, () => {
    const v = centsDe('aVal'); closePanel();
    if (v || o.teto) mudarCfg(c => { orc(c).teto = v || null; }, v ? `Teto de ${brl0(v)} salvo` : 'Teto retirado');
  });
}
function painelLimite(k) {
  const mes = ui.orcM && ui.orcM > mesAtual() ? ui.orcM : mesAtual(), lim = st.cfg.orc?.cats?.[k], g = R.gastosPorCategoria(st, mes)[k] || 0, md = M.media(st, mes, k);
  openPanel(`<h2>${cat(k)[0]} ${cat(k)[1]}</h2><p class="sub">${g ? `${mes > mesAtual() ? 'Já são' : 'Você gastou'} ${brl(g)} em ${mesNome(mes)}.` : `Nenhum gasto em ${mesNome(mes)}.`}${md ? ` Sua média recente é ${brl0(md)} por mês.` : ''}</p>
    <label class="fld"><span>Limite por mês</span>${moneyIn('aVal', lim)}</label>
    <div class="acts"><button class="btn p full" data-act="pok">Salvar</button>${g ? `<button class="btn s full" data-act="drill" data-cat="${k}" data-m="${mes}">Ver os lançamentos</button>` : ''}${lim ? `<button class="btn d" data-act="semlim" data-c="${k}">Tirar o limite</button>` : ''}<button class="btn" data-act="close">Cancelar</button></div>`, () => {
    const v = centsDe('aVal'); closePanel();
    if (v) mudarCfg(c => { orc(c).cats[k] = v; }, `Limite de ${cat(k)[1]}: ${brl0(v)}`);
    else if (lim) tirarLimite(k);
  });
}
const tirarLimite = k => { closePanel(); mudarCfg(c => { delete orc(c).cats[k]; }, `${cat(k)[1]} ficou sem limite`); };

const fixaDe = id => (st.cfg.fixas || []).find(f => f.id === id);
const erroPainel = m => { const e = $('#pErr'); if (e) { e.textContent = ''; void e.offsetWidth; e.textContent = m; } };
const opcoes = (ks, sel, txt) => ks.map(k => `<option value="${k}"${k === sel ? ' selected' : ''}>${txt(k)}</option>`).join('');
function painelFixa(f, sug) {
  const o = f || sug || { nome: '', cat: 'casa', ac: 'corrente', v: 0, dia: +HOJE.slice(8) };
  const cs = C.DESPESAS.includes(o.cat) ? C.DESPESAS : [o.cat, ...C.DESPESAS];
  openPanel(`<h2>${f ? 'Editar conta fixa' : 'Nova conta fixa'}</h2>
    <label class="fld"><span>Nome</span><input id="fNome" class="f" maxlength="40" autocomplete="off" autocapitalize="sentences" placeholder="Aluguel, internet, Spotify…" value="${esc(o.nome)}"></label>
    <label class="fld"><span>Valor</span>${moneyIn('aVal', o.v)}</label>
    <label class="ck"><input type="checkbox" id="fVaria" ${o.varia ? 'checked' : ''}>O valor muda todo mês</label>
    <div class="two"><label class="fld" style="margin-top:6px"><span>Vence no dia</span><select id="fDia" class="f">${dias(o.dia, 'Dia')}</select></label>
    <label class="fld" style="margin-top:6px"><span>Sai de</span><select id="fAc" class="f">${opcoes(contasDo('d'), o.ac, k => K[k][0])}</select></label></div>
    <label class="fld"><span>Categoria</span><select id="fCat" class="f">${opcoes(cs, o.cat, k => cat(k).join(' '))}</select></label>
    <p class="err" id="pErr" role="alert" style="margin-top:12px"></p>
    <div class="acts"><button class="btn p full" data-act="pok">${f ? 'Salvar' : 'Adicionar'}</button>${f ? `<button class="btn d" data-act="fixadel" data-id="${f.id}">Excluir conta fixa</button>` : ''}<button class="btn" data-act="close">Cancelar</button></div>`, () => {
    const n = { nome: $('#fNome').value.trim(), v: centsDe('aVal'), varia: $('#fVaria').checked, dia: +$('#fDia').value, ac: $('#fAc').value, cat: $('#fCat').value };
    if (!n.nome) return erroPainel('Dê um nome para a conta');
    if (!n.v) return erroPainel(n.varia ? 'Digite um valor aproximado' : 'Digite o valor');
    closePanel();
    if (f) return mudarCfg(c => { c.fixas = c.fixas.map(x => x.id === f.id ? M.editada(st, x, n) : x); }, `${esc(n.nome)} salva`);
    const nova = { id: R.novoId(), ...n, desde: M.comecaEm(n.dia, HOJE) };
    mudarCfg(c => { c.fixas = [...(c.fixas || []), nova]; }, `${esc(n.nome)} adicionada${nova.desde > HOJE.slice(0, 7) ? `. O Saldo lembra a partir de ${mesNome(nova.desde)}` : ''}`);
  });
}
function excluirFixa(id) {
  const f = fixaDe(id); closePanel();
  if (f) mudarCfg(c => { c.fixas = c.fixas.filter(x => x.id !== id); }, `${esc(f.nome)} não é mais conta fixa. Os lançamentos continuam.`);
}
function painelMudou(f) {
  const d = f && M.mudou(st, f); if (!d) return f && painelFixa(f);
  const bt = (c, r, t) => `<button class="btn ${c}" data-act="fixapreco" data-id="${f.id}" data-r="${r}">${t}</button>`;
  openPanel(`<h2>${tituloMudou(d)}</h2><p class="sub">${textoMudou(d)}</p>
    <div class="conta"><div class="cl2"><span>Se continuar assim, em um ano</span><b>${d.dif > 0 ? '+' : '−'} ${brlx(Math.abs(d.dif) * 12)}</b></div></div>
    <p class="fr">Se é o preço novo, use o valor novo: a agenda, o orçamento e os próximos meses seguem ele. Se foi só em ${mesNome(d.m)}, como uma multa, mantenha o antigo.</p>
    <div class="acts">${bt('p full', 'usar', `Usar ${brl(d.v)}`)}${bt('s full', 'manter', `Manter ${brl(f.v)}`)}${bt('', 'varia', 'O valor muda todo mês')}<button class="btn" data-act="fixaver" data-id="${d.x.id}">Ver o lançamento</button><button class="btn" data-act="close">Decidir depois</button></div>`);
}
function responderPreco(f, r) {
  const d = f && M.mudou(st, f); closePanel(); if (!d) return;
  const fn = { usar: M.usarPreco, manter: M.manterPreco, varia: M.variaSempre }[r], n = esc(f.nome);
  mudarCfg(c => { c.fixas = c.fixas.map(x => x.id === f.id ? fn(x, d) : x); }, r === 'usar' ? `${n} agora é ${brl(d.v)}` : r === 'manter' ? `${n} continua em ${brl(f.v)}` : `${n} agora muda todo mês`);
}
// Um mês de uma conta: conferir valor e data, ligar a um lançamento ou pular.
function painelFixaMes(f, m) {
  const vence = M.venceEm(f, m), c = M.candidata(st, f, m), d = vence < HOJE ? vence : HOJE;
  openPanel(`<h2>${cat(f.cat)[0]} ${esc(f.nome)}</h2><p class="sub">${cap(mesNome(m))} · ${prazo(R.diasEntre(HOJE, vence))}, ${diaMes(vence)} · ${K[f.ac][2].toLowerCase()}</p>
    ${c ? `<div class="tint">Parece que essa conta já entrou: <b>${esc(c.desc)}</b>, ${brl(c.v)}, ${diaMes(c.d)}.<button class="btn p full" style="margin-top:12px" data-act="fixaliga" data-id="${f.id}" data-m="${m}" data-x="${c.id}">É essa</button></div>` : ''}
    <label class="fld"><span>${f.varia ? 'Quanto veio este mês?' : 'Valor'}</span>${moneyIn('aVal', f.v)}</label>
    <label class="fld"><span>Data do pagamento</span><input id="fData" class="f" type="date" value="${d}" max="${R.somaDias(HOJE, 366)}"></label>
    <p class="err" id="pErr" role="alert" style="margin-top:12px"></p>
    <div class="acts"><button class="btn ${c ? 's' : 'p'} full" data-act="pok">${c ? 'Não é. Lançar outra' : 'Lançar'}</button><button class="btn" data-act="fixapula" data-id="${f.id}" data-m="${m}">Pular ${mesNome(m)}</button><button class="btn" data-act="close">Cancelar</button></div>`, () => {
    const v = centsDe('aVal'), dt = $('#fData').value;
    if (!v) return erroPainel('Digite o valor');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dt)) return erroPainel('Escolha uma data válida');
    closePanel(); lancarFixa(f, m, { v, d: dt });
  });
}
function lancarFixa(f, m, o) {
  const x = M.lancarFixa(st, f, m, HOJE, o), prev = saldo();
  const vai = async () => {
    if (!await aplicar({ put: [x] })) return;
    afterChange(prev, x.id);
    toast(`${esc(x.desc)} · ${brl(x.v)}${x.ac === 'cartao' ? ' na fatura de ' + mesNome(x.comp) : ''}${avisoLimite([x])}`, () => leave(x.id, async () => { const p = saldo(); if (await aplicar({ del: [x.id] })) { afterChange(p); toast('Lançamento desfeito'); } }));
  };
  const al = $(`[data-fixa="${f.id}|${m}"]`);
  if (al) { al.classList.add('out'); setTimeout(vai, 190); } else vai();
}
function pularFixa(f, m) { closePanel(); mudarCfg(c => { c.fixas = c.fixas.map(x => x.id === f.id ? { ...x, pulos: [...(x.pulos || []), m] } : x); }, `${esc(f.nome)} pulada em ${mesNome(m)}`); }
async function ligarFixa(f, m, id) {
  const x = st.tx.find(y => y.id === id); closePanel();
  if (x) mudarCfg(() => {}, `${esc(f.nome)} de ${mesNome(m)} marcada como lançada`, [{ ...x, fix: f.id, fixm: m }]);
}

// ---------- salário e entradas ----------
const entDe = id => (st.cfg.entradas || []).find(e => e.id === id);
const QUANDO = { antes: 'Num dia certo, ou no dia útil antes', dia: 'Num dia certo, mesmo em fim de semana', ultimo: 'No último dia útil do mês', quinto: 'No 5º dia útil do mês' };
const lerQuando = () => { const regra = $('#eQuando').value; return { regra, dia: regra === 'ultimo' ? 31 : regra === 'quinto' ? 7 : +$('#eDia').value }; };
function proximaEntrada() { // mostra a data de verdade, para conferir a regra
  const q = lerQuando(), d = E.caiEm(q, E.comecaEm(q, HOJE)); $('#eDiaF').hidden = q.regra === 'ultimo' || q.regra === 'quinto';
  $('#ePrev').textContent = `A próxima: ${SEMX[new Date(d + 'T12:00').getDay()]}, ${+d.slice(8)} de ${mesNome(d.slice(0, 7))}`;
}
function painelEntrada(e) {
  const n = (st.cfg.entradas || []).length, ult = ordenados().find(x => x.t === 'r' && x.cat === 'salario' && x.d <= HOJE);
  const o = e || { nome: n ? '' : 'Salário', cat: 'salario', v: n || !ult ? 0 : ult.v, regra: 'antes', dia: 5 }, cs = C.RECEITAS.filter(k => k !== 'reembolso' && (k !== 'recarga' || st.cfg.vale));
  openPanel(`<h2>${e ? 'Editar entrada' : 'Nova entrada'}</h2>
    <label class="fld"><span>Nome</span><input id="eNome" class="f" maxlength="40" autocomplete="off" autocapitalize="sentences" placeholder="Salário, adiantamento, aluguel que recebo…" value="${esc(o.nome)}"></label>
    <label class="fld"><span>Valor que cai na conta</span>${moneyIn('aVal', o.v)}</label>
    <label class="ck"><input type="checkbox" id="eVaria" ${o.varia ? 'checked' : ''}>O valor muda todo mês</label>
    <label class="fld" style="margin-top:6px"><span>Quando cai</span><select id="eQuando" class="f">${opcoes(Object.keys(QUANDO), o.regra, k => QUANDO[k])}</select></label>
    <label class="fld" id="eDiaF"><span>Dia</span><select id="eDia" class="f">${dias(o.dia, 'Dia')}</select></label>
    <p class="note" id="ePrev" style="margin:6px 4px 0"></p>
    ${cs.length > 1 ? `<label class="fld"><span>Categoria</span><select id="eCat" class="f">${opcoes(cs.includes(o.cat) ? cs : [o.cat, ...cs], o.cat, k => cat(k).join(' '))}</select></label>` : ''}
    <p class="err" id="pErr" role="alert" style="margin-top:12px"></p>
    <div class="acts"><button class="btn p full" data-act="pok">${e ? 'Salvar' : 'Adicionar'}</button>${e ? `<button class="btn d" data-act="entdel" data-id="${e.id}">Excluir entrada</button>` : ''}<button class="btn" data-act="close">Cancelar</button></div>`, () => {
    const c = $('#eCat')?.value || o.cat, x = { nome: $('#eNome').value.trim(), v: centsDe('aVal'), varia: $('#eVaria').checked, ...lerQuando(), cat: c, ac: c === 'recarga' ? 'vale' : 'corrente' };
    if (!x.nome) return erroPainel('Dê um nome para a entrada');
    if (!x.v) return erroPainel(x.varia ? 'Digite um valor aproximado' : 'Digite o valor');
    closePanel();
    if (e) return mudarCfg(g => { g.entradas = g.entradas.map(y => y.id === e.id ? { ...y, ...x } : y); }, `${esc(x.nome)} salvo`);
    const desde = E.comecaEm(x, HOJE);
    mudarCfg(g => { g.entradas = [...(g.entradas || []), { id: R.novoId(), ...x, desde }]; }, `${esc(x.nome)} adicionado. A próxima cai ${diaMes(E.caiEm(x, desde))}.`);
  });
  proximaEntrada();
}
function painelEntradaMes(e, m) {
  const cai = E.caiEm(e, m), c = E.candidata(st, e, m), d = cai < HOJE ? cai : HOJE;
  openPanel(`<h2>${cat(e.cat)[0]} ${esc(e.nome)}</h2><p class="sub">${cap(mesNome(m))} · ${prazoE(R.diasEntre(HOJE, cai))}, ${diaMes(cai)}</p>
    ${c ? `<div class="tint">Parece que já entrou: <b>${esc(c.desc)}</b>, ${brl(c.v)}, ${diaMes(c.d)}.<button class="btn p full" style="margin-top:12px" data-act="entliga" data-id="${e.id}" data-m="${m}" data-x="${c.id}">É esse</button></div>` : ''}
    <label class="fld"><span>Quanto caiu?</span>${moneyIn('aVal', e.v)}</label>
    <label class="fld"><span>Em que dia</span><input id="fData" class="f" type="date" value="${d}" max="${HOJE}"></label>
    <p class="err" id="pErr" role="alert" style="margin-top:12px"></p>
    <div class="acts"><button class="btn ${c ? 's' : 'p'} full" data-act="pok">${c ? 'Não é. Lançar outro' : 'Recebi'}</button><button class="btn" data-act="entpula" data-id="${e.id}" data-m="${m}">Não vem em ${mesNome(m)}</button><button class="btn" data-act="close">Cancelar</button></div>`, () => {
    const v = centsDe('aVal'), dt = $('#fData').value;
    if (!v) return erroPainel('Digite o valor');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dt) || dt > HOJE) return erroPainel('Escolha uma data até hoje');
    closePanel(); receber(e, m, { v, d: dt });
  });
}
function receber(e, m, o) {
  const x = E.receber(st, e, m, HOJE, o), prev = saldo();
  const vai = async () => {
    if (!await aplicar({ put: [x] })) return;
    afterChange(prev, x.id);
    toast(`${esc(x.desc)} · ${brl(x.v)} na conta`, () => leave(x.id, async () => { const p = saldo(); if (await aplicar({ del: [x.id] })) { afterChange(p); toast('Lançamento desfeito'); } }));
  };
  const al = $(`[data-ent="${e.id}|${m}"]`);
  if (al) { al.classList.add('out'); setTimeout(vai, 190); } else vai();
}

// ---------- compra parcelada ----------
function painelParcela(x) {
  const xs = P.daCompra(st, x.par), ab = R.faturaDe(HOJE, st.cfg.cartao || { fecha: 1, vence: 10 }), resto = xs.filter(y => y.comp >= ab), daqui = xs.filter(y => y.pn >= x.pn), cs = C.DESPESAS.includes(x.cat) ? C.DESPESAS : [x.cat, ...C.DESPESAS];
  openPanel(`<h2>${cat(x.cat)[0]} ${esc(x.desc)}</h2><p class="sub">Parcela ${x.pn} de ${x.pt} · fatura de ${mesNome(x.comp)}</p>
    <div class="tint">Compra de ${brl(x.ptv)}. ${resto.length ? `Ainda ${resto.length === 1 ? 'falta' : 'faltam'} ${brl(resto.reduce((a, y) => a + y.v, 0))} em ${resto.length} ${resto.length === 1 ? 'parcela' : 'parcelas'}, até ${mesNome(xs[xs.length - 1].comp)}.` : 'Todas as parcelas já passaram.'}</div>
    <label class="fld"><span>Nome, em todas as parcelas</span><input id="pNome" class="f" maxlength="60" autocomplete="off" autocapitalize="sentences" value="${esc(x.desc)}"></label>
    <label class="fld"><span>Categoria, em todas as parcelas</span><select id="pCat" class="f">${opcoes(cs, x.cat, k => cat(k).join(' '))}</select></label>
    <label class="fld"><span>Valor só desta parcela</span>${moneyIn('aVal', x.v)}</label>
    <p class="err" id="pErr" role="alert" style="margin-top:12px"></p>
    <div class="acts"><button class="btn p full" data-act="pok">Salvar</button>${daqui.length < xs.length ? `<button class="btn d" data-act="parcdel" data-id="${x.id}" data-daqui="1">Excluir ${daqui.length === 1 ? 'só esta' : `desta em diante (${daqui.length})`}</button>` : ''}<button class="btn d" data-act="parcdel" data-id="${x.id}">Excluir a compra toda</button><button class="btn" data-act="close">Cancelar</button></div>`, async () => {
    const v = centsDe('aVal'), desc = $('#pNome').value.trim() || cat(x.cat)[1], c = $('#pCat').value;
    if (!v) return erroPainel('Digite o valor da parcela');
    if (v < voltaDe(x.id)) return erroPainel(`Esta parcela já teve ${brl(voltaDe(x.id))} de volta. O valor não pode ser menor que isso`);
    closePanel();
    const ids = new Set(xs.map(y => y.id)), vs = c === x.cat ? [] : st.tx.filter(y => ids.has(y.est)), prev = saldo();
    if (!await aplicar({ put: [...xs.map(y => ({ ...y, desc, cat: c, v: y.id === x.id ? v : y.v })), ...vs.map(y => ({ ...y, orig: c }))] })) return;
    afterChange(prev, x.id);
    toast('Compra alterada', async () => { const p = saldo(); if (await aplicar({ put: [...xs, ...vs] })) { afterChange(p, x.id); toast('Alteração desfeita'); } });
  });
}
async function excluirParcelas(x, daqui) {
  const xs = P.daCompra(st, x.par).filter(y => !daqui || y.pn >= x.pn), prev = saldo(), vs = xs.flatMap(y => estornosDe(y.id)); closePanel();
  if (!await aplicar({ del: [...xs, ...vs].map(y => y.id) })) return;
  afterChange(prev);
  toast(`Excluído · ${esc(x.desc)}, ${xs.length} ${xs.length === 1 ? 'parcela' : 'parcelas'}${eEstorno(vs)}`, async () => { const p = saldo(); if (await aplicar({ put: [...xs, ...vs] })) { afterChange(p, x.id); toast('Compra restaurada'); } });
}

const EMOJIS = '🐶 👶 🎁 ✈️ 📚 🎮 💇 👕 🏋️ 🍺 ☕ 🧾 🔧 💻 🎓 🪴 💄 🚲 ⛪ 📈'.split(' ');
const umEmoji = s => { const t = s.trim(); return t ? (Intl.Segmenter ? [...new Intl.Segmenter('pt', { granularity: 'grapheme' }).segment(t)][0].segment : [...t].slice(0, 2).join('')) : ''; };
function painelCategoria(k, t) {
  const [e, n] = k ? cat(k) : ['', ''], tipo = k ? (C.DESPESAS.includes(k) ? 'd' : 'r') : t;
  openPanel(`<h2>${k ? 'Editar categoria' : tipo === 'd' ? 'Nova categoria de gasto' : 'Nova categoria de entrada'}</h2>
    <div style="display:grid;grid-template-columns:72px 1fr;gap:10px"><label class="fld"><span>Emoji</span><input id="cEmo" class="f" style="text-align:center;font-size:calc(22*var(--ut))" autocomplete="off" value="${e}"></label>
    <label class="fld"><span>Nome</span><input id="cNome" class="f" maxlength="24" autocomplete="off" autocapitalize="sentences" value="${n}"></label></div>
    <div class="wrap" style="margin-top:12px">${EMOJIS.map(x => `<button class="emo" data-act="emo" data-e="${x}" aria-label="Usar ${x}">${x}</button>`).join('')}</div>
    <p class="err" id="pErr" role="alert" style="margin-top:12px"></p>
    <div class="acts"><button class="btn p full" data-act="pok">${k ? 'Salvar' : 'Adicionar'}</button>${k && C.podeExcluir(k) ? `<button class="btn d" data-act="catdel" data-c="${k}">Excluir categoria</button>` : ''}<button class="btn" data-act="close">Cancelar</button></div>`, () => {
    const emo = umEmoji($('#cEmo').value), nome = $('#cNome').value.trim();
    if (!nome) return erroPainel('Dê um nome para a categoria');
    if (!emo) return erroPainel('Escolha um emoji');
    if ([...C.DESPESAS, ...C.RECEITAS].some(x => x !== k && norm(C.cat(x)[1]) === norm(nome))) return erroPainel('Já existe uma categoria com esse nome');
    closePanel();
    mudarCfg(c => { c.cats = { ...c.cats, [k || 'c' + R.novoId()]: { e: emo, n: nome, t: tipo } }; }, `${esc(emo)} ${esc(nome)} ${k ? 'salva' : 'adicionada'}`);
  });
}
function painelExcluirCat(k) {
  const tipo = C.DESPESAS.includes(k) ? 'd' : 'r', n = st.tx.filter(x => x.cat === k).length, nf = [...(st.cfg.fixas || []), ...(st.cfg.entradas || [])].filter(f => f.cat === k).length;
  const outras = (tipo === 'd' ? C.DESPESAS : C.RECEITAS).filter(x => x !== k), nome = cat(k)[1], usa = n || nf;
  openPanel(`<h2>Excluir ${nome}?</h2><p class="sub" style="font-size:calc(15*var(--u));margin-top:8px">${usa ? `Ela tem ${[n && `${n} ${n === 1 ? 'lançamento' : 'lançamentos'}`, nf && `${nf} ${tipo === 'd' ? (nf === 1 ? 'conta fixa' : 'contas fixas') : nf === 1 ? 'entrada do mês' : 'entradas do mês'}`].filter(Boolean).join(' e ')}. Nada se perde: escolha para onde vão.` : 'Nenhum lançamento usa essa categoria.'}</p>
    ${usa ? `<label class="fld"><span>Mover para</span><select id="cPara" class="f">${opcoes(outras, tipo === 'd' ? 'outros' : 'extra', x => cat(x).join(' '))}</select></label>` : ''}
    <div class="acts"><button class="btn d full" data-act="pok" style="background:var(--wt)">Excluir categoria</button><button class="btn" data-act="close">Cancelar</button></div>`, () => {
    const para = $('#cPara')?.value; closePanel();
    mudarCfg(c => {
      c.cats = { ...c.cats };
      if (C.ePadrao(k)) c.cats[k] = { off: true }; else delete c.cats[k];
      if (c.orc?.cats) delete c.orc.cats[k];
      for (const l of ['fixas', 'entradas']) if (c[l]) c[l] = c[l].map(f => f.cat === k ? { ...f, cat: para } : f);
    }, `${nome} excluída${n ? ` · ${n} ${n === 1 ? 'lançamento foi' : 'lançamentos foram'} para ${cat(para)[1]}` : ''}`, usa ? st.tx.filter(x => x.cat === k || x.orig === k).map(x => (x.cat === k ? { ...x, cat: para } : { ...x, orig: para })) : []);
  });
}

// ---------- backup ----------
// No celular, abre a folha de compartilhar; no computador, baixa. false: a pessoa desistiu.
async function entregar(nome, txt, type, title) {
  const file = new File([txt], nome, { type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(file), a = document.createElement('a');
  a.href = url; a.download = nome; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}
async function exportar() {
  if (FALTA) await reler().catch(console.error);
  if (!await entregar(`saldo-backup-${HOJE}.json`, JSON.stringify(R.gerarBackup(st, HOJE)), 'application/json', 'Backup do Saldo')) return;
  st.cfg.ultimoBackup = HOJE;
  if (await aplicar({ cfg: true })) { render(); toast('Backup feito. Guarde o arquivo no iCloud Drive ou no computador.'); }
}
async function exportarPlanilha() {
  if (!st.tx.length) { toast('Ainda não há lançamentos para exportar'); return; }
  if (await entregar(`saldo-${HOJE}.csv`, planilha(st, HOJE, k => C.cat(k)[1]), 'text/csv', 'Lançamentos do Saldo')) toast(`Planilha pronta · ${st.tx.length} ${st.tx.length === 1 ? 'lançamento' : 'lançamentos'}`);
}

// ---------- cópias automáticas ----------
let COPIAS = [];
const MOTIVO = { versao: c => `Antes da versão ${c.versao}`, restaurar: () => 'Antes de restaurar', apagar: () => 'Antes de apagar tudo' };
const lerCopias = async () => { try { COPIAS = await CP.listar(); } catch (e) { console.error(e); COPIAS = []; } };
async function guardarCopia(motivo) {
  try { const g = await DB.ler(), id = await CP.guardar(g.cfg ? g : st, motivo, VERSAO); await lerCopias(); return id; } // o que está gravado, com o que a outra janela pôs
  catch (e) { console.error(e); return null; }
}
const quandoCopia = c => { const d = new Date(c.quando), dia = R.ymd(d), h = `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`; return `${dia === HOJE ? 'hoje' : dia === ontem() ? 'ontem' : diaMes(dia)}, ${h}`; };
// Põe outros dados no lugar dos de agora. Não toca no que está aqui se a gravação falhar.
async function trocarTudo(novo) {
  try { await DB.substituir(novo); } catch (e) { console.error(e); toast('Não deu para restaurar. Nada foi mudado.'); return false; }
  st = novo; CAIXA.espera = []; CAIXA.erro = false; L = novoL(); REL = mesAtual(); closePanel(); DB.pedirPersistencia(); OB = { passo: 0 };
  location.hash = 'inicio'; await juntarPix(false); onRoute(true);
  return true;
}
async function voltarCopia(id, guarda = false) {
  const c = await CP.pegar(id).catch(() => null); if (!c) { toast('Não encontrei essa cópia'); await lerCopias(); return; }
  let atras = null; if (guarda && st.cfg && (atras = await guardarCopia('restaurar')) === null) { toast('Não consegui guardar uma cópia do que está aqui. Nada foi mudado.'); return; }
  if (await trocarTudo({ cfg: c.cfg, tx: c.tx })) toast(`Seus dados voltaram · ${c.tx.length} ${c.tx.length === 1 ? 'lançamento' : 'lançamentos'}`, atras && (() => voltarCopia(atras)), 'Desfazer', 10000);
}
function painelCopias() {
  openPanel(`<h2>Cópias automáticas</h2><p class="sub">O Saldo guarda uma cópia antes de atualizar, restaurar ou apagar. Toque em uma para voltar a ela.</p>
    ${COPIAS.length ? `<div class="list" style="margin-top:12px">${COPIAS.map(c => `<button class="mrow" data-act="copiaver" data-id="${c.id}">${ic('save')}<span class="grow"><span class="t1">${MOTIVO[c.motivo](c)}</span><span class="sub">${cap(quandoCopia(c))} · ${c.n} ${c.n === 1 ? 'lançamento' : 'lançamentos'}</span></span>${ic('chev', 'i s')}</button>`).join('')}</div>` : '<p class="fr">Ainda não há nenhuma. A primeira aparece na próxima atualização.</p>'}
    <p class="note">Ficam as 5 mais novas, só neste aparelho. Se você perder o iPhone ou remover o app, elas somem: para isso, faça o backup no iCloud Drive.</p><div class="acts"><button class="btn" data-act="close">Fechar</button></div>`);
}
function painelCopia(id) {
  const c = COPIAS.find(x => x.id === id); if (!c) return;
  openPanel(`<h2>Voltar para esta cópia?</h2><p class="sub" style="font-size:calc(15*var(--u));margin-top:8px">Ela é de ${quandoCopia(c)} e tem ${c.n} ${c.n === 1 ? 'lançamento' : 'lançamentos'}. O que está aqui agora (${st.tx.length}) sai do lugar, mas fica guardado em outra cópia.</p>${panelBtns('Voltar para esta cópia')}`, () => voltarCopia(id, true));
}
async function importarArquivo(file) {
  let obj;
  try { obj = JSON.parse(await file.text()); } catch { toast('Esse arquivo não é um backup do Saldo.'); return; }
  const r = R.lerBackup(obj), en = r.ok && r.st.cfg.entradas;
  if (r.ok && r.st.cfg.conf !== undefined && !CF.valida(r.st.cfg.conf)) delete r.st.cfg.conf; // só o registro das conferências: refaz-se
  if (en !== undefined && en !== false && !(Array.isArray(en) && en.every(E.valida))) Object.assign(r, { ok: false, erro: 'O backup tem uma entrada do mês com defeito. Nada foi importado.' });
  if (!r.ok) { toast(r.erro); return; }
  // Quem escolhe a planilha escolhe quem lança compras aqui. Se não é a que já está ligada, o app pergunta.
  const cx = CX.ligacao(r.st.cfg.caixa), nova = !!cx && cx.url !== st.cfg?.caixa?.url;
  if (cx) r.st.cfg.caixa = cx; else delete r.st.cfg.caixa;
  const lem = G.lembreteDe(r.st.cfg.lembrete); if (lem) r.st.cfg.lembrete = lem; else delete r.st.cfg.lembrete;
  const restaurar = async () => {
    const semCaixa = nova && !$('#rsCx')?.checked;
    if (semCaixa) CX.desligar(r.st.cfg);
    let id = null;
    if (st.cfg && (id = await guardarCopia('restaurar')) === null) { closePanel(); toast('Não consegui guardar uma cópia do que está aqui, então nada foi mudado.'); return; }
    if (await trocarTudo(r.st)) toast(`Backup restaurado · ${r.st.tx.length} lançamentos${semCaixa ? '<br>O Apple Pay ficou desligado.' : ''}`, id && (() => voltarCopia(id)), 'Desfazer', 10000);
  };
  if (!st.cfg && !nova) return restaurar();
  const quando = R.ehData(String(obj.exportado).slice(0, 10)) ? ` feito em ${dayLabel(obj.exportado.slice(0, 10)).replace(/ · .*/, '').toLowerCase()}` : '';
  openPanel(`<h2>Restaurar backup?</h2><p class="sub" style="font-size:calc(15*var(--u));margin-top:8px">O backup${quando} tem ${r.st.tx.length} lançamentos.${st.cfg ? ` Ele vai substituir tudo o que está neste aparelho agora (${st.tx.length} lançamentos). O que sair fica em Cópias automáticas, para você poder voltar.` : ''}</p>${nova ? '<label class="ck"><input type="checkbox" id="rsCx"><span>Ligar o Apple Pay com a planilha deste backup. Marque só se o backup é seu</span></label>' : ''}${panelBtns('Restaurar backup', 'p')}`, restaurar);
}
function painelApagar() {
  openPanel(`<h2>Apagar todos os dados?</h2><p class="sub" style="font-size:calc(15*var(--u));margin-top:8px">Saem os ${st.tx.length} lançamentos, as contas e o cartão. Uma cópia fica neste aparelho por 7 dias, caso você mude de ideia.</p>
    <label class="ck"><input type="checkbox" id="apCop">Apagar as cópias também. Aí não dá para desfazer</label>
    <div class="acts"><button class="btn d full" data-act="pok" style="background:var(--wt)">Apagar tudo</button><button class="btn s full" data-act="exportar">Fazer backup antes</button><button class="btn" data-act="close">Cancelar</button></div>`, async () => {
    const semCopia = $('#apCop').checked, id = semCopia ? null : await guardarCopia('apagar');
    if (!semCopia && id === null) { toast('Não consegui guardar a cópia. Nada foi apagado.'); return; }
    try { await DB.substituir(null); } catch (e) { console.error(e); toast('Não deu para apagar. Tente de novo.'); return; }
    let sobrou = false; try { await CP.apagar(COPIAS.filter(c => c.id !== id).map(c => c.id)); } catch (e) { console.error(e); sobrou = semCopia; }
    await lerCopias(); closePanel(); st = { cfg: null, tx: [] }; CAIXA.espera = []; CAIXA.erro = false; OB = { passo: 0 }; Object.assign(ui, { rel: "dia", por: "cat", rank: false, prox: false, todos: false });
    render(); scrollTo(0, 0); toast(sobrou ? 'Dados apagados, mas uma cópia continua neste aparelho' : 'Tudo apagado', id && (() => voltarCopia(id)), 'Desfazer', 10000);
  });
}

// ---------- extrato do banco ----------
// O PDF é lido aqui mesmo, no aparelho. Nada sai do celular.
let tentaPDF = '';
async function lerPDF(file) {
  const leitor = new URL('../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href; let pdfjs;
  try { pdfjs = await import('../vendor/pdfjs/pdf.min.mjs' + tentaPDF); if (!(await fetch(leitor)).ok) throw new Error('leitor'); }
  catch (e) { tentaPDF = '?t=' + Date.now(); throw Object.assign(new Error('Sem o leitor de PDF', { cause: e }), { name: 'SemLeitor' }); } // o navegador não repete um import que falhou
  pdfjs.GlobalWorkerOptions.workerSrc = leitor;
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false });
  const doc = await task.promise;
  const paginas = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    paginas.push(tc.items.filter(i => 'str' in i).map(i => ({ x: i.transform[4], y: i.transform[5], s: i.str })));
  }
  task.destroy();
  return paginas;
}
let IMP = null; // { leitura, plano }
const dataCurta = d => `${+d.slice(8)} ${MES[+d.slice(5, 7) - 1]}`;
function impRow(it, marcado, attr) {
  const x = it.dados, [amt, cls] = valorTx(x);
  return `<label class="xrow"><input type="checkbox" ${attr} ${marcado ? 'checked' : ''}><span class="em" aria-hidden="true">${cat(x.cat)[0]}</span><span class="grow"><span class="t1">${esc(x.desc)}</span><span class="sub">${dataCurta(it.l.d)} · ${cat(x.cat)[1]}</span></span><span class="val ${cls}">${amt}</span></label>`;
}
function iguaisRow(it) {
  const m = it.match, v = Math.abs(it.l.v);
  return `<label class="xrow"><input type="checkbox" data-x="f" data-k="${esc(it.key)}" checked><span class="grow"><span class="t1">${esc(m.desc)}</span><span class="sub">No banco: ${esc(EX.limparNome(it.l.desc))} · ${dataCurta(it.l.d)}</span></span><span class="val mu">${brl(v)}</span></label>`;
}
async function importarExtrato(file) {
  toast('Lendo o extrato…', null, '', 0);
  let paginas;
  try { paginas = await lerPDF(file); }
  catch (e) {
    console.error(e);
    toast(e?.name === 'SemLeitor' ? 'Falta baixar o leitor de PDF. Conecte à internet e tente de novo. É só na primeira vez.' : e?.name === 'PasswordException' ? 'Esse PDF tem senha. Baixe o extrato de novo sem senha.' : 'Não consegui ler esse arquivo. Ele precisa ser o PDF do extrato.');
    return;
  }
  const leitura = EX.linhasItau(paginas);
  if (!leitura.ok) { toast(leitura.erro); return; }
  hideToast();
  const conf = EX.conferir(leitura.linhas, leitura.saldos);
  const plano = EX.planejar(st, leitura);
  IMP = { leitura, plano, conf };
  const g = k => plano.itens.filter(i => i.grupo === k);
  const novos = g('novo'), ant = g('anterior'), lanc = g('lancado'), imp = g('importado');
  const ds = leitura.linhas.map(l => l.d).sort();
  const lista = (titulo, itens, corpo, aberto) => itens.length ? `<details class="xgrp"${aberto ? ' open' : ''}><summary><span class="grow">${titulo}</span><span class="mu">${itens.length}</span>${ic('down', 'i s')}</summary>${corpo}</details>` : '';
  openPanel(`<h2>Importar extrato</h2><p class="sub">Itaú · conta corrente · ${dataCurta(ds[0])} a ${dataCurta(ds.at(-1))} · ${leitura.linhas.length} lançamentos</p>
    ${conf.ok ? `<div class="tint">${ic('check', 'i s')} Li tudo: os saldos de cada dia batem com os do banco.</div>`
      : `<div class="tint w">${ic('alert', 'i s')} Os saldos de ${conf.erros.length} ${conf.erros.length === 1 ? 'dia não batem' : 'dias não batem'} com o banco. Confira a lista antes de importar.</div>`}
    ${lista('Novos', novos, `<div class="xtools"><button class="lnk" data-act="xall" data-on="1">Marcar todos</button><button class="lnk" data-act="xall" data-on="0">Desmarcar</button></div>` + novos.map(it => impRow(it, true, `data-x="n" data-k="${esc(it.key)}"`)).join(''), true)}
    ${ant.length ? `<label class="sw"><input type="checkbox" id="xAnt" class="vh" checked><span class="grow"><span class="t1">Trazer ${ant.length} de antes de ${dataCurta(plano.inicio)}</span><span class="sub">De antes de você começar no Saldo. Entram nos relatórios, mas não mudam o saldo, que já conta com eles.</span></span><span class="tg" aria-hidden="true"></span></label>` : ''}
    ${lista('Antes de você começar', ant, ant.map(it => impRow(it, true, 'disabled')).join(''))}
    ${lista('Você já lançou', lanc, `<p class="note" style="margin:4px 0 0">Mesmo valor e data parecida. Fica o seu lançamento. Desmarque se for outro gasto.</p>` + lanc.map(iguaisRow).join(''))}
    ${imp.length ? `<p class="note">${imp.length} ${imp.length === 1 ? 'já veio' : 'já vieram'} de uma importação anterior.</p>` : ''}
    <div class="acts"><button class="btn p full" data-act="pok" id="xOk">Importar</button><button class="btn" data-act="close">Cancelar</button></div>`, executarImport);
  contarImport();
}
function escolhaImport() {
  const sel = k => new Set($$(`#panel [data-x="${k}"]`).filter(c => c.checked === (k === 'n')).map(c => c.dataset.k));
  return { novos: sel('n'), forcar: sel('f'), anteriores: !!$('#xAnt')?.checked };
}
function contarImport() {
  if (!IMP || !$('#xOk')) return;
  const e = escolhaImport(), n = e.novos.size + e.forcar.size + (e.anteriores ? IMP.plano.itens.filter(i => i.grupo === 'anterior').length : 0);
  const sw = $('#xAnt')?.closest('.sw'); if (sw) sw.setAttribute('aria-checked', e.anteriores);
  const b = $('#xOk'); b.textContent = n ? `Importar ${n} ${n === 1 ? 'lançamento' : 'lançamentos'}` : 'Nada novo. Conferir o saldo';
}
function marcarTodos(b) { for (const c of $$('#panel [data-x="n"]')) c.checked = b.dataset.on === '1'; contarImport(); }
async function executarImport() {
  const { leitura, plano } = IMP, prev = saldo();
  const r = EX.executar(st, plano, escolhaImport());
  closePanel();
  IMP = null;
  let desfazer = null;
  if (r.put.length) {
    if (!await aplicar({ put: r.put })) return;
    afterChange(prev);
    desfazer = async () => { const p = saldo(); if (await aplicar({ del: r.novos, put: r.originais })) { afterChange(p); toast('Importação desfeita'); } };
  }
  const c = EX.conciliar(st, leitura);
  const n = r.novos.length;
  const msg = n ? `${n} ${n === 1 ? 'lançamento importado' : 'lançamentos importados'}` : r.put.length ? 'Lançamentos conferidos com o banco' : 'Nada novo no extrato';
  if (c && c.dif) setTimeout(() => painelConciliar(c, msg, desfazer), 350);
  else toast(`${msg}${c ? ' · o saldo bate com o banco' : leitura.saldos.length && !r.put.length ? ' · extrato de antes do início' : ''}`, desfazer, 'Desfazer', 8000);
  return;
}
function painelConciliar(c, msg, desfazer) {
  openPanel(`<h2>${msg}</h2><p class="sub" style="font-size:calc(15*var(--u));margin-top:8px">${c.agora ? `Quando o extrato foi emitido (${dataCurta(c.d)}), o banco mostrava` : `No fim de ${dataCurta(c.d)}, o banco mostra`} ${brl(c.banco)} na conta. O Saldo diz ${brl(c.saldo)}, ${brl(Math.abs(c.dif))} ${c.dif > 0 ? 'a menos' : 'a mais'}.</p>
    <p class="note" style="margin:8px 4px 0">${c.agora ? 'Pode ser uma compra recente que o banco já descontou mas ainda não pôs no extrato, um gasto lançado com outro valor ou o saldo inicial. ' : 'Costuma ser um gasto que você lançou com outro valor, ou o saldo inicial. '}O ajuste corrige a diferença sem contar como gasto nem receita.</p>
    <div class="acts"><button class="btn p full" data-act="pok">Ajustar para ${brl(c.banco)}</button><button class="btn s full" data-act="close">Deixar como está</button>${desfazer ? '<button class="btn" data-act="xdes">Desfazer a importação</button>' : ''}</div>`, async () => {
    const prev = saldo(), x = R.montarTx(st, { d: c.d, t: 'a', v: c.dif, ac: 'corrente', cat: 'ajuste', desc: 'Ajuste com o extrato' });
    closePanel();
    if (await aplicar({ put: [x] })) { afterChange(prev, x.id); toast(`Saldo ajustado em ${c.dif > 0 ? '+' : '−'} ${brl(Math.abs(c.dif))}`, () => leave(x.id, async () => { const p = saldo(); if (await aplicar({ del: [x.id] })) { afterChange(p); toast('Ajuste desfeito'); } })); }
  });
  XDES = desfazer;
}
let XDES = null;

// ---------- compras da Carteira ----------
// O atalho do iPhone põe cada compra na planilha do Google do dono do app.
// O Saldo busca ao abrir e ao voltar para a tela, e lança sozinho.
const CAIXA = { espera: [], erro: false, em: 0, ocupado: false };
const CXNOME = { corrente: 'Débito', cartao: 'Crédito', vale: 'Vale' };
const contasCartao = () => ['corrente', temCartao() && 'cartao', st.cfg.vale && 'vale'].filter(Boolean);
async function lerCaixa(url) {
  if (!CX.ENDERECO.test(url)) throw new Error('Endereço que não é da planilha');
  const r = await fetch(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(20000) });
  const o = await r.json();
  if (o?.app !== 'saldo-caixa' || !Array.isArray(o.compras)) throw new Error('Resposta inesperada da planilha');
  return o.compras;
}
const umaPorVez = f => (navigator.locks ? navigator.locks.request('saldo-caixa', f) : f());
async function buscarCompras(pedido) {
  if (!st?.cfg?.caixa || CAIXA.ocupado || (!pedido && Date.now() - CAIXA.em < 15000)) return;
  CAIXA.ocupado = true; CAIXA.em = Date.now();
  const url = st.cfg.caixa.url, antes = CAIXA.erro;
  try {
    const compras = await lerCaixa(url);
    CAIXA.erro = false;
    await umaPorVez(async () => { // a outra janela pode ter lançado as mesmas compras
      if (!await sincroniza()) { CAIXA.depois = true; return; }
      if (st.cfg?.caixa?.url === url) await lancarCompras(compras, pedido); // pode ter mudado enquanto buscava
    });
  } catch (e) {
    console.warn('Carteira', e);
    CAIXA.erro = true;
    if (pedido) toast('Não consegui buscar as compras. Confira a internet e o endereço da planilha.');
  } finally {
    CAIXA.ocupado = false;
    if (antes !== CAIXA.erro && route === 'mais') render();
  }
}
async function lancarCompras(compras, pedido) {
  const p = CX.planejar(st, compras), prev = saldo(), cx = st.cfg.caixa;
  const mudouEspera = JSON.stringify(p.espera) !== JSON.stringify(CAIXA.espera);
  CAIXA.espera = p.espera;
  if (JSON.stringify([p.vistos, p.faltam]) !== JSON.stringify([cx.vistos, cx.semValor])) {
    cx.vistos = p.vistos; cx.semValor = p.faltam;
    if (!await aplicar({ put: [...p.novos, ...p.casados], cfg: true })) return;
  }
  const n = p.novos.length, x = p.novos[0], sv = p.semValor;
  const falta = sv.length && route !== 'inicio' ? `${sv.length === 1 ? `Uma compra veio sem valor (${esc(CX.nomeLoja(sv[0].loja))})` : `${sv.length} compras vieram sem valor`}. ${sv.length === 1 ? 'Ela está' : 'Elas estão'} em Início, esperando você.` : '';
  if (n || mudouEspera) afterChange(prev, n === 1 ? x.id : null);
  else if (sv.length && route === 'inicio') render();
  if (n) {
    toast((n === 1 ? `${esc(x.desc)} · ${brl(x.v)} lançado em ${cat(x.cat)[1]}` : `${n} compras da Carteira lançadas`) + avisoLimite(p.novos) + (falta ? '<br>' + falta : ''),
      async () => { const q = saldo(); if (await aplicar({ del: p.novos.map(y => y.id) })) { afterChange(q); toast('Compras removidas'); } }, 'Desfazer', 8000);
  } else if (falta) toast(falta, null, '', 9000);
  else if (pedido && !sv.length) toast(p.espera.length ? 'Falta dizer de onde sai o cartão. Veja em Início.' : 'Nenhuma compra nova');
}
// Compra sem valor: abre a folha com tudo o que já se sabe, ou some se você disser.
function porValor(id) {
  const c = CX.semValorAbertas(st).find(x => x.id === id); if (!c) return render();
  const r = CX.rascunho(st, c);
  openSheet('new');
  Object.assign(S, { falta: c, desc: r.desc, cat: r.cat, ac: r.ac || S.ac, date: r.d === HOJE ? 'hoje' : r.d === ontem() ? 'ontem' : r.d, touched: !!r.cat });
  REP = []; $('#sDesc').value = S.desc; renderSheet(); mostraEscolhidos();
}
function voltaFalta(c) { const cx = st.cfg.caixa; if (cx && !(cx.semValor || []).some(x => x.id === c.id)) cx.semValor = [...(cx.semValor || []), c]; }
async function dispensar(id) {
  const cx = st.cfg.caixa, c = cx?.semValor?.find(x => x.id === id); if (!c) return render();
  cx.semValor = cx.semValor.filter(x => x.id !== id);
  if (!await aplicar({ cfg: true })) return;
  render();
  toast(`Compra dispensada · ${esc(CX.nomeLoja(c.loja))}`, async () => { voltaFalta(c); if (await aplicar({ cfg: true })) render(); });
}
async function definirCartao(k, ac) {
  st.cfg.caixa.cartoes = { ...st.cfg.caixa.cartoes, [k]: ac };
  if (!await aplicar({ cfg: true })) return;
  if (CAIXA.espera.some(e => e.k === k)) buscarCompras(true);
}
function painelCaixa() {
  const cx = st.cfg.caixa;
  if (!cx) {
    openPanel(`<h2>Lançar sozinho pelo Apple Pay</h2><p class="sub">Você paga por aproximação e a compra aparece aqui quando abrir o Saldo.</p>
      <div class="tint">As compras passam por uma planilha no seu Google Drive: data, valor, loja e cartão. O resto continua só neste aparelho.</div>
      <label class="fld"><span>Endereço da planilha (termina em /exec)</span><input id="cxUrl" class="f" type="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="https://script.google.com/macros/s/…/exec"></label>
      <p class="err" id="cxErr" role="alert" style="color:var(--wa);font-size:calc(14*var(--u));margin:8px 4px 0"></p>
      <p class="note">O endereço é secreto e também vai no arquivo de backup. Não mostre para ninguém.</p>${route === 'guia' ? '' : '<button class="btn s full" style="margin-top:16px" data-act="guia">Ver o passo a passo</button>'}${panelBtns('Conectar')}`, async () => {
      const url = $('#cxUrl').value.trim(), err = m => { const e = $('#cxErr'); if (e) e.textContent = m; };
      if (!CX.ENDERECO.test(url)) return err('O endereço começa com https://script.google.com/macros/s/ e termina em /exec.');
      err('Conectando…');
      try { await lerCaixa(url); } catch (e) { console.warn(e); return err('Não consegui ler a planilha. Confira se a implantação está com acesso para qualquer pessoa.'); }
      CX.ligar(st.cfg, url);
      closePanel();
      if (await aplicar({ cfg: true })) { render(); toast('Planilha conectada'); buscarCompras(true); }
    });
    return;
  }
  const cs = Object.entries(cx.cartoes || {});
  openPanel(`<h2>Lançar sozinho pelo Apple Pay</h2><p class="sub">${CAIXA.erro ? 'A última busca falhou. Confira a internet.' : 'Ligado. O Saldo busca as compras toda vez que você abre o app.'}</p>
    ${cs.map(([k, a]) => `<label class="fld"><span>${esc(cap(k))}</span><select class="f" data-cxk="${esc(k)}">${contasCartao().map(c => `<option value="${c}"${c === a ? ' selected' : ''}>${CXNOME[c]}</option>`).join('')}</select></label>`).join('') || '<p class="note">Na primeira compra de cada cartão, o Saldo pergunta se é débito ou crédito.</p>'}
    <div class="acts"><button class="btn p full" data-act="cxbuscar">Buscar agora</button><button class="btn s full" data-act="guia">Ver o passo a passo</button><button class="btn" data-act="close">Fechar</button><button class="btn" data-act="cxsair">Desconectar</button></div>`);
}
async function desligarCaixa() {
  CX.desligar(st.cfg); CAIXA.espera = []; CAIXA.erro = false;
  closePanel();
  if (await aplicar({ cfg: true })) { render(); toast('Planilha desconectada. Seus lançamentos continuam aqui.'); }
}

// ---------- eventos ----------
function setSegPill(seg, i) { const p = seg.querySelector('.pill'); if (p) { p.style.opacity = ''; p.style.transform = `translateX(${i * 100}%)`; } for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.i == i); }
let tTroca;
function trocaRel(anima = true, lado = 0) { // lado: de onde o conteúdo novo chega
  const c = $('#relC'), muda = () => { c.innerHTML = relAtual(); animateBars(); ligarRitmo(); };
  if (!anima) return muda();
  const a = $('.cena .band')?.getBoundingClientRect(); paisagem(muda);
  const n = $('.cena .band'), b = n?.getBoundingClientRect(); if (a && b) desliza(n, a.left - b.left, a.top - b.top, 420);
  c.style.setProperty('--lado', lado * 22 + 'px'); c.classList.remove('troca'); void c.offsetWidth; c.classList.add('troca'); clearTimeout(tTroca); tTroca = setTimeout(() => c.classList.remove('troca'), 500);
}
function recorte(nome, d, xs) { L = novoL({ m: d ? R.mesFin(d, st.cfg) : REL, rec: { nome, ids: new Set(xs.map(x => x.id)) } }); go('lancamentos'); }
const novoL = (o = {}) => ({ m: mesAtual(), q: '', cat: null, ac: null, comp: null, rec: null, ...o });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  switch (a) {
    case 'open': if (st?.cfg) openSheet('new'); break;
    case 'close': closeSheet(); closePanel(); break;
    case 'pagar': pagarFatura(b.dataset.k); break;
    case 'drill': closePanel(); L = novoL({ m: b.dataset.m || mesAtual(), cat: b.dataset.cat || null, ac: b.dataset.comp ? null : b.dataset.ac || null, comp: b.dataset.comp || null }); go('lancamentos'); break;
    case 'clearL': L = novoL(); break;
    case 'lm': { L.m = R.somaMeses(L.m, +b.dataset.d); L.comp = null; L.rec = null; $('#mnav').innerHTML = mnavHTML(L.m, 'lm'); refreshList(1); break; }
    case 'rm': REL = R.somaMeses(REL, +b.dataset.d); ui.rank = false; trocaRel(true, +b.dataset.d); $(`#rnav [data-d="${b.dataset.d}"]`)?.focus({ preventScroll: true }); break;
    case 'relm': { if (b.dataset.m === REL) break; const lado = b.dataset.m > REL ? 1 : -1; REL = b.dataset.m; ui.rank = false; trocaRel(true, lado); $(`[data-act=relm][data-m="${REL}"]`)?.focus({ preventScroll: true }); break; }
    case 'relmodo': if (ui.rel !== b.dataset.m) { const i = k => RELS.findIndex(x => x[0] === k), lado = i(b.dataset.m) > i(ui.rel) ? 1 : -1; ui.rel = b.dataset.m; ui.sem = 0; setSegPill($('#relSeg'), b.dataset.i); ui.dia = null; trocaRel(true, lado); } break;
    case 'relsem': ui.rel = 'sem'; ui.sem = 0; break;
    case 'semp': ui.sem = Math.min(0, ui.sem + +b.dataset.p); trocaRel(true, +b.dataset.p); $(`#snav [data-p="${b.dataset.p}"]`)?.focus({ preventScroll: true }); break;
    case 'recsem': { const w = A.semana(st, R.somaDias(HOJE, ui.sem * 7)), d = b.dataset.d, fora = new Set(w.raras.map(x => x.id)); recorte(d ? `${dayLabel(d)}, sem fixas` : `${diaMes(w.de)} a ${diaMes(w.fim)}, ${fora.size ? 'só a rotina' : 'sem fixas'}`, d || w.fim, d ? A.gastosDia(st, d, d) : A.gastosDia(st, w.de, w.fim).filter(x => !fora.has(x.id))); break; }
    case 'lugar': painelLugar(b.dataset.k); break;
    case 'reclugar': { const fim = R.somaDias(HOJE, ui.sem * 7), l = A.lugares(st, fim).find(x => x.k === b.dataset.k); closePanel(); if (l) recorte(`${l.nome} em 4 semanas`, fim, l.xs); break; }
    case 'agendar': openSheet('new'); S.date = R.somaDias(HOJE, 3); renderSheet(); break;
    case 'relpor': ui.por = b.dataset.p; ui.rank = false; trocaRel(false); $(`[data-act=relpor][data-p="${ui.por}"]`)?.focus({ preventScroll: true }); break;
    case 'rankmais': ui.rank = !ui.rank; trocaRel(false); break;
    case 'ceu': outroMomento(); break;
    case 'ritpasso': irDia(RT.i + +b.dataset.p); break;
    case 'rithoje': irDia(RT.hoje); break;
    case 'ritdia': { const d = b.dataset.d; recorte(`${dayLabel(d)}, sem fixas${RT.r.base?.fora.length ? ' (' + lista(RT.contas.map(k => K[k][0].toLowerCase())) + ')' : ''}`, d, A.gastosDia(st, d, d, RT.contas)); break; }
    case 'proxmais': ui.prox = true; trocaRel(false); break;
    case 'todos': ui.todos = true; render(); break;
    case 'agendados': ui.agenda = true; render(); break;
    case 'orcm': ui.orcM = b.dataset.m; break;
    case 'orcnav': ui.orcM = R.somaMeses(ui.orcM && ui.orcM > mesAtual() ? ui.orcM : mesAtual(), +b.dataset.d); render(); fadeIn($('#view')); $(`#onav [data-d="${b.dataset.d}"]`)?.focus({ preventScroll: true }); break;
    case 'reldia': ui.rel = 'dia'; break;
    case 'verprox': ui.rel = 'dia'; setTimeout(() => { const s = $('#prev') || $('.desce')?.closest('.sect'); if (s) scrollTo({ top: s.getBoundingClientRect().top + scrollY - 16, behavior: RM.matches ? 'auto' : 'smooth' }); }, 420); break;
    case 'recdia': { const d = b.dataset.d; recorte(`${dayLabel(d)}, sem fixas`, d, A.gastosDia(st, d, d)); break; }
    case 'recerro': { const e = A.erros(st, HOJE).find(x => x.m === b.dataset.m); if (e) recorte(`${+e.de.slice(8) === +e.ate.slice(8) ? '' : `${+e.de.slice(8)} a `}${diaMes(e.ate)}, previsto ${brl0(e.previsto)}`, e.ate, e.xs); break; }
    case 'frids': { const t = b.dataset.t, s = new Set(FR.frente(st, REL, HOJE).ids[t]); recorte(`${{ parc: 'Parcelas', cartao: 'Já comprado', agenda: 'Agendado' }[t]} em ${mesNome(REL)}`, null, st.tx.filter(x => s.has(x.id))); break; }
    case 'frfixas': if (b.dataset.ir) { closePanel(); go('fixas'); } else painelFrenteFixas(); break;
    case 'hist': painelHist(b.dataset.c, b.dataset.m); break;
    case 'maislin': { const n = $('#res').querySelectorAll('.row').length; L.lim = (L.lim || 200) + 400; $('#res').innerHTML = resHTML(); $('#res').querySelectorAll('.row')[n]?.focus({ preventScroll: true }); break; }
    case 'histm': $('#hist').innerHTML = histHTML(b.dataset.c, b.dataset.m, b.dataset.ate); $(`#hist [data-act=histm][data-m="${b.dataset.m}"]`)?.focus({ preventScroll: true }); break;
    case 'reccat': { const m = mesAtual(), bs = A.base(st, HOJE), c = b.dataset.c; recorte(`${C.cat(c)[1]} em ${mesNome(m)}${bs?.fora.length ? ' (' + lista(bs.contas.map(k => K[k][0].toLowerCase())) + ')' : ''}`, HOJE, A.gastosDia(st, R.periodo(m, st.cfg).de, HOJE, bs?.contas).filter(x => x.cat === c)); break; }
    case 'recloja': recorte(`${b.dataset.n} em ${mesNome(REL)}`, null, st.tx.filter(x => x.t === 'd' && R.mesDoGasto(x, st.cfg) === REL && norm(x.desc) === b.dataset.l)); break;
    case 'semgasto': { const ds = b.dataset.d.split(','); closePanel(); mudarCfg(c => marcarDias(c, ds, 'semGasto'), ds.length > 1 ? `Certo, ${ds.length} dias sem gastos` : 'Certo, dia sem gastos'); break; }
    case 'semreg': { const ds = b.dataset.d.split(','); closePanel(); mudarCfg(c => marcarDias(c, ds, 'semReg'), 'Certo. O app não vai comparar esses dias'); break; }
    case 'vazios': painelVazios(b.dataset.ds.split(',')); break;
    case 'vazio1': alternaVazio(b.dataset.d); break;
    case 'acerto': painelAcerto(b.dataset.ds.split(',')); break;
    case 'copias': painelCopias(); break;
    case 'copiaver': painelCopia(+b.dataset.id); break;
    case 'copiavolta': voltarCopia(+b.dataset.id); break;
    case 'planilha': exportarPlanilha(); break;
    case 'lancarem': closePanel(); openSheet('new'); S.date = b.dataset.d === ontem() ? 'ontem' : b.dataset.d; renderSheet(); break;
    case 'fac': L.ac = L.ac === b.dataset.ac ? null : b.dataset.ac; refreshList(1); break;
    case 'rmf': { const f = b.dataset.f; if (f === 'comp') { L.comp = null; } else L[f] = null; refreshList(1); break; }
    case 'clearAll': L = novoL({ m: L.m }); render(); fadeIn($('#res')); break;
    case 'edit': { const x = st.tx.find(x => x.id === b.dataset.id); if (!x) break; if (x.t === 'a') painelAjusteTx(x); else if (x.par) painelParcela(x); else openSheet('edit', x); break; }
    case 'tipo': { if (S.rep) { S.desc = $('#sDesc').value = ''; if (S.auto) { S.cents = ''; S.auto = false; } } S.t = b.dataset.t; S.cat = null; S.comp = S.est = S.orig = S.rep = null; S.touched = false; if (!contasDo(S.t).includes(S.ac) || S.t === 'r') S.ac = 'corrente'; setSegPill($('#sSeg'), b.dataset.i); sheetErr(''); renderSheet(); break; }
    case 'cat': {
      S.cat = b.dataset.c; S.touched = true; S.comp = null; sheetErr('');
      if (S.cat === 'recarga') S.ac = 'vale';
      if (ehEst() && S.cat !== 'reembolso') S.ac = 'corrente'; // salário não cai no cartão
      if (S.cat === 'fatura' && !+S.cents) { const f = R.faturas(st)[R.faturaParaPagar(st, dataDe())] || 0; if (f > 0) S.cents = String(f); }
      renderSheet(); break;
    }
    case 'acc': if (S.t !== 't') { S.ac = b.dataset.a; if (ehEst()) { S.cat = 'reembolso'; sheetErr(''); } renderSheet(); } break;
    case 'estde': {
      const m = st.tx.find(x => x.id === b.dataset.id), tira = S.est === b.dataset.id; if (!m) break;
      S.est = tira ? null : m.id; S.orig = tira ? null : m.cat; sheetErr('');
      if (!tira) { S.desc = $('#sDesc').value = 'Estorno · ' + m.desc; if (!+S.cents) S.cents = String(m.v - (R.estornado(st)[m.id] || 0)); }
      renderSheet(); break;
    }
    case 'date': S.date = S.date === 'hoje' ? 'ontem' : 'hoje'; renderSheet(); break;
    case 'key': { const k = b.dataset.k; if (S.auto) { S.cents = ''; S.auto = false; } if (k === 'del') S.cents = S.cents.slice(0, -1); else if (S.cents.length < 9) S.cents = (S.cents === '0' ? '' : S.cents) + k; if (S.cents.replace(/0/g, '') === '') S.cents = S.cents.length ? '0' : ''; sheetErr(''); renderSheet(); break; }
    case 'sug': { const m = st.tx.find(x => x.id === b.dataset.id); if (m) { S.desc = m.desc; S.cat = m.cat; if (contasDo('d').includes(m.ac)) S.ac = m.ac; S.touched = true; $('#sDesc').value = m.desc; sheetErr(''); renderSheet(); } break; }
    case 'rep': { // tocar de novo no escolhido desfaz; valor já digitado fica como está
      const r = REP.find(r => r.x.id === b.dataset.id); if (!r) break;
      const tira = S.rep === r.x.id, m = r.x;
      if (!S.rep) S.acAntes = S.ac;
      if (S.auto || !+S.cents) { S.cents = !tira && r.v ? String(r.v) : ''; S.auto = !tira && !!r.v; }
      S.rep = tira ? null : m.id; S.desc = $('#sDesc').value = tira ? '' : m.desc; S.cat = tira ? null : m.cat; S.touched = !tira;
      S.ac = !tira && contasDo('d').includes(m.ac) ? m.ac : S.acAntes; S.n = 1; S.pg = 0;
      sheetErr(''); renderSheet(); mostraEscolhidos(); break;
    }
    case 'save': save(); break;
    case 'del': del(); break;
    case 'undo': if (undoFn) { const f = undoFn; undoFn = null; hideToast(); f(); } break;
    case 'conferir': abrirConferir(b.dataset.k); break;
    case 'cfalvo': if (b.dataset.k !== CFR.alvo) { CFR = { alvo: b.dataset.k, banco: null, d: HOJE }; render(); fadeIn($('#view')); } break;
    case 'cfok': conferirAgora(); break;
    case 'cfmarca': marcarConferido(); break;
    case 'cfajusta': ajustarConferido(); break;
    case 'cfmover': mudarFatura(b.dataset.id, b.dataset.k); break;
    case 'cfpx': ui.cfpx = true; render(); break;
    case 'cflista': recorte(CFR.alvo === 'corrente' ? 'Corrente, para conferir' : `Fatura de ${mesNome(CFR.alvo)}, para conferir`, HOJE, CF.periodo(st, CFR.alvo, HOJE).xs); break;
    case 'cflanca': { const { falta } = CF.comparar(st, CFR.alvo, CFR.banco, HOJE); openSheet('new'); Object.assign(S, { t: falta > 0 ? 'd' : 'r', ac: CFR.alvo === 'corrente' ? 'corrente' : 'cartao', cents: String(Math.abs(falta)) }); if (CFR.alvo !== 'corrente') { const f = R.fechamentoDe(CFR.alvo, st.cfg.cartao); if (f <= HOJE) S.date = R.somaDias(f, -1); } renderSeg(); renderSheet(); mostraEscolhidos(); break; }
    case 'conta': painelConta(b.dataset.k); break;
    case 'addconta': painelAddConta(b.dataset.k); break;
    case 'pok': panelSave?.(); break;
    case 'exportar': closePanel(); exportar(); break;
    case 'importar': $('#fImp').value = ''; $('#fImp').click(); break;
    case 'extrato': closePanel(); $('#fExt').value = ''; $('#fExt').click(); break;
    case 'caixa': painelCaixa(); break;
    case 'guia': closePanel(); go('guia'); break;
    case 'gcopia': guiaCopia(b.dataset.k); break;
    case 'gios': case 'glin': if (a === 'gios') ui.ios27 = b.dataset.v === '0'; else ui.en = b.dataset.v === '1'; render(); $(`[data-act=${a}][data-v="${b.dataset.v}"]`)?.focus({ preventScroll: true }); break;
    case 'lemmuda': ui.lemMuda = true; render(); scrollTo(0, 0); break;
    case 'lemvolta': ui.lemMuda = false; ui.lemH = null; render(); scrollTo(0, 0); break;
    case 'lemok': { const h = $('#lemH').value; if (!G.ehHora(h)) { toast('Escolha a hora do lembrete'); break; } marcarLembrete({ h }, `Lembrete marcado para as ${h}`); break; }
    case 'lemsai': marcarLembrete(null, 'Desligado aqui. No Atalhos, apague a automação para o aviso parar.'); break;
    case 'cxcartao': definirCartao(b.dataset.k, b.dataset.a); break;
    case 'cxvalor': porValor(b.dataset.id); break;
    case 'cxdispensa': dispensar(b.dataset.id); break;
    case 'cxbuscar': closePanel(); buscarCompras(true); break;
    case 'cxsair': desligarCaixa(); break;
    case 'xall': marcarTodos(b); break;
    case 'xdes': closePanel(); XDES?.(); XDES = null; break;
    case 'teto': painelTeto(); break;
    case 'semteto': closePanel(); mudarCfg(c => { orc(c).teto = null; }, 'Teto retirado'); break;
    case 'limite': painelLimite(b.dataset.c); break;
    case 'semlim': tirarLimite(b.dataset.c); break;
    case 'fixaed': painelFixa(fixaDe(b.dataset.id)); break;
    case 'fixamudou': painelMudou(fixaDe(b.dataset.id)); break;
    case 'fixapreco': responderPreco(fixaDe(b.dataset.id), b.dataset.r); break;
    case 'fixaver': { const x = st.tx.find(x => x.id === b.dataset.id); closePanel(); if (x) openSheet('edit', x); break; }
    case 'fixadel': excluirFixa(b.dataset.id); break;
    case 'fixa': { const f = fixaDe(b.dataset.id); if (f) { b.disabled = true; lancarFixa(f, b.dataset.m); } break; }
    case 'fixam': { const f = fixaDe(b.dataset.id); if (f) painelFixaMes(f, b.dataset.m); break; }
    case 'fixapula': { const f = fixaDe(b.dataset.id); if (f) pularFixa(f, b.dataset.m); break; }
    case 'fixaliga': { const f = fixaDe(b.dataset.id); if (f) ligarFixa(f, b.dataset.m, b.dataset.x); break; }
    case 'ented': painelEntrada(entDe(b.dataset.id)); break;
    case 'entdel': { const e = entDe(b.dataset.id); closePanel(); if (e) mudarCfg(c => { c.entradas = c.entradas.filter(x => x.id !== e.id); }, `${esc(e.nome)} não é mais esperado. O que já entrou continua.`); break; }
    case 'entra': { const e = entDe(b.dataset.id); if (e) { b.disabled = true; receber(e, b.dataset.m); } break; }
    case 'entm': { const e = entDe(b.dataset.id); if (e) painelEntradaMes(e, b.dataset.m); break; }
    case 'entpula': { const e = entDe(b.dataset.id), m = b.dataset.m; closePanel(); if (e) mudarCfg(c => { c.entradas = c.entradas.map(x => x.id === e.id ? { ...x, pulos: [...(x.pulos || []), m] } : x); }, `Certo, ${esc(e.nome)} não vem em ${mesNome(m)}`); break; }
    case 'entliga': { const e = entDe(b.dataset.id), m = b.dataset.m, x = st.tx.find(y => y.id === b.dataset.x); closePanel(); if (e && x) mudarCfg(() => {}, `${esc(e.nome)} de ${mesNome(m)} confirmado`, [{ ...x, ent: e.id, entm: m }]); break; }
    case 'parcdel': { const x = st.tx.find(y => y.id === b.dataset.id); if (x) excluirParcelas(x, !!b.dataset.daqui); break; }
    case 'parcmais': ui.parc = true; render(); break;
    case 'parcnova': openSheet('new'); S.ac = 'cartao'; S.n = 2; renderSheet(); break;
    case 'sugfixa': painelFixa(null, M.sugerirFixas(st, HOJE)[+b.dataset.i]); break;
    case 'sugnao': { const x = M.sugerirFixas(st, HOJE)[+b.dataset.i]; if (x) mudarCfg(c => { c.fixasNao = [...(c.fixasNao || []), norm(x.nome)]; }, `${esc(x.nome)} não aparece mais aqui`); break; }
    case 'cated': painelCategoria(b.dataset.c, b.dataset.t); break;
    case 'catdel': painelExcluirCat(b.dataset.c); break;
    case 'emo': $('#cEmo').value = b.dataset.e; break;
    case 'instalar': painelInstalar(); break;
    case 'apagar': painelApagar(); break;
    case 'ob': if (b.dataset.p === '3' && faltaDia()) break; obLer(); OB.passo = +b.dataset.p; render(); scrollTo(0, 0); fadeIn($('#view')); break;
    case 'obCartao': case 'obRes': case 'obVale': {
      obLer(); const k = { obCartao: 'cartao', obRes: 'reserva', obVale: 'vale' }[a]; OB[k] = !OB[k]; render();
      const f = OB[k] && (k === 'cartao' ? $('#obCard') : $(k === 'reserva' ? '#oRes' : '#oVal')?.closest('.fld')); if (f) fadeIn(f);
      break;
    }
    case 'obFim': obConcluir(); break;
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'fImp' && t.files[0]) importarArquivo(t.files[0]);
  if (t.matches('[data-cxk]')) definirCartao(t.dataset.cxk, t.value);
  if (t.id === 'cfNeg') limpaConferir();
  if (t.id === 'mesDia') { const v = +t.value; mudarCfg(c => { c.mesDia = v; L.m = REL = R.mesFin(HOJE, c); }, `O mês agora começa no dia ${v}`); }
  if (t.id === 'fExt' && t.files[0]) importarExtrato(t.files[0]);
  if (t.closest?.('#panel') && t.matches('[data-x], #xAnt')) contarImport();
  if (t.id === 'sPar') { S.n = +t.value; if (S.pg >= S.n) S.pg = 0; sheetErr(''); renderSheet(); }
  if (t.id === 'sPg') { S.pg = +t.value; renderSheet(); }
  if (t.id === 'eQuando' || t.id === 'eDia') proximaEntrada();
  if (t.id === 'sDate' && t.value) { S.date = t.value === HOJE ? 'hoje' : t.value === ontem() ? 'ontem' : t.value; S.comp = null; renderSheet(); }
  if ((t.id === 'cFecha' || t.id === 'cVence') && $('#obCard')) { // recalcula as faturas mostradas
    const keep = { fecha: +$('#cFecha').value, vence: +$('#cVence').value, limite: centsDe('cLim'), ab: centsDe('cAb'), ant: $('#cAnt') ? centsDe('cAnt') : 0 };
    $('#obCard').innerHTML = campoCartao(keep);
  }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.matches('[data-money]')) { const dg = t.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 11); t.value = dg ? brl(+dg) : t.matches('[data-zero]') && /0/.test(t.value) && !(e.inputType || '').startsWith('delete') ? brl(0) : ''; if (t.id === 'cfVal') limpaConferir(); return; }
  if (t.id === 'lemH' && G.ehHora(t.value)) { ui.lemH = t.value; $('#lemPassos').innerHTML = passosLem(); }
  if (t.id === 'q') { L.q = t.value; L.lim = 0; $('#res').innerHTML = resHTML(); $('#lchips').innerHTML = chipsHTML(); }
  if (t.id === 'sDesc') {
    S.desc = t.value; const antes = S.cat;
    if (S.rep) { S.rep = null; S.touched = false; if (S.auto) { S.cents = ''; S.auto = false; } } // mudou o nome: já não é repetição
    if (!S.touched && S.t === 'd') { const s = sugerir(S.desc, ordenados()); if (s) { S.cat = s.cat; if (s.ac && contasDo('d').includes(s.ac)) S.ac = s.ac; } }
    if (!S.touched && S.t === 'r' && !ehEst() && (S.cat === null || S.cat === 'pix')) S.cat = C.ePix(S.desc) ? 'pix' : null;
    renderSheet();
    if (S.cat && S.cat !== antes) { // a categoria escolhida sozinha precisa aparecer
      const c = $('#sCats'), el = c.querySelector('[aria-pressed=true]');
      if (el) { const a = el.getBoundingClientRect(), b = c.getBoundingClientRect(); c.scrollLeft += a.left - b.left - (b.width - a.width) / 2; }
    }
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'cfVal') { conferirAgora(); return; }
  if (e.key === 'Escape') { closeSheet(); closePanel(); return; }
  if (!$('#sheet').classList.contains('on')) return;
  if (e.target.id === 'sDesc') { if (e.key === 'Enter') e.target.blur(); return; }
  if (e.target.id === 'sDate' || e.target.tagName === 'SELECT') return;
  if (/^[0-9]$/.test(e.key) || e.key === 'Backspace') { const k = e.key === 'Backspace' ? 'del' : e.key; $(`#keys [data-k="${k}"]`).click(); e.preventDefault(); }
  if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { save(); e.preventDefault(); }
});
for (const [g, sh, close] of [['#grab', '#sheet', closeSheet]]) {
  const gr = $(g), el = $(sh); let y0 = null, dy = 0;
  gr.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; el.classList.add('drag'); gr.setPointerCapture(e.pointerId); });
  gr.addEventListener('pointermove', e => { if (y0 == null) return; dy = e.clientY - y0; el.style.transform = `translateY(${dy > 0 ? dy : dy / 4}px)`; });
  const end = () => { if (y0 == null) return; y0 = null; el.classList.remove('drag'); el.style.transform = ''; if (dy > 110) close(); };
  gr.addEventListener('pointerup', end); gr.addEventListener('pointercancel', end);
}
addEventListener('hashchange', () => onRoute());
// Se o app ficou aberto de um dia para o outro, "hoje" muda. A folha aberta guarda o dia que mostrava.
function viraDia() {
  const h = R.hoje(); if (h === HOJE) return false;
  const aberta = $('#sheet').classList.contains('on'), d = aberta && dataDe();
  HOJE = h; ui.dia = null; ui.ceu = null; if (st?.cfg) render();
  if (aberta) { S.date = d === HOJE ? 'hoje' : d === ontem() ? 'ontem' : d; renderSheet(); }
  return true;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || !st) return;
  ui.ceu = null;
  if (!viraDia()) andaSol();
  sincroniza().then(() => buscarCompras());
});
addEventListener('online', () => buscarCompras());
setInterval(() => { if (st && !viraDia()) andaSol(); if (document.visibilityState === 'visible') sincroniza(); }, 60000);
document.addEventListener('touchstart', () => {}, { passive: true }); // no iPhone, é o que faz o botão responder na hora do toque

// ---------- atualização (service worker) ----------
function registrarSW() {
  // Em "localhost" fica desligado para o desenvolvimento ver as mudanças na hora.
  if (!('serviceWorker' in navigator) || location.protocol === 'file:' || location.hostname === 'localhost') return;
  let tinha = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const avisar = w => toast('Tem uma versão nova do Saldo.', () => w.postMessage('atualizar'), 'Atualizar', 0);
    if (reg.waiting && navigator.serviceWorker.controller) avisar(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) avisar(w); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(e => console.warn('Service worker', e));
  // Na primeira visita o modo offline só termina de instalar: recarregar apagaria o que já foi digitado.
  let recarregou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!tinha) { tinha = true; return; } if (recarregou) return; recarregou = true; location.reload(); });
}

// ---------- início ----------
// Uma vez só: o que já tinha Pix no nome vai para a categoria Pix, que nasceu na v4.9.
async function juntarPix(avisar) {
  if (!st.cfg || st.cfg.pixOk) return;
  C.usarCategorias(st.cfg.cats);
  const antes = structuredClone(st.cfg), { put, cfg, n } = C.juntarPix(st, x => A.ehFixa(st, x)), velhos = put.map(x => st.tx.find(y => y.id === x.id));
  cfg.pixOk = true;
  try { await DB.gravar({ put, cfg }); } catch (e) { console.error(e); return; } // tenta de novo na próxima vez
  const depois = structuredClone(cfg);
  st.cfg = cfg; for (const x of put) st.tx[st.tx.findIndex(y => y.id === x.id)] = x;
  C.usarCategorias(cfg.cats);
  if (avisar && n) setTimeout(() => toast(`${n} ${n === 1 ? 'lançamento com Pix no nome foi' : 'lançamentos com Pix no nome foram'} para a categoria ${cat('pix').join(' ')}`, async () => {
    desfazCfg(antes, depois, ['cats', 'orc', 'fixas', 'entradas']);
    if (await aplicar({ put: velhos.filter(x => st.tx.some(y => y.id === x.id)), cfg: true })) { render(); toast('Desfeito. A categoria Pix continua disponível.'); }
  }, 'Desfazer', 10000), 1200);
}

async function iniciar() {
  try { st = await DB.carregar(); } catch (e) {
    console.error(e);
    $('#view').innerHTML = `<div class="empty"><h2>Não deu para abrir seus dados</h2><p>O navegador bloqueou o armazenamento. Se estiver em uma janela privada, abra o Saldo numa janela normal.</p></div>`;
    return;
  }
  await lerCopias(); // a cópia vem antes de qualquer mudança que a versão nova faça nos dados
  if (st.cfg && st.tx.length && !COPIAS.some(c => c.motivo === 'versao' && c.versao === VERSAO)) await guardarCopia('versao');
  const errados = st.cfg ? EX.ajustesErrados(st) : [];
  if (errados.length) { // conserta o ajuste errado que a v4.2 criava com extrato antigo
    const ids = errados.map(x => x.id), soma = errados.reduce((a, x) => a + x.v, 0);
    try { await DB.gravar({ del: ids }); st.tx = st.tx.filter(x => !ids.includes(x.id)); setTimeout(() => toast(`Corrigi um ajuste errado da importação (${soma > 0 ? '+' : '−'} ${brl(Math.abs(soma))}). Seu saldo voltou a seguir o extrato.`, null, '', 9000), 1200); } catch (e) { console.error(e); }
  }
  if (st.cfg && !st.cfg.reembolsoOk) { // uma vez só: estornos importados antes da v4.2.1 viram Reembolso
    const up = EX.estornosAntigos(st);
    st.cfg.reembolsoOk = true;
    try {
      await DB.gravar({ put: up, cfg: st.cfg });
      for (const x of up) st.tx[st.tx.findIndex(y => y.id === x.id)] = x;
      if (up.length) setTimeout(() => toast(`${up.length} ${up.length === 1 ? 'estorno passou' : 'estornos passaram'} para a categoria Reembolso`, null, '', 6000), 1200);
    } catch (e) { console.error(e); }
  }
  await juntarPix(true);
  if (st.cfg) { L.m = mesAtual(); REL = A.fechamento(st, R.somaMeses(L.m, -1)).saiu ? R.somaMeses(L.m, -1) : L.m; }
  onRoute(true);
  if (st.cfg) DB.pedirPersistencia();
  registrarSW();
  DB.ouvir(() => sincroniza());
  buscarCompras();
}
iniciar();
