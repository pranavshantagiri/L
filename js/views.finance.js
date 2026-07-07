/* Life OS — Finance module (accounts, transactions, budgets, BOMs, reports) */

Views.finance = function () {
  const ui = (typeof UI !== "undefined") ? UI : { finTab: "overview" };
  const tab = ui.finTab || "budgets";
  const tabs = [["budgets", "Budget"], ["overview", "Overview"], ["txns", "Transactions"], ["accounts", "Accounts"], ["boms", "Project BOMs"], ["subscriptions", "Subscriptions"], ["ious", "IOUs"]]
    .map(([k, label]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setFinTab" data-tab="${k}">${label}${k === "ious" && typeof Lock !== "undefined" && Lock.isLocked("finance:ious") ? " 🔒" : ""}</button>`).join("");

  let body = "";
  if (tab === "ious") {
    if (typeof Lock !== "undefined" && Lock.isLocked("finance:ious")) {
      body = C.lockScreen("finance:ious", Lock.label("finance:ious"));
    } else {
      body = finIous();
    }
  } else if (tab === "txns") body = finTxns();
  else if (tab === "accounts") body = finAccounts();
  else if (tab === "budgets") body = finBudgets();
  else if (tab === "boms") body = finBoms();
  else if (tab === "subscriptions") body = finSubscriptions();
  else body = finOverview();

  const html = `
  ${C.viewHead("Finance", "Envelope budget — income, limits, what's left.")}
  <div class="pill-row">${tabs}${typeof Obsidian !== "undefined" ? Obsidian.workflowBtn("finance", "Workflow") : ""}</div>
  ${body}
  `;
  return typeof Exp !== "undefined" ? Exp.wrap("finance", html) : html;
};

function curSym() { return (Store.fin().currency) || "₹"; }
function $m(n) { return fmtMoney(n, curSym()); }

function accountOptions(selected) {
  return Store.fin().accounts.filter((a) => !a.archived)
    .map((a) => `<option value="${a.id}" ${a.id === selected ? "selected" : ""}>${esc(a.name)}</option>`).join("");
}
function catDatalist(id, kind) {
  const used = Array.from(new Set(Store.fin().txns.map((t) => t.category).filter(Boolean)));
  const base = (DATA.financeCategories[kind] || []);
  const all = Array.from(new Set([...base, ...used]));
  return `<datalist id="${id}">${all.map((c) => `<option value="${esc(c)}">`).join("")}</datalist>`;
}

/* ---------------- OVERVIEW / REPORTS ---------------- */
function finHero() {
  const st = Store.financeStatus();
  const ym = monthOf();
  const netLabel = st.net >= 0 ? "in the green" : "overspending";
  const detail = st.budgetsOver
    ? `${st.budgetsOver} budget${st.budgetsOver === 1 ? "" : "s"} over limit`
    : st.subsDue ? `${st.subsDue} subscription${st.subsDue === 1 ? "" : "s"} due soon` : netLabel;
  return `<div class="fit-hero block-card${st.budgetsOver ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Finance · ${esc(prettyMonth(ym))}</span>
      <h2>${$m(st.netWorth)} net worth</h2>
      <p class="d">${$m(st.income)} in · ${$m(st.spend)} out · ${detail}</p>
    </div>
    <div class="fit-hero-actions">
      ${st.budgetsOver ? `<button class="btn ghost sm" data-action="setFinTab" data-tab="budgets">Budgets</button>` : ""}
      <button class="btn ghost sm" data-action="setFinTab" data-tab="txns">Log txn</button>
    </div>
  </div>`;
}

function finOverview() {
  const f = Store.fin();
  const ym = monthOf();
  const spend = Store.monthSpend(ym), income = Store.monthIncome(ym);
  const net = income - spend;
  const byCat = Store.spendByCategory(ym);
  const catBars = Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ label: c.slice(0, 6), value: v }));

  const months = Store.financeMonths().slice(-8);
  const spendTrend = months.map((m) => Store.monthSpend(m));

  const accRows = f.accounts.filter((a) => !a.archived).map((a) => {
    const bal = Store.accountBalance(a.id);
    return `<div class="list-item"><div class="main"><div class="t" style="font-weight:500">${esc(a.name)} <span class="check-meta">${esc(a.type)}</span></div></div>${C.tag($m(bal), bal < 0 ? "bad" : "accent")}</div>`;
  }).join("");

  const dueSubs = Store.subscriptionsDueSoon(14);
  const subsNudge = dueSubs.length
    ? `<div class="card" style="margin-bottom:18px;border-color:var(--warn)"><h2>Subscriptions due soon</h2>
        ${dueSubs.map((s) => `<div class="list-item"><div class="main"><div class="t">${esc(s.name)}</div><div class="d">${prettyDate(s.nextDue)} · ${$m(s.amount)}/${esc(s.cycle || "monthly")}</div></div></div>`).join("")}
        <button class="btn ghost sm" data-action="setFinTab" data-tab="subscriptions" style="margin-top:8px">Manage subscriptions</button></div>`
    : "";

  const subs = (f.subscriptions || []).slice(0, 6);
  const subTray = subs.length && typeof Exp !== "undefined"
    ? `<div class="card block-card" style="margin-bottom:18px"><h2>Active subscriptions</h2>
        <div class="pill-row" style="margin-bottom:10px"><button class="btn ghost sm" data-action="setFinTab" data-tab="subscriptions">Manage all</button></div>
        ${Exp.cardTray(subs.map((s) => ({
          id: s.id,
          title: s.name,
          subtitle: `${$m(s.amount)}/${s.cycle || "monthly"}`,
          icon: "💳",
        })), { section: "finance", openAction: "openTrayCard", kind: "subscription", empty: "No subscriptions yet." })}
      </div>`
    : "";

  return `
  ${subsNudge}
  ${subTray}
  ${finHero()}
  ${Store.budgetStatus(ym).length ? finBudgetDashboard(true) : ""}
  <div class="grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "Net worth", value: $m(Store.netWorth()), accent: true })}
    ${C.stat({ label: "Spent this month", value: $m(spend) })}
    ${C.stat({ label: "Income this month", value: $m(income) })}
    ${C.stat({ label: "Net this month", value: $m(net), delta: net >= 0 ? "in the green" : "overspending" })}
  </div>

  <div class="grid grid-2" style="margin-bottom:18px">
    <div class="card"><h2>Spend by category <span class="sub">${esc(prettyMonth(ym))}</span></h2>${catBars.length ? Charts.bars(catBars) : C.empty("No expenses logged this month.")}</div>
    <div class="card"><h2>Monthly spend trend</h2>${spendTrend.length > 1 ? Charts.line(spendTrend, { color: "var(--bad)" }) : C.empty("Need 2+ months of data.")}
      <p class="note">${months.length ? "Last " + months.length + " active months." : "Log some transactions to see trends."}</p></div>
  </div>

  <div class="card">
    <h2>Accounts</h2>
    <div class="list">${accRows || C.empty("No accounts yet — add one in the Accounts tab.")}</div>
  </div>`;
}

