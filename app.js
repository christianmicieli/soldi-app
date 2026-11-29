(() => {
  'use strict';

  const STORAGE_KEYS = {
    transactions: 'soldi_transactions_v1',
    categories: 'soldi_categories_v1',
    settings: 'soldi_settings_v1'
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
    { id: 'exp_altro', name: 'Altro', icon: '📦', color: '#6b7280', type: 'expense' },
    // Income categories
    { id: 'inc_stipendio', name: 'Stipendio', icon: '💼', color: '#10b981', type: 'income' },
    { id: 'inc_extra', name: 'Extra / Freelance', icon: '💻', color: '#3b82f6', type: 'income' },
    { id: 'inc_regalo', name: 'Regalo / Rimborso', icon: '🎁', color: '#f59e0b', type: 'income' },
    { id: 'inc_investimenti', name: 'Investimenti', icon: '📈', color: '#8b5cf6', type: 'income' },
    { id: 'inc_altro', name: 'Altro', icon: '💰', color: '#6b7280', type: 'income' }
  ];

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
    view: 'home', // 'home' | 'months' | 'categories'
    transactions: [],
    categories: [],
    settings: {
      initialBalanceCents: 0,
      theme: 'system'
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
      openedFromCatCreate: false
    },
    catModal: {
      editingId: null,
      type: 'expense',
      color: COLOR_PRESETS[0],
      returnToTxModal: false
    },
    monthPickerYear: nowYM.year
  };

  // ---- Storage ----
  function loadState() {
    try {
      const rawTx = localStorage.getItem(STORAGE_KEYS.transactions);
      const rawCat = localStorage.getItem(STORAGE_KEYS.categories);
      const rawSet = localStorage.getItem(STORAGE_KEYS.settings);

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
    } catch {
      state.transactions = [];
      state.categories = structuredClone(DEFAULT_CATEGORIES);
      state.settings = { initialBalanceCents: 0, theme: 'system' };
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

  function render() {
    if (state.view === 'home') renderHome();
    else if (state.view === 'months') renderMonths();
    else if (state.view === 'categories') renderCategories();
  }

  // ---- Transaction Modal ----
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
      document.getElementById('tx-modal-title').textContent = 'Modifica movimento';
      amountInput.value = (editingTx.amountCents / 100).toFixed(2).replace('.', ',');
      noteInput.value = editingTx.note || '';
      dateInput.value = editingTx.date || todayLocalISO();
      delBtn.hidden = false;
      setTxModalType(editingTx.type);
    } else {
      state.txModal.editingId = null;
      state.txModal.selectedCategoryId = null;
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

    if (state.txModal.editingId) {
      const idx = state.transactions.findIndex((t) => t.id === state.txModal.editingId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          type: state.txModal.type,
          amountCents,
          categoryId: cat ? cat.id : null,
          categoryFallbackName: cat ? cat.name : 'Altro',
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
    const emojiGrid = document.getElementById('cat-emoji-grid');
    const emojiInput = document.getElementById('cat-emoji-custom');
    emojiGrid.innerHTML = '';

    for (const em of EMOJI_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emoji-opt';
      if (emojiInput.value === em) btn.classList.add('is-selected');
      btn.textContent = em;
      btn.addEventListener('click', () => {
        emojiInput.value = em;
        renderCatEmojiAndColorPickers();
      });
      emojiGrid.appendChild(btn);
    }

    const colorGrid = document.getElementById('cat-color-grid');
    colorGrid.innerHTML = '';
    for (const col of COLOR_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'color-opt';
      btn.style.background = col;
      if (state.catModal.color === col) btn.classList.add('is-selected');
      btn.setAttribute('aria-label', `Colore ${col}`);
      btn.addEventListener('click', () => {
        state.catModal.color = col;
        renderCatEmojiAndColorPickers();
      });
      colorGrid.appendChild(btn);
    }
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
        saveTransactions();
        saveCategories();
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

  // ---- Export / Import / Reset ----
  function exportBackup() {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      transactions: state.transactions,
      categories: state.categories,
      settings: state.settings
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
            saveTransactions();
            saveCategories();
            saveSettings();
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
        saveTransactions();
        saveCategories();
        saveSettings();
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
    document.getElementById('tx-form').addEventListener('submit', handleTxSubmit);
    document.getElementById('tx-delete-btn').addEventListener('click', handleTxDelete);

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
