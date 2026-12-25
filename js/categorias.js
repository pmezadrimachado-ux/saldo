// Categorias padrão e sugestão de categoria pela descrição.

// [emoji, nome]
const BASE = {
  mercado: ['🛒', 'Mercado'],
  delivery: ['🛵', 'Delivery'],
  restaurante: ['🍽️', 'Restaurante'],
  transporte: ['🚗', 'Transporte'],
  casa: ['🏠', 'Casa'],
  saude: ['💊', 'Saúde'],
  lazer: ['🎬', 'Lazer'],
  compras: ['🛍️', 'Compras'],
  assinaturas: ['📺', 'Assinaturas'],
  pix: ['💠', 'Pix'],
  outros: ['📦', 'Outros'],
  salario: ['💼', 'Salário'],
  extra: ['✨', 'Extra'],
  reembolso: ['↩️', 'Reembolso'],
  recarga: ['🎫', 'Recarga do vale'],
  reserva: ['🐷', 'Para a reserva'],
  resgate: ['💰', 'Da reserva'],
  fatura: ['💳', 'Pagar fatura'],
  ajuste: ['⚖️', 'Ajuste de saldo'],
};
const BASE_D = ['mercado', 'delivery', 'restaurante', 'transporte', 'casa', 'saude', 'lazer', 'compras', 'assinaturas', 'pix', 'outros'];
const BASE_R = ['salario', 'extra', 'pix', 'reembolso', 'recarga'];

// O que você mudou fica em cfg.cats: { chave: { e: emoji, n: nome, t: 'd'|'r' } }.
// Uma categoria padrão que você excluiu fica como { off: true }.
export let CAT = BASE, DESPESAS = BASE_D, RECEITAS = BASE_R;
export function usarCategorias(suas = {}) {
  CAT = { ...BASE };
  for (const [k, c] of Object.entries(suas || {})) if (!c.off) CAT[k] = [c.e, c.n];
  const novas = t => Object.keys(suas || {}).filter(k => !BASE[k] && suas[k].t === t && !suas[k].off);
  const fim = BASE_D.filter(k => k !== 'outros' && !suas?.[k]?.off);
  DESPESAS = [...fim, ...novas('d'), 'outros'];
  RECEITAS = [...BASE_R, ...novas('r')];
}
export const ePadrao = k => !!BASE[k];
// O app usa estas sozinho (extrato, vale, sugestão), então não dá para excluir.
export const podeExcluir = k => k !== 'outros' && k !== 'pix' && !BASE_R.includes(k);
export const cat = k => (Object.hasOwn(CAT, k) ? CAT[k] : ['❔', k]);

export const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// "Pix" como palavra inteira, em qualquer lugar do nome. Vale para o que sai e para o que entra.
export const ePix = desc => /(^|[^a-z0-9])pix([^a-z0-9]|$)/.test(norm(desc));

// Leva para a categoria Pix o que já estava lançado, e junta nela uma categoria "Pix" criada à mão.
// Conta fixa, salário e reembolso ficam onde estão: o app usa a categoria deles em outras contas.
export function juntarPix(st, ehFixa) {
  const suas = Object.keys(st.cfg.cats || {}).filter(k => !BASE[k] && !st.cfg.cats[k].off && norm(st.cfg.cats[k].n) === 'pix'), sua = k => suas.includes(k);
  const foi = new Set(st.tx.filter(x => x.cat !== 'pix' && (sua(x.cat) || (ePix(x.desc) && (x.t === 'd' ? !ehFixa(x) : x.t === 'r' && x.cat === 'extra' && !x.ent)))).map(x => x.id));
  const put = st.tx.filter(x => foi.has(x.id) || foi.has(x.est) || sua(x.orig)).map(x => (foi.has(x.id) ? { ...x, cat: 'pix' } : { ...x, orig: 'pix' })), cfg = structuredClone(st.cfg);
  for (const k of suas) {
    delete cfg.cats[k];
    if (cfg.orc?.cats?.[k]) { cfg.orc.cats.pix = cfg.orc.cats[k]; delete cfg.orc.cats[k]; }
    for (const l of ['fixas', 'entradas']) if (cfg[l]) cfg[l] = cfg[l].map(f => (f.cat === k ? { ...f, cat: 'pix' } : f));
  }
  return { put, cfg, n: foi.size };
}

