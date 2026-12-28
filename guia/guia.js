// Mostra e copia o código da planilha. Ele vem do próprio repositório, para nunca ficar diferente.
const cod = document.getElementById('codigo'), aviso = document.getElementById('copiado');
const codigo = fetch('../carteira/caixa-de-entrada.gs', { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); });
codigo.then(t => { cod.textContent = t; }, () => { cod.textContent = 'Não consegui carregar o código. Confira a internet e recarregue a página.'; });
document.getElementById('copiar').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(await codigo); aviso.textContent = 'Copiado'; } catch (e) {
    console.warn(e);
    cod.closest('details').open = true;
    const s = getSelection(); s.removeAllRanges(); s.selectAllChildren(cod);
    aviso.textContent = 'Não deu para copiar sozinho. Copie o texto marcado abaixo.';
  }
});
