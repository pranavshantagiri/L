/* Nutrition — meals, water, macros, meal planner, body weight */

function nutritionWeightPanel() {
  const bm = Store.bodyMetricsStatus();
  const recent = Store.bodyWeightRecent(6);
  const trend = bm.trend.map((t) => t.value);
  const chart = typeof Charts !== "undefined" && trend.length >= 2 ? Charts.line(trend, { height: 72 }) : (trend.length ? "" : C.empty("Log twice to see a trend."));
  const last = bm.lastWeight;
  const rows = recent.map((r) => `<div class="list-item"><div class="main"><div class="t">${prettyDate(r.date)}</div><div class="d">${r.weightKg} kg${r.note ? " · " + esc(r.note) : ""}</div></div>
    <button class="icon-btn" data-action="delBodyWeight" data-id="${esc(r.id)}">✕</button></div>`).join("");
  return `<div class="card block-card">
    <h2>Body weight <span class="sub">shared with profile</span></h2>
    ${chart}
    <div class="row" style="margin-top:12px;flex-wrap:wrap;gap:8px">
      <label class="field" style="margin:0;flex:1;min-width:120px"><span>kg today</span>
        <input type="number" step="0.1" id="bodyWeightInput" placeholder="${last ? last.weightKg : bm.profileWeight || ""}" /></label>
      <label class="field" style="margin:0;flex:2"><span>Note</span>
        <input type="text" id="bodyWeightNote" placeholder="morning, fasted" /></label>
      <button class="btn shrink" data-action="logBodyWeight">Log</button>
    </div>
    ${rows ? `<div class="list" style="margin-top:12px">${rows}</div>` : ""}
  </div>`;
}

