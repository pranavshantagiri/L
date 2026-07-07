/* Obsidian-style infinite canvas — pan, zoom, bezier edges, inline edit, groups. */
const CanvasEngine = (() => {
  const COLORS = ["#3ecf8e", "#6c8cff", "#ff9f4d", "#b07cff", "#e88494", "#3bb6b6", "#fcd34d", "#93c5fd"];
  const GRID = 20;
  let root = null, viewport = null, world = null, svg = null, minimap = null;
  let state = null, persist = null, onRender = null;
  let panning = false, spaceDown = false, linking = null, drag = null, sel = new Set();
  let view = { x: 0, y: 0, scale: 1 };

  function nodeSize(n) {
    return { w: n.w || 200, h: n.h || 72 };
  }

  function portPoint(n, side) {
    const { w, h } = nodeSize(n);
    switch (side) {
      case "top": return { x: n.x + w / 2, y: n.y };
      case "bottom": return { x: n.x + w / 2, y: n.y + h };
      case "left": return { x: n.x, y: n.y + h / 2 };
      default: return { x: n.x + w, y: n.y + h / 2 };
    }
  }

  function bezierPath(a, b, sa, sb) {
    const dx = Math.abs(b.x - a.x) * 0.5 + 40;
    let c1x = a.x, c1y = a.y, c2x = b.x, c2y = b.y;
    if (sa === "right") c1x += dx; else if (sa === "left") c1x -= dx;
    else if (sa === "bottom") c1y += dx; else if (sa === "top") c1y -= dx;
    if (sb === "right") c2x += dx; else if (sb === "left") c2x -= dx;
    else if (sb === "bottom") c2y += dx; else if (sb === "top") c2y -= dx;
    return `M ${a.x} ${a.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${b.y}`;
  }

  function snap(v) { return Math.round(v / GRID) * GRID; }

  function applyView() {
    if (!world) return;
    world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  }

  function saveView() {
    if (!state) return;
    state.view = { x: view.x, y: view.y, scale: view.scale };
    commit();
  }

  function commit() {
    if (typeof persist === "function") persist(state);
    paint();
    if (typeof onRender === "function") onRender();
  }

  function screenToWorld(clientX, clientY) {
    const r = viewport.getBoundingClientRect();
    return {
      x: (clientX - r.left - view.x) / view.scale,
      y: (clientY - r.top - view.y) / view.scale,
    };
  }

  function paintEdges() {
    if (!svg) return;
    svg.innerHTML = `<defs><marker id="cv-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="var(--canvas-edge)"></path></marker></defs>`;
    (state.edges || []).forEach((e) => {
      const a = state.nodes.find((n) => n.id === e.from);
      const b = state.nodes.find((n) => n.id === e.to);
      if (!a || !b) return;
      const p1 = portPoint(a, e.fromPort || "right");
      const p2 = portPoint(b, e.toPort || "left");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", bezierPath(p1, p2, e.fromPort || "right", e.toPort || "left"));
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "var(--canvas-edge)");
      path.setAttribute("stroke-width", "2");
      path.setAttribute("marker-end", "url(#cv-arrow)");
      path.dataset.edgeId = e.id;
      path.classList.add("cv-edge");
      if (sel.has("e:" + e.id)) path.classList.add("selected");
      svg.appendChild(path);
    });
    if (linking) {
      const ln = document.createElementNS("http://www.w3.org/2000/svg", "path");
      ln.setAttribute("d", bezierPath(linking.from, linking.to, linking.fromPort, linking.toPort));
      ln.setAttribute("fill", "none");
      ln.setAttribute("stroke", "var(--accent)");
      ln.setAttribute("stroke-width", "2");
      ln.setAttribute("stroke-dasharray", "6 4");
      svg.appendChild(ln);
    }
  }

  function paintNodes() {
    if (!world) return;
    world.querySelectorAll(".cv-node").forEach((el) => el.remove());
    (state.nodes || []).forEach((n) => {
      const { w, h } = nodeSize(n);
      const el = document.createElement("div");
      el.className = "cv-node" + (n.type === "group" ? " cv-group" : "") + (sel.has(n.id) ? " selected" : "");
      el.dataset.id = n.id;
      el.style.left = n.x + "px";
      el.style.top = n.y + "px";
      el.style.width = w + "px";
      el.style.minHeight = h + "px";
      el.style.borderColor = n.color || "var(--accent)";
      el.innerHTML = `
        <div class="cv-node-body" contenteditable="false">${esc(n.text || "Untitled")}</div>
        <div class="cv-port cv-port-top" data-port="top"></div>
        <div class="cv-port cv-port-right" data-port="right"></div>
        <div class="cv-port cv-port-bottom" data-port="bottom"></div>
        <div class="cv-port cv-port-left" data-port="left"></div>
        <div class="cv-resize" data-resize="1"></div>`;
      world.appendChild(el);
    });
  }

  function paint() {
    paintEdges();
    paintNodes();
    paintMinimap();
  }

  function paintMinimap() {
    if (!minimap) return;
    const nodes = state.nodes || [];
    if (!nodes.length) { minimap.innerHTML = ""; return; }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    nodes.forEach((n) => {
      const { w, h } = nodeSize(n);
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + w); maxY = Math.max(maxY, n.y + h);
    });
    const pw = 120, ph = 72, pad = 20;
    const rw = maxX - minX + pad * 2, rh = maxY - minY + pad * 2;
    const sc = Math.min(pw / rw, ph / rh);
    minimap.innerHTML = nodes.map((n) => {
      const { w, h } = nodeSize(n);
      const x = (n.x - minX + pad) * sc;
      const y = (n.y - minY + pad) * sc;
      return `<span class="cv-mm-dot" style="left:${x}px;top:${y}px;width:${Math.max(4, w * sc)}px;height:${Math.max(3, h * sc)}px;background:${n.color || "var(--accent)"}"></span>`;
    }).join("");
  }

  function addNode(x, y, text) {
    const n = state.nodes.length;
    state.nodes.push({
      id: uid(), x: snap(x), y: snap(y), w: 200, h: 72,
      text: text || "New note", color: COLORS[n % COLORS.length], type: "card",
    });
    commit();
  }

  function deleteSelected() {
    const edgeIds = [...sel].filter((s) => s.startsWith("e:")).map((s) => s.slice(2));
    const ids = [...sel].filter((s) => !s.startsWith("e:"));
    if (edgeIds.length) {
      state.edges = state.edges.filter((e) => !edgeIds.includes(e.id));
      edgeIds.forEach((id) => sel.delete("e:" + id));
    }
    if (!ids.length && !edgeIds.length) return;
    if (ids.length) {
      state.nodes = state.nodes.filter((n) => !ids.includes(n.id));
      state.edges = state.edges.filter((e) => !ids.includes(e.from) && !ids.includes(e.to));
      ids.forEach((id) => sel.delete(id));
    }
    sel.clear();
    commit();
  }

  function attach(container, opts) {
    detach();
    root = container;
    state = opts.state;
    persist = opts.persist;
    onRender = opts.onRender;
    if (state.view) view = Object.assign({ x: 0, y: 0, scale: 1 }, state.view);
    else state.view = view;

    root.innerHTML = "";
    root.classList.add("cv-root");
    viewport = document.createElement("div");
    viewport.className = "cv-viewport";
    world = document.createElement("div");
    world.className = "cv-world";
    svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("cv-svg");
    world.appendChild(svg);
    viewport.appendChild(world);
    minimap = document.createElement("div");
    minimap.className = "cv-minimap";
    root.appendChild(viewport);
    root.appendChild(minimap);

    applyView();
    paint();
    bindEvents();
  }

  function detach() {
    if (!root) return;
    root.onwheel = null;
    root.onpointerdown = null;
    root.onpointermove = null;
    root.onpointerup = null;
    root.onkeydown = null;
    root.ondblclick = null;
    root.oncontextmenu = null;
    document.removeEventListener("keydown", onKeyDown);
    document.removeEventListener("keyup", onKeyUp);
    root = viewport = world = svg = minimap = null;
    sel.clear();
    drag = linking = null;
    panning = false;
  }

  function onKeyDown(e) {
    if (e.code === "Space" && !e.repeat) { spaceDown = true; e.preventDefault(); }
    if ((e.key === "Delete" || e.key === "Backspace") && sel.size && !e.target.isContentEditable) {
      deleteSelected();
      e.preventDefault();
    }
  }
  function onKeyUp(e) { if (e.code === "Space") spaceDown = false; }

  function bindEvents() {
    root.tabIndex = 0;
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);

    root.addEventListener("wheel", (e) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 0.92 : 1.08;
      const r = viewport.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      const wx = (mx - view.x) / view.scale;
      const wy = (my - view.y) / view.scale;
      view.scale = Math.min(2.5, Math.max(0.25, view.scale * delta));
      view.x = mx - wx * view.scale;
      view.y = my - wy * view.scale;
      applyView();
      saveView();
    }, { passive: false });

    root.addEventListener("pointerdown", (e) => {
      if (e.button === 1 || spaceDown || e.target === viewport || e.target === root) {
        panning = { sx: e.clientX, sy: e.clientY, ox: view.x, oy: view.y };
        root.setPointerCapture(e.pointerId);
        return;
      }
      const port = e.target.closest(".cv-port");
      const nodeEl = e.target.closest(".cv-node");
      const resize = e.target.closest(".cv-resize");

      if (port && nodeEl) {
        const n = state.nodes.find((z) => z.id === nodeEl.dataset.id);
        const p = portPoint(n, port.dataset.port);
        linking = { fromId: n.id, from: p, to: p, fromPort: port.dataset.port, toPort: "left" };
        root.setPointerCapture(e.pointerId);
        paintEdges();
        return;
      }

      if (resize && nodeEl) {
        const n = state.nodes.find((z) => z.id === nodeEl.dataset.id);
        drag = { mode: "resize", id: n.id, sx: e.clientX, sy: e.clientY, ow: n.w || 200, oh: n.h || 72 };
        root.setPointerCapture(e.pointerId);
        return;
      }

      if (nodeEl) {
        const id = nodeEl.dataset.id;
        if (!e.shiftKey) sel.clear();
        sel.add(id);
        paint();
        const n = state.nodes.find((z) => z.id === id);
        drag = { mode: "move", id, dx: screenToWorld(e.clientX, e.clientY).x - n.x, dy: screenToWorld(e.clientX, e.clientY).y - n.y };
        root.setPointerCapture(e.pointerId);
        return;
      }

      if (e.target.closest(".cv-edge")) {
        sel.clear();
        sel.add("e:" + e.target.dataset.edgeId);
        paint();
        return;
      }

      sel.clear();
      paint();
    });

    root.addEventListener("pointermove", (e) => {
      if (panning) {
        view.x = panning.ox + (e.clientX - panning.sx);
        view.y = panning.oy + (e.clientY - panning.sy);
        applyView();
        return;
      }
      if (linking) {
        linking.to = screenToWorld(e.clientX, e.clientY);
        paintEdges();
        return;
      }
      if (!drag) return;
      const p = screenToWorld(e.clientX, e.clientY);
      const n = state.nodes.find((z) => z.id === drag.id);
      if (!n) return;
      if (drag.mode === "move") {
        n.x = snap(p.x - drag.dx);
        n.y = snap(p.y - drag.dy);
        const el = world.querySelector(`.cv-node[data-id="${n.id}"]`);
        if (el) { el.style.left = n.x + "px"; el.style.top = n.y + "px"; }
        paintEdges();
      } else if (drag.mode === "resize") {
        n.w = Math.max(120, drag.ow + (e.clientX - drag.sx) / view.scale);
        n.h = Math.max(48, drag.oh + (e.clientY - drag.sy) / view.scale);
        paintNodes();
        paintEdges();
      }
    });

    root.addEventListener("pointerup", (e) => {
      if (panning) { panning = null; saveView(); return; }
      if (linking) {
        const target = document.elementFromPoint(e.clientX, e.clientY);
        const port = target && target.closest(".cv-port");
        const nodeEl = target && target.closest(".cv-node");
        if (port && nodeEl && nodeEl.dataset.id !== linking.fromId) {
          const toId = nodeEl.dataset.id;
          if (!state.edges.some((ed) => ed.from === linking.fromId && ed.to === toId)) {
            state.edges.push({
              id: uid(), from: linking.fromId, to: toId,
              fromPort: linking.fromPort, toPort: port.dataset.port,
            });
          }
        }
        linking = null;
        commit();
        return;
      }
      if (drag) { drag = null; commit(); }
    });

    root.addEventListener("dblclick", (e) => {
      if (e.target.closest(".cv-node")) {
        const body = e.target.closest(".cv-node").querySelector(".cv-node-body");
        if (!body) return;
        body.contentEditable = "true";
        body.focus();
        const range = document.createRange();
        range.selectNodeContents(body);
        const selObj = window.getSelection();
        selObj.removeAllRanges();
        selObj.addRange(range);
        body.onblur = () => {
          body.contentEditable = "false";
          const n = state.nodes.find((z) => z.id === body.closest(".cv-node").dataset.id);
          if (n) n.text = body.textContent.trim() || "Untitled";
          commit();
        };
        body.onkeydown = (ev) => {
          if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); body.blur(); }
        };
        return;
      }
      const p = screenToWorld(e.clientX, e.clientY);
      addNode(p.x - 100, p.y - 36, "New note");
    });

    root.addEventListener("contextmenu", (e) => {
      const nodeEl = e.target.closest(".cv-node");
      if (!nodeEl || typeof openCtxMenu !== "function") return;
      e.preventDefault();
      const id = nodeEl.dataset.id;
      openCtxMenu(e.clientX, e.clientY, [
        { label: "Promote to task", fn: () => {
          const n = state.nodes.find((z) => z.id === id);
          if (n) Store.update((s) => s.customTasks.push({ id: uid(), text: n.text, cat: "general", done: false, created: todayStr(), priority: 2, kanban: "todo" }));
          if (typeof C !== "undefined") C.toast("Added to tasks");
        }},
        { label: "Promote to idea", fn: () => {
          const n = state.nodes.find((z) => z.id === id);
          if (n) Store.update((s) => s.ideas.push({ id: uid(), text: n.text, tag: "canvas", date: todayStr() }));
          if (typeof C !== "undefined") C.toast("Added to ideas");
        }},
        { label: "Duplicate", fn: () => {
          const n = state.nodes.find((z) => z.id === id);
          if (n) state.nodes.push(Object.assign({}, n, { id: uid(), x: n.x + 24, y: n.y + 24 }));
          commit();
        }},
        { label: "Delete", danger: true, fn: () => {
          sel.clear(); sel.add(id); deleteSelected();
        }},
      ]);
    });
  }

  function zoomBy(f) {
    view.scale = Math.min(2.5, Math.max(0.25, view.scale * f));
    applyView();
    saveView();
  }

  function resetView() {
    view = { x: 40, y: 40, scale: 1 };
    applyView();
    saveView();
  }

  function fitView() {
    const nodes = state.nodes || [];
    if (!nodes.length) return resetView();
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    nodes.forEach((n) => {
      const { w, h } = nodeSize(n);
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + w); maxY = Math.max(maxY, n.y + h);
    });
    const r = viewport.getBoundingClientRect();
    const pad = 60;
    const rw = maxX - minX + pad * 2, rh = maxY - minY + pad * 2;
    view.scale = Math.min(1.5, Math.min(r.width / rw, r.height / rh));
    view.x = (r.width - rw * view.scale) / 2 - (minX - pad) * view.scale;
    view.y = (r.height - rh * view.scale) / 2 - (minY - pad) * view.scale;
    applyView();
    saveView();
  }

  return { attach, detach, addNode, zoomBy, resetView, fitView, COLORS };
})();