/* ---------------- TRANSACTIONS ---------------- */
function finTxns() {
  const f = Store.fin();
  const accById = (id) => { const a = f.accounts.find((x) => x.id === id); return a ? a.name : "—"; };
  const rows = f.txns.slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).slice(0, 80).map((t) => {
    const sign = t.type === "income" ? "+" : t.type === "expense" ? "−" : "→";
    const variant = t.type === "income" ? "good" : t.type === "expense" ? "bad" : "accent";
    const where = t.type === "transfer" ? `${esc(accById(t.accountId))} → ${esc(accById(t.toAccountId))}` : esc(accById(t.accountId));
    return `<div class="list-item">
      <div class="main"><div class="t">${esc(t.category || t.type)} ${C.tag(t.type, variant)}</div>
        <div class="d">${esc(prettyDate(t.date))} · ${where}${t.note ? " · " + esc(t.note) : ""}</div></div>
      <b style="color:var(--${variant});font-family:'JetBrains Mono',monospace">${sign}${$m(t.amount).replace("-", "")}</b>
      <button class="icon-btn" data-action="delTxn" data-id="${t.id}">✕</button>
    </div>`;
  }).join("");

  if (!f.accounts.length) return C.empty("Add an account first (Accounts tab) before logging transactions.");

  return `
  <div class="card" style="margin-bottom:18px">
    <h2>Add transaction</h2>
    <div class="row">
      <label class="field" style="margin:0"><span>Type</span>
        <select id="txType"><option value="expense">Expense</option><option value="income">Income</option><option value="transfer">Transfer</option></select></label>
      <label class="field" style="margin:0"><span>Amount (${esc(curSym())})</span><input type="number" id="txAmount" step="0.01" placeholder="0" /></label>
      <label class="field" style="margin:0"><span>Date</span><input type="date" id="txDate" value="${todayStr()}" /></label>
    </div>
    <div class="row">
      <label class="field" style="margin:0"><span>Account</span><select id="txAccount">${accountOptions()}</select></label>
      <label class="field" style="margin:0"><span>To account (transfer)</span><select id="txToAccount"><option value="">—</option>${accountOptions()}</select></label>
      <label class="field" style="margin:0"><span>Category</span><input type="text" id="txCategory" list="txCatList" placeholder="Food" />${catDatalist("txCatList", "expense")}</label>
    </div>
    <div class="row">
      <input type="text" id="txNote" placeholder="Note (optional)" />
      <button class="btn shrink" data-action="addTxn">Add</button>
    </div>
  </div>
  <div class="card"><h2>Recent transactions <span class="sub">last 80</span></h2><div class="list">${rows || C.empty("No transactions yet.")}</div></div>`;
}

