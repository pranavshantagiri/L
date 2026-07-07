/* Optional canvas backdrop per section — pauses when hidden */
const GLBackdrop = (() => {
  const GL_VIEWS = [
    "today", "inbox", "calendar", "goals", "matrix", "horizon", "reminders", "focus", "coach",
    "academics", "cse", "practice", "curriculum", "project", "opportunities", "fitness", "nutrition",
    "flute", "trackers", "finance", "journal", "ideas", "canvas", "resources", "vault", "documents",
    "sections", "identity", "reviews", "analytics", "history", "kanban", "people", "pipeline", "pages",
  ];

  let raf = null;
  let canvas = null;
  let ctx = null;
  let view = null;
  let particles = [];
  let matrixCols = [];
  let tickN = 0;

  function stop() {
    if (raf) { cancelAnimationFrame(raf); raf = null; }
    particles = [];
    matrixCols = [];
    if (canvas) canvas.style.display = "none";
  }

  function accentFor(v) {
    const map = {
      flute: "rgba(45, 212, 191, 0.35)",
      fitness: "rgba(248, 113, 113, 0.28)",
      cse: "rgba(99, 102, 241, 0.28)",
      practice: "rgba(251, 146, 60, 0.28)",
      finance: "rgba(250, 204, 21, 0.32)",
      nutrition: "rgba(251, 191, 36, 0.3)",
      goals: "rgba(167, 139, 250, 0.28)",
      curriculum: "rgba(96, 165, 250, 0.28)",
      journal: "rgba(244, 114, 182, 0.25)",
      focus: "rgba(129, 140, 248, 0.28)",
    };
    return map[v] || "rgba(110, 231, 183, 0.22)";
  }

  function start(v) {
    if (!Store.experienceOn("webgl", v)) { stop(); return; }
    canvas = document.getElementById("gl-backdrop");
    if (!canvas) return;
    view = v;
    canvas.style.display = "block";
    ctx = canvas.getContext("2d");
    resize();
    tickN = 0;
    if (v === "cse") {
      const cols = Math.max(12, Math.floor(canvas.width / 18));
      matrixCols = Array.from({ length: cols }, (_, i) => ({
        x: i * 18 + 8, y: Math.random() * canvas.height, speed: 1 + Math.random() * 2,
        char: String.fromCharCode(0x30A0 + Math.floor(Math.random() * 96)),
      }));
    } else if (v === "fitness") {
      particles = Array.from({ length: 8 }, (_, i) => ({ i, phase: Math.random() * Math.PI * 2 }));
    } else {
      const n = v === "flute" ? 24 : 14;
      particles = Array.from({ length: n }, () => ({
        x: Math.random(), y: Math.random(), vy: 0.002 + Math.random() * 0.004, r: 2 + Math.random() * 3,
      }));
    }
    if (!raf) tick();
  }

  function resize() {
    if (!canvas || !ctx) return;
    const parent = canvas.parentElement || document.getElementById("content");
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? Math.min(parent.clientHeight, 320) : 280;
    canvas.width = w;
    canvas.height = h;
  }

  function paintParticles() {
    const w = canvas.width, h = canvas.height;
    const accent = accentFor(view);
    particles.forEach((p) => {
      p.y -= p.vy;
      if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
      ctx.beginPath();
      ctx.fillStyle = accent;
      ctx.arc(p.x * w, p.y * h, p.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function paintMatrix() {
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = "rgba(0,0,0,0.04)";
    ctx.fillRect(0, 0, w, h);
    ctx.font = "12px monospace";
    ctx.fillStyle = "rgba(74, 222, 128, 0.35)";
    matrixCols.forEach((col) => {
      col.y += col.speed;
      if (col.y > h + 20) { col.y = -20; col.char = String.fromCharCode(0x30A0 + Math.floor(Math.random() * 96)); }
      ctx.fillText(col.char, col.x, col.y);
    });
  }

  function paintFitnessGrid() {
    const w = canvas.width, h = canvas.height;
    const accent = accentFor("fitness");
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;
    const pulse = 0.5 + 0.5 * Math.sin(tickN * 0.04);
    for (let x = 0; x < w; x += 32) {
      ctx.globalAlpha = 0.15 + pulse * 0.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function paintFinanceCoins() {
    const w = canvas.width, h = canvas.height;
    particles.forEach((p) => {
      p.y += p.vy * 1.4;
      if (p.y > 1.05) { p.y = -0.05; p.x = Math.random(); }
      ctx.beginPath();
      ctx.fillStyle = accentFor("finance");
      ctx.arc(p.x * w, p.y * h, p.r + 1, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function tick() {
    if (!ctx || !canvas) { raf = requestAnimationFrame(tick); return; }
    if (document.hidden) { raf = requestAnimationFrame(tick); return; }
    tickN++;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (view === "cse") paintMatrix();
    else if (view === "fitness") paintFitnessGrid();
    else if (view === "finance") paintFinanceCoins();
    else paintParticles();
    raf = requestAnimationFrame(tick);
  }

  function sync(currentView) {
    if (GL_VIEWS.includes(currentView) && Store.experienceOn("webgl", currentView)) start(currentView);
    else stop();
  }

  return { sync, stop, resize };
})();
