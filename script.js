/* ==========================================================================
   Ledgerly — script.js
   Vanilla JS · finance dashboard, demo data, charts, filters & add dialog
   ========================================================================== */

(() => {
  "use strict";

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  /* ------------------------------------------------------------------ *
   * 1. Constants & category metadata
   * ------------------------------------------------------------------ */
  const STORAGE_KEY = "ledgerly-state-v1";
  const STARTING_BALANCE = 6240;

  const DEFAULT_BUDGETS = {
    Groceries: 500,
    "Dining out": 170,
    Shopping: 230,
    Transport: 160,
    Fun: 140,
  };
  const BUDGET_CATEGORIES = Object.keys(DEFAULT_BUDGETS);

  const EXPENSE_CATEGORIES = [
    "Groceries",
    "Dining out",
    "Transport",
    "Shopping",
    "Bills",
    "Fun",
    "Health",
    "Other",
  ];
  const INCOME_CATEGORIES = ["Salary", "Freelance", "Refund", "Other income"];

  const CATEGORY_META = {
    Groceries: { icon: "🛒", color: "#5b4bf5" },
    "Dining out": { icon: "🍜", color: "#ff7a59" },
    Transport: { icon: "🚇", color: "#10b981" },
    Shopping: { icon: "🛍️", color: "#f59e0b" },
    Bills: { icon: "🧾", color: "#3b82f6" },
    Fun: { icon: "🎬", color: "#ec4899" },
    Health: { icon: "💊", color: "#06b6d4" },
    Other: { icon: "✨", color: "#94a3b8" },
    Salary: { icon: "💼", color: "#10b981" },
    Freelance: { icon: "💻", color: "#5b4bf5" },
    Refund: { icon: "↩️", color: "#10b981" },
    "Other income": { icon: "✨", color: "#64748b" },
  };

  const catMeta = (category) => CATEGORY_META[category] || { icon: "✨", color: "#94a3b8" };

  /* ------------------------------------------------------------------ *
   * 2. Date, money & random helpers
   * ------------------------------------------------------------------ */
  const pad2 = (n) => String(n).padStart(2, "0");
  const today = new Date();
  const CURRENT_MONTH = `${today.getFullYear()}-${pad2(today.getMonth() + 1)}`;

  const toDateStr = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

  const parseMonth = (key) => {
    const [year, month] = key.split("-").map(Number);
    return new Date(year, month - 1, 1);
  };

  const shiftMonthKey = (key, delta) => {
    const d = parseMonth(key);
    d.setMonth(d.getMonth() + delta);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  };

  const monthLabel = (key, long = false) =>
    parseMonth(key).toLocaleDateString("en-US", long ? { month: "long", year: "numeric" } : { month: "short" });

  const formatTxDate = (dateStr) => {
    const [y, m, d] = dateStr.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    const opts = { month: "short", day: "numeric" };
    if (y !== today.getFullYear()) opts.year = "numeric";
    return date.toLocaleDateString("en-US", opts);
  };

  const money0 = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });
  const money2 = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const hashString = (str) => {
    let h = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  };

  const mulberry32 = (seed) => {
    let a = seed;
    return () => {
      a += 0x6d2b79f5;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  const round2 = (n) => Math.round(n * 100) / 100;

  /* ------------------------------------------------------------------ *
   * 3. Demo data generator (6 months relative to today)
   * ------------------------------------------------------------------ */
  const generateDemoData = () => {
    const transactions = [];
    let counter = 0;

    for (let offset = 5; offset >= 0; offset -= 1) {
      const base = new Date(today.getFullYear(), today.getMonth() - offset, 1);
      const year = base.getFullYear();
      const monthIndex = base.getMonth();
      const key = `${year}-${pad2(monthIndex + 1)}`;
      const rng = mulberry32(hashString(`${key}-ledgerly-v1`));
      const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
      const cap = offset === 0 ? Math.max(1, today.getDate()) : daysInMonth;

      const day = (wanted) => Math.min(Math.max(1, wanted), cap, daysInMonth);
      const dateAt = (wanted) => `${year}-${pad2(monthIndex + 1)}-${pad2(day(wanted))}`;
      const pick = (min, max) => min + rng() * (max - min);

      const add = (type, name, category, amount, wantedDay) => {
        counter += 1;
        transactions.push({
          id: `demo-${key}-${counter}`,
          type,
          name,
          category,
          amount: round2(amount),
          date: dateAt(wantedDay),
          monthKey: key,
        });
      };

      // Income
      add("income", "Monthly salary", "Salary", 4850, 1);
      if (rng() < 0.68) {
        const freelanceNames = ["Freelance — UI audit", "Freelance — landing page", "Freelance — brand sprint"];
        add(
          "income",
          freelanceNames[Math.floor(rng() * freelanceNames.length)],
          "Freelance",
          pick(280, 760),
          9 + Math.floor(rng() * 12)
        );
      }
      if (rng() < 0.18) {
        add("income", "Refund — returned jacket", "Refund", pick(24, 68), 16 + Math.floor(rng() * 8));
      }

      // Bills
      add("expense", "Apartment rent", "Bills", 1450, 2);
      add("expense", "Electricity bill", "Bills", pick(51, 79), 7);
      add("expense", "Fiber internet", "Bills", 55, 11);
      add("expense", "Phone plan", "Bills", 38, 15);

      // Groceries
      const groceryPool = [
        ["Whole Foods run", 62, 118],
        ["Trader Joe's", 34, 72],
        ["Farmers market", 22, 46],
        ["Corner store", 12, 26],
        ["Bakery & flowers", 16, 34],
      ];
      const groceryCount = 3 + Math.floor(rng() * 2);
      for (let i = 0; i < groceryCount; i += 1) {
        const item = groceryPool[(i + offset) % groceryPool.length];
        add("expense", item[0], "Groceries", pick(item[1], item[2]), 3 + i * 6 + Math.floor(rng() * 3));
      }

      // Dining out
      const diningPool = [
        ["Coffee with Sam", 5.5, 7.5],
        ["Lunch near the office", 14, 22],
        ["Ramen night", 24, 38],
        ["Dinner out", 34, 58],
        ["Weekend brunch", 26, 42],
        ["Sushi Friday", 38, 56],
      ];
      for (let i = 0; i < 4; i += 1) {
        const item = diningPool[(i + offset * 2) % diningPool.length];
        add("expense", item[0], "Dining out", pick(item[1], item[2]), 4 + i * 6 + Math.floor(rng() * 4));
      }

      // Transport
      add("expense", "Metro card top-up", "Transport", 45, 3);
      add("expense", "Ride home", "Transport", pick(12, 24), 8);
      add("expense", "Ride home", "Transport", pick(11, 22), 21);
      if (rng() < 0.6) add("expense", "Fuel top-up", "Transport", pick(30, 48), 14);

      // Shopping
      const shopMain = [
        ["New sneakers", 78, 115],
        ["Bookshop haul", 24, 46],
        ["Home goods", 30, 65],
        ["Online order", 38, 84],
        ["Gift for Mom", 40, 65],
      ];
      const mainItem = shopMain[(offset + Math.floor(rng() * 2)) % shopMain.length];
      add("expense", mainItem[0], "Shopping", pick(mainItem[1], mainItem[2]), 18);
      if (rng() < 0.55) {
        const shopSmall = [
          ["Boxed candle", 18, 30],
          ["T-shirt", 24, 38],
          ["Coffee beans", 14, 22],
        ];
        const smallItem = shopSmall[Math.floor(rng() * shopSmall.length)];
        add("expense", smallItem[0], "Shopping", pick(smallItem[1], smallItem[2]), 25 + Math.floor(rng() * 2));
      }

      // Fun
      add("expense", "Streaming bundle", "Fun", 17.99, 4);
      add("expense", "Cinema tickets", "Fun", pick(24, 36), 12);
      if (rng() < 0.42) add("expense", "Concert tickets", "Fun", pick(58, 85), 20);
      if (rng() < 0.35) add("expense", "Museum entry", "Fun", pick(16, 24), 23);

      // Health
      if (rng() < 0.55) add("expense", "Pharmacy run", "Health", pick(14, 34), 13);
      if (rng() < 0.3) add("expense", "Yoga class pack", "Health", 55, 6);

      // Other
      if (rng() < 0.3) add("expense", "Dry cleaning", "Other", pick(22, 32), 19);
      if (rng() < 0.25) add("expense", "Stationery", "Other", pick(12, 24), 25);
    }

    return { transactions, budgets: { ...DEFAULT_BUDGETS } };
  };

  /* ------------------------------------------------------------------ *
   * 4. Load / persist state
   * ------------------------------------------------------------------ */
  const normalizeTx = (raw) => {
    if (!raw || typeof raw !== "object") return null;
    if (raw.type !== "income" && raw.type !== "expense") return null;

    const amount = Number(raw.amount);
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const date = typeof raw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw.date) ? raw.date : null;
    if (!date) return null;

    const name = String(raw.name || "Untitled").trim().slice(0, 80) || "Untitled";
    const fallbackCategory = raw.type === "income" ? "Other income" : "Other";
    const category = String(raw.category || fallbackCategory);

    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      type: raw.type,
      name,
      category,
      amount: round2(amount),
      date,
      monthKey: date.slice(0, 7),
    };
  };

  const loadState = () => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.transactions)) {
          const normalized = parsed.transactions.map(normalizeTx).filter(Boolean);
          const loadedBudgets = { ...DEFAULT_BUDGETS };
          if (parsed.budgets && typeof parsed.budgets === "object") {
            BUDGET_CATEGORIES.forEach((cat) => {
              const val = Number(parsed.budgets[cat]);
              if (Number.isFinite(val) && val > 0) loadedBudgets[cat] = val;
            });
          }
          return { transactions: normalized, budgets: loadedBudgets };
        }
      }
    } catch {
      /* Fall back to fresh demo data. */
    }
    return generateDemoData();
  };

  const initial = loadState();
  let transactions = initial.transactions;
  let budgets = initial.budgets;
  let selectedMonth = CURRENT_MONTH;
  let txTypeFilter = "all";
  let txQuery = "";
  let highlightTxId = null;
  let lastFocusBeforeDialog = null;
  let currentDialogType = "expense";

  const persist = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ transactions, budgets }));
    } catch {
      /* Storage unavailable — the dashboard still works for this session. */
    }
  };

  /* ------------------------------------------------------------------ *
   * 5. DOM references
   * ------------------------------------------------------------------ */
  const sidebar = $("#sidebar");
  const sidebarBackdrop = $("#sidebar-backdrop");
  const menuBtn = $("#menu-btn");
  const sidebarClose = $("#sidebar-close");
  const sideLinks = $$(".side-link");
  const monthSelect = $("#month-select");
  const addBtn = $("#add-transaction-btn");
  const resetBtn = $("#reset-demo");

  const totalBalance = $("#total-balance");
  const savingsChip = $("#savings-chip");
  const summaryIncome = $("#summary-income");
  const summaryExpenses = $("#summary-expenses");
  const summaryNet = $("#summary-net");
  const incomeSub = $("#income-sub");
  const expenseSub = $("#expense-sub");
  const netSub = $("#net-sub");

  const cashflowChart = $("#cashflow-chart");
  const cashflowNote = $("#cashflow-note");

  const transactionsSub = $("#transactions-sub");
  const txCount = $("#tx-count");
  const txList = $("#tx-list");
  const txEmpty = $("#tx-empty");
  const txSearch = $("#tx-search");
  const typeFilters = $("#tx-type-filters");

  const donutSvg = $("#donut-svg");
  const donutTotal = $("#donut-total");
  const donutLegend = $("#donut-legend");
  const spendingSub = $("#spending-sub");

  const budgetList = $("#budget-list");
  const budgetBadge = $("#budget-badge");

  const dialog = $("#transaction-dialog");
  const txForm = $("#tx-form");
  const txDialogClose = $("#tx-dialog-close");
  const txCancel = $("#tx-cancel");
  const txAmount = $("#tx-amount");
  const txDate = $("#tx-date");
  const txName = $("#tx-name");
  const txCategory = $("#tx-category");
  const txSubmit = $("#tx-submit");
  const txFormStatus = $("#tx-form-status");
  const toastEl = $("#toast");

  /* ------------------------------------------------------------------ *
   * 6. Toast + sidebar
   * ------------------------------------------------------------------ */
  let toastTimer = null;
  const showToast = (message) => {
    window.clearTimeout(toastTimer);
    toastEl.textContent = message;
    toastEl.classList.add("show");
    toastTimer = window.setTimeout(() => toastEl.classList.remove("show"), 2800);
  };

  const openSidebar = () => {
    sidebar.classList.add("is-open");
    sidebarBackdrop.classList.add("is-open");
    document.body.classList.add("sidebar-open");
    menuBtn.setAttribute("aria-expanded", "true");
    window.setTimeout(() => sidebarClose.focus(), 80);
  };

  const closeSidebar = ({ restoreFocus = true } = {}) => {
    if (!sidebar.classList.contains("is-open")) return;
    sidebar.classList.remove("is-open");
    sidebarBackdrop.classList.remove("is-open");
    document.body.classList.remove("sidebar-open");
    menuBtn.setAttribute("aria-expanded", "false");
    if (restoreFocus) menuBtn.focus();
  };

  menuBtn.addEventListener("click", openSidebar);
  sidebarClose.addEventListener("click", () => closeSidebar());
  sidebarBackdrop.addEventListener("click", () => closeSidebar());

  sideLinks.forEach((link) => {
    link.addEventListener("click", () => {
      sideLinks.forEach((item) => item.classList.toggle("is-active", item === link));
      closeSidebar({ restoreFocus: false });
    });
  });

  /* ------------------------------------------------------------------ *
   * 7. Calculations
   * ------------------------------------------------------------------ */
  const getMonthTransactions = (monthKey) => transactions.filter((t) => t.monthKey === monthKey);

  const sumType = (list, type) =>
    round2(list.filter((t) => t.type === type).reduce((total, t) => total + t.amount, 0));

  const rebuildMonthSelect = () => {
    const keys = new Set(transactions.map((t) => t.monthKey));
    keys.add(CURRENT_MONTH);

    const sorted = Array.from(keys).sort((a, b) => b.localeCompare(a));
    if (!sorted.includes(selectedMonth)) {
      selectedMonth = sorted.includes(CURRENT_MONTH) ? CURRENT_MONTH : sorted[0];
    }

    monthSelect.innerHTML = sorted
      .map(
        (key) =>
          `<option value="${key}"${key === selectedMonth ? " selected" : ""}>${escapeHtml(monthLabel(key, true))}</option>`
      )
      .join("");
    monthSelect.value = selectedMonth;
  };

  /* ------------------------------------------------------------------ *
   * 8. Renderers
   * ------------------------------------------------------------------ */
  const renderSummary = () => {
    const monthTx = getMonthTransactions(selectedMonth);
    const income = sumType(monthTx, "income");
    const expenses = sumType(monthTx, "expense");
    const net = round2(income - expenses);

    const allIncome = sumType(transactions, "income");
    const allExpenses = sumType(transactions, "expense");
    const balance = round2(STARTING_BALANCE + allIncome - allExpenses);

    totalBalance.textContent = money0.format(balance);
    summaryIncome.textContent = money0.format(income);
    summaryExpenses.textContent = money0.format(expenses);
    summaryNet.textContent = money0.format(net);
    summaryNet.classList.toggle("is-negative", net < 0);

    const rate = income > 0 ? Math.round((net / income) * 100) : null;
    savingsChip.textContent = rate === null ? "No income logged" : `Savings rate ${rate}%`;
    savingsChip.classList.toggle("is-negative", rate !== null && rate < 0);

    const prevKey = shiftMonthKey(selectedMonth, -1);
    const prevTx = getMonthTransactions(prevKey);
    const prevIncome = sumType(prevTx, "income");
    const prevExpenses = sumType(prevTx, "expense");

    const change = (curr, prev) => (prev > 0 ? ((curr - prev) / prev) * 100 : null);

    const incChange = change(income, prevIncome);
    if (incChange === null) {
      incomeSub.innerHTML = `<span class="delta-neutral">${
        income > 0 ? "No income last month to compare" : "No income logged yet"
      }</span>`;
    } else {
      incomeSub.innerHTML = `<span class="${incChange >= 0 ? "delta-good" : "delta-bad"}">${
        incChange >= 0 ? "↑" : "↓"
      } ${Math.abs(incChange).toFixed(0)}%</span> vs last month`;
    }

    const expChange = change(expenses, prevExpenses);
    if (expChange === null) {
      expenseSub.innerHTML = `<span class="delta-neutral">${
        expenses > 0 ? "No spending last month to compare" : "No spending logged yet"
      }</span>`;
    } else {
      const cls = expChange > 2 ? "delta-bad" : expChange < -2 ? "delta-good" : "delta-neutral";
      expenseSub.innerHTML = `<span class="${cls}">${expChange >= 0 ? "↑" : "↓"} ${Math.abs(expChange).toFixed(
        0
      )}%</span> vs last month`;
    }

    if (income > 0 && rate !== null) {
      netSub.innerHTML = `<span class="${net >= 0 ? "delta-good" : "delta-bad"}">${
        net >= 0 ? "↑" : "↓"
      } ${Math.abs(rate)}%</span> of income saved this month`;
    } else {
      netSub.textContent = "Add income to see your savings rate";
    }
  };

  const renderCashflow = () => {
    const keys = [];
    for (let i = 5; i >= 0; i -= 1) keys.push(shiftMonthKey(CURRENT_MONTH, -i));

    const data = keys.map((key) => {
      const list = getMonthTransactions(key);
      return { key, income: sumType(list, "income"), expense: sumType(list, "expense") };
    });

    const maxVal = Math.max(...data.map((d) => Math.max(d.income, d.expense)), 1000);
    const step = Math.max(500, Math.ceil(maxVal / 4 / 500) * 500);
    const niceMax = step * 4;

    const W = 640;
    const H = 264;
    const padL = 48;
    const padR = 14;
    const padT = 18;
    const padB = 36;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const baseY = H - padB;
    const slot = plotW / 6;

    let svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">`;

    for (let i = 0; i <= 4; i += 1) {
      const val = step * i;
      const y = baseY - (i / 4) * plotH;
      svg += `<line x1="${padL}" x2="${W - padR}" y1="${y}" y2="${y}" stroke="${i === 0 ? "#dcdcd5" : "#efefea"}" stroke-width="1"/>`;
      const label =
        val >= 1000
          ? `$${val % 1000 === 0 ? (val / 1000).toFixed(0) : (val / 1000).toFixed(1)}k`
          : `$${val}`;
      svg += `<text x="${padL - 9}" y="${y + 4}" text-anchor="end" font-size="10.5" font-weight="600" fill="#8a8d99">${label}</text>`;
    }

    data.forEach((d, index) => {
      const x0 = padL + slot * index;
      const cx = x0 + slot / 2;
      const isSelected = d.key === selectedMonth;

      if (isSelected) {
        svg += `<rect x="${x0 + 7}" y="${padT - 2}" width="${slot - 14}" height="${plotH + 2}" rx="12" fill="#f5f4ff"/>`;
      }

      const gap = 5;
      const barW = 16;
      const incH = (d.income / niceMax) * plotH;
      const expH = (d.expense / niceMax) * plotH;
      const incX = cx - gap / 2 - barW;
      const expX = cx + gap / 2;

      svg += `<g class="bar-group"><title>${escapeHtml(monthLabel(d.key, true))}: income ${money0.format(
        d.income
      )}, spending ${money0.format(d.expense)}</title>`;

      if (d.income > 0) {
        svg += `<rect class="bar" x="${incX}" y="${baseY - incH}" width="${barW}" height="${Math.max(
          incH,
          2
        )}" rx="4" fill="#5b4bf5"/>`;
      }
      if (d.expense > 0) {
        svg += `<rect class="bar" x="${expX}" y="${baseY - expH}" width="${barW}" height="${Math.max(
          expH,
          2
        )}" rx="4" fill="#ff9179"/>`;
      }

      svg += `<text x="${cx}" y="${baseY + 20}" text-anchor="middle" font-size="11" font-weight="${
        isSelected ? 800 : 600
      }" fill="${isSelected ? "#171821" : "#8a8d99"}">${monthLabel(d.key)}</text></g>`;
    });

    svg += "</svg>";
    cashflowChart.innerHTML = svg;

    const selectedTx = getMonthTransactions(selectedMonth);
    cashflowNote.innerHTML = `Viewing <strong>${escapeHtml(monthLabel(selectedMonth, true))}</strong> · income <strong>${money0.format(
      sumType(selectedTx, "income")
    )}</strong> · spending <strong>${money0.format(sumType(selectedTx, "expense"))}</strong>`;

    cashflowChart.setAttribute(
      "aria-label",
      `Bar chart of income and spending over the last six months. ${data
        .map(
          (d) =>
            `${monthLabel(d.key, true)}: income ${money0.format(d.income)}, spending ${money0.format(d.expense)}`
        )
        .join(". ")}.`
    );
  };

  const renderTransactions = () => {
    const monthTx = getMonthTransactions(selectedMonth);
    const query = txQuery.trim().toLowerCase();

    const filtered = monthTx
      .filter((t) => txTypeFilter === "all" || t.type === txTypeFilter)
      .filter(
        (t) =>
          !query || t.name.toLowerCase().includes(query) || t.category.toLowerCase().includes(query)
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

    transactionsSub.textContent = `Activity for ${monthLabel(selectedMonth, true)}`;
    txCount.textContent = `${filtered.length} ${filtered.length === 1 ? "transaction" : "transactions"}`;

    if (!filtered.length) {
      txList.innerHTML = "";
      txList.hidden = true;
      txEmpty.hidden = false;
      return;
    }

    txList.hidden = false;
    txEmpty.hidden = true;

    txList.innerHTML = filtered
      .map((t, index) => {
        const meta = catMeta(t.category);
        return `<li class="tx-row${t.id === highlightTxId ? " is-new" : ""}" data-id="${escapeHtml(
          t.id
        )}" style="animation-delay:${Math.min(index * 25, 200)}ms">
          <span class="tx-icon" style="background:${meta.color}1f;color:${meta.color}" aria-hidden="true">${meta.icon}</span>
          <div class="tx-info">
            <strong>${escapeHtml(t.name)}</strong>
            <span>${escapeHtml(t.category)} · ${escapeHtml(formatTxDate(t.date))}</span>
          </div>
          <span class="tx-amount${t.type === "income" ? " income" : ""}">${t.type === "income" ? "+" : "−"}${money2.format(
            t.amount
          )}</span>
          <button class="tx-delete" type="button" data-delete="${escapeHtml(t.id)}" aria-label="Delete ${escapeHtml(
            t.name
          )}">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l.8 12.2a1.5 1.5 0 0 0 1.5 1.3h6.4a1.5 1.5 0 0 0 1.5-1.3L17.5 7M10 11v6M14 11v6"/></svg>
          </button>
        </li>`;
      })
      .join("");
  };

  const renderDonut = () => {
    const expenses = getMonthTransactions(selectedMonth).filter((t) => t.type === "expense");
    const totals = new Map();

    expenses.forEach((t) => {
      totals.set(t.category, round2((totals.get(t.category) || 0) + t.amount));
    });

    const entries = Array.from(totals.entries()).sort((a, b) => b[1] - a[1]);
    const total = round2(entries.reduce((sum, [, amt]) => sum + amt, 0));

    donutTotal.textContent = money0.format(total);
    spendingSub.textContent = `Where the money went · ${monthLabel(selectedMonth, true)}`;

    const R = 56;
    const C = 2 * Math.PI * R;
    let offset = 0;
    let segments = "";

    if (total > 0) {
      entries.forEach(([category, amount]) => {
        const meta = catMeta(category);
        const fraction = amount / total;
        const seg = fraction * C;
        const gap = entries.length > 1 ? Math.min(3.2, seg * 0.25) : 0;
        const dash = Math.max(seg - gap, 0.8);

        segments += `<circle cx="90" cy="90" r="${R}" fill="none" stroke="${meta.color}" stroke-width="20" stroke-dasharray="${dash.toFixed(
          2
        )} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(
          2
        )}" transform="rotate(-90 90 90)"><title>${escapeHtml(category)}: ${money0.format(amount)} (${Math.round(
          fraction * 100
        )}%)</title></circle>`;

        offset += seg;
      });
    }

    donutSvg.innerHTML = `<circle cx="90" cy="90" r="${R}" fill="none" stroke="#f0f0eb" stroke-width="20"/>${segments}`;

    donutSvg.setAttribute(
      "aria-label",
      total > 0
        ? `Spending by category for ${monthLabel(selectedMonth, true)}: ${entries
            .map(([category, amount]) => `${category} ${money0.format(amount)} (${Math.round((amount / total) * 100)}%)`)
            .join(", ")}.`
        : `No spending logged for ${monthLabel(selectedMonth, true)}.`
    );

    donutLegend.innerHTML = entries.length
      ? entries
          .map(([category, amount]) => {
            const meta = catMeta(category);
            const pct = Math.round((amount / total) * 100);
            return `<li>
              <span class="legend-dot" style="background:${meta.color}"></span>
              <span class="legend-name">${escapeHtml(category)}</span>
              <span class="legend-value">${money0.format(amount)}</span>
              <span class="legend-pct">${pct}%</span>
            </li>`;
          })
          .join("")
      : `<li class="donut-empty">No spending logged for this month yet. Add an expense and it will show up here.</li>`;
  };

  const renderBudgets = () => {
    const expenses = getMonthTransactions(selectedMonth).filter((t) => t.type === "expense");
    const spend = new Map();

    expenses.forEach((t) => {
      spend.set(t.category, round2((spend.get(t.category) || 0) + t.amount));
    });

    let overCount = 0;

    budgetList.innerHTML = BUDGET_CATEGORIES.map((category) => {
      const limit = budgets[category] || DEFAULT_BUDGETS[category];
      const spent = spend.get(category) || 0;
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      const over = spent > limit;
      if (over) overCount += 1;

      const meta = catMeta(category);
      const width = Math.min(Math.max(pct, spent > 0 ? 2 : 0), 100);

      return `<li class="budget-item">
        <div class="budget-row">
          <span class="budget-name"><i style="background:${meta.color}"></i>${escapeHtml(category)}</span>
          <span class="budget-nums">${money0.format(spent)} <small>/ ${money0.format(limit)}</small></span>
        </div>
        <div class="budget-track" role="progressbar" aria-label="${escapeHtml(category)} budget" aria-valuemin="0" aria-valuemax="${Math.max(
        limit,
        Math.round(spent)
      )}" aria-valuenow="${Math.round(spent)}">
          <span class="budget-fill${over ? " is-over" : ""}" style="width:${width.toFixed(1)}%;background:${meta.color}"></span>
        </div>
        <div class="budget-foot">
          <span class="${over ? "over-text" : ""}">${
        over ? `${money0.format(round2(spent - limit))} over budget` : `${money0.format(round2(limit - spent))} left`
      }</span>
          <span>${Math.round(pct)}%</span>
        </div>
      </li>`;
    }).join("");

    budgetBadge.textContent = overCount === 0 ? "On track" : `${overCount} over budget`;
    budgetBadge.classList.toggle("is-over", overCount > 0);
  };

  const renderAll = () => {
    rebuildMonthSelect();
    renderSummary();
    renderCashflow();
    renderTransactions();
    renderDonut();
    renderBudgets();
    highlightTxId = null;
  };

  /* ------------------------------------------------------------------ *
   * 9. Filters, month select & delegation
   * ------------------------------------------------------------------ */
  monthSelect.addEventListener("change", () => {
    selectedMonth = monthSelect.value;
    renderAll();
  });

  const setTypeFilterUI = () => {
    $$(".type-filter", typeFilters).forEach((btn) => {
      const active = btn.dataset.type === txTypeFilter;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  };

  typeFilters.addEventListener("click", (event) => {
    const btn = event.target.closest(".type-filter");
    if (!btn) return;
    txTypeFilter = btn.dataset.type;
    setTypeFilterUI();
    renderTransactions();
  });

  txSearch.addEventListener("input", () => {
    txQuery = txSearch.value;
    renderTransactions();
  });

  document.addEventListener("click", (event) => {
    const addTrigger = event.target.closest("[data-add-transaction]");
    if (addTrigger) {
      openDialog(addTrigger);
      return;
    }

    const deleteBtn = event.target.closest("[data-delete]");
    if (deleteBtn) {
      const id = deleteBtn.dataset.delete;
      const tx = transactions.find((t) => t.id === id);
      if (!tx) return;
      transactions = transactions.filter((t) => t.id !== id);
      persist();
      renderAll();
      showToast(`Deleted “${tx.name}”.`);
    }
  });

  /* ------------------------------------------------------------------ *
   * 10. Add transaction dialog
   * ------------------------------------------------------------------ */
  const setCategoryOptions = (type) => {
    const categories = type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    txCategory.innerHTML = categories
      .map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`)
      .join("");
  };

  const setDialogType = (type) => {
    currentDialogType = type === "income" ? "income" : "expense";
    $$('input[name="tx-type"]', txForm).forEach((radio) => {
      radio.checked = radio.value === currentDialogType;
    });
    setCategoryOptions(currentDialogType);
  };

  const dialogFields = {
    amount: {
      el: txAmount,
      errorEl: $("#tx-amount-error"),
      validate: () => {
        const raw = txAmount.value.trim();
        if (!raw) return "Enter an amount.";
        const value = Number(raw);
        if (!Number.isFinite(value) || value <= 0) return "Amount must be greater than 0.";
        if (value > 1000000) return "That's a little too large for this demo.";
        return "";
      },
    },
    date: {
      el: txDate,
      errorEl: $("#tx-date-error"),
      validate: () => {
        const value = txDate.value;
        if (!value) return "Pick a date.";
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(new Date(`${value}T00:00:00`).getTime())) {
          return "Use a valid date.";
        }
        return "";
      },
    },
    name: {
      el: txName,
      errorEl: $("#tx-name-error"),
      validate: () => (txName.value.trim() ? "" : "Add a short description."),
    },
    category: {
      el: txCategory,
      errorEl: $("#tx-category-error"),
      validate: () => (txCategory.value ? "" : "Pick a category."),
    },
  };

  const setDialogError = (key, message) => {
    const field = dialogFields[key];
    const wrapper = field.el.closest(".field");
    wrapper.classList.toggle("has-error", Boolean(message));
    const amountWrap = field.el.closest(".amount-input");
    if (amountWrap) amountWrap.classList.toggle("has-error", Boolean(message));
    field.errorEl.textContent = message || "";
    field.el.setAttribute("aria-invalid", String(Boolean(message)));
  };

  const validateDialogField = (key) => {
    const message = dialogFields[key].validate();
    setDialogError(key, message);
    return !message;
  };

  Object.keys(dialogFields).forEach((key) => {
    const { el } = dialogFields[key];
    const eventName = el.tagName === "SELECT" ? "change" : "input";
    el.addEventListener(eventName, () => {
      if (el.closest(".field").classList.contains("has-error")) {
        validateDialogField(key);
      }
    });
    el.addEventListener("blur", () => validateDialogField(key));
  });

  $$('input[name="tx-type"]', txForm).forEach((radio) => {
    radio.addEventListener("change", () => {
      if (radio.checked) {
        setDialogType(radio.value);
        setDialogError("category", "");
      }
    });
  });

  const clearDialogErrors = () => {
    Object.keys(dialogFields).forEach((key) => setDialogError(key, ""));
    txFormStatus.textContent = "";
  };

  const openDialog = (trigger) => {
    lastFocusBeforeDialog = trigger || document.activeElement;
    txForm.reset();
    clearDialogErrors();
    txDate.value = toDateStr(new Date());
    setDialogType("expense");

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    document.body.classList.add("dialog-open");
    txAmount.focus();
  };

  const closeDialog = () => {
    if (!dialog.open) return;
    if (typeof dialog.close === "function") dialog.close();
    else {
      dialog.removeAttribute("open");
      document.body.classList.remove("dialog-open");
    }
  };

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) closeDialog();
  });

  dialog.addEventListener("close", () => {
    document.body.classList.remove("dialog-open");
    if (lastFocusBeforeDialog && document.contains(lastFocusBeforeDialog) && typeof lastFocusBeforeDialog.focus === "function") {
      lastFocusBeforeDialog.focus();
    }
  });

  txDialogClose.addEventListener("click", closeDialog);
  txCancel.addEventListener("click", closeDialog);

  txForm.addEventListener("submit", (event) => {
    event.preventDefault();
    txFormStatus.textContent = "";

    const keys = Object.keys(dialogFields);
    const results = keys.map((key) => validateDialogField(key));
    const firstInvalid = keys.find((_, index) => !results[index]);

    if (firstInvalid) {
      dialogFields[firstInvalid].el.focus();
      return;
    }

    const amount = round2(Number(txAmount.value));
    const name = txName.value.trim().slice(0, 42);
    const category = txCategory.value;
    const date = txDate.value;
    const type = currentDialogType;

    const tx = {
      id: `tx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      type,
      name,
      category,
      amount,
      date,
      monthKey: date.slice(0, 7),
    };

    transactions.push(tx);
    selectedMonth = tx.monthKey;
    highlightTxId = tx.id;
    txTypeFilter = "all";
    txQuery = "";
    txSearch.value = "";
    setTypeFilterUI();
    persist();

    closeDialog();
    renderAll();
    showToast(`${type === "income" ? "Income" : "Expense"} of ${money2.format(amount)} added to ${category}.`);
  });

  addBtn.addEventListener("click", () => openDialog(addBtn));

  /* ------------------------------------------------------------------ *
   * 11. Reset demo, greeting & global keys
   * ------------------------------------------------------------------ */
  resetBtn.addEventListener("click", () => {
    const demo = generateDemoData();
    transactions = demo.transactions;
    budgets = demo.budgets;
    selectedMonth = CURRENT_MONTH;
    txTypeFilter = "all";
    txQuery = "";
    txSearch.value = "";
    setTypeFilterUI();
    persist();
    closeSidebar({ restoreFocus: false });
    renderAll();
    showToast("Demo data restored.");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (dialog.open) return; // native dialog handles Escape
    if (sidebar.classList.contains("is-open")) {
      closeSidebar();
    }
  });

  const greetingEl = $("#greeting");
  const todayLabel = $("#today-label");
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  greetingEl.textContent = `${greeting}, Maya.`;
  todayLabel.textContent = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  /* ------------------------------------------------------------------ *
   * 12. Init
   * ------------------------------------------------------------------ */
  setDialogType("expense");
  setTypeFilterUI();
  renderAll();
})();