/* ---------------- ACCOUNTS ---------------- */
function finAccounts() {
  const f = Store.fin();
  const rows = f.accounts.map((a) => {
    const bal = Store.accountBalance(a.id);
    return `<div class="list-item">
      <div class="main"><div class="t">${esc(a.name)} ${C.tag(a.type, "accent")}</div><div class="d">opening ${$m(a.opening || 0)}</div></div>
      <b style="font-family:'JetBrains Mono',monospace;color:var(--${bal < 0 ? "bad" : "text"})">${$m(bal)}</b>
      <button class="icon-btn" data-action="delAccount" data-id="${a.id}">✕</button>
    </div>`;
  }).join("");
  return `
  <div class="card" style="margin-bottom:18px">
    <h2>Add account</h2>
    <div class="row">
      <input type="text" id="accName" placeholder="HDFC / Cash / Paytm" />
      <select id="accType" class="shrink" style="width:120px">${DATA.accountTypes.map((t) => `<option value="${t}">${t}</option>`).join("")}</select>
      <label class="field" style="margin:0"><span>Opening balance</span><input type="number" id="accOpening" step="0.01" placeholder="0" /></label>
      <button class="btn shrink" data-action="addAccount" style="align-self:flex-end">Add</button>
    </div>
  </div>
  <div class="card"><h2>Your accounts <span class="sub">balances update live</span></h2><div class="list">${rows || C.empty("No accounts yet.")}</div></div>`;
}