// Palavras que indicam a categoria. As mais longas são testadas primeiro,
// para "mercado livre" vencer "mercado".
const PALAVRAS = {
  delivery: ['ifood', 'rappi', 'ze delivery', 'uber eats', 'aiqfome', 'delivery'],
  transporte: ['uber', '99', 'cabify', 'posto', 'shell', 'ipiranga', 'petrobras', 'gasolina', 'combustivel', 'estacionamento', 'metro', 'onibus', 'pedagio', 'sem parar', 'veloe', 'taxi', 'brt'],
  mercado: ['mercado', 'supermercado', 'pao de acucar', 'carrefour', 'assai', 'atacadao', 'hortifruti', 'padaria', 'acougue', 'sacolao', 'feira', 'bompreco', 'emporio', 'adega', 'minuto pa', 'zaffari', 'oba', 'st marche', 'sams club'],
  restaurante: ['restaurante', 'lanchonete', 'burger', 'mcdonald', 'bk', 'outback', 'pizzaria', 'pizza', 'madero', 'coco bambu', 'spoleto', 'giraffas', 'sorveteria', 'doceria', 'confeitaria', 'cafe', 'starbucks', 'sushi', 'churrascaria', 'bar', 'boteco', 'subway', 'tim hortons', 'habibs', 'almoco', 'jantar'],
  saude: ['posto de saude', 'drogasil', 'droga raia', 'raia', 'drogaria', 'farmacia', 'pague menos', 'panvel', 'medico', 'consulta', 'exame', 'dentista', 'academia', 'smart fit', 'smartfit', 'hospital', 'laboratorio', 'plano de saude', 'unimed'],
  assinaturas: ['netflix', 'spotify', 'prime video', 'amazon prime', 'disney', 'hbo', 'max', 'youtube', 'icloud', 'apple', 'google one', 'deezer', 'globoplay', 'chatgpt', 'claude', 'assinatura'],
  lazer: ['cinema', 'cinemark', 'kinoplex', 'show', 'ingresso', 'ingresse', 'game center', 'sympla', 'steam', 'playstation', 'xbox', 'teatro', 'parque', 'viagem', 'hotel', 'airbnb', 'booking'],
  casa: ['aluguel', 'condominio', 'luz', 'enel', 'cemig', 'copel', 'light', 'agua', 'sabesp', 'internet', 'vivo', 'claro', 'tim', 'oi', 'gas', 'comgas', 'leroy', 'iptu', 'diarista'],
  compras: ['amazon', 'magalu', 'magazine luiza', 'mercado livre', 'shopee', 'shein', 'aliexpress', 'renner', 'zara', 'c&a', 'riachuelo', 'americanas', 'casas bahia', 'kabum', 'centauro', 'netshoes', 'loja', 'livraria', 'souvenir', 'banca', 'loccitane', 'presente'],
};
// Palavras curtas ("99", "tim", "bar") só valem inteiras; as longas valem
// também no começo de uma palavra ("mcdonald" acha "McDonald's").
const LISTA = Object.entries(PALAVRAS)
  .flatMap(([c, ps]) => ps.map(p => {
    const e = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return [p, c, new RegExp(`(^|[^a-z0-9])${e}${p.length <= 4 ? '([^a-z0-9]|$)' : ''}`)];
  }))
  .sort((a, b) => b[0].length - a[0].length);

// Sugere { cat, ac } para uma descrição. O histórico (lançamentos anteriores
// com a mesma descrição) vale mais que as palavras-chave.
export function sugerir(desc, historico = []) {
  const q = norm(desc);
  if (q.length < 2) return null;
  for (const x of historico) if (x.t === 'd' && norm(x.desc) === q) return { cat: x.cat, ac: x.ac, de: 'historico' };
  if (ePix(q)) return { cat: 'pix', de: 'palavra' }; // antes das lojas: "Pix para Padaria" é Pix
  const loja = q.replace('mercado pago', ' '); // é a maquininha, não diz o que foi comprado
  for (const [, c, re] of LISTA) if (re.test(loja) && DESPESAS.includes(c)) return { cat: c, de: 'palavra' };
  return null;
}
