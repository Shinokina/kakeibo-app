(() => {
  'use strict';

  const STORAGE_KEYS = {
    EXPENSES: 'kakeibo_expenses_v1',
    CATEGORIES: 'kakeibo_categories_v1',
    STORES: 'kakeibo_stores_v1',
  };

  const COLOR_PALETTE = [
    '#10b981',
    '#f59e0b',
    '#3b82f6',
    '#6366f1',
    '#ec4899',
    '#8b5cf6',
    '#ef4444',
    '#0ea5e9',
    '#14b8a6',
    '#84cc16',
    '#f97316',
    '#64748b',
  ];

  const DEFAULT_CATEGORIES = [
    { name: '食費', color: '#10b981' },
    { name: '外食', color: '#f59e0b' },
    { name: '日用品', color: '#3b82f6' },
    { name: '交通費', color: '#6366f1' },
    { name: '趣味・娯楽', color: '#ec4899' },
    { name: '衣服・美容', color: '#8b5cf6' },
    { name: '医療・健康', color: '#ef4444' },
    { name: '住居・光熱費', color: '#0ea5e9' },
    { name: '通信費', color: '#14b8a6' },
    { name: 'その他', color: '#64748b' },
  ];

  const WEEKDAYS_JA = ['日', '月', '火', '水', '木', '金', '土'];

  const VIEW_TITLES = {
    summary: 'シンプル家計簿',
    input: '支出を記録',
    settings: '設定',
  };

  // Application State
  const state = {
    expenses: [],
    categories: [],
    stores: [],
    currentView: 'summary',
    currentMonth: getMonthKey(new Date()),
    selectedCategoryFilter: null,
    selectedNewCategoryColor: COLOR_PALETTE[0],
    confirmCallback: null,
    calc: {
      targetInput: null,
      expression: '0',
      lastFormula: '',
      justEvaluated: false,
      errorMessage: '',
    },
  };

  // Cached DOM elements
  const dom = {};

  function cacheDom() {
    dom.headerTitle = document.getElementById('headerTitle');
    dom.quickAddBtn = document.getElementById('quickAddBtn');

    dom.views = {
      summary: document.getElementById('view-summary'),
      input: document.getElementById('view-input'),
      settings: document.getElementById('view-settings'),
    };
    dom.navItems = Array.from(document.querySelectorAll('.nav-item'));

    // Summary view
    dom.prevMonthBtn = document.getElementById('prevMonthBtn');
    dom.nextMonthBtn = document.getElementById('nextMonthBtn');
    dom.currentMonthLabel = document.getElementById('currentMonthLabel');
    dom.backToCurrentMonthBtn = document.getElementById('backToCurrentMonthBtn');
    dom.summaryCaption = document.getElementById('summaryCaption');
    dom.monthlyTotalAmount = document.getElementById('monthlyTotalAmount');
    dom.monthlyExpenseCount = document.getElementById('monthlyExpenseCount');
    dom.categoryDonutSvg = document.getElementById('categoryDonutSvg');
    dom.categoryBreakdownList = document.getElementById('categoryBreakdownList');
    dom.filteredCountLabel = document.getElementById('filteredCountLabel');
    dom.activeFilterBanner = document.getElementById('activeFilterBanner');
    dom.activeFilterName = document.getElementById('activeFilterName');
    dom.clearFilterBtn = document.getElementById('clearFilterBtn');
    dom.transactionsList = document.getElementById('transactionsList');

    // Input view
    dom.expenseForm = document.getElementById('expenseForm');
    dom.inputAmount = document.getElementById('inputAmount');
    dom.openInputCalcBtn = document.getElementById('openInputCalcBtn');
    dom.inputDate = document.getElementById('inputDate');
    dom.inputCategoryChips = document.getElementById('inputCategoryChips');
    dom.inputCategory = document.getElementById('inputCategory');
    dom.inputStore = document.getElementById('inputStore');
    dom.clearInputStoreBtn = document.getElementById('clearInputStoreBtn');
    dom.inputStoreSuggestions = document.getElementById('inputStoreSuggestions');
    dom.inputMemo = document.getElementById('inputMemo');

    // Settings view
    dom.settingsCategoryCount = document.getElementById('settingsCategoryCount');
    dom.addCategoryForm = document.getElementById('addCategoryForm');
    dom.newCategoryName = document.getElementById('newCategoryName');
    dom.newCategoryColorSwatches = document.getElementById('newCategoryColorSwatches');
    dom.settingsCategoryList = document.getElementById('settingsCategoryList');
    dom.settingsStoreCount = document.getElementById('settingsStoreCount');
    dom.settingsStoreList = document.getElementById('settingsStoreList');
    dom.exportCsvBtn = document.getElementById('exportCsvBtn');
    dom.exportJsonBtn = document.getElementById('exportJsonBtn');
    dom.importJsonInput = document.getElementById('importJsonInput');
    dom.storageMetaInfo = document.getElementById('storageMetaInfo');

    // Edit modal
    dom.editModal = document.getElementById('editModal');
    dom.closeEditModalBtn = document.getElementById('closeEditModalBtn');
    dom.editExpenseForm = document.getElementById('editExpenseForm');
    dom.editId = document.getElementById('editId');
    dom.editAmount = document.getElementById('editAmount');
    dom.openEditCalcBtn = document.getElementById('openEditCalcBtn');
    dom.editDate = document.getElementById('editDate');
    dom.editCategoryChips = document.getElementById('editCategoryChips');
    dom.editCategory = document.getElementById('editCategory');
    dom.editStore = document.getElementById('editStore');
    dom.clearEditStoreBtn = document.getElementById('clearEditStoreBtn');
    dom.editStoreSuggestions = document.getElementById('editStoreSuggestions');
    dom.editMemo = document.getElementById('editMemo');
    dom.deleteExpenseBtn = document.getElementById('deleteExpenseBtn');

    // Calculator modal
    dom.calcModal = document.getElementById('calcModal');
    dom.closeCalcModalBtn = document.getElementById('closeCalcModalBtn');
    dom.calcExpression = document.getElementById('calcExpression');
    dom.calcDisplay = document.getElementById('calcDisplay');
    dom.calcHint = document.getElementById('calcHint');
    dom.calcKeypad = document.getElementById('calcKeypad');
    dom.cancelCalcBtn = document.getElementById('cancelCalcBtn');
    dom.applyCalcBtn = document.getElementById('applyCalcBtn');

    // Confirm modal
    dom.confirmModal = document.getElementById('confirmModal');
    dom.confirmTitle = document.getElementById('confirmTitle');
    dom.confirmMessage = document.getElementById('confirmMessage');
    dom.confirmCancelBtn = document.getElementById('confirmCancelBtn');
    dom.confirmOkBtn = document.getElementById('confirmOkBtn');

    // Toast
    dom.toast = document.getElementById('toast');
  }

  // ---------- Date & Format Helpers ----------

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function getTodayString() {
    const now = new Date();
    return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  }

  function getMonthKey(date) {
    return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
  }

  function shiftMonth(monthKey, delta) {
    const [y, m] = monthKey.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    return getMonthKey(d);
  }

  function formatMonthLabel(monthKey) {
    const [y, m] = monthKey.split('-').map(Number);
    return `${y}年${m}月`;
  }

  function formatDateHeader(dateStr) {
    const parts = dateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
    const [y, m, d] = parts;
    const date = new Date(y, m - 1, d);
    const weekday = WEEKDAYS_JA[date.getDay()] || '';
    return `${m}月${d}日 (${weekday})`;
  }

  function formatYen(amount) {
    return `¥${Number(amount || 0).toLocaleString('ja-JP')}`;
  }

  function sanitizeAmountString(raw) {
    if (typeof raw !== 'string') raw = String(raw ?? '');
    const halfWidth = raw.replace(/[０-９]/g, (ch) =>
      String.fromCharCode(ch.charCodeAt(0) - 0xfee0)
    );
    return halfWidth.replace(/[^0-9]/g, '');
  }

  function parseAmount(raw) {
    const digits = sanitizeAmountString(raw);
    if (!digits) return 0;
    const num = Number.parseInt(digits, 10);
    return Number.isFinite(num) && num > 0 ? num : 0;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function generateId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `exp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function getFileTimestamp() {
    const now = new Date();
    return `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  }

  // ---------- Storage ----------

  function loadStorage() {
    try {
      const rawExpenses = localStorage.getItem(STORAGE_KEYS.EXPENSES);
      const parsedExpenses = rawExpenses ? JSON.parse(rawExpenses) : [];
      state.expenses = Array.isArray(parsedExpenses)
        ? parsedExpenses.filter(isValidExpense)
        : [];
    } catch {
      state.expenses = [];
    }

    try {
      const rawCategories = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
      if (rawCategories) {
        const parsedCategories = JSON.parse(rawCategories);
        if (Array.isArray(parsedCategories) && parsedCategories.length > 0) {
          state.categories = parsedCategories
            .filter((c) => c && typeof c.name === 'string' && c.name.trim())
            .map((c, idx) => ({
              name: c.name.trim(),
              color: typeof c.color === 'string' && c.color ? c.color : COLOR_PALETTE[idx % COLOR_PALETTE.length],
            }));
        }
      }
      if (state.categories.length === 0) {
        state.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
        saveCategories();
      }
    } catch {
      state.categories = DEFAULT_CATEGORIES.map((c) => ({ ...c }));
    }

    try {
      const rawStores = localStorage.getItem(STORAGE_KEYS.STORES);
      const parsedStores = rawStores ? JSON.parse(rawStores) : [];
      state.stores = Array.isArray(parsedStores)
        ? parsedStores.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
        : [];
    } catch {
      state.stores = [];
    }
  }

  function isValidExpense(item) {
    return (
      item &&
      typeof item === 'object' &&
      typeof item.id === 'string' &&
      typeof item.date === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
      typeof item.category === 'string' &&
      item.category.trim().length > 0 &&
      typeof item.amount === 'number' &&
      Number.isFinite(item.amount) &&
      item.amount > 0
    );
  }

  function saveExpenses() {
    try {
      localStorage.setItem(STORAGE_KEYS.EXPENSES, JSON.stringify(state.expenses));
    } catch {
      showToast('保存に失敗しました（ブラウザの容量を確認してください）');
    }
  }

  function saveCategories() {
    try {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(state.categories));
    } catch {
      showToast('費用項目の保存に失敗しました');
    }
  }

  function saveStores() {
    try {
      localStorage.setItem(STORAGE_KEYS.STORES, JSON.stringify(state.stores));
    } catch {
      showToast('店名の保存に失敗しました');
    }
  }

  function registerStoreName(rawName) {
    const trimmed = String(rawName ?? '').trim();
    if (!trimmed) return;
    // Move to front (most recently used first) without duplicates
    state.stores = [trimmed, ...state.stores.filter((s) => s !== trimmed)];
    saveStores();
  }

  function getCategoryColor(categoryName) {
    const found = state.categories.find((c) => c.name === categoryName);
    return found ? found.color : '#64748b';
  }

  // ---------- Toast & Confirm ----------

  let toastTimer = null;
  function showToast(message) {
    dom.toast.textContent = message;
    dom.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      dom.toast.classList.remove('show');
    }, 2400);
  }

  function openConfirm({ title, message, okText = '削除する', okClass = 'btn-danger', onConfirm }) {
    dom.confirmTitle.textContent = title;
    dom.confirmMessage.textContent = message;
    dom.confirmOkBtn.textContent = okText;
    dom.confirmOkBtn.className = `btn flex-1 ${okClass}`;
    state.confirmCallback = onConfirm;
    dom.confirmModal.classList.remove('hidden');
  }

  function closeConfirm() {
    dom.confirmModal.classList.add('hidden');
    state.confirmCallback = null;
  }

  // ---------- Navigation ----------

  function switchView(viewName) {
    if (!dom.views[viewName]) return;
    state.currentView = viewName;

    Object.entries(dom.views).forEach(([key, el]) => {
      el.classList.toggle('active', key === viewName);
    });

    dom.navItems.forEach((btn) => {
      const isActive = btn.dataset.view === viewName;
      btn.classList.toggle('active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    dom.headerTitle.textContent = VIEW_TITLES[viewName] || 'シンプル家計簿';
    dom.quickAddBtn.classList.toggle('hidden', viewName === 'input');

    if (viewName === 'summary') {
      renderSummaryView();
    } else if (viewName === 'input') {
      renderInputCategoryChips(dom.inputCategory.value || (state.categories[0]?.name ?? ''));
    } else if (viewName === 'settings') {
      renderSettingsView();
    }

    window.scrollTo(0, 0);
  }

  // ---------- Summary & Transactions Rendering ----------

  function getMonthlyExpenses(monthKey) {
    return state.expenses.filter((e) => e.date.startsWith(`${monthKey}-`));
  }

  function renderSummaryView() {
    const todayMonth = getMonthKey(new Date());
    const monthLabel = formatMonthLabel(state.currentMonth);
    dom.currentMonthLabel.textContent = monthLabel;
    dom.summaryCaption.textContent =
      state.currentMonth === todayMonth ? '今月の支出合計' : `${monthLabel}の支出合計`;
    dom.backToCurrentMonthBtn.classList.toggle('hidden', state.currentMonth === todayMonth);

    const monthExpenses = getMonthlyExpenses(state.currentMonth);
    const totalAmount = monthExpenses.reduce((sum, e) => sum + e.amount, 0);

    dom.monthlyTotalAmount.textContent = formatYen(totalAmount);
    dom.monthlyExpenseCount.textContent = `${monthExpenses.length}件の明細`;

    // Aggregate by category
    const map = new Map();
    for (const exp of monthExpenses) {
      const entry = map.get(exp.category) || {
        name: exp.category,
        color: getCategoryColor(exp.category),
        amount: 0,
        count: 0,
      };
      entry.amount += exp.amount;
      entry.count += 1;
      map.set(exp.category, entry);
    }

    const breakdown = Array.from(map.values())
      .sort((a, b) => b.amount - a.amount)
      .map((item) => ({
        ...item,
        percent: totalAmount > 0 ? (item.amount / totalAmount) * 100 : 0,
      }));

    // Clear stale filter if selected category has no records in this month
    if (
      state.selectedCategoryFilter &&
      !breakdown.some((b) => b.name === state.selectedCategoryFilter)
    ) {
      state.selectedCategoryFilter = null;
    }

    renderDonutChart(breakdown, totalAmount);
    renderCategoryBreakdown(breakdown);
    renderTransactionsList(monthExpenses);
  }

  function renderDonutChart(breakdown, totalAmount) {
    const r = 42;
    const cx = 60;
    const cy = 60;
    const circumference = 2 * Math.PI * r;

    if (totalAmount <= 0 || breakdown.length === 0) {
      dom.categoryDonutSvg.innerHTML = `
        <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#e5e7eb" stroke-width="18"></circle>
      `;
      return;
    }

    let offset = 0;
    const segments = breakdown.map((item) => {
      const segLength = (item.amount / totalAmount) * circumference;
      const isSelected = state.selectedCategoryFilter === item.name;
      const isDimmed = state.selectedCategoryFilter && !isSelected;
      const strokeWidth = isSelected ? 21 : 18;
      const opacity = isDimmed ? 0.28 : 1;

      const segmentSvg = `
        <circle
          cx="${cx}"
          cy="${cy}"
          r="${r}"
          fill="none"
          stroke="${escapeHtml(item.color)}"
          stroke-width="${strokeWidth}"
          stroke-dasharray="${segLength} ${circumference - segLength}"
          stroke-dashoffset="${-offset}"
          opacity="${opacity}"
          transform="rotate(-90 ${cx} ${cy})"
        ></circle>
      `;
      offset += segLength;
      return segmentSvg;
    });

    dom.categoryDonutSvg.innerHTML = segments.join('');
  }

  function renderCategoryBreakdown(breakdown) {
    if (breakdown.length === 0) {
      dom.categoryBreakdownList.innerHTML = `
        <div class="empty-state">
          <p>この月の支出はまだありません</p>
        </div>
      `;
      return;
    }

    dom.categoryBreakdownList.innerHTML = breakdown
      .map((item) => {
        const isSelected = state.selectedCategoryFilter === item.name;
        const isDimmed = Boolean(state.selectedCategoryFilter) && !isSelected;
        const classes = ['breakdown-item'];
        if (isSelected) classes.push('selected');
        if (isDimmed) classes.push('dimmed');

        const percentText = `${item.percent.toFixed(1)}%`;
        const barWidth = Math.max(item.percent, 2);

        return `
          <button
            type="button"
            class="${classes.join(' ')}"
            data-category="${escapeHtml(item.name)}"
            aria-pressed="${isSelected ? 'true' : 'false'}"
          >
            <div class="breakdown-row-top">
              <div class="breakdown-name-wrap">
                <span class="color-dot" style="background-color: ${escapeHtml(item.color)}"></span>
                <span class="breakdown-name">${escapeHtml(item.name)}</span>
                <span class="breakdown-item-count">(${item.count}件)</span>
              </div>
              <div class="breakdown-values">
                <span class="breakdown-amount">${formatYen(item.amount)}</span>
                <span class="breakdown-percent">${percentText}</span>
              </div>
            </div>
            <div class="breakdown-bar-track">
              <div
                class="breakdown-bar-fill"
                style="width: ${barWidth.toFixed(1)}%; background-color: ${escapeHtml(item.color)}"
              ></div>
            </div>
          </button>
        `;
      })
      .join('');
  }

  function renderTransactionsList(monthExpenses) {
    const filtered = state.selectedCategoryFilter
      ? monthExpenses.filter((e) => e.category === state.selectedCategoryFilter)
      : monthExpenses;

    dom.filteredCountLabel.textContent = `${filtered.length}件`;

    if (state.selectedCategoryFilter) {
      dom.activeFilterBanner.classList.remove('hidden');
      dom.activeFilterName.textContent = state.selectedCategoryFilter;
    } else {
      dom.activeFilterBanner.classList.add('hidden');
    }

    if (filtered.length === 0) {
      dom.transactionsList.innerHTML = `
        <div class="empty-state">
          <p>${state.selectedCategoryFilter ? '該当する明細がありません' : '支出を記録してみましょう'}</p>
          ${
            !state.selectedCategoryFilter
              ? '<button type="button" class="btn btn-primary" id="emptyAddBtn">支出を記録する</button>'
              : ''
          }
        </div>
      `;
      const emptyAddBtn = document.getElementById('emptyAddBtn');
      if (emptyAddBtn) {
        emptyAddBtn.addEventListener('click', () => switchView('input'));
      }
      return;
    }

    // Sort by date descending, then newest createdAt first
    const sorted = [...filtered].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    // Group by date
    const groups = new Map();
    for (const exp of sorted) {
      if (!groups.has(exp.date)) groups.set(exp.date, []);
      groups.get(exp.date).push(exp);
    }

    const html = Array.from(groups.entries())
      .map(([dateStr, items]) => {
        const dayTotal = items.reduce((sum, e) => sum + e.amount, 0);
        const itemsHtml = items
          .map((exp) => {
            const color = getCategoryColor(exp.category);
            const storeDisplay = exp.store ? escapeHtml(exp.store) : '<span style="color:#9ca3af">店名なし</span>';
            const memoHtml = exp.memo
              ? `<div class="tx-memo">${escapeHtml(exp.memo)}</div>`
              : '';

            return `
              <button type="button" class="transaction-item" data-expense-id="${escapeHtml(exp.id)}">
                <div class="tx-left">
                  <span class="tx-color-bar" style="background-color: ${escapeHtml(color)}"></span>
                  <div class="tx-meta">
                    <div class="tx-top-line">
                      <span class="tx-category-badge">${escapeHtml(exp.category)}</span>
                      <span class="tx-store">${storeDisplay}</span>
                    </div>
                    ${memoHtml}
                  </div>
                </div>
                <div class="tx-right">
                  <span class="tx-amount">${formatYen(exp.amount)}</span>
                  <svg class="tx-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="9 18 15 12 9 6"></polyline>
                  </svg>
                </div>
              </button>
            `;
          })
          .join('');

        return `
          <div class="date-group">
            <div class="date-group-header">
              <span>${escapeHtml(formatDateHeader(dateStr))}</span>
              <span>小計 ${formatYen(dayTotal)}</span>
            </div>
            ${itemsHtml}
          </div>
        `;
      })
      .join('');

    dom.transactionsList.innerHTML = html;
  }

  // ---------- Category Chips (Input & Edit) ----------

  function renderCategoryChips(containerEl, hiddenInputEl, selectedName, includeExtraCategory = null) {
    const list = state.categories.map((c) => ({ ...c }));
    if (
      includeExtraCategory &&
      !list.some((c) => c.name === includeExtraCategory)
    ) {
      list.push({ name: includeExtraCategory, color: '#64748b' });
    }

    const effectiveSelected =
      selectedName && list.some((c) => c.name === selectedName)
        ? selectedName
        : list[0]?.name ?? '';

    hiddenInputEl.value = effectiveSelected;

    containerEl.innerHTML = list
      .map((cat) => {
        const isSelected = cat.name === effectiveSelected;
        return `
          <button
            type="button"
            class="category-chip${isSelected ? ' selected' : ''}"
            role="radio"
            aria-checked="${isSelected ? 'true' : 'false'}"
            data-category-value="${escapeHtml(cat.name)}"
          >
            <span class="color-dot" style="background-color: ${escapeHtml(cat.color)}"></span>
            <span>${escapeHtml(cat.name)}</span>
          </button>
        `;
      })
      .join('');
  }

  function renderInputCategoryChips(selectedName) {
    renderCategoryChips(dom.inputCategoryChips, dom.inputCategory, selectedName);
  }

  function renderEditCategoryChips(selectedName) {
    renderCategoryChips(dom.editCategoryChips, dom.editCategory, selectedName, selectedName);
  }

  // ---------- Store Name Autocomplete ----------

  function setupStoreAutocomplete(inputEl, dropdownEl, clearBtnEl) {
    function updateClearButton() {
      clearBtnEl.classList.toggle('hidden', inputEl.value.length === 0);
    }

    function renderSuggestions() {
      const query = inputEl.value.trim().toLowerCase();
      const matches = state.stores
        .filter((store) => !query || store.toLowerCase().includes(query))
        .slice(0, 12);

      if (matches.length === 0) {
        dropdownEl.classList.add('hidden');
        dropdownEl.innerHTML = '';
        return;
      }

      dropdownEl.innerHTML = matches
        .map(
          (store) => `
            <button type="button" class="suggest-option" role="option" data-store-value="${escapeHtml(store)}">
              <span>${escapeHtml(store)}</span>
              <span class="suggest-hint">候補</span>
            </button>
          `
        )
        .join('');
      dropdownEl.classList.remove('hidden');
    }

    let hideTimer = null;

    function cancelHide() {
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
    }

    function hideSuggestions() {
      cancelHide();
      dropdownEl.classList.add('hidden');
    }

    inputEl.addEventListener('focus', () => {
      cancelHide();
      updateClearButton();
      renderSuggestions();
    });

    inputEl.addEventListener('input', () => {
      cancelHide();
      updateClearButton();
      renderSuggestions();
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        hideSuggestions();
      }
    });

    inputEl.addEventListener('blur', () => {
      cancelHide();
      hideTimer = setTimeout(hideSuggestions, 180);
    });

    // Prevent input blur while interacting/scrolling dropdown
    dropdownEl.addEventListener('mousedown', (e) => {
      e.preventDefault();
    });

    dropdownEl.addEventListener('touchstart', () => {
      cancelHide();
    }, { passive: true });

    dropdownEl.addEventListener('click', (e) => {
      const option = e.target.closest('.suggest-option');
      if (!option) return;
      inputEl.value = option.dataset.storeValue || '';
      updateClearButton();
      hideSuggestions();
    });

    document.addEventListener('click', (e) => {
      if (e.target !== inputEl && !dropdownEl.contains(e.target) && e.target !== clearBtnEl) {
        hideSuggestions();
      }
    });

    clearBtnEl.addEventListener('click', () => {
      inputEl.value = '';
      updateClearButton();
      inputEl.focus();
      renderSuggestions();
    });

    return { updateClearButton, hideSuggestions };
  }

  // ---------- Calculator ----------

  const CALC_OP_SYMBOLS = {
    '+': '＋',
    '-': '−',
    '*': '×',
    '/': '÷',
  };

  function isCalcOperator(ch) {
    return ch === '+' || ch === '-' || ch === '*' || ch === '/';
  }

  function formatCalcNumberToken(token) {
    if (!token) return '';
    const isNegative = token.startsWith('-');
    const unsigned = isNegative ? token.slice(1) : token;
    const dotIndex = unsigned.indexOf('.');
    const intPart = dotIndex === -1 ? unsigned : unsigned.slice(0, dotIndex);
    const decPart = dotIndex === -1 ? '' : unsigned.slice(dotIndex);
    const formattedInt = intPart ? Number(intPart).toLocaleString('ja-JP') : '0';
    return `${isNegative ? '-' : ''}${formattedInt}${decPart}`;
  }

  function formatCalcExpression(expr) {
    if (!expr) return '0';
    const parts = [];
    let i = 0;
    while (i < expr.length) {
      const ch = expr[i];
      if (isCalcOperator(ch) && !(ch === '-' && i === 0)) {
        parts.push(` ${CALC_OP_SYMBOLS[ch]} `);
        i += 1;
      } else {
        let num = '';
        if (ch === '-' && i === 0) {
          num += '-';
          i += 1;
        }
        while (i < expr.length && !isCalcOperator(expr[i])) {
          num += expr[i];
          i += 1;
        }
        parts.push(formatCalcNumberToken(num));
      }
    }
    return parts.join('');
  }

  function getCurrentCalcNumberToken(expr) {
    if (!expr) return '';
    let lastOpIdx = -1;
    for (let i = 1; i < expr.length; i += 1) {
      if (isCalcOperator(expr[i])) lastOpIdx = i;
    }
    return expr.slice(lastOpIdx + 1);
  }

  function evaluateCalcExpression(rawExpr) {
    let expr = String(rawExpr || '').trim();
    while (expr.length > 0 && isCalcOperator(expr[expr.length - 1])) {
      expr = expr.slice(0, -1);
    }
    if (!expr || expr === '-') {
      return { ok: true, value: 0 };
    }

    const tokens = [];
    let i = 0;
    while (i < expr.length) {
      const ch = expr[i];
      if (isCalcOperator(ch) && !(ch === '-' && tokens.length === 0)) {
        tokens.push(ch);
        i += 1;
      } else {
        let numStr = '';
        if (ch === '-' && tokens.length === 0) {
          numStr += '-';
          i += 1;
        }
        while (i < expr.length && !isCalcOperator(expr[i])) {
          numStr += expr[i];
          i += 1;
        }
        const num = Number(numStr);
        if (!Number.isFinite(num)) {
          return { ok: false, error: '計算エラー' };
        }
        tokens.push(num);
      }
    }

    if (tokens.length === 0 || typeof tokens[0] !== 'number') {
      return { ok: false, error: '計算エラー' };
    }

    // First pass: * and /
    const addSubTokens = [tokens[0]];
    for (let idx = 1; idx < tokens.length; idx += 2) {
      const op = tokens[idx];
      const nextNum = tokens[idx + 1];
      if (typeof nextNum !== 'number') break;

      if (op === '*' || op === '/') {
        const prevNum = addSubTokens.pop();
        if (op === '/' && nextNum === 0) {
          return { ok: false, error: '0で割ることはできません' };
        }
        const computed = op === '*' ? prevNum * nextNum : prevNum / nextNum;
        if (!Number.isFinite(computed)) {
          return { ok: false, error: '計算エラー' };
        }
        addSubTokens.push(computed);
      } else {
        addSubTokens.push(op, nextNum);
      }
    }

    // Second pass: + and -
    let total = addSubTokens[0];
    for (let idx = 1; idx < addSubTokens.length; idx += 2) {
      const op = addSubTokens[idx];
      const nextNum = addSubTokens[idx + 1];
      if (typeof nextNum !== 'number') break;
      total = op === '+' ? total + nextNum : total - nextNum;
    }

    if (!Number.isFinite(total)) {
      return { ok: false, error: '計算エラー' };
    }

    const cleaned = Math.abs(total) < 1e-12 ? 0 : Number(total.toPrecision(12));
    if (!Number.isFinite(cleaned) || Math.abs(cleaned) > 999999999999) {
      return { ok: false, error: '桁数が大きすぎます' };
    }

    return { ok: true, value: cleaned };
  }

  function renderCalcDisplay() {
    const { expression, lastFormula, errorMessage } = state.calc;

    dom.calcDisplay.classList.remove('is-error', 'is-compact', 'is-xs');

    if (errorMessage) {
      dom.calcExpression.textContent = lastFormula || '\u00A0';
      dom.calcDisplay.textContent = errorMessage;
      dom.calcDisplay.classList.add('is-error');
      dom.calcHint.textContent = '';
      dom.applyCalcBtn.textContent = '金額を反映';
      return;
    }

    const formattedMain = formatCalcExpression(expression);
    dom.calcExpression.textContent = lastFormula || '\u00A0';
    dom.calcDisplay.textContent = formattedMain;

    if (formattedMain.length > 20) {
      dom.calcDisplay.classList.add('is-xs');
    } else if (formattedMain.length > 12) {
      dom.calcDisplay.classList.add('is-compact');
    }

    const hasOperator = /[0-9.][+\-*/]/.test(expression);
    const evalResult = evaluateCalcExpression(expression);

    if (!evalResult.ok) {
      dom.calcHint.textContent = evalResult.error;
      dom.applyCalcBtn.textContent = '金額を反映';
      return;
    }

    const val = evalResult.value;
    const rounded = Math.round(val);
    const hasDecimal = !Number.isInteger(val);
    const formattedVal = val.toLocaleString('ja-JP', { maximumFractionDigits: 8 });

    if (rounded < 0) {
      dom.calcHint.textContent = hasOperator
        ? `＝ ${formattedVal}（0円以上の金額にしてください）`
        : '0円以上の金額にしてください';
    } else if (hasOperator) {
      dom.calcHint.textContent = hasDecimal
        ? `＝ ${formattedVal}（反映時は四捨五入 → ${formatYen(rounded)}）`
        : `＝ ${formattedVal}`;
    } else if (hasDecimal) {
      dom.calcHint.textContent = `反映時は四捨五入されます（${formatYen(rounded)}）`;
    } else {
      dom.calcHint.textContent = '';
    }

    dom.applyCalcBtn.textContent = rounded > 0 ? `${formatYen(rounded)} を反映` : '金額を反映';
  }

  function openCalculator(targetInputEl) {
    if (!targetInputEl) return;
    // Blur active text input so smartphone virtual keyboard hides cleanly
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }

    const initialAmount = parseAmount(targetInputEl.value);
    state.calc.targetInput = targetInputEl;
    state.calc.expression = initialAmount > 0 ? String(initialAmount) : '0';
    state.calc.lastFormula = '';
    state.calc.justEvaluated = false;
    state.calc.errorMessage = '';

    renderCalcDisplay();
    dom.calcModal.classList.remove('hidden');
  }

  function closeCalculator() {
    dom.calcModal.classList.add('hidden');
    state.calc.targetInput = null;
  }

  function calcClear() {
    state.calc.expression = '0';
    state.calc.lastFormula = '';
    state.calc.justEvaluated = false;
    state.calc.errorMessage = '';
    renderCalcDisplay();
  }

  function calcInputNumber(numStr) {
    if (state.calc.errorMessage || state.calc.justEvaluated) {
      state.calc.expression = '0';
      state.calc.lastFormula = '';
      state.calc.justEvaluated = false;
      state.calc.errorMessage = '';
    }

    if (state.calc.expression.length >= 44) return;

    const currentToken = getCurrentCalcNumberToken(state.calc.expression);
    if (currentToken === '' && numStr === '00') {
      state.calc.expression += '0';
    } else if (currentToken === '0') {
      if (numStr === '0' || numStr === '00') return;
      state.calc.expression = state.calc.expression.slice(0, -1) + numStr;
    } else if (currentToken === '-0') {
      if (numStr === '0' || numStr === '00') return;
      state.calc.expression = state.calc.expression.slice(0, -1) + numStr;
    } else {
      state.calc.expression += numStr;
    }
    renderCalcDisplay();
  }

  function calcInputDecimal() {
    if (state.calc.errorMessage || state.calc.justEvaluated) {
      state.calc.expression = '0.';
      state.calc.lastFormula = '';
      state.calc.justEvaluated = false;
      state.calc.errorMessage = '';
      renderCalcDisplay();
      return;
    }

    const expr = state.calc.expression;
    if (expr.length >= 44) return;

    const lastChar = expr[expr.length - 1];
    if (isCalcOperator(lastChar)) {
      state.calc.expression += '0.';
    } else {
      const currentToken = getCurrentCalcNumberToken(expr);
      if (currentToken.includes('.')) return;
      state.calc.expression += '.';
    }
    renderCalcDisplay();
  }

  function calcInputOperator(op) {
    if (state.calc.errorMessage) {
      state.calc.expression = '0';
      state.calc.errorMessage = '';
    }
    state.calc.justEvaluated = false;
    state.calc.lastFormula = '';

    let expr = state.calc.expression;
    if (!expr || expr === '-') {
      expr = '0';
    }
    if (expr.endsWith('.')) {
      expr = expr.slice(0, -1);
    }

    const lastChar = expr[expr.length - 1];
    if (isCalcOperator(lastChar)) {
      expr = expr.slice(0, -1) + op;
    } else if (expr.length < 44) {
      expr += op;
    }

    state.calc.expression = expr;
    renderCalcDisplay();
  }

  function calcBackspace() {
    if (state.calc.errorMessage) {
      calcClear();
      return;
    }
    state.calc.justEvaluated = false;
    state.calc.lastFormula = '';

    const next = state.calc.expression.slice(0, -1);
    state.calc.expression = !next || next === '-' ? '0' : next;
    renderCalcDisplay();
  }

  function calcEquals() {
    if (state.calc.errorMessage) return;

    const rawExpr = state.calc.expression;
    const formattedFormula = formatCalcExpression(rawExpr);
    const res = evaluateCalcExpression(rawExpr);

    if (!res.ok) {
      state.calc.lastFormula = formattedFormula;
      state.calc.errorMessage = res.error;
      state.calc.justEvaluated = true;
      renderCalcDisplay();
      return;
    }

    const valueStr = Number.isInteger(res.value)
      ? String(res.value)
      : res.value.toFixed(6).replace(/\.?0+$/, '');
    state.calc.lastFormula = `${formattedFormula} =`;
    state.calc.expression = valueStr === '-0' ? '0' : valueStr;
    state.calc.justEvaluated = true;
    state.calc.errorMessage = '';
    renderCalcDisplay();
  }

  function applyCalcResult() {
    if (state.calc.errorMessage) {
      showToast(state.calc.errorMessage);
      return;
    }

    const res = evaluateCalcExpression(state.calc.expression);
    if (!res.ok) {
      state.calc.errorMessage = res.error;
      renderCalcDisplay();
      showToast(res.error);
      return;
    }

    const rounded = Math.round(res.value);
    if (rounded < 0) {
      showToast('0円以上の計算結果を反映してください');
      return;
    }

    if (state.calc.targetInput) {
      state.calc.targetInput.value = rounded > 0 ? String(rounded) : '';
    }
    closeCalculator();
  }

  // ---------- Expense CRUD ----------

  function handleAddExpense(e) {
    e.preventDefault();

    const amount = parseAmount(dom.inputAmount.value);
    const date = dom.inputDate.value;
    const category = dom.inputCategory.value.trim();
    const store = dom.inputStore.value.trim();
    const memo = dom.inputMemo.value.trim();

    if (amount <= 0) {
      showToast('金額を1円以上で入力してください');
      dom.inputAmount.focus();
      return;
    }
    if (!date) {
      showToast('日付を選択してください');
      dom.inputDate.focus();
      return;
    }
    if (!category) {
      showToast('費用項目を選択してください');
      return;
    }

    const now = Date.now();
    const newExpense = {
      id: generateId(),
      date,
      store,
      category,
      memo,
      amount,
      createdAt: now,
      updatedAt: now,
    };

    state.expenses.push(newExpense);
    saveExpenses();

    if (store) {
      registerStoreName(store);
    }

    // Reset form fields cleanly
    dom.inputAmount.value = '';
    dom.inputStore.value = '';
    dom.clearInputStoreBtn.classList.add('hidden');
    dom.inputMemo.value = '';
    dom.inputDate.value = getTodayString();

    // Show the month containing the saved expense
    state.currentMonth = date.slice(0, 7);
    state.selectedCategoryFilter = null;

    showToast('支出を保存しました');
    switchView('summary');
  }

  function openEditModal(expenseId) {
    const expense = state.expenses.find((e) => e.id === expenseId);
    if (!expense) return;

    dom.editId.value = expense.id;
    dom.editAmount.value = String(expense.amount);
    dom.editDate.value = expense.date;
    dom.editStore.value = expense.store || '';
    dom.editMemo.value = expense.memo || '';
    dom.clearEditStoreBtn.classList.toggle('hidden', !expense.store);
    dom.editStoreSuggestions.classList.add('hidden');

    renderEditCategoryChips(expense.category);
    dom.editModal.classList.remove('hidden');
  }

  function closeEditModal() {
    dom.editModal.classList.add('hidden');
    dom.editStoreSuggestions.classList.add('hidden');
  }

  function handleUpdateExpense(e) {
    e.preventDefault();

    const id = dom.editId.value;
    const idx = state.expenses.findIndex((item) => item.id === id);
    if (idx === -1) return;

    const amount = parseAmount(dom.editAmount.value);
    const date = dom.editDate.value;
    const category = dom.editCategory.value.trim();
    const store = dom.editStore.value.trim();
    const memo = dom.editMemo.value.trim();

    if (amount <= 0) {
      showToast('金額を1円以上で入力してください');
      dom.editAmount.focus();
      return;
    }
    if (!date) {
      showToast('日付を選択してください');
      dom.editDate.focus();
      return;
    }
    if (!category) {
      showToast('費用項目を選択してください');
      return;
    }

    state.expenses[idx] = {
      ...state.expenses[idx],
      date,
      store,
      category,
      memo,
      amount,
      updatedAt: Date.now(),
    };
    saveExpenses();

    if (store) {
      registerStoreName(store);
    }

    state.currentMonth = date.slice(0, 7);
    closeEditModal();
    renderSummaryView();
    showToast('明細を更新しました');
  }

  function handleDeleteExpenseClick() {
    const id = dom.editId.value;
    const target = state.expenses.find((item) => item.id === id);
    if (!target) return;

    const label = target.store ? `${target.store}（${formatYen(target.amount)}）` : `${target.category}（${formatYen(target.amount)}）`;
    openConfirm({
      title: '明細を削除',
      message: `${label} を削除してもよろしいですか？`,
      okText: '削除する',
      onConfirm: () => {
        state.expenses = state.expenses.filter((item) => item.id !== id);
        saveExpenses();
        closeEditModal();
        renderSummaryView();
        showToast('明細を削除しました');
      },
    });
  }

  // ---------- Settings View ----------

  function renderSettingsView() {
    renderColorSwatches();
    renderSettingsCategories();
    renderSettingsStores();
    renderStorageMeta();
  }

  function renderColorSwatches() {
    dom.newCategoryColorSwatches.innerHTML = COLOR_PALETTE.map((color) => {
      const isSelected = color === state.selectedNewCategoryColor;
      return `
        <button
          type="button"
          class="color-swatch${isSelected ? ' selected' : ''}"
          style="background-color: ${color}"
          data-color="${color}"
          role="radio"
          aria-checked="${isSelected ? 'true' : 'false'}"
          aria-label="色 ${color}"
        ></button>
      `;
    }).join('');
  }

  function renderSettingsCategories() {
    dom.settingsCategoryCount.textContent = `${state.categories.length}件`;
    dom.settingsCategoryList.innerHTML = state.categories
      .map(
        (cat) => `
          <li class="manage-list-item">
            <div class="manage-item-info">
              <span class="color-dot" style="background-color: ${escapeHtml(cat.color)}"></span>
              <span class="manage-item-name">${escapeHtml(cat.name)}</span>
            </div>
            <button
              type="button"
              class="delete-small-btn"
              data-delete-category="${escapeHtml(cat.name)}"
            >
              削除
            </button>
          </li>
        `
      )
      .join('');
  }

  function renderSettingsStores() {
    dom.settingsStoreCount.textContent = `${state.stores.length}件`;
    if (state.stores.length === 0) {
      dom.settingsStoreList.innerHTML = `
        <div class="empty-state" style="width: 100%; padding: 14px 0;">
          <p>まだ登録された店名はありません</p>
        </div>
      `;
      return;
    }

    dom.settingsStoreList.innerHTML = state.stores
      .map(
        (store) => `
          <span class="store-tag">
            <span class="store-tag-name">${escapeHtml(store)}</span>
            <button
              type="button"
              class="store-tag-del"
              data-delete-store="${escapeHtml(store)}"
              aria-label="${escapeHtml(store)}を削除"
            >×</button>
          </span>
        `
      )
      .join('');
  }

  function renderStorageMeta() {
    dom.storageMetaInfo.textContent =
      `保存件数：明細 ${state.expenses.length}件 / 費用項目 ${state.categories.length}件 / 店名 ${state.stores.length}件`;
  }

  function handleAddCategory(e) {
    e.preventDefault();
    const name = dom.newCategoryName.value.trim();
    if (!name) {
      showToast('費用項目名を入力してください');
      return;
    }
    if (state.categories.some((c) => c.name === name)) {
      showToast('同じ名前の費用項目がすでにあります');
      return;
    }

    state.categories.push({
      name,
      color: state.selectedNewCategoryColor,
    });
    saveCategories();

    dom.newCategoryName.value = '';
    // Cycle to next palette color for convenience
    const nextIdx = (COLOR_PALETTE.indexOf(state.selectedNewCategoryColor) + 1) % COLOR_PALETTE.length;
    state.selectedNewCategoryColor = COLOR_PALETTE[nextIdx];

    renderSettingsView();
    showToast(`「${name}」を追加しました`);
  }

  function handleDeleteCategory(categoryName) {
    if (state.categories.length <= 1) {
      showToast('費用項目は最低1つ必要です');
      return;
    }

    openConfirm({
      title: '費用項目を削除',
      message: `「${categoryName}」を削除しますか？過去の明細データはそのまま残ります。`,
      okText: '削除する',
      onConfirm: () => {
        state.categories = state.categories.filter((c) => c.name !== categoryName);
        saveCategories();
        renderSettingsView();
        showToast(`「${categoryName}」を削除しました`);
      },
    });
  }

  function handleDeleteStore(storeName) {
    state.stores = state.stores.filter((s) => s !== storeName);
    saveStores();
    renderSettingsStores();
    renderStorageMeta();
    showToast(`「${storeName}」を候補から削除しました`);
  }

  // ---------- Export & Import ----------

  function escapeCsvField(value) {
    const str = String(value ?? '');
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCsv() {
    const header = ['日付', '店名', '費用項目', '備考', '金額'];
    const sorted = [...state.expenses].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.createdAt || 0) - (b.createdAt || 0);
    });

    const rows = [
      header.map(escapeCsvField).join(','),
      ...sorted.map((exp) =>
        [exp.date, exp.store || '', exp.category, exp.memo || '', exp.amount]
          .map(escapeCsvField)
          .join(',')
      ),
    ];

    // Add UTF-8 BOM so Excel opens Japanese text without mojibake
    const csvContent = `\uFEFF${rows.join('\r\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    triggerDownload(blob, `kakeibo_${getFileTimestamp()}.csv`);
    showToast('CSVファイルを書き出しました');
  }

  function exportJson() {
    const payload = {
      app: 'simple-kakeibo',
      version: 1,
      exportedAt: new Date().toISOString(),
      categories: state.categories,
      stores: state.stores,
      expenses: state.expenses,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    triggerDownload(blob, `kakeibo_backup_${getFileTimestamp()}.json`);
    showToast('JSONバックアップを保存しました');
  }

  function handleImportJson(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || ''));
        if (!data || typeof data !== 'object' || !Array.isArray(data.expenses)) {
          showToast('正しいバックアップJSONではありません');
          return;
        }

        const validExpenses = data.expenses.filter(isValidExpense);
        const validCategories =
          Array.isArray(data.categories) && data.categories.length > 0
            ? data.categories
                .filter((c) => c && typeof c.name === 'string' && c.name.trim())
                .map((c, i) => ({
                  name: c.name.trim(),
                  color: typeof c.color === 'string' && c.color ? c.color : COLOR_PALETTE[i % COLOR_PALETTE.length],
                }))
            : null;
        const validStores = Array.isArray(data.stores)
          ? data.stores.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim())
          : null;

        openConfirm({
          title: 'バックアップから復元',
          message: `明細 ${validExpenses.length}件 を復元します。現在のデータは上書きされますがよろしいですか？`,
          okText: '復元する',
          okClass: 'btn-primary',
          onConfirm: () => {
            state.expenses = validExpenses;
            if (validCategories) state.categories = validCategories;
            if (validStores) state.stores = validStores;
            saveExpenses();
            saveCategories();
            saveStores();
            state.selectedCategoryFilter = null;
            renderSettingsView();
            showToast('バックアップから復元しました');
          },
        });
      } catch {
        showToast('JSONファイルの読み込みに失敗しました');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  // ---------- Event Binding ----------

  function bindEvents() {
    // Bottom nav & quick add
    dom.navItems.forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
    dom.quickAddBtn.addEventListener('click', () => switchView('input'));

    // Month switcher
    dom.prevMonthBtn.addEventListener('click', () => {
      state.currentMonth = shiftMonth(state.currentMonth, -1);
      state.selectedCategoryFilter = null;
      renderSummaryView();
    });

    dom.nextMonthBtn.addEventListener('click', () => {
      state.currentMonth = shiftMonth(state.currentMonth, 1);
      state.selectedCategoryFilter = null;
      renderSummaryView();
    });

    dom.backToCurrentMonthBtn.addEventListener('click', () => {
      state.currentMonth = getMonthKey(new Date());
      state.selectedCategoryFilter = null;
      renderSummaryView();
    });

    // Category breakdown tap-to-filter
    dom.categoryBreakdownList.addEventListener('click', (e) => {
      const btn = e.target.closest('.breakdown-item');
      if (!btn) return;
      const cat = btn.dataset.category;
      state.selectedCategoryFilter = state.selectedCategoryFilter === cat ? null : cat;
      renderSummaryView();
    });

    dom.clearFilterBtn.addEventListener('click', () => {
      state.selectedCategoryFilter = null;
      renderSummaryView();
    });

    // Transaction tap to edit
    dom.transactionsList.addEventListener('click', (e) => {
      const item = e.target.closest('.transaction-item');
      if (!item) return;
      openEditModal(item.dataset.expenseId);
    });

    // Numeric input sanitization (handles full-width numbers too)
    [dom.inputAmount, dom.editAmount].forEach((inputEl) => {
      inputEl.addEventListener('input', () => {
        const cleaned = sanitizeAmountString(inputEl.value);
        if (inputEl.value !== cleaned) {
          inputEl.value = cleaned;
        }
      });
    });

    // Category chips click (Input)
    dom.inputCategoryChips.addEventListener('click', (e) => {
      const chip = e.target.closest('.category-chip');
      if (!chip) return;
      renderInputCategoryChips(chip.dataset.categoryValue);
    });

    // Category chips click (Edit)
    dom.editCategoryChips.addEventListener('click', (e) => {
      const chip = e.target.closest('.category-chip');
      if (!chip) return;
      renderEditCategoryChips(chip.dataset.categoryValue);
    });

    // Store autocomplete
    setupStoreAutocomplete(dom.inputStore, dom.inputStoreSuggestions, dom.clearInputStoreBtn);
    setupStoreAutocomplete(dom.editStore, dom.editStoreSuggestions, dom.clearEditStoreBtn);

    // Forms
    dom.expenseForm.addEventListener('submit', handleAddExpense);
    dom.editExpenseForm.addEventListener('submit', handleUpdateExpense);
    dom.deleteExpenseBtn.addEventListener('click', handleDeleteExpenseClick);

    // Edit modal close
    dom.closeEditModalBtn.addEventListener('click', closeEditModal);
    dom.editModal.addEventListener('click', (e) => {
      if (e.target === dom.editModal) closeEditModal();
    });

    // Calculator modal
    dom.calcModal = document.getElementById('calcModal');
    dom.closeCalcModalBtn = document.getElementById('closeCalcModalBtn');
    dom.calcExpression = document.getElementById('calcExpression');
    dom.calcDisplay = document.getElementById('calcDisplay');
    dom.calcHint = document.getElementById('calcHint');
    dom.calcKeypad = document.getElementById('calcKeypad');
    dom.cancelCalcBtn = document.getElementById('cancelCalcBtn');
    dom.applyCalcBtn = document.getElementById('applyCalcBtn');

    // Confirm modal
    dom.confirmCancelBtn.addEventListener('click', closeConfirm);
    dom.confirmModal.addEventListener('click', (e) => {
      if (e.target === dom.confirmModal) closeConfirm();
    });
    dom.confirmOkBtn.addEventListener('click', () => {
      const cb = state.confirmCallback;
      closeConfirm();
      if (typeof cb === 'function') cb();
    });

    // Calculator triggers & modal events
    dom.openInputCalcBtn.addEventListener('click', () => openCalculator(dom.inputAmount));
    dom.openEditCalcBtn.addEventListener('click', () => openCalculator(dom.editAmount));
    dom.closeCalcModalBtn.addEventListener('click', closeCalculator);
    dom.cancelCalcBtn.addEventListener('click', closeCalculator);
    dom.applyCalcBtn.addEventListener('click', applyCalcResult);
    dom.calcModal.addEventListener('click', (e) => {
      if (e.target === dom.calcModal) closeCalculator();
    });
    dom.calcKeypad.addEventListener('click', (e) => {
      const btn = e.target.closest('.calc-key');
      if (!btn) return;
      if (btn.dataset.calcNum !== undefined) {
        calcInputNumber(btn.dataset.calcNum);
      } else if (btn.dataset.calcOp !== undefined) {
        calcInputOperator(btn.dataset.calcOp);
      } else if (btn.dataset.calcAction === 'decimal') {
        calcInputDecimal();
      } else if (btn.dataset.calcAction === 'clear') {
        calcClear();
      } else if (btn.dataset.calcAction === 'backspace') {
        calcBackspace();
      } else if (btn.dataset.calcAction === 'equals') {
        calcEquals();
      }
    });

    // Global keyboard support (Escape & Calculator keys)
    document.addEventListener('keydown', (e) => {
      if (!dom.calcModal.classList.contains('hidden')) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeCalculator();
        } else if (/^[0-9]$/.test(e.key)) {
          e.preventDefault();
          calcInputNumber(e.key);
        } else if (e.key === '.') {
          e.preventDefault();
          calcInputDecimal();
        } else if (e.key === '+' || e.key === '-' || e.key === '*' || e.key === '/') {
          e.preventDefault();
          calcInputOperator(e.key);
        } else if (e.key === 'Backspace') {
          e.preventDefault();
          calcBackspace();
        } else if (e.key === 'Enter' || e.key === '=') {
          e.preventDefault();
          calcEquals();
        } else if (e.key === 'Delete' || e.key === 'c' || e.key === 'C') {
          e.preventDefault();
          calcClear();
        }
        return;
      }

      if (e.key !== 'Escape') return;
      if (!dom.confirmModal.classList.contains('hidden')) {
        closeConfirm();
      } else if (!dom.editModal.classList.contains('hidden')) {
        closeEditModal();
      }
    });

    // Settings events
    dom.newCategoryColorSwatches.addEventListener('click', (e) => {
      const swatch = e.target.closest('.color-swatch');
      if (!swatch) return;
      state.selectedNewCategoryColor = swatch.dataset.color;
      renderColorSwatches();
    });

    dom.addCategoryForm.addEventListener('submit', handleAddCategory);

    dom.settingsCategoryList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-delete-category]');
      if (!btn) return;
      handleDeleteCategory(btn.dataset.deleteCategory);
    });

    dom.settingsStoreList.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-delete-store]');
      if (!btn) return;
      handleDeleteStore(btn.dataset.deleteStore);
    });

    dom.exportCsvBtn.addEventListener('click', exportCsv);
    dom.exportJsonBtn.addEventListener('click', exportJson);
    dom.importJsonInput.addEventListener('change', handleImportJson);
  }

  // ---------- Service Worker Registration ----------

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      return;
    }
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js').catch(() => {
        // Ignore registration error in restricted environments
      });
    });
  }

  // ---------- Init ----------

  function init() {
    cacheDom();
    loadStorage();
    dom.inputDate.value = getTodayString();
    renderInputCategoryChips(state.categories[0]?.name ?? '');
    bindEvents();
    renderSummaryView();
    registerServiceWorker();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
