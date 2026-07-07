/* Life OS — tiny dependency-free SVG charts (return HTML strings) */
const Charts = {};

/* circular progress ring. pct 0..100 */
Charts.ring = function (pct, { size = 92, stroke = 9, label = "", sub = "" } = {}) {
  const p = clamp(pct, 0, 100);
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - p / 100);
  const cx = size / 2;
  return `<div style="display:flex;flex-direction:column;align-items:center;gap:8px">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="var(--panel-3)" stroke-width="${stroke}"></circle>
      <circle class="ring-prog" cx="${cx}" cy="${cx}" r="${r}" fill="none" stroke="url(#ringgrad)" stroke-width="${stroke}"
        stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
        style="--circ:${circ.toFixed(1)}" transform="rotate(-90 ${cx} ${cx})"></circle>
      <text x="50%" y="50%" text-anchor="middle" dy="0.35em" fill="var(--text)" font-size="${size * 0.24}" font-weight="700" font-family="JetBrains Mono, monospace">${Math.round(p)}%</text>
      <defs><linearGradient id="ringgrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#3ecf8e"></stop><stop offset="100%" stop-color="#2fae77"></stop>
      </linearGradient></defs>
    </svg>
    ${label ? `<div style="font-size:13px;font-weight:600;text-align:center">${esc(label)}</div>` : ""}
    ${sub ? `<div class="check-meta" style="text-align:center">${esc(sub)}</div>` : ""}
  </div>`;
};

/* simple bar chart from [{label,value}], shows value-scaled bars */
Charts.bars = function (data, { height = 120, color = "var(--accent)" } = {}) {
  if (!data || !data.length) return C.empty("No data yet.");
  const max = Math.max(1, ...data.map((d) => d.value));
  const bw = 100 / data.length;
  return `<svg width="100%" height="${height}" viewBox="0 0 100 ${height}" preserveAspectRatio="none" style="overflow:visible">
    ${data.map((d, i) => {
      const h = (d.value / max) * (height - 20);
      const x = i * bw + bw * 0.15;
      const w = bw * 0.7;
      return `<rect class="bar-rect" x="${x}" y="${height - h - 14}" width="${w}" height="${Math.max(0, h)}" rx="1.4" fill="${color}"><title>${esc(d.label)}: ${d.value}</title></rect>
        <text x="${x + w / 2}" y="${height - 3}" text-anchor="middle" fill="var(--faint)" font-size="3.4">${esc(d.label)}</text>`;
    }).join("")}
  </svg>`;
};

/* radar / spider chart from [{label,value}] with value 0..max (default 10) */
Charts.radar = function (data, { size = 260, max = 10 } = {}) {
  if (!data || data.length < 3) return C.empty("Add at least 3 areas.");
  const cx = size / 2, cy = size / 2, r = size / 2 - 34;
  const n = data.length;
  const angle = (i) => (Math.PI * 2 * i) / n - Math.PI / 2;
  const pt = (i, frac) => [cx + Math.cos(angle(i)) * r * frac, cy + Math.sin(angle(i)) * r * frac];
  // concentric grid rings
  let grid = "";
  for (let g = 1; g <= 4; g++) {
    const f = g / 4;
    const ring = data.map((_, i) => pt(i, f).map((v) => v.toFixed(1)).join(",")).join(" ");
    grid += `<polygon points="${ring}" fill="none" stroke="var(--hairline)" stroke-width="1"></polygon>`;
  }
  // spokes + labels
  let spokes = "", labels = "";
  data.forEach((d, i) => {
    const [ex, ey] = pt(i, 1);
    spokes += `<line x1="${cx}" y1="${cy}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="var(--hairline)" stroke-width="1"></line>`;
    const [lx, ly] = pt(i, 1.16);
    const anchor = lx < cx - 5 ? "end" : lx > cx + 5 ? "start" : "middle";
    labels += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" dy="0.35em" fill="var(--muted)" font-size="9.5">${esc(d.label)}</text>`;
  });
  // value polygon
  const poly = data.map((d, i) => pt(i, clamp((+d.value || 0) / max, 0, 1)).map((v) => v.toFixed(1)).join(",")).join(" ");
  const dots = data.map((d, i) => { const [x, y] = pt(i, clamp((+d.value || 0) / max, 0, 1)); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="var(--accent)"></circle>`; }).join("");
  return `<svg width="100%" height="${size}" viewBox="0 0 ${size} ${size}" style="overflow:visible">
    ${grid}${spokes}
    <polygon points="${poly}" fill="rgba(62,207,142,0.18)" stroke="var(--accent)" stroke-width="1.8"></polygon>
    ${dots}${labels}
  </svg>`;
};

/* line/sparkline from number[] */
Charts.line = function (values, { height = 80, color = "var(--good)" } = {}) {
  if (!values || values.length < 2) return C.empty("Not enough data yet.");
  const max = Math.max(...values), min = Math.min(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * 100;
    const y = height - 6 - ((v - min) / range) * (height - 12);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return `<svg width="100%" height="${height}" viewBox="0 0 100 ${height}" preserveAspectRatio="none">
    <polyline fill="none" stroke="${color}" stroke-width="1.6" points="${pts}" vector-effect="non-scaling-stroke"></polyline>
  </svg>`;
};
