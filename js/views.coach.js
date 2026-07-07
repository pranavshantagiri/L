/* Coach — local LLM via Ollama with metrics context */
Views.coach = function () {
  const ui = (typeof UI !== "undefined") ? UI : { coachTab: "chat" };
  const tab = ui.coachTab || "chat";
  const tabs = [["chat", "Chat"], ["settings", "Settings"]]
    .map(([k, l]) => `<button class="pill ${tab === k ? "active" : ""}" data-action="setCoachTab" data-tab="${k}">${l}</button>`).join("");

  let html;
  if (tab === "settings") html = coachSettingsView(tabs);
  else html = coachChatView(tabs);
  return typeof Exp !== "undefined" ? Exp.wrap("coach", html) : html;
};

function coachTabsHtml(tabs) {
  return `<div class="pill-row" style="margin-bottom:16px">${tabs}</div>`;
}

function coachHero() {
  const rm = Store.reviewMetrics("weekly");
  const fs = Store.fitnessStats();
  return `<div class="fit-hero block-card">
    <div class="fit-hero-main">
      <span class="eyebrow">Coach · weekly context</span>
      <h2>Execution ${rm.execScore}%</h2>
      <p class="d">${rm.dsa} DSA · ${fs.weekSessions} workouts · ${rm.focusMin}m focus · mood ${rm.mood || "—"}/5</p>
      ${C.fitRing(rm.execScore, `${rm.execScore}%`)}
    </div>
  </div>`;
}

function coachQuickPrompts() {
  const prompts = [
    ["Plan my week based on my goals and metrics. What should I focus on?", "Plan my week"],
    ["Am I on track this week? What's slipping and what should I change?", "Am I on track?"],
    ["Help with my Sunday review: wins, misses, and changes for next week.", "Sunday review"],
    ["What's the one highest-leverage thing I should do today?", "Today's priority"],
  ];
  return `<div class="pill-row" style="margin-bottom:12px">${prompts.map(([text, label]) =>
    `<button class="pill" data-action="coachQuickPrompt" data-text="${esc(text)}">${esc(label)}</button>`).join("")}</div>`;
}

function coachChatView(tabs) {
  return `
  ${C.viewHead("Coach", "Local LLM via Ollama. See COACH.md for setup.")}
  ${coachTabsHtml(tabs)}
  ${coachHero()}
  ${coachQuickPrompts()}
  <div class="card block-card coach-typing">
    <textarea id="coachPrompt" rows="5" placeholder="Question about this week's plan…"></textarea>
    <button class="btn" data-action="askCoach" style="margin-top:10px">Send</button>
    <div id="coachReply" class="callout coach-reply" style="margin-top:14px;white-space:pre-wrap"></div>
  </div>`;
}

function coachSettingsView(tabs) {
  const st = Store.get().settings || {};
  const url = st.ollamaUrl || "http://127.0.0.1:11434";
  const model = st.ollamaModel || "llama3.2";
  return `
  ${C.viewHead("Coach · Settings", "")}
  ${coachTabsHtml(tabs)}
  ${coachHero()}
  <div class="grid grid-2">
    <div class="card block-card">
      <h2>Connection</h2>
      <label class="field"><span>Ollama URL</span><input type="url" id="coachUrl" value="${esc(url)}" placeholder="http://127.0.0.1:11434" /></label>
      <label class="field"><span>Model</span><input type="text" id="coachModel" value="${esc(model)}" placeholder="llama3.2" /></label>
      <div class="pill-row">
        <button class="btn ghost sm" data-action="saveCoachSettings">Save</button>
        <button class="btn ghost sm" data-action="testCoach">Test connection</button>
      </div>
    </div>
    <div class="card block-card">
      <h2>Setup</h2>
      <ol class="coach-steps" style="margin:0;padding-left:18px;line-height:1.8">
        <li>Install Ollama from ollama.com</li>
        <li><code>ollama pull ${esc(model)}</code></li>
        <li>Keep Ollama running in background</li>
        <li>Coach auto-includes your weekly metrics</li>
      </ol>
    </div>
  </div>`;
}