/* ---------------- BUDGET DASHBOARD (envelope style) ---------------- */
function finBudgetDashboard(compact) {
  const ym = monthOf();
  const status = Store.budgetStatus(ym);
  const income = Store.monthIncome(ym);
  const spend = Store.monthSpend(ym);
  const totalBudgeted = status.reduce((a, b) => a + (+b.limit || 0), 0);
  const totalSpentInBudgets = status.reduce((a, b) => a + (b.spent || 0), 0);
  const toBudget = income - totalBudgeted;
  const budgetedCats = new Set(status.map((b) => b.category));
  const byCat = Store.spendByCategory(ym);
  const unbudgeted = Object.entries(byCat).filter(([c]) => !budgetedCats.has(c)).sort((a, b) => b[1] - a[1]);
  const unbudgetedTotal = unbudgeted.reduce((a, [, v]) => a + v, 0);

  const summary = `<div class="budget-summary grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "Income", value: $m(income), accent: income > 0 })}
    ${C.stat({ label: "Budgeted", value: $m(totalBudgeted) })}
    ${C.stat({ label: "Spent (budgeted)", value: $m(totalSpentInBudgets), unit: totalBudgeted ? `${Math.round(totalSpentInBudgets / totalBudgeted * 100)}%` : "" })}
    ${C.stat({ label: toBudget >= 0 ? "Ready to assign" : "Over-assigned", value: $m(Math.abs(toBudget)), accent: toBudget >= 0, delta: toBudget < 0 ? "reduce limits" : "" })}
  </div>`;

  const envelopes = status.length ? status.map((b) => {
    const remaining = (+b.limit || 0) - (b.spent || 0);
    const pct = b.limit ? clamp(b.spent / b.limit * 100, 0, 100) : 0;
    const variant = b.over ? "bad" : pct >= 85 ? "warn" : "good";
    const cardClass = b.over ? " over" : pct >= 85 ? " low" : "";
    return `<div class="budget-envelope${cardClass}">
      <div class="budget-env-top">
        <span class="budget-env-name">${esc(b.category)}</span>
        <button class="icon-btn" data-action="delBudget" data-id="${esc(b.id)}" title="Remove">✕</button>
      </div>
      <div class="budget-env-amounts">
        <span class="budget-env-spent">${$m(b.spent)}</span>
        <span class="budget-env-sep">of</span>
        <label class="budget-env-limit"><input type="number" step="0.01" min="0" data-action="editBudgetLimit" data-id="${esc(b.id)}" value="${b.limit || 0}" /> ${esc(curSym())}</label>
      </div>
      ${C.bar(pct, variant)}
      <div class="budget-env-foot">
        <span class="budget-env-remaining ${remaining < 0 ? "over" : ""}">${remaining >= 0 ? $m(remaining) + " left" : $m(-remaining) + " over"}</span>
        <span class="budget-env-pct">${Math.round(pct)}%</span>
      </div>
    </div>`;
  }).join("") : "";

  const unbudgetedBlock = unbudgeted.length ? `<div class="card block-card budget-unassigned">
    <h2>Unbudgeted spending <span class="sub">${$m(unbudgetedTotal)} this month</span></h2>
    <div class="list">${unbudgeted.map(([cat, amt]) => `<div class="list-item">
      <div class="main"><div class="t">${esc(cat)}</div><div class="d">${Math.round(amt / (spend || 1) * 100)}% of total spend</div></div>
      <b>${$m(amt)}</b>
      <button class="btn ghost xs" data-action="quickAddBudget" data-cat="${esc(cat)}">+ Budget</button>
    </div>`).join("")}</div>
  </div>` : "";

  const addForm = compact ? "" : `<div class="card block-card" style="margin-bottom:18px">
    <h2>Add category budget</h2>
    <div class="row" style="flex-wrap:wrap;gap:8px">
      <label class="field" style="margin:0;flex:2;min-width:140px"><span>Category</span><input type="text" id="budCat" list="budCatList" placeholder="Food, Transport…" />${catDatalist("budCatList", "expense")}</label>
      <label class="field" style="margin:0"><span>Monthly limit (${esc(curSym())})</span><input type="number" id="budLimit" step="0.01" placeholder="5000" /></label>
      <button class="btn shrink" data-action="addBudget" style="align-self:flex-end">Assign</button>
    </div>
  </div>`;

  return `
  ${summary}
  ${addForm}
  ${status.length ? `<div class="budget-grid">${envelopes}</div>` : `<div class="card block-card">${C.empty("No budgets yet — assign money to categories below.")}</div>`}
  ${unbudgetedBlock}`;
}

