// Popula o Saldo (RC18) com dados de exemplo realistas para diagnóstico visual.
// Uso: com o app já aberto uma vez (banco criado), rode este código no console
// da página (ou via browser_evaluate do Playwright) e recarregue.
// ATENÇÃO: apaga todos os dados do banco local "saldoDB" deste navegador.
(async () => {
  const now = new Date().toISOString();
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
  const weekKey = (dateValue) => {
    const date = new Date(`${dateValue}T00:00:00`);
    const t = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const start = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return `${t.getUTCFullYear()}-W${pad(Math.ceil((((t - start) / 86400000) + 1) / 7))}`;
  };
  let seq = 0;
  const id = (p) => `${p}_seed_${String(++seq).padStart(4, '0')}`;

  const account = (name, type, color, extra = {}) => ({
    id: id('acc'), name, type, color, icon: 'wallet', initialBalance: 0,
    creditLimit: null, closingDay: null, dueDay: null, isActive: true,
    archivedAt: null, createdAt: now, updatedAt: now, ...extra,
  });
  const nubank = account('Nubank', 'credit_card', '#8B5CF6', { creditLimit: 5000, closingDay: 5, dueDay: 12 });
  const itau = account('Itaú', 'checking_account', '#FF7A00', { initialBalance: 3200 });
  const inter = account('Inter', 'checking_account', '#FF8A00', { initialBalance: 850 });
  const dinheiro = account('Dinheiro', 'cash', '#A3FF12', { initialBalance: 120 });
  const vr = account('VR', 'benefit', '#5BC0FF');
  const accounts = [nubank, itau, inter, dinheiro, vr];

  const category = (name, type, color, sortOrder) => ({
    id: id('cat'), name, type, color, icon: 'circle', sortOrder, isSystem: false,
    isActive: true, archivedAt: null, createdAt: now, updatedAt: now,
  });
  const c = {
    alimentacao: category('Alimentação', 'expense', '#FFB86B', 10),
    mercado: category('Mercado', 'expense', '#A3FF12', 20),
    transporte: category('Transporte', 'expense', '#5BC0FF', 30),
    moradia: category('Moradia', 'expense', '#C8CED6', 40),
    saude: category('Saúde', 'expense', '#FF5C5C', 50),
    lazer: category('Lazer', 'expense', '#A78BFA', 60),
    assinaturas: category('Assinaturas', 'expense', '#FFD166', 70),
    salario: category('Salário', 'income', '#A3FF12', 10),
    freelance: category('Freelance', 'income', '#5BC0FF', 20),
  };
  const categories = Object.values(c);

  const transactions = [];
  const txn = (type, amount, description, acc, cat, date, extra = {}) => transactions.push({
    id: id('txn'), type, status: 'confirmed', origin: 'manual', amount, description,
    accountId: acc.id, categoryId: cat.id, date, monthKey: date.slice(0, 7), weekKey: weekKey(date),
    notes: '', installmentGroupId: null, installmentNumber: null, installmentTotal: null,
    recurrenceId: null, createdAt: now, updatedAt: now, deletedAt: null, ...extra,
  });

  // Set/2026 a Dez/2026 (dezembro só até o dia 17)
  [[2026, 9, 30], [2026, 10, 31], [2026, 11, 30], [2026, 12, 17]].forEach(([y, m, lastDay], mi) => {
    txn('income', 5200, 'Salário', itau, c.salario, ymd(y, m, 5));
    if (mi % 2 === 1) txn('income', 900 + mi * 150, 'Projeto freelance', inter, c.freelance, ymd(y, m, Math.min(20, lastDay)));
    if (lastDay >= 10) txn('expense', 1850, 'Aluguel', itau, c.moradia, ymd(y, m, 10));
    if (lastDay >= 15) txn('expense', 189.9, 'Conta de luz e internet', itau, c.moradia, ymd(y, m, 15));
    txn('expense', 55.9, 'Streaming', nubank, c.assinaturas, ymd(y, m, 8));
    txn('expense', 21.9, 'Música', nubank, c.assinaturas, ymd(y, m, 9));
    for (let d = 2; d <= lastDay; d += 3) {
      txn('expense', 28 + ((d * 7 + mi * 5) % 35), ['Almoço', 'Lanche', 'Café', 'Delivery'][d % 4], d % 2 ? vr : nubank, c.alimentacao, ymd(y, m, d));
    }
    for (let d = 4; d <= lastDay; d += 7) {
      txn('expense', 160 + ((d * 13 + mi * 17) % 220), 'Mercado da semana', nubank, c.mercado, ymd(y, m, d));
    }
    for (let d = 1; d <= lastDay; d += 4) {
      txn('expense', 12 + ((d * 3) % 25), d % 3 ? 'Uber' : 'Ônibus', d % 3 ? nubank : dinheiro, c.transporte, ymd(y, m, d));
    }
    if (lastDay >= 22) txn('expense', 130 + mi * 40, 'Cinema e bar', nubank, c.lazer, ymd(y, m, 22));
    if (mi === 2) txn('expense', 320, 'Consulta médica', inter, c.saude, ymd(y, m, 18));
  });

  // Parcelamento: notebook 10x no Nubank começando em 15/10/2026
  const group = {
    id: id('inst'), description: 'Notebook', totalAmount: 4599, installmentCount: 10,
    installmentAmount: 459.9, accountId: nubank.id, categoryId: c.lazer.id,
    startDate: '2026-10-15', startMonthKey: '2026-10', status: 'active',
    createdTransactionIds: [], createdAt: now, updatedAt: now, canceledAt: null,
  };
  for (let i = 0; i < 10; i += 1) {
    const d = new Date(2026, 9 + i, 15);
    const date = ymd(d.getFullYear(), d.getMonth() + 1, d.getDate());
    const before = transactions.length;
    txn('expense', i === 9 ? 459.9 : 459.9, `Notebook (${i + 1}/10)`, nubank, c.lazer, date, {
      origin: 'installment', installmentGroupId: group.id, installmentNumber: i + 1, installmentTotal: 10,
    });
    group.createdTransactionIds.push(transactions[before].id);
  }

  const budgets = [
    { id: id('bud'), type: 'monthly_total', monthKey: '2026-12', amount: 4500, categoryId: null, isActive: true, createdAt: now, updatedAt: now },
    { id: id('bud'), type: 'category_limit', monthKey: '2026-12', amount: 700, categoryId: c.alimentacao.id, isActive: true, createdAt: now, updatedAt: now },
    { id: id('bud'), type: 'category_limit', monthKey: '2026-12', amount: 800, categoryId: c.mercado.id, isActive: true, createdAt: now, updatedAt: now },
  ];
  const goals = [
    { id: id('goal'), name: 'Reserva de emergência', targetAmount: 15000, currentAmount: 6200, targetDate: '2027-12-31', color: '#A3FF12', icon: 'target', status: 'active', createdAt: now, updatedAt: now, archivedAt: null },
    { id: id('goal'), name: 'Viagem de férias', targetAmount: 6000, currentAmount: 1500, targetDate: '2027-07-01', color: '#5BC0FF', icon: 'target', status: 'active', createdAt: now, updatedAt: now, archivedAt: null },
  ];

  const data = {
    accounts, categories, transactions, installmentGroups: [group], budgets, goals, recurrences: [],
    settings: [{ id: 'app_settings', currency: 'BRL', locale: 'pt-BR', theme: 'dark', defaultAccountId: null, defaultCategoryId: null, onboardingCompleted: true, onboardingCompletedAt: now, createdAt: now, updatedAt: now }],
    preferences: [{ id: 'user_preferences', quickAddLastAccountId: nubank.id, quickAddLastCategoryId: c.alimentacao.id, selectedMonth: '2026-12', selectedPeriod: 'month', showArchivedItems: false, createdAt: now, updatedAt: now }],
    metadata: [{ id: 'app_metadata', appVersion: '3.0.0-rc.18', schemaVersion: 1, installedAt: now, lastOpenedAt: now, lastBackupAt: null, lastImportAt: null, createdAt: now, updatedAt: now }],
  };

  const db = await new Promise((res, rej) => { const q = indexedDB.open('saldoDB'); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  const stores = Object.keys(data).filter((s) => db.objectStoreNames.contains(s));
  await new Promise((res, rej) => {
    const t = db.transaction(stores, 'readwrite');
    stores.forEach((s) => { const st = t.objectStore(s); st.clear(); data[s].forEach((item) => st.put(item)); });
    t.oncomplete = res; t.onerror = () => rej(t.error);
  });
  db.close();
  const result = { stores, transacoes: transactions.length };
  window.__seedResult = result;
  return result;
})();
