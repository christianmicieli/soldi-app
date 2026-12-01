(() => {
  'use strict';

  const STORAGE_KEYS = {
    transactions: 'soldi_transactions_v1',
    categories: 'soldi_categories_v1',
    settings: 'soldi_settings_v1',
    budget: 'soldi_budget_v1'
  };

  const DEFAULT_CATEGORIES = [
    // Expense categories
    { id: 'exp_spesa', name: 'Spesa', icon: '🛒', color: '#10b981', type: 'expense' },
    { id: 'exp_casa', name: 'Casa & Bollette', icon: '🏠', color: '#3b82f6', type: 'expense' },
    { id: 'exp_cibo', name: 'Ristoranti & Bar', icon: '🍕', color: '#f59e0b', type: 'expense' },
    { id: 'exp_trasporti', name: 'Trasporti', icon: '🚗', color: '#6366f1', type: 'expense' },
    { id: 'exp_shopping', name: 'Shopping', icon: '🛍️', color: '#ec4899', type: 'expense' },
    { id: 'exp_salute', name: 'Salute', icon: '💊', color: '#ef4444', type: 'expense' },
    { id: 'exp_svago', name: 'Tempo libero', icon: '🎬', color: '#8b5cf6', type: 'expense' },
    { id: 'exp_abbonamenti', name: 'Abbonamenti', icon: '📱', color: '#06b6d4', type: 'expense' },
    { id: 'exp_risparmi', name: 'Risparmi', icon: '🏦', color: '#10b981', type: 'expense' },
    { id: 'exp_altro', name: 'Altro', icon: '📦', color: '#6b7280', type: 'expense' },
    // Income categories
    { id: 'inc_stipendio', name: 'Stipendio', icon: '💼', color: '#10b981', type: 'income' },
    { id: 'inc_extra', name: 'Extra / Freelance', icon: '💻', color: '#3b82f6', type: 'income' },
    { id: 'inc_regalo', name: 'Regalo / Rimborso', icon: '🎁', color: '#f59e0b', type: 'income' },
    { id: 'inc_investimenti', name: 'Investimenti', icon: '📈', color: '#8b5cf6', type: 'income' },
    { id: 'inc_altro', name: 'Altro', icon: '💰', color: '#6b7280', type: 'income' }
  ];

  const DEFAULT_BUDGET = {
    mode: 'fixed', // 'fixed' | 'income'
    monthlyAmountCents: 180000,
    buckets: [
      {
        id: 'b_spese',
        name: 'Spese',
        icon: '🏠',
        color: '#3b82f6',
        percent: 60,
        protected: false,
        categoryIds: ['exp_spesa', 'exp_casa', 'exp_trasporti', 'exp_salute', 'exp_abbonamenti', 'exp_altro']
      },
      {
        id: 'b_risparmi',
        name: 'Risparmi',
        icon: '🏦',
        color: '#10b981',
        percent: 30,
        protected: false,
        categoryIds: ['exp_risparmi']
      },
      {
        id: 'b_svago',
        name: 'Svago',
        icon: '🍕',
        color: '#f59e0b',
        percent: 10,
        protected: false,
        categoryIds: ['exp_cibo', 'exp_shopping', 'exp_svago']
      }
    ]
  };

  const EMOJI_PRESETS = [
    '🛒', '🏠', '🍕', '☕', '🚗', '⛽', '🛍️', '💊',
    '🎬', '📱', '🏋️', '✈️', '🎁', '📚', '🐾', '📦',
    '💼', '💻', '📈', '💰', '🧾', '🛠️', '🎵', '🏷️'
  ];

  const COLOR_PRESETS = [
    '#10b981', '#3b82f6', '#6366f1', '#8b5cf6',
    '#ec4899', '#ef4444', '#f59e0b', '#06b6d4', '#6b7280'
  ];

  const MONTH_NAMES = [
    'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
    'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
  ];

  const MONTH_SHORT = [
    'Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu',
    'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'
  ];

  const currencyFmt = new Intl.NumberFormat('it-IT', {
    style: 'currency',
    currency: 'EUR'
  });

  // ---- Date Helpers (Local Time, avoiding UTC shifts) ----
  function todayLocalISO() {
    const d = new Date();
    return toLocalISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }

  function toLocalISO(year, month1to12, day) {
    const m = String(month1to12).padStart(2, '0');
    const d = String(day).padStart(2, '0');
    return `${year}-${m}-${d}`;
  }

  function currentYearMonth() {
    const d = new Date();
    return { year: d.getFullYear(), month: d.getMonth() }; // month 0-11
  }

  function formatYearMonthKey(year, month0to11) {
    return `${year}-${String(month0to11 + 1).padStart(2, '0')}`;
  }

  function addMonths(year, month0to11, delta) {
    const d = new Date(year, month0to11 + delta, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  }

  function formatDayHeading(isoDate) {
    const today = todayLocalISO();
    if (isoDate === today) return 'Oggi';

    const d = new Date();
    d.setDate(d.getDate() - 1);
    const yesterday = toLocalISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
    if (isoDate === yesterday) return 'Ieri';

    const [y, m, day] = isoDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, day);
    return new Intl.DateTimeFormat('it-IT', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: y !== new Date().getFullYear() ? 'numeric' : undefined
    }).format(dateObj);
  }

  // ---- Currency & Parsing Helpers ----
  function formatCents(cents, { signed = false } = {}) {
    const abs = Math.abs(cents) / 100;
    const formatted = currencyFmt.format(abs);
    if (cents < 0) return `-${formatted}`;
    if (signed && cents > 0) return `+${formatted}`;
    return formatted;
  }

  function parseEuroToCents(raw, { allowNegative = false } = {}) {
    if (!raw || typeof raw !== 'string') return null;
    let s = raw.trim().replace(/[€\s]/g, '');
    if (!s) return null;

    const hasComma = s.includes(',');
    const hasDot = s.includes('.');
    if (hasComma && hasDot) {
      if (s.lastIndexOf(',') > s.lastIndexOf('.')) {
        s = s.replace(/\./g, '').replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
    } else if (hasComma) {
      s = s.replace(',', '.');
    }

    if (!/^[+-]?\d+(\.\d{1,2})?$/.test(s)) {
      const numCheck = Number(s);
      if (!Number.isFinite(numCheck)) return null;
      const cents = Math.round(numCheck * 100);
      if (!allowNegative && cents <= 0) return null;
      return cents;
    }

    const num = Number(s);
    if (!Number.isFinite(num)) return null;
    const cents = Math.round(num * 100);
    if (!allowNegative && cents <= 0) return null;
    return cents;
  }

  function hexToSoftBg(hex) {
    if (!hex || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
      return 'rgba(107, 114, 128, 0.14)';
    }
    let r, g, b;
    if (hex.length === 4) {
      r = parseInt(hex[1] + hex[1], 16);
      g = parseInt(hex[2] + hex[2], 16);
      b = parseInt(hex[3] + hex[3], 16);
    } else {
      r = parseInt(hex.slice(1, 3), 16);
      g = parseInt(hex.slice(3, 5), 16);
      b = parseInt(hex.slice(5, 7), 16);
    }
    return `rgba(${r}, ${g}, ${b}, 0.15)`;
  }

  function uid(prefix = 'id') {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return `${prefix}_${window.crypto.randomUUID()}`;
    }
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  // ---- Application State ----
  const nowYM = currentYearMonth();
  const state = {
    view: 'home', // 'home' | 'budget' | 'months' | 'categories'
    transactions: [],
    categories: [],
    budget: structuredClone(DEFAULT_BUDGET),
    settings: {
      initialBalanceCents: 0,
      theme: 'system'
    },
    budgetView: {
      year: nowYM.year,
      month: nowYM.month,
      selectedBucketId: null
    },
    monthsView: {
      year: nowYM.year,
      month: nowYM.month,
      filterType: 'all', // 'all' | 'expense' | 'income'
      filterCategoryId: null
    },
    categoriesTab: 'expense', // 'expense' | 'income'
    txModal: {
      editingId: null,
      type: 'expense',
      selectedCategoryId: null,
      budgetBucketId: '',
      openedFromCatCreate: false
    },
    catModal: {
      editingId: null,
      type: 'expense',
      color: COLOR_PRESETS[0],
      returnToTxModal: false
    },
    budgetConfigModal: {
      mode: 'fixed'
    },
    bucketModal: {
      editingId: null,
      color: COLOR_PRESETS[0],
      categoryIds: []
    },
    monthPickerYear: nowYM.year
  };

  // ---- Storage ----
  function normalizeBudget(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.buckets) || raw.buckets.length === 0) {
      return structuredClone(DEFAULT_BUDGET);
    }
    return {
      mode: raw.mode === 'income' ? 'income' : 'fixed',
      monthlyAmountCents: Number.isFinite(raw.monthlyAmountCents) && raw.monthlyAmountCents >= 0
        ? raw.monthlyAmountCents
        : 180000,
      buckets: raw.buckets.map((b) => ({
        id: b.id || uid('b'),
        name: String(b.name || 'Voce'),
        icon: String(b.icon || '🎯'),
        color: String(b.color || COLOR_PRESETS[0]),
        percent: Math.max(1, Math.min(100, Math.round(Number(b.percent) || 10))),
        protected: Boolean(b.protected),
        categoryIds: Array.isArray(b.categoryIds) ? [...new Set(b.categoryIds)] : []
      }))
    };
  }

  function loadState() {
    try {
      const rawTx = localStorage.getItem(STORAGE_KEYS.transactions);
      const rawCat = localStorage.getItem(STORAGE_KEYS.categories);
      const rawSet = localStorage.getItem(STORAGE_KEYS.settings);
      const rawBudget = localStorage.getItem(STORAGE_KEYS.budget);

      state.transactions = rawTx ? JSON.parse(rawTx) : [];
      if (!Array.isArray(state.transactions)) state.transactions = [];

      state.categories = rawCat ? JSON.parse(rawCat) : structuredClone(DEFAULT_CATEGORIES);
      if (!Array.isArray(state.categories) || state.categories.length === 0) {
        state.categories = structuredClone(DEFAULT_CATEGORIES);
      }

      if (rawSet) {
        const parsed = JSON.parse(rawSet);
        state.settings = {
          initialBalanceCents: Number.isFinite(parsed.initialBalanceCents) ? parsed.initialBalanceCents : 0,
          theme: ['system', 'light', 'dark'].includes(parsed.theme) ? parsed.theme : 'system'
        };
      }

      state.budget = rawBudget ? normalizeBudget(JSON.parse(rawBudget)) : structuredClone(DEFAULT_BUDGET);
    } catch {
      state.transactions = [];
      state.categories = structuredClone(DEFAULT_CATEGORIES);
      state.settings = { initialBalanceCents: 0, theme: 'system' };
      state.budget = structuredClone(DEFAULT_BUDGET);
    }
  }

  function saveTransactions() {
    localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(state.transactions));
  }

  function saveCategories() {
    localStorage.setItem(STORAGE_KEYS.categories, JSON.stringify(state.categories));
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(state.settings));
  }

  function saveBudget() {
    localStorage.setItem(STORAGE_KEYS.budget, JSON.stringify(state.budget));
  }

  // ---- Theme ----
  const systemDarkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function updateThemeColorMeta(color) {
    document.querySelectorAll('meta[name="theme-color"]').forEach((el) => el.remove());
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = color;
    document.head.appendChild(meta);
  }

  function applyTheme() {
    const theme = state.settings.theme;
    const isDark = theme === 'dark' || (theme === 'system' && Boolean(systemDarkQuery && systemDarkQuery.matches));
    const bgColor = isDark ? '#0b0b0f' : '#f5f5f7';

    if (theme === 'system') {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', theme);
    }

    document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
    document.documentElement.style.backgroundColor = bgColor;
    if (document.body) {
      document.body.style.backgroundColor = bgColor;
    }

    updateThemeColorMeta(bgColor);

    const sel = document.getElementById('theme-select');
    if (sel) sel.value = theme;
  }

  if (systemDarkQuery && typeof systemDarkQuery.addEventListener === 'function') {
    systemDarkQuery.addEventListener('change', () => {
      if (state.settings.theme === 'system') applyTheme();
    });
  }

  function cycleTheme() {
    const labels = { system: 'Tema automatico', light: 'Tema chiaro', dark: 'Tema scuro' };
    // Alterna sempre tra chiaro e scuro in base a ciò che si vede ora
    // (l'opzione "automatico" resta selezionabile dalle impostazioni).
    const t = state.settings.theme;
    const isDarkNow = t === 'dark' || (t === 'system' && Boolean(systemDarkQuery && systemDarkQuery.matches));
    state.settings.theme = isDarkNow ? 'light' : 'dark';
    saveSettings();
    applyTheme();
    showToast(labels[state.settings.theme]);
  }

  // ---- Data Selectors ----
  function getCategoryById(id) {
    return state.categories.find((c) => c.id === id) || null;
  }

  function getTotalBalanceCents() {
    let total = state.settings.initialBalanceCents || 0;
    for (const tx of state.transactions) {
      total += tx.type === 'income' ? tx.amountCents : -tx.amountCents;
    }
    return total;
  }

  function getTransactionsForMonth(year, month0to11) {
    const key = formatYearMonthKey(year, month0to11);
    return state.transactions
      .filter((tx) => typeof tx.date === 'string' && tx.date.startsWith(key))
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
  }

  function getMonthsWithDataSet() {
    const set = new Set();
    for (const tx of state.transactions) {
      if (tx.date && tx.date.length >= 7) {
        set.add(tx.date.slice(0, 7));
      }
    }
    return set;
  }

  function computeMonthTotals(txList) {
    let incomeCents = 0;
    let expenseCents = 0;
    for (const tx of txList) {
      if (tx.type === 'income') incomeCents += tx.amountCents;
      else expenseCents += tx.amountCents;
    }
    return {
      incomeCents,
      expenseCents,
      netCents: incomeCents - expenseCents
    };
  }

  // ---- Toast ----
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 2400);
  }

  // ---- Navigation ----
  function setView(viewName) {
    state.view = viewName;
    document.querySelectorAll('.view').forEach((v) => {
      v.hidden = v.id !== `view-${viewName}`;
      v.classList.toggle('is-active', v.id === `view-${viewName}`);
    });
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.view === viewName);
    });
    render();
    const mainEl = document.querySelector('.main-content');
    if (mainEl) mainEl.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // ---- Rendering Helpers ----
  function createTransactionRow(tx) {
    const cat = getCategoryById(tx.categoryId) || {
      name: tx.categoryFallbackName || 'Altro',
      icon: tx.type === 'income' ? '💰' : '📦',
      color: '#6b7280'
    };

    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'tx-row';
    row.addEventListener('click', () => openTxModal({ editingTx: tx }));

    const badge = document.createElement('span');
    badge.className = 'tx-cat-badge';
    badge.style.background = hexToSoftBg(cat.color);
    badge.textContent = cat.icon;

    const main = document.createElement('span');
    main.className = 'tx-main';

    const title = document.createElement('span');
    title.className = 'tx-cat-name';
    title.textContent = cat.name;
    main.appendChild(title);

    if (tx.note) {
      const note = document.createElement('span');
      note.className = 'tx-note';
      note.textContent = tx.note;
      main.appendChild(note);
    }

    const amount = document.createElement('span');
    amount.className = `tx-amount ${tx.type === 'income' ? 'text-income' : 'text-expense'}`;
    const signedCents = tx.type === 'income' ? tx.amountCents : -tx.amountCents;
    amount.textContent = formatCents(signedCents, { signed: true });

    row.append(badge, main, amount);
    return row;
  }

  function renderGroupedTransactions(container, txList, emptyTitle, emptySubtitle) {
    container.innerHTML = '';
    if (txList.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = `
        <div class="empty-icon">💸</div>
        <strong></strong>
        <p></p>
      `;
      empty.querySelector('strong').textContent = emptyTitle;
      empty.querySelector('p').textContent = emptySubtitle;
      container.appendChild(empty);
      return;
    }

    const groups = new Map();
    for (const tx of txList) {
      if (!groups.has(tx.date)) groups.set(tx.date, []);
      groups.get(tx.date).push(tx);
    }

    for (const [dateStr, items] of groups.entries()) {
      const wrap = document.createElement('div');
      const label = document.createElement('div');
      label.className = 'day-group-label';
      label.textContent = formatDayHeading(dateStr);

      const card = document.createElement('div');
      card.className = 'tx-group-card';
      for (const tx of items) {
        card.appendChild(createTransactionRow(tx));
      }

      wrap.append(label, card);
      container.appendChild(wrap);
    }
  }

  // ---- Render Views ----
  function renderHome() {
    const totalCents = getTotalBalanceCents();
    const balanceEl = document.getElementById('total-balance');
    balanceEl.textContent = formatCents(totalCents);
    balanceEl.classList.toggle('is-negative', totalCents < 0);

    const cur = currentYearMonth();
    document.getElementById('home-current-month-label').textContent =
      `${MONTH_NAMES[cur.month]} ${cur.year}`;

    const curMonthTx = getTransactionsForMonth(cur.year, cur.month);
    const curTotals = computeMonthTotals(curMonthTx);
    document.getElementById('home-month-income').textContent = `+${formatCents(curTotals.incomeCents)}`;
    document.getElementById('home-month-expense').textContent = `-${formatCents(curTotals.expenseCents)}`;

    const recent = [...state.transactions]
      .sort((a, b) => {
        if (b.date !== a.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      })
      .slice(0, 15);

    renderGroupedTransactions(
      document.getElementById('home-transactions-list'),
      recent,
      'Nessun movimento registrato',
      'Tocca "+ Entrata" o "- Uscita" qui sopra per iniziare.'
    );
  }

  function renderMonths() {
    const { year, month, filterType, filterCategoryId } = state.monthsView;
    const cur = currentYearMonth();
    const isCurrentMonth = year === cur.year && month === cur.month;

    document.getElementById('months-heading').textContent = `${MONTH_NAMES[month]} ${year}`;
    document.getElementById('jump-current-month-btn').hidden = isCurrentMonth;

    // Month switcher quick pills (-3 to +2 around selected month)
    const strip = document.getElementById('month-pills-strip');
    strip.innerHTML = '';
    const monthsWithData = getMonthsWithDataSet();

    for (let delta = -3; delta <= 2; delta++) {
      const ym = addMonths(year, month, delta);
      const key = formatYearMonthKey(ym.year, ym.month);
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'month-pill-item';
      if (ym.year === year && ym.month === month) pill.classList.add('is-active');
      if (monthsWithData.has(key)) pill.classList.add('has-data');
      pill.textContent = ym.year === year
        ? MONTH_SHORT[ym.month]
        : `${MONTH_SHORT[ym.month]} '${String(ym.year).slice(-2)}`;
      pill.addEventListener('click', () => {
        state.monthsView.year = ym.year;
        state.monthsView.month = ym.month;
        state.monthsView.filterCategoryId = null;
        renderMonths();
      });
      strip.appendChild(pill);
    }

    const monthTx = getTransactionsForMonth(year, month);
    const totals = computeMonthTotals(monthTx);

    document.getElementById('month-total-income').textContent = `+${formatCents(totals.incomeCents)}`;
    document.getElementById('month-total-expense').textContent = `-${formatCents(totals.expenseCents)}`;

    const netEl = document.getElementById('month-net-balance');
    netEl.textContent = formatCents(totals.netCents, { signed: true });
    netEl.className = 'summary-value';
    if (totals.netCents > 0) netEl.classList.add('text-income');
    else if (totals.netCents < 0) netEl.classList.add('text-expense');

    // Category breakdown for expenses in selected month
    const expenseTx = monthTx.filter((t) => t.type === 'expense');
    const breakdownCard = document.getElementById('month-breakdown-card');
    const breakdownList = document.getElementById('month-category-breakdown');
    const clearCatBtn = document.getElementById('clear-cat-filter-btn');

    if (expenseTx.length > 0 && totals.expenseCents > 0) {
      breakdownCard.hidden = false;
      breakdownList.innerHTML = '';
      clearCatBtn.hidden = !filterCategoryId;

      const byCat = new Map();
      for (const tx of expenseTx) {
        const key = tx.categoryId || '__other__';
        byCat.set(key, (byCat.get(key) || 0) + tx.amountCents);
      }

      const sortedCats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
      for (const [catId, sumCents] of sortedCats) {
        const cat = getCategoryById(catId) || {
          id: catId,
          name: 'Altro',
          icon: '📦',
          color: '#6b7280'
        };
        const pct = Math.round((sumCents / totals.expenseCents) * 100);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'breakdown-item';
        if (filterCategoryId === catId) btn.classList.add('is-selected');
        btn.addEventListener('click', () => {
          state.monthsView.filterCategoryId =
            state.monthsView.filterCategoryId === catId ? null : catId;
          if (state.monthsView.filterCategoryId) {
            state.monthsView.filterType = 'expense';
          }
          renderMonths();
        });

        btn.innerHTML = `
          <div class="breakdown-top">
            <span class="breakdown-cat"><span class="b-icon"></span><span class="b-name"></span></span>
            <span class="breakdown-val"></span>
          </div>
          <div class="breakdown-bar-track"><div class="breakdown-bar-fill"></div></div>
        `;
        btn.querySelector('.b-icon').textContent = cat.icon;
        btn.querySelector('.b-name').textContent = cat.name;
        const valEl = btn.querySelector('.breakdown-val');
        valEl.textContent = formatCents(sumCents);
        const pctEl = document.createElement('small');
        pctEl.textContent = `${pct}%`;
        valEl.appendChild(pctEl);

        const fill = btn.querySelector('.breakdown-bar-fill');
        fill.style.width = `${Math.max(4, pct)}%`;
        fill.style.background = cat.color || '#6b7280';

        breakdownList.appendChild(btn);
      }
    } else {
      breakdownCard.hidden = true;
      state.monthsView.filterCategoryId = null;
    }

    // Update filter segmented buttons
    document.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.filter === filterType);
    });

    // Apply type + category filter
    const filtered = monthTx.filter((tx) => {
      if (filterType !== 'all' && tx.type !== filterType) return false;
      if (state.monthsView.filterCategoryId && tx.categoryId !== state.monthsView.filterCategoryId) {
        return false;
      }
      return true;
    });

    renderGroupedTransactions(
      document.getElementById('month-transactions-list'),
      filtered,
      `Nessun movimento a ${MONTH_NAMES[month]} ${year}`,
      'Usa i pulsanti "+ Entrata" o "- Uscita" qui sopra o cambia mensilità.'
    );
  }

  function renderCategories() {
    document.querySelectorAll('[data-cat-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.catTab === state.categoriesTab);
    });

    const listEl = document.getElementById('categories-manage-list');
    listEl.innerHTML = '';

    const cats = state.categories.filter((c) => c.type === state.categoriesTab);
    if (cats.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = '<strong>Nessuna categoria</strong><p>Crea una nuova categoria con il pulsante in alto.</p>';
      listEl.appendChild(empty);
    } else {
      for (const cat of cats) {
        const count = state.transactions.filter((t) => t.categoryId === cat.id).length;
        const row = document.createElement('div');
        row.className = 'cat-manage-row';

        const badge = document.createElement('span');
        badge.className = 'tx-cat-badge';
        badge.style.background = hexToSoftBg(cat.color);
        badge.textContent = cat.icon;

        const info = document.createElement('div');
        info.className = 'cat-manage-info';
        const strong = document.createElement('strong');
        strong.textContent = cat.name;
        const small = document.createElement('small');
        small.textContent = count === 1 ? '1 movimento' : `${count} movimenti`;
        info.append(strong, small);

        const actions = document.createElement('div');
        actions.className = 'cat-row-actions';
        const editBtn = document.createElement('button');
        editBtn.type = 'button';
        editBtn.className = 'secondary-btn small-btn';
        editBtn.textContent = 'Modifica';
        editBtn.addEventListener('click', () => openCatModal({ editingCat: cat }));
        actions.appendChild(editBtn);

        row.append(badge, info, actions);
        listEl.appendChild(row);
      }
    }

    document.getElementById('initial-balance-display').textContent =
      formatCents(state.settings.initialBalanceCents || 0);
  }

  // ---- Budget Helpers & Rendering ----
  function getDefaultBucketForCategory(categoryId) {
    if (!categoryId) return null;
    return state.budget.buckets.find(
      (b) => Array.isArray(b.categoryIds) && b.categoryIds.includes(categoryId)
    ) || null;
  }

  function resolveTxBucket(tx) {
    if (!tx || tx.type !== 'expense') return null;
    if (tx.budgetBucketId) {
      const explicit = state.budget.buckets.find((b) => b.id === tx.budgetBucketId);
      if (explicit) return explicit;
    }
    return getDefaultBucketForCategory(tx.categoryId);
  }

  function getMonthlyBudgetCents(year, month0to11) {
    if (state.budget.mode === 'income') {
      const monthTx = getTransactionsForMonth(year, month0to11);
      return computeMonthTotals(monthTx).incomeCents;
    }
    return state.budget.monthlyAmountCents || 0;
  }

  function renderBudgetDonut(bucketStats, totalBudgetCents, selectedId) {
    const svg = document.getElementById('budget-donut-svg');
    svg.innerHTML = '';

    const ns = 'http://www.w3.org/2000/svg';
    const cx = 110;
    const cy = 110;
    const r = 84;
    const circ = 2 * Math.PI * r;
    const totalAllocPct = bucketStats.reduce((sum, s) => sum + s.bucket.percent, 0);
    const basePct = Math.max(100, totalAllocPct);

    const makeCircle = ({ stroke, opacity = 1, dashLen, rotDeg, width = 22, className = '' }) => {
      const c = document.createElementNS(ns, 'circle');
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', String(cy));
      c.setAttribute('r', String(r));
      c.setAttribute('fill', 'none');
      c.setAttribute('stroke', stroke);
      c.setAttribute('stroke-width', String(width));
      c.setAttribute('stroke-linecap', 'butt');
      c.setAttribute('stroke-dasharray', `${Math.max(0, dashLen)} ${circ}`);
      c.setAttribute('transform', `rotate(${rotDeg} ${cx} ${cy})`);
      if (opacity !== 1) c.setAttribute('stroke-opacity', String(opacity));
      if (className) c.setAttribute('class', className);
      return c;
    };

    if (bucketStats.length === 0 || totalAllocPct <= 0) {
      svg.appendChild(makeCircle({ stroke: 'var(--surface-2)', dashLen: circ, rotDeg: -90 }));
      return;
    }

    // Optional unallocated remainder track when total % < 100
    if (totalAllocPct < 100) {
      const unallocDeg = ((100 - totalAllocPct) / 100) * 360;
      const startUnalloc = -90 + (totalAllocPct / 100) * 360;
      const gap = unallocDeg > 6 ? 3.5 : 0;
      const arcLen = ((unallocDeg - gap) / 360) * circ;
      svg.appendChild(
        makeCircle({
          stroke: 'var(--border-strong)',
          opacity: 0.35,
          dashLen: arcLen,
          rotDeg: startUnalloc + gap / 2
        })
      );
    }

    let cursorDeg = -90;
    const segmentCount = bucketStats.length + (totalAllocPct < 100 ? 1 : 0);

    for (const stat of bucketStats) {
      const { bucket, allocatedCents, remainingCents } = stat;
      const spanDeg = (bucket.percent / basePct) * 360;
      const gapDeg = segmentCount > 1 && spanDeg > 6 ? 3.5 : 0;
      const drawDeg = Math.max(1, spanDeg - gapDeg);
      const startRot = cursorDeg + gapDeg / 2;
      const fullArcLen = (drawDeg / 360) * circ;
      const isSelected = selectedId === bucket.id;
      const isDimmed = Boolean(selectedId && !isSelected);

      // Allocated slice track (faded)
      const trackCircle = makeCircle({
        stroke: bucket.color,
        opacity: isDimmed ? 0.12 : 0.22,
        dashLen: fullArcLen,
        rotDeg: startRot,
        width: isSelected ? 25 : 22,
        className: 'donut-arc'
      });

      // Remaining % inside this slice (vibrant)
      let remRatio = 1;
      if (totalBudgetCents <= 0) {
        remRatio = 1;
      } else if (allocatedCents > 0) {
        remRatio = Math.max(0, Math.min(1, remainingCents / allocatedCents));
      } else {
        remRatio = remainingCents < 0 ? 0 : 1;
      }

      const remArcLen = fullArcLen * remRatio;
      const remStroke = remainingCents < 0 ? '#ef4444' : bucket.color;
      const remCircle = makeCircle({
        stroke: remStroke,
        opacity: isDimmed ? 0.32 : 1,
        dashLen: remRatio > 0 ? remArcLen : 0,
        rotDeg: startRot,
        width: isSelected ? 25 : 22,
        className: 'donut-arc'
      });

      const onToggle = () => {
        state.budgetView.selectedBucketId = isSelected ? null : bucket.id;
        renderBudget();
      };
      trackCircle.addEventListener('click', onToggle);
      remCircle.addEventListener('click', onToggle);

      svg.append(trackCircle, remCircle);
      cursorDeg += spanDeg;
    }
  }

  function renderBudget() {
    const { year, month, selectedBucketId } = state.budgetView;
    document.getElementById('budget-month-label').textContent = `${MONTH_NAMES[month]} ${year}`;
    document.getElementById('budget-mode-pill').textContent =
      state.budget.mode === 'income' ? 'Da entrate mese' : 'Budget fisso';

    const totalBudgetCents = getMonthlyBudgetCents(year, month);
    const monthExpenses = getTransactionsForMonth(year, month).filter((t) => t.type === 'expense');

    const spentByBucket = new Map();
    let unmappedSpentCents = 0;
    for (const tx of monthExpenses) {
      const b = resolveTxBucket(tx);
      if (b) {
        spentByBucket.set(b.id, (spentByBucket.get(b.id) || 0) + tx.amountCents);
      } else {
        unmappedSpentCents += tx.amountCents;
      }
    }

    const bucketStats = state.budget.buckets.map((bucket) => {
      const allocatedCents = Math.round(totalBudgetCents * (bucket.percent / 100));
      const spentCents = spentByBucket.get(bucket.id) || 0;
      const remainingCents = allocatedCents - spentCents;
      const remainingPct = allocatedCents > 0
        ? Math.round((remainingCents / allocatedCents) * 100)
        : (spentCents > 0 ? 0 : 100);
      return { bucket, allocatedCents, spentCents, remainingCents, remainingPct };
    });

    if (selectedBucketId && !bucketStats.some((s) => s.bucket.id === selectedBucketId)) {
      state.budgetView.selectedBucketId = null;
    }

    const activeSelection = bucketStats.find((s) => s.bucket.id === state.budgetView.selectedBucketId) || null;
    document.getElementById('budget-reset-selection-btn').hidden = !activeSelection;

    renderBudgetDonut(bucketStats, totalBudgetCents, state.budgetView.selectedBucketId);

    // Center donut summary
    const centerLabel = document.getElementById('donut-center-label');
    const centerPct = document.getElementById('donut-center-pct');
    const centerAmount = document.getElementById('donut-center-amount');
    const centerSub = document.getElementById('donut-center-sub');

    const spendableStats = bucketStats.filter((s) => !s.bucket.protected);
    const protectedStats = bucketStats.filter((s) => s.bucket.protected);
    const spendableAllocCents = spendableStats.reduce((sum, s) => sum + s.allocatedCents, 0);
    const spendableSpentCents = spendableStats.reduce((sum, s) => sum + s.spentCents, 0) + unmappedSpentCents;
    const spendableRemCents = spendableAllocCents - spendableSpentCents;
    const protectedAllocCents = protectedStats.reduce((sum, s) => sum + s.allocatedCents, 0);
    const totalSpentCents = monthExpenses.reduce((sum, t) => sum + t.amountCents, 0);
    const totalRemCents = totalBudgetCents - totalSpentCents;

    centerPct.classList.remove('is-over');

    if (activeSelection) {
      centerLabel.textContent = `${activeSelection.bucket.icon} ${activeSelection.bucket.name} (${activeSelection.bucket.percent}%)`;
      centerPct.textContent = `${activeSelection.remainingPct}%`;
      if (activeSelection.remainingCents < 0) centerPct.classList.add('is-over');
      centerAmount.textContent = activeSelection.remainingCents >= 0
        ? `${formatCents(activeSelection.remainingCents)} rimasti`
        : `Sforato di ${formatCents(Math.abs(activeSelection.remainingCents))}`;
      centerSub.textContent = `su ${formatCents(activeSelection.allocatedCents)}`;
    } else if (totalBudgetCents <= 0) {
      centerLabel.textContent = state.budget.mode === 'income' ? 'Nessuna entrata' : 'Imposta budget';
      centerPct.textContent = '0%';
      centerAmount.textContent = formatCents(0);
      centerSub.textContent = state.budget.mode === 'income'
        ? 'Aggiungi un’entrata nel mese'
        : 'Tocca "Imposta budget"';
    } else if (protectedStats.length > 0 && spendableAllocCents > 0) {
      const remPct = Math.round((spendableRemCents / spendableAllocCents) * 100);
      centerLabel.textContent = 'Rimane spendibile';
      centerPct.textContent = `${remPct}%`;
      if (spendableRemCents < 0) centerPct.classList.add('is-over');
      centerAmount.textContent = formatCents(spendableRemCents);
      centerSub.textContent = `su ${formatCents(spendableAllocCents)} spendibili`;
    } else {
      const remPct = Math.round((totalRemCents / totalBudgetCents) * 100);
      centerLabel.textContent = 'Rimane del budget';
      centerPct.textContent = `${remPct}%`;
      if (totalRemCents < 0) centerPct.classList.add('is-over');
      centerAmount.textContent = formatCents(totalRemCents);
      centerSub.textContent = `su ${formatCents(totalBudgetCents)}`;
    }

    // Bottom pills under donut
    const pillsWrap = document.getElementById('budget-stats-pills');
    pillsWrap.innerHTML = '';

    const addPill = (text) => {
      const span = document.createElement('span');
      span.className = 'budget-stat-pill';
      span.textContent = text;
      pillsWrap.appendChild(span);
    };

    addPill(`Budget: ${formatCents(totalBudgetCents)}`);
    addPill(`Speso: ${formatCents(totalSpentCents)}`);
    if (protectedStats.length > 0) {
      addPill(`🔒 Protetto: ${formatCents(protectedAllocCents)}`);
    }
    if (unmappedSpentCents > 0) {
      addPill(`Altre spese: ${formatCents(unmappedSpentCents)}`);
    }

    // Allocation sum warning (if != 100%)
    const totalAllocPct = state.budget.buckets.reduce((sum, b) => sum + b.percent, 0);
    const warnEl = document.getElementById('budget-alloc-warning');
    if (totalAllocPct !== 100) {
      warnEl.hidden = false;
      warnEl.textContent = totalAllocPct < 100
        ? `Somma attuale: ${totalAllocPct}% — manca ${100 - totalAllocPct}% per arrivare al 100%.`
        : `Somma attuale: ${totalAllocPct}% — supera il 100% di ${totalAllocPct - 100}%.`;
    } else {
      warnEl.hidden = true;
    }

    // Bucket cards
    const listEl = document.getElementById('budget-buckets-list');
    listEl.innerHTML = '';

    for (const stat of bucketStats) {
      const { bucket, allocatedCents, spentCents, remainingCents, remainingPct } = stat;
      const card = document.createElement('div');
      card.className = 'budget-bucket-card';
      if (state.budgetView.selectedBucketId === bucket.id) card.classList.add('is-selected');

      const top = document.createElement('div');
      top.className = 'bucket-card-top';

      const selectBtn = document.createElement('button');
      selectBtn.type = 'button';
      selectBtn.className = 'bucket-select-btn';
      selectBtn.addEventListener('click', () => {
        state.budgetView.selectedBucketId =
          state.budgetView.selectedBucketId === bucket.id ? null : bucket.id;
        renderBudget();
      });

      const badge = document.createElement('span');
      badge.className = 'bucket-badge';
      badge.style.background = hexToSoftBg(bucket.color);
      badge.textContent = bucket.icon;

      const titleWrap = document.createElement('div');
      titleWrap.className = 'bucket-title-wrap';

      const nameRow = document.createElement('div');
      nameRow.className = 'bucket-name-row';
      const strong = document.createElement('strong');
      strong.textContent = bucket.name;
      const pctBadge = document.createElement('span');
      pctBadge.className = 'bucket-pct-badge';
      pctBadge.textContent = `${bucket.percent}%`;
      nameRow.append(strong, pctBadge);

      if (bucket.protected) {
        const protTag = document.createElement('span');
        protTag.className = 'bucket-protected-tag';
        protTag.textContent = '🔒 Non spendibile';
        nameRow.appendChild(protTag);
      }

      const subAmounts = document.createElement('div');
      subAmounts.className = 'bucket-sub-amounts';
      subAmounts.textContent = `Speso ${formatCents(spentCents)} su ${formatCents(allocatedCents)}`;

      titleWrap.append(nameRow, subAmounts);

      const metrics = document.createElement('div');
      metrics.className = 'bucket-metrics';
      const remPctEl = document.createElement('span');
      remPctEl.className = `bucket-rem-pct ${remainingCents < 0 ? 'is-over' : ''}`;
      remPctEl.textContent = `${remainingPct}%`;
      const remLbl = document.createElement('span');
      remLbl.className = 'bucket-rem-label';
      remLbl.textContent = remainingCents >= 0
        ? `${formatCents(remainingCents)} rim.`
        : `-${formatCents(Math.abs(remainingCents))}`;
      metrics.append(remPctEl, remLbl);

      selectBtn.append(badge, titleWrap, metrics);
      top.appendChild(selectBtn);

      const track = document.createElement('div');
      track.className = 'bucket-progress-track';
      const fill = document.createElement('div');
      fill.className = 'bucket-progress-fill';
      const fillPct = allocatedCents > 0
        ? Math.max(0, Math.min(100, (remainingCents / allocatedCents) * 100))
        : (spentCents > 0 ? 0 : 100);
      fill.style.width = `${fillPct}%`;
      fill.style.background = remainingCents < 0 ? '#ef4444' : bucket.color;
      track.appendChild(fill);

      const footer = document.createElement('div');
      footer.className = 'bucket-card-footer';

      const catsRow = document.createElement('div');
      catsRow.className = 'bucket-cats-row';
      const linkedCats = bucket.categoryIds
        .map((cid) => getCategoryById(cid))
        .filter(Boolean);
      if (linkedCats.length === 0) {
        const tag = document.createElement('span');
        tag.className = 'bucket-cat-tag';
        tag.textContent = 'Nessuna categoria collegata';
        catsRow.appendChild(tag);
      } else {
        for (const cat of linkedCats) {
          const tag = document.createElement('span');
          tag.className = 'bucket-cat-tag';
          tag.textContent = `${cat.icon} ${cat.name}`;
          catsRow.appendChild(tag);
        }
      }

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'secondary-btn small-btn';
      editBtn.textContent = 'Modifica';
      editBtn.addEventListener('click', () => openBucketModal({ editingBucket: bucket }));

      footer.append(catsRow, editBtn);
      card.append(top, track, footer);
      listEl.appendChild(card);
    }
  }

  function render() {
    if (state.view === 'home') renderHome();
    else if (state.view === 'budget') renderBudget();
    else if (state.view === 'months') renderMonths();
    else if (state.view === 'categories') renderCategories();
  }

  // ---- Transaction Modal ----
  function renderTxBucketSelect() {
    const group = document.getElementById('tx-bucket-group');
    const select = document.getElementById('tx-bucket-select');
    if (state.txModal.type !== 'expense' || state.budget.buckets.length === 0) {
      group.hidden = true;
      return;
    }

    group.hidden = false;
    select.innerHTML = '';

    const defaultBucket = getDefaultBucketForCategory(state.txModal.selectedCategoryId);
    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    autoOpt.textContent = defaultBucket
      ? `Automatico (${defaultBucket.icon} ${defaultBucket.name})`
      : 'Automatico (nessuna voce)';
    select.appendChild(autoOpt);

    for (const b of state.budget.buckets) {
      const opt = document.createElement('option');
      opt.value = b.id;
      opt.textContent = `${b.icon} ${b.name} (${b.percent}%)`;
      select.appendChild(opt);
    }

    const validExplicit = state.budget.buckets.some((b) => b.id === state.txModal.budgetBucketId);
    select.value = validExplicit ? state.txModal.budgetBucketId : '';
  }

  function renderTxCategoryGrid() {
    const grid = document.getElementById('tx-category-grid');
    grid.innerHTML = '';
    const cats = state.categories.filter((c) => c.type === state.txModal.type);

    if (!cats.some((c) => c.id === state.txModal.selectedCategoryId)) {
      state.txModal.selectedCategoryId = cats[0] ? cats[0].id : null;
    }

    for (const cat of cats) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'cat-chip';
      if (cat.id === state.txModal.selectedCategoryId) chip.classList.add('is-selected');
      chip.addEventListener('click', () => {
        state.txModal.selectedCategoryId = cat.id;
        renderTxCategoryGrid();
      });

      const emoji = document.createElement('span');
      emoji.className = 'cat-chip-emoji';
      emoji.textContent = cat.icon;

      const name = document.createElement('span');
      name.className = 'cat-chip-name';
      name.textContent = cat.name;

      chip.append(emoji, name);
      grid.appendChild(chip);
    }

    // "+ Nuova" quick chip right inside category picker
    const addChip = document.createElement('button');
    addChip.type = 'button';
    addChip.className = 'cat-chip cat-chip-add';
    addChip.innerHTML = '<span class="cat-chip-emoji">＋</span><span class="cat-chip-name">Nuova</span>';
    addChip.addEventListener('click', () => {
      openCatModal({
        defaultType: state.txModal.type,
        returnToTxModal: true
      });
    });
    grid.appendChild(addChip);

    renderTxBucketSelect();
  }

  function setTxModalType(type) {
    state.txModal.type = type;
    document.getElementById('tx-type-income').classList.toggle('is-active', type === 'income');
    document.getElementById('tx-type-expense').classList.toggle('is-active', type === 'expense');
    if (!state.txModal.editingId) {
      document.getElementById('tx-modal-title').textContent =
        type === 'income' ? 'Nuova entrata' : 'Nuova uscita';
    }
    renderTxCategoryGrid();
  }

  function openTxModal({ type = 'expense', editingTx = null, defaultDate = null } = {}) {
    const backdrop = document.getElementById('tx-modal-backdrop');
    const amountInput = document.getElementById('tx-amount');
    const noteInput = document.getElementById('tx-note');
    const dateInput = document.getElementById('tx-date');
    const delBtn = document.getElementById('tx-delete-btn');
    const errEl = document.getElementById('tx-error');

    errEl.hidden = true;

    if (editingTx) {
      state.txModal.editingId = editingTx.id;
      state.txModal.selectedCategoryId = editingTx.categoryId;
      state.txModal.budgetBucketId = editingTx.budgetBucketId || '';
      document.getElementById('tx-modal-title').textContent = 'Modifica movimento';
      amountInput.value = (editingTx.amountCents / 100).toFixed(2).replace('.', ',');
      noteInput.value = editingTx.note || '';
      dateInput.value = editingTx.date || todayLocalISO();
      delBtn.hidden = false;
      setTxModalType(editingTx.type);
    } else {
      state.txModal.editingId = null;
      state.txModal.selectedCategoryId = null;
      state.txModal.budgetBucketId = '';
      amountInput.value = '';
      noteInput.value = '';
      dateInput.value = defaultDate || todayLocalISO();
      delBtn.hidden = true;
      setTxModalType(type);
    }

    backdrop.hidden = false;
    setTimeout(() => {
      amountInput.focus();
      amountInput.select();
    }, 60);
  }

  function closeTxModal() {
    document.getElementById('tx-modal-backdrop').hidden = true;
  }

  function handleTxSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById('tx-error');
    const amountCents = parseEuroToCents(document.getElementById('tx-amount').value);

    if (!amountCents || amountCents <= 0) {
      errEl.textContent = 'Inserisci un importo valido maggiore di 0.';
      errEl.hidden = false;
      document.getElementById('tx-amount').focus();
      return;
    }

    const dateVal = document.getElementById('tx-date').value || todayLocalISO();
    const noteVal = document.getElementById('tx-note').value.trim();
    const cat = getCategoryById(state.txModal.selectedCategoryId);
    const bucketOverride = state.txModal.type === 'expense'
      ? (document.getElementById('tx-bucket-select').value || null)
      : null;

    if (state.txModal.editingId) {
      const idx = state.transactions.findIndex((t) => t.id === state.txModal.editingId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          type: state.txModal.type,
          amountCents,
          categoryId: cat ? cat.id : null,
          categoryFallbackName: cat ? cat.name : 'Altro',
          budgetBucketId: bucketOverride,
          note: noteVal,
          date: dateVal
        };
      }
      showToast('Movimento aggiornato');
    } else {
      state.transactions.push({
        id: uid('tx'),
        type: state.txModal.type,
        amountCents,
        categoryId: cat ? cat.id : null,
        categoryFallbackName: cat ? cat.name : 'Altro',
        budgetBucketId: bucketOverride,
        note: noteVal,
        date: dateVal,
        createdAt: Date.now()
      });
      showToast(state.txModal.type === 'income' ? 'Entrata aggiunta' : 'Uscita aggiunta');
    }

    saveTransactions();
    closeTxModal();
    render();
  }

  function handleTxDelete() {
    if (!state.txModal.editingId) return;
    openConfirmModal(
      'Elimina movimento',
      'Vuoi eliminare definitivamente questo movimento?',
      () => {
        state.transactions = state.transactions.filter((t) => t.id !== state.txModal.editingId);
        saveTransactions();
        closeTxModal();
        render();
        showToast('Movimento eliminato');
      }
    );
  }

  // ---- Category Modal ----
  function renderCatEmojiAndColorPickers() {
    const emojiInput = document.getElementById('cat-emoji-custom');
    renderEmojiAndColorGrid(
      'cat-emoji-grid',
      emojiInput,
      'cat-color-grid',
      state.catModal.color,
      (col) => {
        state.catModal.color = col;
        renderCatEmojiAndColorPickers();
      },
      () => renderCatEmojiAndColorPickers()
    );
  }

  function setCatModalType(type) {
    state.catModal.type = type;
    document.querySelectorAll('[data-cat-form-type]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.catFormType === type);
    });
  }

  function openCatModal({ editingCat = null, defaultType = null, returnToTxModal = false } = {}) {
    state.catModal.returnToTxModal = returnToTxModal;
    const backdrop = document.getElementById('cat-modal-backdrop');
    const nameInput = document.getElementById('cat-name-input');
    const emojiInput = document.getElementById('cat-emoji-custom');
    const delBtn = document.getElementById('cat-delete-btn');
    const errEl = document.getElementById('cat-error');

    errEl.hidden = true;

    if (editingCat) {
      state.catModal.editingId = editingCat.id;
      state.catModal.color = editingCat.color || COLOR_PRESETS[0];
      document.getElementById('cat-modal-title').textContent = 'Modifica categoria';
      nameInput.value = editingCat.name;
      emojiInput.value = editingCat.icon || '🏷️';
      delBtn.hidden = false;
      setCatModalType(editingCat.type);
    } else {
      state.catModal.editingId = null;
      state.catModal.color = COLOR_PRESETS[0];
      document.getElementById('cat-modal-title').textContent = 'Nuova categoria';
      nameInput.value = '';
      emojiInput.value = '🏷️';
      delBtn.hidden = true;
      setCatModalType(defaultType || state.categoriesTab || 'expense');
    }

    renderCatEmojiAndColorPickers();
    backdrop.hidden = false;
    setTimeout(() => nameInput.focus(), 60);
  }

  function closeCatModal() {
    document.getElementById('cat-modal-backdrop').hidden = true;
  }

  function handleCatSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById('cat-error');
    const name = document.getElementById('cat-name-input').value.trim();
    const icon = document.getElementById('cat-emoji-custom').value.trim() || '🏷️';

    if (!name) {
      errEl.textContent = 'Inserisci un nome per la categoria.';
      errEl.hidden = false;
      document.getElementById('cat-name-input').focus();
      return;
    }

    let savedId = state.catModal.editingId;
    if (savedId) {
      const idx = state.categories.findIndex((c) => c.id === savedId);
      if (idx !== -1) {
        state.categories[idx] = {
          ...state.categories[idx],
          name,
          icon,
          color: state.catModal.color,
          type: state.catModal.type
        };
      }
      showToast('Categoria aggiornata');
    } else {
      savedId = uid('cat');
      state.categories.push({
        id: savedId,
        name,
        icon,
        color: state.catModal.color,
        type: state.catModal.type
      });
      showToast('Categoria creata');
    }

    saveCategories();
    closeCatModal();

    if (state.catModal.returnToTxModal) {
      state.txModal.type = state.catModal.type;
      state.txModal.selectedCategoryId = savedId;
      setTxModalType(state.catModal.type);
    } else {
      state.categoriesTab = state.catModal.type;
      render();
    }
  }

  function handleCatDelete() {
    const id = state.catModal.editingId;
    if (!id) return;

    const sameTypeCount = state.categories.filter((c) => c.type === state.catModal.type).length;
    if (sameTypeCount <= 1) {
      const errEl = document.getElementById('cat-error');
      errEl.textContent = 'Deve rimanere almeno una categoria per questo tipo.';
      errEl.hidden = false;
      return;
    }

    openConfirmModal(
      'Elimina categoria',
      'I movimenti esistenti associati manterranno il proprio importo sotto "Altro". Continuare?',
      () => {
        const cat = getCategoryById(id);
        for (const tx of state.transactions) {
          if (tx.categoryId === id) {
            tx.categoryId = null;
            tx.categoryFallbackName = cat ? cat.name : 'Altro';
          }
        }
        state.categories = state.categories.filter((c) => c.id !== id);
        for (const b of state.budget.buckets) {
          if (Array.isArray(b.categoryIds)) {
            b.categoryIds = b.categoryIds.filter((cid) => cid !== id);
          }
        }
        saveTransactions();
        saveCategories();
        saveBudget();
        closeCatModal();
        render();
        showToast('Categoria eliminata');
      }
    );
  }

  // ---- Month Picker Modal ----
  function renderMonthPicker() {
    document.getElementById('picker-year-label').textContent = String(state.monthPickerYear);
    const grid = document.getElementById('picker-months-grid');
    grid.innerHTML = '';
    const monthsWithData = getMonthsWithDataSet();

    for (let m = 0; m < 12; m++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'picker-month-btn';
      btn.textContent = MONTH_NAMES[m].slice(0, 3);
      if (state.monthPickerYear === state.monthsView.year && m === state.monthsView.month) {
        btn.classList.add('is-selected');
      }
      if (monthsWithData.has(formatYearMonthKey(state.monthPickerYear, m))) {
        btn.classList.add('has-tx');
      }
      btn.addEventListener('click', () => {
        state.monthsView.year = state.monthPickerYear;
        state.monthsView.month = m;
        state.monthsView.filterCategoryId = null;
        document.getElementById('month-picker-backdrop').hidden = true;
        renderMonths();
      });
      grid.appendChild(btn);
    }
  }

  function openMonthPicker() {
    state.monthPickerYear = state.monthsView.year;
    renderMonthPicker();
    document.getElementById('month-picker-backdrop').hidden = false;
  }

  // ---- Confirm Modal ----
  let confirmCallback = null;
  function openConfirmModal(title, message, onConfirm) {
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;
    confirmCallback = onConfirm;
    document.getElementById('confirm-modal-backdrop').hidden = false;
  }

  function closeConfirmModal() {
    confirmCallback = null;
    document.getElementById('confirm-modal-backdrop').hidden = true;
  }

  // ---- Initial Balance Modal ----
  function openBalanceModal() {
    const input = document.getElementById('initial-balance-input');
    input.value = ((state.settings.initialBalanceCents || 0) / 100).toFixed(2).replace('.', ',');
    document.getElementById('balance-modal-backdrop').hidden = false;
    setTimeout(() => {
      input.focus();
      input.select();
    }, 60);
  }

  function handleBalanceSubmit(e) {
    e.preventDefault();
    const raw = document.getElementById('initial-balance-input').value.trim();
    const cents = raw === '' ? 0 : parseEuroToCents(raw, { allowNegative: true });
    if (cents === null) {
      showToast('Importo non valido');
      return;
    }
    state.settings.initialBalanceCents = cents;
    saveSettings();
    document.getElementById('balance-modal-backdrop').hidden = true;
    render();
    showToast('Saldo iniziale salvato');
  }

  // ---- Budget Config & Bucket Modals ----
  function renderEmojiAndColorGrid(emojiGridId, emojiInput, colorGridId, selectedColor, onColorSelect, onEmojiSelect) {
    const emojiGrid = document.getElementById(emojiGridId);
    emojiGrid.innerHTML = '';
    for (const em of EMOJI_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-opt';
      if (emojiInput.value === em) btn.classList.add('is-selected');
      btn.textContent = em;
      btn.addEventListener('click', () => {
        emojiInput.value = em;
        onEmojiSelect();
      });
      emojiGrid.appendChild(btn);
    }

    const colorGrid = document.getElementById(colorGridId);
    colorGrid.innerHTML = '';
    for (const col of COLOR_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-opt';
      btn.style.background = col;
      if (selectedColor === col) btn.classList.add('is-selected');
      btn.setAttribute('aria-label', `Colore ${col}`);
      btn.addEventListener('click', () => onColorSelect(col));
      colorGrid.appendChild(btn);
    }
  }

  function setBudgetConfigMode(mode) {
    state.budgetConfigModal.mode = mode;
    document.querySelectorAll('[data-budget-mode]').forEach((b) => {
      b.classList.toggle('is-active', b.dataset.budgetMode === mode);
    });
    document.getElementById('budget-fixed-wrap').hidden = mode !== 'fixed';
    document.getElementById('budget-income-info').hidden = mode !== 'income';

    if (mode === 'income') {
      const monthTx = getTransactionsForMonth(state.budgetView.year, state.budgetView.month);
      const incomeCents = computeMonthTotals(monthTx).incomeCents;
      document.getElementById('budget-income-preview').textContent = formatCents(incomeCents);
    }
  }

  function openBudgetConfigModal() {
    document.getElementById('budget-config-error').hidden = true;
    const amountInput = document.getElementById('budget-amount-input');
    amountInput.value = ((state.budget.monthlyAmountCents || 0) / 100).toFixed(2).replace('.', ',');
    setBudgetConfigMode(state.budget.mode || 'fixed');
    document.getElementById('budget-config-backdrop').hidden = false;
    if (state.budget.mode === 'fixed') {
      setTimeout(() => {
        amountInput.focus();
        amountInput.select();
      }, 60);
    }
  }

  function handleBudgetConfigSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById('budget-config-error');
    const mode = state.budgetConfigModal.mode;

    if (mode === 'fixed') {
      const cents = parseEuroToCents(document.getElementById('budget-amount-input').value);
      if (!cents || cents <= 0) {
        errEl.textContent = 'Inserisci un budget mensile valido maggiore di 0.';
        errEl.hidden = false;
        document.getElementById('budget-amount-input').focus();
        return;
      }
      state.budget.monthlyAmountCents = cents;
    }

    state.budget.mode = mode;
    saveBudget();
    document.getElementById('budget-config-backdrop').hidden = true;
    render();
    showToast('Budget mensile aggiornato');
  }

  function applyBudgetPreset(p1, p2, p3) {
    const presets = [
      { id: 'b_spese', name: 'Spese', icon: '🏠', color: '#3b82f6', percent: p1, protected: false, categoryIds: ['exp_spesa', 'exp_casa', 'exp_trasporti', 'exp_salute', 'exp_abbonamenti', 'exp_altro'] },
      { id: 'b_risparmi', name: 'Risparmi', icon: '🏦', color: '#10b981', percent: p2, protected: false, categoryIds: ['exp_risparmi'] },
      { id: 'b_svago', name: 'Svago', icon: '🍕', color: '#f59e0b', percent: p3, protected: false, categoryIds: ['exp_cibo', 'exp_shopping', 'exp_svago'] }
    ];
    if (state.budget.buckets.length === 3) {
      state.budget.buckets[0].percent = p1;
      state.budget.buckets[1].percent = p2;
      state.budget.buckets[2].percent = p3;
    } else {
      state.budget.buckets = presets;
    }
    saveBudget();
    render();
    showToast(`Applicato preset ${p1}% / ${p2}% / ${p3}%`);
  }

  function renderBucketModalPickers() {
    const emojiInput = document.getElementById('bucket-emoji-input');
    renderEmojiAndColorGrid(
      'bucket-emoji-grid',
      emojiInput,
      'bucket-color-grid',
      state.bucketModal.color,
      (col) => {
        state.bucketModal.color = col;
        renderBucketModalPickers();
      },
      () => renderBucketModalPickers()
    );

    const catGrid = document.getElementById('bucket-categories-grid');
    catGrid.innerHTML = '';
    const expenseCats = state.categories.filter((c) => c.type === 'expense');

    for (const cat of expenseCats) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'bucket-cat-chip';
      const isSelected = state.bucketModal.categoryIds.includes(cat.id);
      if (isSelected) chip.classList.add('is-selected');
      chip.textContent = `${cat.icon} ${cat.name}`;
      chip.addEventListener('click', () => {
        if (state.bucketModal.categoryIds.includes(cat.id)) {
          state.bucketModal.categoryIds = state.bucketModal.categoryIds.filter((id) => id !== cat.id);
        } else {
          state.bucketModal.categoryIds.push(cat.id);
        }
        renderBucketModalPickers();
      });
      catGrid.appendChild(chip);
    }
  }

  function openBucketModal({ editingBucket = null } = {}) {
    const backdrop = document.getElementById('budget-bucket-backdrop');
    const nameInput = document.getElementById('bucket-name-input');
    const pctInput = document.getElementById('bucket-percent-input');
    const pctSlider = document.getElementById('bucket-percent-slider');
    const emojiInput = document.getElementById('bucket-emoji-input');
    const protToggle = document.getElementById('bucket-protected-toggle');
    const delBtn = document.getElementById('bucket-delete-btn');

    document.getElementById('bucket-error').hidden = true;

    if (editingBucket) {
      state.bucketModal.editingId = editingBucket.id;
      state.bucketModal.color = editingBucket.color || COLOR_PRESETS[0];
      state.bucketModal.categoryIds = [...(editingBucket.categoryIds || [])];
      document.getElementById('bucket-modal-title').textContent = 'Modifica voce budget';
      nameInput.value = editingBucket.name;
      pctInput.value = String(editingBucket.percent);
      pctSlider.value = String(editingBucket.percent);
      emojiInput.value = editingBucket.icon || '🎯';
      protToggle.checked = Boolean(editingBucket.protected);
      delBtn.hidden = state.budget.buckets.length <= 1;
    } else {
      const usedPct = state.budget.buckets.reduce((s, b) => s + b.percent, 0);
      const suggestedPct = Math.max(5, Math.min(100, 100 - usedPct || 10));
      state.bucketModal.editingId = null;
      state.bucketModal.color = COLOR_PRESETS[state.budget.buckets.length % COLOR_PRESETS.length];
      state.bucketModal.categoryIds = [];
      document.getElementById('bucket-modal-title').textContent = 'Nuova voce budget';
      nameInput.value = '';
      pctInput.value = String(suggestedPct);
      pctSlider.value = String(suggestedPct);
      emojiInput.value = '🎯';
      protToggle.checked = false;
      delBtn.hidden = true;
    }

    renderBucketModalPickers();
    backdrop.hidden = false;
    setTimeout(() => nameInput.focus(), 60);
  }

  function handleBucketSubmit(e) {
    e.preventDefault();
    const errEl = document.getElementById('bucket-error');
    const name = document.getElementById('bucket-name-input').value.trim();
    const percent = Math.round(Number(document.getElementById('bucket-percent-input').value));
    const icon = document.getElementById('bucket-emoji-input').value.trim() || '🎯';
    const isProtected = document.getElementById('bucket-protected-toggle').checked;

    if (!name) {
      errEl.textContent = 'Inserisci un nome per la voce.';
      errEl.hidden = false;
      document.getElementById('bucket-name-input').focus();
      return;
    }
    if (!Number.isFinite(percent) || percent < 1 || percent > 100) {
      errEl.textContent = 'Inserisci una percentuale tra 1% e 100%.';
      errEl.hidden = false;
      return;
    }

    const selectedCats = [...new Set(state.bucketModal.categoryIds)];
    const targetId = state.bucketModal.editingId || uid('b');

    // Keep category mapping exclusive across buckets to avoid double-counting
    for (const b of state.budget.buckets) {
      if (b.id !== targetId && Array.isArray(b.categoryIds)) {
        b.categoryIds = b.categoryIds.filter((cid) => !selectedCats.includes(cid));
      }
    }

    if (state.bucketModal.editingId) {
      const idx = state.budget.buckets.findIndex((b) => b.id === state.bucketModal.editingId);
      if (idx !== -1) {
        state.budget.buckets[idx] = {
          ...state.budget.buckets[idx],
          name,
          percent,
          icon,
          color: state.bucketModal.color,
          protected: isProtected,
          categoryIds: selectedCats
        };
      }
      showToast('Voce budget aggiornata');
    } else {
      state.budget.buckets.push({
        id: targetId,
        name,
        percent,
        icon,
        color: state.bucketModal.color,
        protected: isProtected,
        categoryIds: selectedCats
      });
      showToast('Voce budget aggiunta');
    }

    saveBudget();
    document.getElementById('budget-bucket-backdrop').hidden = true;
    render();
  }

  function handleBucketDelete() {
    const id = state.bucketModal.editingId;
    if (!id || state.budget.buckets.length <= 1) return;
    openConfirmModal(
      'Elimina voce budget',
      'Vuoi eliminare questa voce dalla suddivisione del budget?',
      () => {
        state.budget.buckets = state.budget.buckets.filter((b) => b.id !== id);
        if (state.budgetView.selectedBucketId === id) {
          state.budgetView.selectedBucketId = null;
        }
        saveBudget();
        document.getElementById('budget-bucket-backdrop').hidden = true;
        render();
        showToast('Voce budget eliminata');
      }
    );
  }

  // ---- Export / Import / Reset ----
  function exportBackup() {
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      transactions: state.transactions,
      categories: state.categories,
      settings: state.settings,
      budget: state.budget
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `soldi-backup-${todayLocalISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup esportato');
  }

  function importBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) {
          showToast('File di backup non valido');
          return;
        }
        openConfirmModal(
          'Importa backup',
          `Trovati ${parsed.transactions.length} movimenti e ${parsed.categories.length} categorie. Sostituire i dati attuali?`,
          () => {
            state.transactions = parsed.transactions;
            state.categories = parsed.categories.length > 0 ? parsed.categories : structuredClone(DEFAULT_CATEGORIES);
            if (parsed.settings) {
              state.settings = {
                initialBalanceCents: Number.isFinite(parsed.settings.initialBalanceCents)
                  ? parsed.settings.initialBalanceCents
                  : 0,
                theme: ['system', 'light', 'dark'].includes(parsed.settings.theme)
                  ? parsed.settings.theme
                  : state.settings.theme
              };
            }
            if (parsed.budget) {
              state.budget = normalizeBudget(parsed.budget);
            }
            saveTransactions();
            saveCategories();
            saveSettings();
            saveBudget();
            applyTheme();
            render();
            showToast('Backup importato');
          }
        );
      } catch {
        showToast('Impossibile leggere il file JSON');
      }
    };
    reader.readAsText(file);
  }

  function resetAllData() {
    openConfirmModal(
      'Cancella tutti i dati',
      'Tutti i movimenti e le categorie personalizzate verranno eliminati in modo permanente.',
      () => {
        state.transactions = [];
        state.categories = structuredClone(DEFAULT_CATEGORIES);
        state.settings.initialBalanceCents = 0;
        state.budget = structuredClone(DEFAULT_BUDGET);
        saveTransactions();
        saveCategories();
        saveSettings();
        saveBudget();
        render();
        showToast('Dati cancellati');
      }
    );
  }

  // ---- Default Date Helper for Selected Month ----
  function defaultDateForSelectedMonth() {
    const cur = currentYearMonth();
    const { year, month } = state.monthsView;
    if (year === cur.year && month === cur.month) return todayLocalISO();
    return toLocalISO(year, month + 1, 1);
  }

  // ---- Event Wiring ----
  function bindEvents() {
    // View navigation
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => setView(btn.dataset.view));
    });
    document.getElementById('brand-home-btn').addEventListener('click', () => setView('home'));
    document.getElementById('go-to-months-btn').addEventListener('click', () => setView('months'));
    document.getElementById('home-current-month-link').addEventListener('click', () => {
      const cur = currentYearMonth();
      state.monthsView.year = cur.year;
      state.monthsView.month = cur.month;
      state.monthsView.filterCategoryId = null;
      setView('months');
    });

    // Theme
    document.getElementById('theme-toggle-btn').addEventListener('click', cycleTheme);
    document.getElementById('theme-select').addEventListener('change', (e) => {
      state.settings.theme = e.target.value;
      saveSettings();
      applyTheme();
    });

    // Home Quick Add Buttons
    document.getElementById('btn-add-income').addEventListener('click', () => openTxModal({ type: 'income' }));
    document.getElementById('btn-add-expense').addEventListener('click', () => openTxModal({ type: 'expense' }));

    // Months View Switcher & Actions
    document.getElementById('prev-month-btn').addEventListener('click', () => {
      const prev = addMonths(state.monthsView.year, state.monthsView.month, -1);
      state.monthsView.year = prev.year;
      state.monthsView.month = prev.month;
      state.monthsView.filterCategoryId = null;
      renderMonths();
    });
    document.getElementById('next-month-btn').addEventListener('click', () => {
      const next = addMonths(state.monthsView.year, state.monthsView.month, 1);
      state.monthsView.year = next.year;
      state.monthsView.month = next.month;
      state.monthsView.filterCategoryId = null;
      renderMonths();
    });
    document.getElementById('jump-current-month-btn').addEventListener('click', () => {
      const cur = currentYearMonth();
      state.monthsView.year = cur.year;
      state.monthsView.month = cur.month;
      state.monthsView.filterCategoryId = null;
      renderMonths();
    });
    document.getElementById('month-picker-trigger').addEventListener('click', openMonthPicker);

    document.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.monthsView.filterType = btn.dataset.filter;
        if (btn.dataset.filter !== 'expense') state.monthsView.filterCategoryId = null;
        renderMonths();
      });
    });
    document.getElementById('clear-cat-filter-btn').addEventListener('click', () => {
      state.monthsView.filterCategoryId = null;
      state.monthsView.filterType = 'all';
      renderMonths();
    });
    document.getElementById('month-add-income-btn').addEventListener('click', () => {
      openTxModal({ type: 'income', defaultDate: defaultDateForSelectedMonth() });
    });
    document.getElementById('month-add-expense-btn').addEventListener('click', () => {
      openTxModal({ type: 'expense', defaultDate: defaultDateForSelectedMonth() });
    });

    // Month Picker Modal
    document.getElementById('month-picker-close').addEventListener('click', () => {
      document.getElementById('month-picker-backdrop').hidden = true;
    });
    document.getElementById('picker-prev-year').addEventListener('click', () => {
      state.monthPickerYear -= 1;
      renderMonthPicker();
    });
    document.getElementById('picker-next-year').addEventListener('click', () => {
      state.monthPickerYear += 1;
      renderMonthPicker();
    });

    // Categories View
    document.querySelectorAll('[data-cat-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.categoriesTab = btn.dataset.catTab;
        renderCategories();
      });
    });
    document.getElementById('btn-new-category').addEventListener('click', () => {
      openCatModal({ defaultType: state.categoriesTab, returnToTxModal: false });
    });

    // Transaction Modal
    document.getElementById('tx-modal-close').addEventListener('click', closeTxModal);
    document.querySelectorAll('[data-tx-type]').forEach((btn) => {
      btn.addEventListener('click', () => setTxModalType(btn.dataset.txType));
    });
    document.getElementById('tx-quick-new-cat').addEventListener('click', () => {
      openCatModal({ defaultType: state.txModal.type, returnToTxModal: true });
    });
    document.getElementById('tx-bucket-select').addEventListener('change', (e) => {
      state.txModal.budgetBucketId = e.target.value;
    });
    document.getElementById('tx-form').addEventListener('submit', handleTxSubmit);
    document.getElementById('tx-delete-btn').addEventListener('click', handleTxDelete);

    // Budget View & Modals
    document.getElementById('budget-prev-month-btn').addEventListener('click', () => {
      const prev = addMonths(state.budgetView.year, state.budgetView.month, -1);
      state.budgetView.year = prev.year;
      state.budgetView.month = prev.month;
      renderBudget();
    });
    document.getElementById('budget-next-month-btn').addEventListener('click', () => {
      const next = addMonths(state.budgetView.year, state.budgetView.month, 1);
      state.budgetView.year = next.year;
      state.budgetView.month = next.month;
      renderBudget();
    });
    document.getElementById('budget-reset-selection-btn').addEventListener('click', () => {
      state.budgetView.selectedBucketId = null;
      renderBudget();
    });
    document.getElementById('budget-donut-center').addEventListener('click', () => {
      if (state.budgetView.selectedBucketId) {
        state.budgetView.selectedBucketId = null;
        renderBudget();
      } else {
        openBudgetConfigModal();
      }
    });
    document.getElementById('btn-edit-budget-amount').addEventListener('click', openBudgetConfigModal);
    document.getElementById('budget-config-close').addEventListener('click', () => {
      document.getElementById('budget-config-backdrop').hidden = true;
    });
    document.querySelectorAll('[data-budget-mode]').forEach((btn) => {
      btn.addEventListener('click', () => setBudgetConfigMode(btn.dataset.budgetMode));
    });
    document.getElementById('budget-config-form').addEventListener('submit', handleBudgetConfigSubmit);
    document.getElementById('preset-60-30-10').addEventListener('click', () => applyBudgetPreset(60, 30, 10));
    document.getElementById('preset-50-30-20').addEventListener('click', () => applyBudgetPreset(50, 30, 20));

    document.getElementById('btn-new-bucket').addEventListener('click', () => openBucketModal());
    document.getElementById('bucket-modal-close').addEventListener('click', () => {
      document.getElementById('budget-bucket-backdrop').hidden = true;
    });
    const pctInput = document.getElementById('bucket-percent-input');
    const pctSlider = document.getElementById('bucket-percent-slider');
    pctInput.addEventListener('input', () => {
      const v = Math.max(1, Math.min(100, Math.round(Number(pctInput.value) || 1)));
      pctSlider.value = String(v);
    });
    pctSlider.addEventListener('input', () => {
      pctInput.value = pctSlider.value;
    });
    document.getElementById('bucket-emoji-input').addEventListener('input', renderBucketModalPickers);
    document.getElementById('bucket-form').addEventListener('submit', handleBucketSubmit);
    document.getElementById('bucket-delete-btn').addEventListener('click', handleBucketDelete);

    // Category Modal
    document.getElementById('cat-modal-close').addEventListener('click', closeCatModal);
    document.querySelectorAll('[data-cat-form-type]').forEach((btn) => {
      btn.addEventListener('click', () => setCatModalType(btn.dataset.catFormType));
    });
    document.getElementById('cat-emoji-custom').addEventListener('input', renderCatEmojiAndColorPickers);
    document.getElementById('cat-form').addEventListener('submit', handleCatSubmit);
    document.getElementById('cat-delete-btn').addEventListener('click', handleCatDelete);

    // Balance Modal
    document.getElementById('btn-edit-initial-balance').addEventListener('click', openBalanceModal);
    document.getElementById('balance-modal-close').addEventListener('click', () => {
      document.getElementById('balance-modal-backdrop').hidden = true;
    });
    document.getElementById('balance-form').addEventListener('submit', handleBalanceSubmit);

    // Confirm Modal
    document.getElementById('confirm-modal-close').addEventListener('click', closeConfirmModal);
    document.getElementById('confirm-cancel-btn').addEventListener('click', closeConfirmModal);
    document.getElementById('confirm-ok-btn').addEventListener('click', () => {
      const fn = confirmCallback;
      closeConfirmModal();
      if (fn) fn();
    });

    // Backup / Reset
    document.getElementById('btn-export-json').addEventListener('click', exportBackup);
    document.getElementById('input-import-json').addEventListener('change', (e) => {
      importBackup(e.target.files[0]);
      e.target.value = '';
    });
    document.getElementById('btn-reset-all').addEventListener('click', resetAllData);

    // Close modals when clicking backdrop
    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });

    // Keyboard shortcuts (great on Mac)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((b) => {
          b.hidden = true;
        });
        return;
      }

      const anyModalOpen = [...document.querySelectorAll('.modal-backdrop')].some((b) => !b.hidden);
      const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (anyModalOpen || isTyping) return;

      if (state.view === 'months') {
        if (e.key === 'ArrowLeft') document.getElementById('prev-month-btn').click();
        if (e.key === 'ArrowRight') document.getElementById('next-month-btn').click();
      }
      if (e.key.toLowerCase() === 'e') openTxModal({ type: 'income' });
      if (e.key.toLowerCase() === 'u') openTxModal({ type: 'expense' });
    });
  }

  // ---- Service Worker Registration ----
  function registerSW() {
    if (!('serviceWorker' in navigator)) return;

    let refreshing = false;
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || refreshing) return;
      refreshing = true;
      window.location.reload();
    });

    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          const checkUpdate = () => reg.update().catch(() => {});
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') checkUpdate();
          });
          window.addEventListener('pageshow', checkUpdate);
        })
        .catch(() => {
          // Ignore if served from file:// or unsupported context
        });
    });
  }

  // ---- Init ----
  loadState();
  applyTheme();
  bindEvents();
  render();
  registerSW();
})();