function finBudgets() {
  const ym = monthOf();
  return `
  <div class="budget-month-head">
    <h2 class="budget-month-title">${esc(prettyMonth(ym))}</h2>
    <button class="btn ghost sm" data-action="setFinTab" data-tab="txns">+ Transaction</button>
  </div>
  ${finBudgetDashboard(false)}`;
}

/* ---------------- PROJECT BOMs ---------------- */
function finBoms() {
  const f = Store.fin();
  const cards = f.boms.map((b) => {
    const total = Store.bomTotal(b), spent = Store.bomSpent(b);
    const items = (b.items || []).map((i) => `<div class="list-item">
      <span class="checkbox" data-action="toggleBomItem" data-bom="${b.id}" data-id="${i.id}">${i.bought ? "✓" : ""}</span>
      <div class="main"><div class="t" style="font-weight:500${i.bought ? ";text-decoration:line-through;opacity:.6" : ""}">${esc(i.name)}</div>
        <div class="d">${i.qty} × ${$m(i.unitCost)} = ${$m((+i.qty || 0) * (+i.unitCost || 0))}</div></div>
      <button class="icon-btn" data-action="delBomItem" data-bom="${b.id}" data-id="${i.id}">✕</button>
    </div>`).join("");
    const pct = b.budget ? clamp(total / b.budget * 100, 0, 100) : 0;
    return `<div class="card" style="margin-bottom:16px">
      <h2>${esc(b.name)} <span class="sub">est ${$m(total)} · bought ${$m(spent)}${b.budget ? " · budget " + $m(b.budget) : ""} <button class="icon-btn" data-action="delBom" data-id="${b.id}">✕</button></span></h2>
      ${b.budget ? `<div style="margin-bottom:12px">${C.bar(pct, pct >= 100 ? "bad" : "")}</div>` : ""}
      <div class="list">${items || C.empty("No items yet.")}</div>
      <div class="row" style="margin-top:10px">
        <input type="text" id="bomItem_${b.id}" placeholder="Component (e.g. ESP32)" />
        <input type="number" id="bomQty_${b.id}" class="shrink" style="width:70px" placeholder="qty" />
        <input type="number" id="bomCost_${b.id}" class="shrink" style="width:90px" placeholder="unit ₹" />
        <button class="btn shrink" data-action="addBomItem" data-bom="${b.id}">+ Item</button>
      </div>
    </div>`;
  }).join("");
  return `
  <div class="card" style="margin-bottom:18px">
    <h2>New project BOM <span class="sub">bill of materials</span></h2>
    <div class="row">
      <input type="text" id="bomName" placeholder="Project name (e.g. Smart plant monitor)" />
      <label class="field" style="margin:0"><span>Budget (${esc(curSym())}, optional)</span><input type="number" id="bomBudget" step="0.01" placeholder="3000" /></label>
      <button class="btn shrink" data-action="addBom" style="align-self:flex-end">Create</button>
    </div>
  </div>
  ${cards || C.empty("No BOMs yet — create one to plan project component costs.")}`;
}