Views.nutrition = function () {
  const ui = (typeof UI !== "undefined") ? UI : { nutriTab: "overview" };
  const tab = ui.nutriTab || "overview";
  const tabs = [["overview", "Overview"], ["log", "Today log"], ["plan", "Meal planner"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setNutriTab" data-tab="${k}">${l}</button>`).join("");

  let html = "";
  if (tab === "log") html = nutritionLogView(tabs);
  else if (tab === "plan") html = nutritionPlanView(tabs);
  else html = nutritionOverviewView(tabs);

  return typeof Exp !== "undefined" ? Exp.wrap("nutrition", html) : html;
};

function nutritionTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function nutritionHero() {
  const ns = Store.nutritionStatus();
  const dueClass = ns.waterLow && new Date().getHours() >= 14 ? " due-today" : ns.proteinMet ? "" : "";
  return `<div class="fit-hero block-card nutri-hero${dueClass}">
    <div class="fit-hero-main" style="display:flex;gap:20px;align-items:center;flex-wrap:wrap">
      ${C.fitRing(ns.proteinPct, `${Math.round(ns.proteinNow)}g`)}
      ${C.fitRing(ns.kcalPct, `${Math.round(ns.kcalNow)}`)}
      <div>
        <span class="eyebrow">Nutrition · today</span>
        <h2>${ns.proteinMet ? "Protein target hit" : "Log meals & water"}</h2>
        <p class="d">Calories from meals · Water ${Math.round(ns.waterNow)} / ${ns.waterTarget} ml</p>
      </div>
    </div>
    <div class="fit-hero-actions">
      <button class="btn ghost sm" data-action="addWater" data-ml="500">+500 ml</button>
      <button class="btn ghost sm" data-action="setNutriTab" data-tab="log">Log meal</button>
    </div>
  </div>`;
}

function nutritionProteinTray() {
  if (typeof Exp === "undefined") return "";
  const items = (DATA.proteinFoods || []).slice(0, 8).map((f, i) => ({
    id: String(i),
    title: f.food,
    subtitle: `${f.protein}g protein`,
    coverColor: "#2dd4bf",
    icon: "🥗",
  }));
  if (!items.length) return "";
  return `<div class="card block-card"><h2>Quick protein tray</h2>
    ${Exp.cardTray(items, { section: "nutrition", openAction: "quickMealTray", kind: "mealFood", empty: "Add foods in data.js" })}
  </div>`;
}

function nutritionOverviewView(tabs) {
  const ns = Store.nutritionStatus();
  const meals = Store.mealsOn();
  const recent = meals.slice().reverse().slice(0, 4);
  const hubTiles = [
    C.hubTile({ id: "log", title: "Today log", sub: `${meals.length} meals logged`, pct: ns.kcalPct, meta: `${Math.round(ns.kcalNow)} / ${ns.kcalTarget} kcal`, action: "setNutriTab", tab: "log", mega: true }),
    C.hubTile({ id: "plan", title: "Meal planner", sub: "Weekly plan", pct: 0, meta: "Mark eaten → auto-log", action: "setNutriTab", tab: "plan", mega: true }),
    C.hubTile({ id: "protein", title: "Protein", sub: ns.proteinMet ? "Target hit" : "Log more", pct: ns.proteinPct, meta: `${Math.round(ns.proteinNow)} / ${ns.proteinTarget}g`, action: "setNutriTab", tab: "log", mega: true, active: ns.proteinMet }),
    C.hubTile({ id: "water", title: "Water", sub: ns.waterLow ? "Drink now" : "On track", pct: ns.waterTarget ? (ns.waterNow / ns.waterTarget) * 100 : 0, meta: `+500 ml · ${Math.round(ns.waterNow)} / ${ns.waterTarget}`, action: "addWater", dataMl: 500, mega: true }),
  ].join("");
  return `
  ${C.viewHead("Nutrition", "Tap a block — meals, water, macros.")}
  ${nutritionTabsHtml(tabs)}
  ${nutritionHero()}
  <div class="hub-tile-grid section-hub-mega" style="margin-bottom:18px">${hubTiles}</div>
  <div class="grid grid-4" style="margin-bottom:18px">
    ${C.stat({ label: "Protein", value: Math.round(ns.proteinNow), unit: `/ ${ns.proteinTarget}g`, accent: ns.proteinMet })}
    ${C.stat({ label: "Calories", value: Math.round(ns.kcalNow), unit: `/ ${ns.kcalTarget}`, accent: ns.kcalNow > 0 })}
    ${C.stat({ label: "Carbs", value: Math.round(ns.carbsNow), unit: ns.carbsTarget ? `/ ${ns.carbsTarget}g` : "g" })}
    ${C.stat({ label: "Fat", value: Math.round(ns.fatNow), unit: ns.fatTarget ? `/ ${ns.fatTarget}g` : "g" })}
  </div>
  ${nutritionWeightPanel()}
  ${nutritionProteinTray()}
  <div class="card block-card">
    <h2>Supplements <span class="sub">alternating days · shown on Today</span></h2>
    <div class="row" style="align-items:flex-end">
      <label class="field" style="flex:1;margin:0"><span>Tablet / supplement name</span>
        <input type="text" id="tabletName" value="${esc((Store.get().meta.profile || {}).tabletName || "")}" placeholder="e.g. Multivitamin" /></label>
      <button class="btn shrink" data-action="saveTabletSettings">Save</button>
    </div>
    <p class="note" style="margin-top:8px">Due every other day from your start date — take with protein.</p>
  </div>
  <div class="card block-card">
    <h2>Today's meals <span class="sub">${meals.length} logged · kcal auto-summed</span></h2>
    ${recent.length ? `<div class="list">${recent.map((m) => `<div class="list-item"><div class="main"><div class="t">${esc(m.name)}</div><div class="d">${esc(m.slot)} · ${m.protein || 0}g P · ${m.kcal || 0} kcal${m.carbs ? " · " + m.carbs + "g C" : ""}${m.fat ? " · " + m.fat + "g F" : ""}</div></div></div>`).join("")}</div>` : C.empty("No meals yet — open Today log.")}
    <button class="btn ghost sm" data-action="setNutriTab" data-tab="log" style="margin-top:10px">Log a meal</button>
  </div>`;
}

function nutritionLogView(tabs) {
  const n = Store.nutri();
  const meals = Store.mealsOn().slice().reverse();
  const ns = Store.nutritionStatus();
  const note = n.notes[todayStr()] || "";
  const slots = ["breakfast", "lunch", "dinner", "snack"];
  const foodPills = (DATA.proteinFoods || []).slice(0, 12).map((f, i) =>
    `<button class="pill" data-action="quickMeal" data-idx="${i}">+ ${esc(f.food)} · ${f.protein}g</button>`).join("");
  const ring = (label, now, target, unit, color) => `
    <div class="stat">
      <div class="label">${esc(label)}</div>
      <div class="value" ${color ? `style="color:${color}"` : ""}>${Math.round(now)}<small> / ${target || "—"} ${esc(unit)}</small></div>
      ${target ? C.bar((now / target) * 100, now >= target ? "good" : "") : ""}
    </div>`;
  return `
  ${C.viewHead("Nutrition · Today log", "")}
  ${nutritionTabsHtml(tabs)}
  ${nutritionHero()}
  <div class="grid grid-4" style="margin-bottom:18px">
    ${ring("Protein", ns.proteinNow, ns.proteinTarget, "g", "var(--accent)")}
    ${ring("Calories", ns.kcalNow, ns.kcalTarget, "kcal")}
    ${ring("Carbs", ns.carbsNow, ns.carbsTarget, "g")}
    ${ring("Fat", ns.fatNow, ns.fatTarget, "g")}
  </div>
  <div class="card block-card" style="margin-bottom:18px">
    <h2>Log a meal</h2>
    <div class="row" style="flex-wrap:wrap;gap:8px">
      <select id="mealSlot" class="shrink" style="width:120px">${slots.map((x) => `<option value="${x}">${x}</option>`).join("")}</select>
      <input type="text" id="mealName" placeholder="What did you eat?" style="flex:2;min-width:160px" />
      <input type="number" id="mealProtein" class="shrink" style="width:80px" placeholder="P g" />
      <input type="number" id="mealKcal" class="shrink" style="width:80px" placeholder="kcal" />
      <input type="number" id="mealCarbs" class="shrink" style="width:80px" placeholder="C g" />
      <input type="number" id="mealFat" class="shrink" style="width:80px" placeholder="F g" />
      <button class="btn shrink" data-action="addMeal">Add</button>
    </div>
    <p class="note" style="margin-top:8px">Calories total is the sum of logged meals — no separate manual entry.</p>
    <div class="pill-row" style="margin-top:12px">${foodPills}</div>
  </div>
  <div class="card block-card" style="margin-bottom:18px">
    <h2>Today's meals</h2>
    ${meals.length ? `<div class="list">${meals.map((m) => `<div class="list-item"><div class="main"><div class="t">${esc(m.name)} <span class="check-meta">${esc(m.slot)}</span></div><div class="d">${m.protein ? m.protein + "g P" : ""}${m.kcal ? " · " + m.kcal + " kcal" : ""}${m.carbs ? " · " + m.carbs + "g C" : ""}${m.fat ? " · " + m.fat + "g F" : ""}${m.planKey ? " · from plan" : ""}</div></div><button class="icon-btn" data-action="delMeal" data-id="${m.id}">✕</button></div>`).join("")}</div>` : C.empty("No meals logged today.")}
  </div>
  ${nutritionWeightPanel()}
  <div class="card block-card">
    <h2>How you felt today</h2>
    <textarea data-action="saveNutriNote" placeholder="Energy, digestion, cravings…">${esc(note)}</textarea>
  </div>`;
}

function nutritionPlanSlotHtml(date, slot, label) {
  const row = Store.mealPlanSlot(date, slot);
  const eaten = row.eaten ? " eaten" : "";
  return `<div class="meal-plan-slot block-card${eaten}">
    <label class="field"><span>${label}</span>
      <input type="text" data-action="saveMealPlan" data-date="${date}" data-slot="${slot}" data-field="text" value="${esc(row.text)}" placeholder="What to eat…" /></label>
    <div class="row" style="gap:6px;flex-wrap:wrap">
      <input type="number" class="shrink" style="width:70px" placeholder="P" data-action="saveMealPlan" data-date="${date}" data-slot="${slot}" data-field="protein" value="${row.protein || ""}" />
      <input type="number" class="shrink" style="width:70px" placeholder="kcal" data-action="saveMealPlan" data-date="${date}" data-slot="${slot}" data-field="kcal" value="${row.kcal || ""}" />
      <input type="number" class="shrink" style="width:70px" placeholder="C" data-action="saveMealPlan" data-date="${date}" data-slot="${slot}" data-field="carbs" value="${row.carbs || ""}" />
      <input type="number" class="shrink" style="width:70px" placeholder="F" data-action="saveMealPlan" data-date="${date}" data-slot="${slot}" data-field="fat" value="${row.fat || ""}" />
      <button class="btn sm shrink" data-action="eatPlannedMeal" data-date="${date}" data-slot="${slot}"${row.eaten ? " disabled" : ""}>${row.eaten ? "Logged ✓" : "Mark eaten"}</button>
    </div>
  </div>`;
}

function nutritionPlanView(tabs) {
  const ui = (typeof UI !== "undefined") ? UI : {};
  const base = ui.mealWeek ? new Date(ui.mealWeek + "T00:00:00") : weekStart();
  const monday = weekStart(base);
  const days = [];
  for (let i = 0; i < 7; i++) { const d = new Date(monday); d.setDate(monday.getDate() + i); days.push(dateStr(d)); }
  const rows = days.map((date) => {
    const wd = weekdayName(new Date(date + "T00:00:00").getDay());
    const isToday = date === todayStr();
    const day = Store.mealPlanDay(date);
    return `<div class="meal-day-card${isToday ? " is-today" : ""}">
      <div class="meal-day-head"><b>${wd}</b> <span class="check-meta">${prettyDate(date)}</span></div>
      ${nutritionPlanSlotHtml(date, "breakfast", "Breakfast")}
      ${nutritionPlanSlotHtml(date, "lunch", "Lunch")}
      ${nutritionPlanSlotHtml(date, "dinner", "Dinner")}
      ${nutritionPlanSlotHtml(date, "snacks", "Snacks")}
      <label class="field meal-field"><span>Grocery notes</span>
        <input type="text" data-action="saveMealPlan" data-date="${date}" data-slot="grocery" data-field="text" value="${esc(day.grocery || "")}" placeholder="Items to buy…" /></label>
    </div>`;
  }).join("");
  const grocery = days.map((d) => Store.mealPlanDay(d).grocery).filter(Boolean).join("\n");
  return `
  ${C.viewHead("Nutrition · Meal planner", "")}
  ${nutritionTabsHtml(tabs)}
  ${nutritionHero()}
  <p class="note" style="margin-bottom:14px">Plan meals with macros — <strong>Mark eaten</strong> copies them into Today log automatically.</p>
  <div class="card block-card" style="margin-bottom:16px">
    <div class="cal-nav">
      <button class="btn ghost sm" data-action="mealWeekShift" data-dir="-1">‹ Prev</button>
      <h2 style="margin:0">Week of ${esc(prettyDate(days[0]))}</h2>
      <button class="btn ghost sm" data-action="mealWeekShift" data-dir="1">Next ›</button>
      <button class="btn ghost sm" data-action="mealWeekShift" data-dir="0">This week</button>
    </div>
  </div>
  <div class="meal-planner-grid">${rows}</div>
  <div class="card block-card" style="margin-top:16px">
    <h2>Grocery list</h2>
    <textarea readonly rows="6" style="opacity:0.95">${esc(grocery || "Add grocery notes on each day.")}</textarea>
    <button class="btn ghost sm" data-action="copyGroceryList" style="margin-top:8px">Copy list</button>
  </div>`;
}
