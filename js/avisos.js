// Avisos do banco (Pix e compras). O atalho do iPhone manda o texto da
// notificação para a mesma planilha do Apple Pay, com valor "aviso".
// Aqui o texto vira um lançamento. Funções puras, sem tela.
//
// Regra: só entra sozinho o que não deixa dúvida. O resto a pessoa decide,
// vendo o texto do aviso. Errar em silêncio é pior do que perguntar.
import { norm } from './categorias.js';
import { limparNome } from './extrato.js';

export const ehAviso = c => norm(c?.valor || '') === 'aviso';

const DINHEIRO = /R(?:\$|S(?=\s?\d))\s*(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?!\d)/gi;
// O número depois destas palavras é outro: limite, saldo que sobrou, total da fatura.
const OUTRO = /(limite|saldo|(?<!comprovante[^.;,!]{0,20})dispon[ií]vel|fatura|total)[^.;,!]{0,28}$/i;
export function valores(txt) {
  const out = [];
  for (const m of txt.matchAll(DINHEIRO)) {
    const s = m[1], dec = s.match(/^(.*),(\d{1,2})$/) || (!/\.\d{3}(\D|$)/.test(s) && s.match(/^(.*)\.(\d{1,2})$/));
    const v = dec ? +dec[1].replace(/\D/g, '') * 100 + +dec[2].padEnd(2, '0') : +s.replace(/\D/g, '') * 100;
    if (Number.isSafeInteger(v) && v > 0 && !OUTRO.test(txt.slice(0, m.index))) out.push(v);
  }
  return [...new Set(out)];
}