/* ---------------- SUBSCRIPTIONS ---------------- */
function finSubscriptions() {
  const f = Store.fin();
  const subs = (f.subscriptions || []).slice().sort((a, b) => (a.nextDue || "9999").localeCompare(b.nextDue || "9999"));
  const monthly = subs.filter((s) => (s.cycle || "monthly") === "monthly").reduce((n, s) => n + (s.amount || 0), 0);
  const rows = subs.map((s) => {
    const d = s.nextDue ? Store.daysUntil(s.nextDue) : null;
    const tag = d != null && d <= 7 ? C.tag(d < 0 ? "overdue" : d + "d", d < 0 ? "bad" : "warn") : "";
    return `<div class="list-item">
      <div class="main"><div class="t">${esc(s.name)} ${tag}</div>
        <div class="d">${$m(s.amount)} / ${esc(s.cycle || "monthly")}${s.nextDue ? " · next " + prettyDate(s.nextDue) : ""}${s.note ? " · " + esc(s.note) : ""}</div></div>
      <button class="icon-btn" data-action="delSubscription" data-id="${esc(s.id)}">✕</button>
    </div>`;
  }).join("");

  return `
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "Active subs", value: subs.length })}
    ${C.stat({ label: "Monthly burn", value: $m(monthly) })}
    ${C.stat({ label: "Due in 7d", value: Store.subscriptionsDueSoon(7).length, accent: Store.subscriptionsDueSoon(7).length > 0 })}
  </div>
  <div class="card" style="margin-bottom:18px">
    <h2>Add subscription</h2>
    <div class="row">
      <input type="text" id="subName" placeholder="Netflix / Spotify / gym" style="flex:2" />
      <input type="number" id="subAmount" step="0.01" placeholder="Amount" class="shrink" style="width:100px" />
      <select id="subCycle" class="shrink"><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select>
    </div>
    <div class="row" style="margin-top:8px">
      <input type="date" id="subNextDue" class="shrink" style="width:160px" />
      <input type="text" id="subNote" placeholder="Note (optional)" style="flex:1" />
      <button class="btn shrink" data-action="addSubscription">Add</button>
    </div>
  </div>
  <div class="card"><h2>Your subscriptions</h2><div class="list">${rows || C.empty("No subscriptions tracked.")}</div></div>`;
}

/* ---------------- IOUs (lent / borrowed) ---------------- */
function finIous() {
  const f = Store.fin();
  const t = Store.iouTotals();
  const rows = (f.ious || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((i) => {
    const isLent = i.kind === "lent";
    const variant = isLent ? "good" : "bad";
    const dir = isLent ? "They owe you" : "You owe them";
    return `<div class="list-item${i.settled ? " done" : ""}">
      <div class="main">
        <div class="t">${esc(i.person)} ${C.tag(dir, variant)}${i.settled ? " " + C.tag("settled", "accent") : ""}</div>
        <div class="d">${esc(prettyDate(i.date))}${i.note ? " · " + esc(i.note) : ""}</div>
      </div>
      <b style="font-family:'JetBrains Mono',monospace;color:var(--${variant})">${$m(i.amount)}</b>
      <button class="icon-btn" data-action="toggleIouSettled" data-id="${i.id}" title="${i.settled ? "Mark open" : "Mark settled"}">${i.settled ? "↺" : "✓"}</button>
      <button class="icon-btn" data-action="delIou" data-id="${i.id}">✕</button>
    </div>`;
  }).join("");

  return `
  <div class="grid grid-3" style="margin-bottom:18px">
    ${C.stat({ label: "They owe you", value: $m(t.theyOwe), accent: t.theyOwe > 0 })}
    ${C.stat({ label: "You owe others", value: $m(t.iOwe) })}
    ${C.stat({ label: "Open IOUs", value: t.count })}
  </div>

  <div class="card" style="margin-bottom:18px">
    <h2>Log an IOU</h2>
    <div class="row">
      <input type="text" id="iouPerson" placeholder="Person's name" style="flex:1" />
      <select id="iouKind" class="shrink" style="width:160px">
        <option value="lent">They owe me (I lent)</option>
        <option value="borrowed">I owe them (I borrowed)</option>
      </select>
      <input type="number" id="iouAmount" class="shrink" style="width:110px" step="0.01" placeholder="Amount" />
      <input type="date" id="iouDate" class="shrink" style="width:150px" value="${todayStr()}" />
    </div>
    <div class="row" style="margin-top:8px">
      <input type="text" id="iouNote" placeholder="Note (optional) — e.g. lunch split, project fee" style="flex:1" />
      <button class="btn shrink" data-action="addIou">Add</button>
    </div>
    <p class="note">Set a password for this tab alone under Settings → Privacy, or lock all of Finance.</p>
  </div>

  <div class="card">
    <h2>All IOUs <span class="sub">open + settled</span></h2>
    <div class="list">${rows || C.empty("No IOUs yet — log money lent or borrowed above.")}</div>
  </div>`;
}
