/* Inbox — triage focus mode, waiting-for, capture loop */
Views.inbox = function () {
  const ui = (typeof UI !== "undefined") ? UI : { inboxTab: "inbox" };
  const tab = ui.inboxTab || "inbox";
  const tabs = [["inbox", "Inbox"], ["triage", "Triage"], ["waiting", "Waiting for"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setInboxTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "triage") html = inboxTriageView(tabs);
  else if (tab === "waiting") html = inboxWaitingView(tabs);
  else html = inboxMainView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("inbox", html) : html;
};

function inboxTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function inboxHero() {
  const st = Store.inboxStatus();
  return `<div class="fit-hero block-card${st.untriaged ? " due-today" : ""}">
    <div class="fit-hero-main">
      <span class="eyebrow">Inbox</span>
      <h2>${st.untriaged ? st.untriaged + " to triage" : "Inbox zero"}</h2>
      <p class="d">${st.followDue ? st.followDue + " follow-up(s) due" : "Capture → sort → act"}</p>
    </div>
    <div class="fit-hero-actions">
      ${st.untriaged ? `<button class="btn" data-action="setInboxTab" data-tab="triage">Start triage</button>` : ""}
    </div>
  </div>`;
}

function inboxHowtoHtml() {
  return `<div class="callout inbox-howto block-card" style="margin-bottom:16px">
    <strong>How inbox works</strong>
    <ol style="margin:10px 0 0 18px;line-height:1.65;font-size:13px;color:var(--muted)">
      <li><b>Capture</b> — dump thoughts, links, or todos without choosing a category.</li>
      <li><b>Triage</b> — open Triage (or use arrows on each row) to move one item into a task, idea, vault note, or follow-up.</li>
      <li><b>Waiting for</b> — things others owe you live on the Waiting tab with due dates.</li>
      <li><b>Inbox zero</b> — the queue should be empty; everything lives in its proper home.</li>
    </ol>
  </div>`;
}

function inboxMainView(tabs) {
  const s = Store.get();
  const inbox = s.inbox || [];
  const inboxRows = inbox.slice().reverse().map((i) => `
    <div class="list-item inbox-item">
      <div class="main"><div class="t">${esc(i.text)}</div><div class="d">${esc(prettyDate(i.date))}</div></div>
      <div class="inbox-actions">
        <button class="btn ghost xs" data-action="triage" data-id="${i.id}" data-to="task">→ Task</button>
        <button class="btn ghost xs" data-action="triage" data-id="${i.id}" data-to="idea">→ Idea</button>
        <button class="btn ghost xs" data-action="triage" data-id="${i.id}" data-to="followup">→ Follow-up</button>
        <button class="icon-btn" data-action="delInboxItem" data-id="${i.id}">✕</button>
      </div>
    </div>`).join("");

  return `
  ${C.viewHead("Inbox", "Quick capture and triage.")}
  ${inboxTabsHtml(tabs)}
  <div class="view-stack">
  ${inboxHero()}
  ${inboxHowtoHtml()}
  <div class="card block-card">
    <h2>Quick capture</h2>
    <div class="row">
      <input type="text" id="capText" placeholder="Dump anything…" style="flex:1" />
      <button class="btn shrink" data-action="capture">Capture</button>
    </div>
  </div>
  <div class="card">
    <h2>Queue <span class="sub">${inbox.length}</span></h2>
    ${inbox.length ? `<div class="list inbox-stack">${inboxRows}</div>` : C.empty("Inbox zero.")}
  </div>
  </div>`;
}

function inboxTriageView(tabs) {
  const inbox = (Store.get().inbox || []).slice();
  if (!inbox.length) {
    return `
    ${C.viewHead("Inbox · Triage", "")}
    ${inboxTabsHtml(tabs)}
    <div class="card block-card">${C.empty("Nothing to triage — inbox zero!")}
      <button class="btn ghost sm" data-action="setInboxTab" data-tab="inbox" style="margin-top:12px">Back</button></div>`;
  }
  const idx = Math.min((typeof UI !== "undefined" && UI.inboxTriageIdx) || 0, inbox.length - 1);
  const item = inbox[inbox.length - 1 - idx] || inbox[inbox.length - 1];
  return `
  ${C.viewHead("Inbox · Triage", `${inbox.length} left`)}
  ${inboxTabsHtml(tabs)}
  <div class="card block-card inbox-triage-focus" style="text-align:center;padding:28px">
    <span class="eyebrow">${esc(prettyDate(item.date))}</span>
    <h2 style="font-size:1.4rem;margin:16px 0">${esc(item.text)}</h2>
    <div class="pill-row" style="justify-content:center;margin-top:20px">
      <button class="btn" data-action="triage" data-id="${item.id}" data-to="task">→ Task</button>
      <button class="btn ghost" data-action="triage" data-id="${item.id}" data-to="idea">→ Idea</button>
      <button class="btn ghost" data-action="triage" data-id="${item.id}" data-to="note">→ Note</button>
      <button class="btn ghost" data-action="triage" data-id="${item.id}" data-to="followup">→ Follow-up</button>
      <button class="btn ghost" data-action="delInboxItem" data-id="${item.id}">Discard</button>
    </div>
    <button class="btn ghost sm" data-action="skipInboxTriage" style="margin-top:16px">Skip to next</button>
  </div>`;
}

function inboxWaitingView(tabs) {
  const s = Store.get();
  const open = Store.openFollowUps();
  const fuRow = (f) => {
    const d = Store.daysUntil(f.due);
    const tag = f.due ? (d < 0 ? C.tag("overdue", "bad") : d === 0 ? C.tag("today", "warn") : C.tag(d + "d", "")) : "";
    return `<div class="check-row${f.done ? " done" : ""}">
      <span class="checkbox" data-action="toggleFollowUp" data-id="${f.id}">${f.done ? "✓" : ""}</span>
      <span class="check-label">${esc(f.text)}${f.who ? ` <span class="check-meta">${esc(f.who)}</span>` : ""}</span>
      ${tag}
      <button class="icon-btn" data-action="delFollowUp" data-id="${f.id}">✕</button>
    </div>`;
  };
  return `
  ${C.viewHead("Inbox · Waiting for", "")}
  ${inboxTabsHtml(tabs)}
  <div class="card block-card">
    <h2>Waiting for others</h2>
    ${open.length ? open.map(fuRow).join("") : C.empty("Nothing you're waiting on.")}
    <div class="divider"></div>
    <div class="row">
      <input type="text" id="fuText" placeholder="What are you waiting for?" style="flex:2" />
      <input type="text" id="fuWho" placeholder="Who" class="shrink" style="width:120px" />
      <input type="date" id="fuDue" class="shrink" style="width:150px" />
      <button class="btn shrink" data-action="addFollowUp">Add</button>
    </div>
  </div>`;
}