// Onde o nome acaba: valor, data, hora, meio de pagamento ou fim da frase.
const FIM = /\s*(?:[,;:!|\n(]|\.(?=\s|$)|\s[-–—]\s|\s(?:R[$S]\s?\d|(?:no|de|com|pelo|valor|por)\s+(?:valor|R[$S]|cart[aã]o|pix|cr[eé]dito|d[eé]bito|app|aplicativo|final|dia)|valor\b|(?:em|dia|no dia|às|as|a partir)\s*\d|via\b|foi\b|realizad|efetuad|aprovad|autorizad|conclu[ií]d|com sucesso|cpf\b|cnpj\b|chave\b|ag[eê]ncia\b|ag\.|banco\b|hoje\b|amanh[aã](?=[\s.,]|$)|agora\b)|$)/i;
const NADA = /^(voc[eê]|an[aá]lise|sua?|seu|o|a|os|as|um|uma|conta|chave|cart[aã]o|cr[eé]dito|d[eé]bito|valor|dia|app|aplicativo|final|pix|ita[uú]|itaucard|r[$s]|\d.*)$/i;
function nomeDepois(txt, re) {
  for (const m of txt.matchAll(re)) {
    let n = txt.slice(m.index + m[0].length);
    n = n.slice(0, n.search(FIM)).replace(/^(?:o recebedor|a loja|o estabelecimento|estabelecimento|loja)\s*:?\s+/i, '').replace(/^[oa]\s+(?=\S)/i, '').trim();
    if (n.length > 1 && n.length <= 60 && !NADA.test(n.split(' ')[0])) return limparNome(n);
  }
  return '';
}

const PARA = /\b(?:para:?|pra|a favor de|destinat[aá]rio:?|recebedor:?)\s+/gi, EM = /(?:^|\s)(?:em|no|na|estabelecimento:?|loja:?|local:?|[-–—])\s+/gi;
const quemMandou = txt => { const m = txt.match(/(?:^|[.!:]\s*)([^.!:]{2,50}?)\s+(?:te\s+)?(?:enviou|fez|mandou|transferiu)\b/i); return m && !NADA.test(m[1].split(' ')[0]) ? limparNome(m[1]) : ''; };
const tem = (t, ...rs) => rs.some(r => r.test(t));
// Devolve:
//   { ok: true, t, v, ac, pix, nome, cat? }  pode lançar (ac null: falta saber a conta)
//   { ok: false, v, por }                    é sobre dinheiro, mas a pessoa decide
//   null                                     não é um pagamento (oferta, código, recusada)
export function lerAviso(texto) {
  const txt = String(texto || '').replace(/[\u00a0\u202f]/g, ' ').replace(/[\u200e\u200f\u2060]/g, '').replace(/[ \t]+/g, ' ').replace(/\b([A-Z])\. (?=[A-Z])/g, '$1 ').trim(), t = norm(txt);
  if (!t) return null;
  const pix = /\bpix\b/.test(t), compra = /\b(compra|debito|credito|transacao)\b/.test(t), ted = /\bted\b|transferencia/.test(t);
  // "Pix enviado… nunca informe sua senha" é um pagamento com um lembrete no fim: não pode sumir calado.
  const claro = tem(t, /\bpix (enviado|realizado|efetuado|recebido|pago)|\bvoce (enviou|recebeu|fez|pagou)\b|\bcompra (aprovada|realizada|autorizada)/);
  const segredo = tem(t, /\b(codigo|token|senha|nao compartilhe)\b/);
  if (segredo && !(claro && valores(txt).length)) return null;
  if (tem(t, /recusad|negad|nao (foi )?(autorizad|aprovad|realizad|efetuad|concluid)|falhou|nao conseguimos|saldo insuficiente/)) return null;
  const vs = valores(txt), v = vs[0] || null;
  if (!v) return tem(t, /pix (enviado|realizado|efetuado|recebido)|voce (enviou|recebeu|fez) um pix|compra (aprovada|realizada|autorizada)/) ? { ok: false, v: null, por: /(US\$|USD|EUR|€)/i.test(txt) ? 'O valor está em outra moeda' : 'O aviso não traz o valor' } : null;
  // Na dúvida, o nome e o dia só adiantam o preenchimento: quem confirma é a pessoa.
  const duvida = (por, mais) => { const n = pix || ted ? nomeDepois(txt, PARA) : nomeDepois(txt, EM); return { ok: false, v, por, nome: n && (pix || ted) ? `${pix ? 'Pix' : 'Transferência'} para ${n}` : n, pix, ...mais }; };
  if (!pix && !compra && !ted) return null;
  // Ofertas e pedidos falam de dinheiro que ainda não andou.
  if (segredo) return duvida('O aviso traz um pagamento e outro assunto');
  if (tem(t, /\b(aproveite|ganhe|concorra|ate r\$|simule|oferta|contrate|emprestimo|cashback|sorteio|desconto|aumente|que tal|pode pagar|antecipe)\b/)) return claro ? duvida('O aviso traz um pagamento e outro assunto') : null;
  if (vs.length > 1) return duvida('O aviso traz mais de um valor');
  if (tem(t, /agendad|agendamento|programad/)) { const m = txt.match(/\b(\d{1,2})\/(\d{1,2})\b/); return duvida('Parece agendado, e não pago', m ? { dia: `${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` } : {}); }
  if (tem(t, /solicit|pediu|pedido de pix|cobranca|lembrete|vence\b|vencimento|aguardando|pendente|em analise/)) return duvida('Parece um pedido, e não um pagamento');
  if (tem(t, /cancelad|estorn/)) return duvida('Parece um cancelamento ou estorno');
  if (tem(t, /\b\d{1,2} ?x\b|parcela/)) return duvida('Parece uma compra parcelada');
  const devolve = /devolv|devoluc/.test(t), mim = tem(t, /\b(para|pra) voce\b|\bte (enviou|mandou|fez|transferiu)\b/), feito = /realizad|efetuad|concluid|aprovad|\bfeito\b|\bpago\b/.test(t) && /\bpara (?!voce|sua conta)/.test(t), sai = !mim && (feito || tem(t, /enviad|enviou|\bvoce (fez|pagou|transferiu|realizou)|pix (feito|realizado|efetuado|pago)|(pagamento|transferencia)( com| via| por| de)?( pix)? (feit|realizad|efetuad|aprovad|enviad|concluid)|pagou com pix|transferiu/)), entra = mim || tem(t, /\breceb(eu|ido|ida|emos|imento)\b|creditad|caiu na sua conta/);
  if (pix || ted) {
    const Q = pix ? 'Pix' : 'Transferência';
    if (devolve) return duvida('Parece uma devolução');
    if (sai === entra) return duvida('Não ficou claro se o dinheiro saiu ou entrou');
    if (pix && sai && /\bcredito\b/.test(t)) return duvida('Parece um Pix no cartão de crédito');
    const nome = sai ? nomeDepois(txt, PARA) : nomeDepois(txt, /(?:^|\s)(?:de:?|por|remetente:?|pagador:?)\s+/gi) || quemMandou(txt);
    return { ok: true, t: sai ? 'd' : 'r', v, ac: 'corrente', pix: true, cat: pix ? 'pix' : null, nome: nome ? `${Q} ${sai ? 'para' : 'de'} ${nome}` : `${Q} ${sai ? 'enviad' : 'recebid'}${pix ? 'o' : 'a'}` };
  }
  if (!tem(t, /aprovad|autorizad|realizad|efetuad|confirmad|voce (fez|gastou|pagou)|compra (de|no|na|em|com)/)) return duvida('Não ficou claro se a compra foi paga');
  const cr = /\bcredito\b/.test(t), de = /\bdebito\b/.test(t);
  const nome = nomeDepois(txt, EM) || nomeDepois(txt, /R[$S]\s?\d[\d.,]*\d\s+(?=[A-Z0-9]{2})/g);
  return { ok: true, t: 'd', v, ac: cr === de ? null : cr ? 'cartao' : 'corrente', pix: false, nome: nome || 'Compra no cartão', semNome: !nome };
}

// ---------- a mesma compra por dois caminhos ----------
// Apple Pay e aviso do banco contam a mesma compra. São um par quando o valor é
// igual e chegaram com até 10 minutos de diferença. Pix nunca faz par com Apple Pay.
// Olha a lista inteira da planilha, então o resultado não depende de quando o app abriu.
const JANELA = 10 * 60e3;
const hora = c => new Date(c.quando).getTime();
export function pares(compras, valorDe) {
  const ap = compras.filter(c => !ehAviso(c) && valorDe(c)), av = compras.filter(ehAviso).map(c => ({ c, l: lerAviso(c.loja) })).filter(x => x.l?.v && !x.l.pix && (x.l.ok || /mais de um|parcelada/.test(x.l.por)));
  const poss = [], par = new Map();
  for (const a of ap) for (const { c, l } of av) { const dt = Math.abs(hora(a) - hora(c)); if (l.v === valorDe(a) && dt <= JANELA) poss.push([dt, a.id, c.id]); }
  for (const [, a, b] of poss.sort((x, y) => x[0] - y[0])) if (!par.has(a) && !par.has(b)) { par.set(a, b); par.set(b, a); }
  return par;
}
// O mesmo aviso duas vezes em segundos: dois atalhos (Pix e Compra) pegaram a mesma notificação. Devolve os ids que sobram.
export function repetidos(compras) {
  const fora = new Set(), av = compras.filter(ehAviso).sort((a, b) => hora(a) - hora(b)), ult = new Map();
  for (const c of av) { const k = `${norm(bancoDe(c))}|${norm(c.loja || '')}`, u = ult.get(k); if (u && hora(c) - hora(u) <= 10e3) fora.add(c.id); else ult.set(k, c); }
  return fora;
}
export const bancoDe = c => String(c.cartao || '').trim().slice(0, 30) || 'banco';
