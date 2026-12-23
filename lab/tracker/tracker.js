// Logbook. Every project is a planet and its orbit is its status; finished ones become fixed stars.
// No libraries. The logbook lives in this browser's localStorage; sync.js can also sync it.
(function () {
  "use strict";
  var KEY = "openatlas-logbook-v1";
  var STATUS = { active: "Active", waiting: "Waiting", paused: "Paused", idea: "Idea", done: "Finished" };
  var ORBITS = Object.keys(STATUS), AT = [0.12, 0.33, 0.52, 0.7, 0.87];
  var KINDS = { progress: "Progress", note: "Note", decision: "Decision", problem: "Problem", change: "Change" };
  var LOOKS = [["#FFB86B", "#C9703A"], ["#5EEAD4", "#1F8E86"], ["#8FB4FF", "#4460B8"], ["#F29CA8", "#A84C68"],
               ["#E8D9A8", "#A58A4E"], ["#B9A3F0", "#6A50AE"], ["#A9D982", "#55893F"], ["#D5DDEB", "#7887A5"]];
  var $ = function (id) { return document.getElementById(id); };
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");

  // ---------- data ----------
  function blank() { return { app: "openatlas-logbook", v: 1, projects: [], logs: [], gone: {}, backup: 0 }; }
  function str(v, max) { return typeof v === "string" ? v.slice(0, max) : ""; }
  function num(v) { return typeof v === "number" && isFinite(v) && v > 0 ? v : 0; }
  function day(v) { return typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v)) ? v : ""; }
  function list(v) { return Array.isArray(v) ? v.filter(function (x) { return x && typeof x === "object"; }) : []; }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function safeUrl(v) { try { var u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : ""; } catch (e) { return ""; } }
  // Files can come from anywhere, so every field is checked on the way in.
  function clean(raw) {
    if (!raw || raw.app !== "openatlas-logbook" || !Array.isArray(raw.projects) || !Array.isArray(raw.logs)) throw new Error("not a logbook");
    var d = blank(), ids = {};
    list(raw.projects).forEach(function (p) {
      var id = str(p.id, 60), name = str(p.name, 80).trim();
      if (!id || !name || ids["$" + id]) return;
      ids["$" + id] = 1;
      d.projects.push({ id: id, name: name, status: ORBITS.indexOf(p.status) >= 0 ? p.status : "idea",
        look: LOOKS[p.look] ? Number(p.look) : 0, next: str(p.next, 200), due: day(p.due), waitingOn: str(p.waitingOn, 200), checkBack: day(p.checkBack),
        notes: str(p.notes, 20000), created: num(p.created) || Date.now(), updated: num(p.updated),
        tasks: list(p.tasks).map(function (t) { return { id: str(t.id, 60) || uid(), text: str(t.text, 300), done: !!t.done }; }),
        links: list(p.links).map(function (l) { return { url: safeUrl(l.url) }; }).filter(function (l) { return l.url; }) });
    });
    list(raw.logs).forEach(function (l) {
      if (!str(l.id, 60) || !str(l.text, 4000) || !num(l.at)) return;
      d.logs.push({ id: str(l.id, 60), p: str(l.p, 60), kind: Object.hasOwn(KINDS, l.kind) ? l.kind : "note", text: str(l.text, 4000), min: Math.min(num(l.min), 1440), at: l.at });
    });
    if (raw.gone && typeof raw.gone === "object") Object.keys(raw.gone).forEach(function (k) { if (num(raw.gone[k])) d.gone[k] = raw.gone[k]; });
    d.backup = num(raw.backup);
    return d;
  }
  var S = blank(), broken = false;
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); S = raw ? clean(JSON.parse(raw)) : blank(); }
    catch (e) { broken = true; if (raw) try { localStorage.setItem(KEY + "-damaged", raw); } catch (e2) { /* storage blocked */ } }
  }
  function save() {
    hideToast();
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast("This browser would not save that. Download a backup before you close the page."); }
    if (api.onsave) api.onsave();
  }
  function project(id) { return S.projects.find(function (p) { return p.id === id; }); }
  function addLog(p, kind, text, min) { S.logs.push({ id: uid(), p: p, kind: kind, text: text, min: min || 0, at: Date.now() }); }
  function logsOf(id) { return S.logs.filter(function (l) { return l.p === id; }); }
  function touch(p) { p.updated = Date.now(); }
  function setStatus(p, st) {
    if (p.status === st) return;
    addLog(p.id, "change", "Moved from " + STATUS[p.status] + " to " + STATUS[st]);
    p.status = st; touch(p); save(); render(); ping(p.id);
  }
  // Deleted ids are remembered so other devices delete them too. Bringing something back therefore needs
  // a newer date (projects) or a fresh id (log entries).
  function revive(id) { while (S.gone[id]) id += "r"; return id; }
  // fromFile: the person chose to import this, so it may bring back deleted things. Sync may not.
  function merge(d, fromFile) {
    if (fromFile) {
      d.projects.forEach(function (p) { if (S.gone[p.id] && S.gone[p.id] >= p.updated) p.updated = Date.now(); });
      d.logs.forEach(function (l) { l.id = revive(l.id); });
    } else {
      Object.keys(d.gone).forEach(function (id) { S.gone[id] = Math.max(S.gone[id] || 0, d.gone[id]); });
      S.projects = S.projects.filter(function (p) { return !(S.gone[p.id] >= p.updated); });
      S.logs = S.logs.filter(function (l) { return !S.gone[l.id]; });
    }
    var logIds = {};
    d.projects.forEach(function (p) {
      if (S.gone[p.id] && S.gone[p.id] >= p.updated) return;
      var i = S.projects.findIndex(function (x) { return x.id === p.id; });
      if (i < 0) S.projects.push(p); else if (p.updated > S.projects[i].updated) Object.assign(S.projects[i], p); // same object, so an open panel stays valid
    });
    S.logs.forEach(function (l) { logIds["$" + l.id] = 1; });
    d.logs.forEach(function (l) { if (!logIds["$" + l.id] && !S.gone[l.id] && (!l.p || project(l.p))) S.logs.push(l); });
    S.logs = S.logs.filter(function (l) { return !l.p || project(l.p); });
  }
  function undoTo(before) {
    var old = clean(JSON.parse(before)), now = Date.now(), cur = S;
    S = old; S.gone = Object.assign({}, cur.gone);
    cur.projects.forEach(function (p) { if (!project(p.id)) S.gone[p.id] = now; });
    var had = {}; old.logs.forEach(function (l) { had["$" + l.id] = 1; });
    cur.logs.forEach(function (l) { if (!had["$" + l.id]) S.gone[l.id] = now; });
    S.projects.forEach(function (p) {
      var c = cur.projects.find(function (x) { return x.id === p.id; });
      if (!c || JSON.stringify(c) !== JSON.stringify(p)) p.updated = now + 1;
    });
    S.logs.forEach(function (l) { l.id = revive(l.id); });
  }
  function canon(d) {
    var by = function (a, b) { return a.id < b.id ? -1 : 1; }; d = clean(JSON.parse(JSON.stringify(d)));
    return JSON.stringify([d.projects.sort(by), d.logs.sort(by), Object.keys(d.gone).sort().map(function (k) { return [k, d.gone[k]]; })]);
  }
  // What sync.js may do with the logbook.
  var api = window.Logbook = {
    onsave: null,
    payload: function () { var d = Object.assign({}, S); delete d.backup; return d; },
    same: function (raw) { return canon(raw) === canon(S); },
    busy: function () { var a = document.activeElement; return panel.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== "checkbox"; },
    pull: function (raw) {
      var d = clean(raw), was = canon(S); merge(d); if (canon(S) === was) return;
      localStorage.setItem(KEY, JSON.stringify(S)); hideToast(); render(); if (open) drawPanel();
    },
    setAside: function () { localStorage.setItem(KEY + "-other-account", JSON.stringify(S)); api.clear(); },
    clear: function () { if (panel.open) panel.close(); S = blank(); localStorage.removeItem(KEY); hideToast(); render(); }
  };

  // ---------- helpers ----------
  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") el.textContent = attrs[k]; else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), attrs[k]);
      else if (k in el && k !== "list") el[k] = attrs[k]; else el.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) el.append(arguments[i]);
    return el;
  }
  function s(tag, attrs) {
    var el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) el.append(arguments[i]);
    return el;
  }
  function iso(t) { var d = new Date(t); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function local(ymd) { var a = ymd.split("-"); return new Date(+a[0], a[1] - 1, +a[2]); }
  function daysTo(ymd) { return Math.round((local(ymd) - local(iso(Date.now()))) / 864e5); }
  function nice(ymd) { var d = local(ymd), o = { month: "short", day: "numeric" }; if (d.getFullYear() !== new Date().getFullYear()) o.year = "numeric"; return d.toLocaleDateString("en", o); }
  function away(n) { return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 0 ? "in " + n + " days" : -n + " days ago"; }
  function mins(m) { return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + m % 60 + " min" : ""); }
  function plural(n, w, ws) { return n + " " + (n === 1 ? w : ws || w + "s"); }
  function options(sel, pairs, keep) {
    var v = keep === undefined ? sel.value : keep;
    sel.replaceChildren.apply(sel, pairs.map(function (o) { return h("option", { value: o[0], text: o[1] }); }));
    sel.value = pairs.some(function (o) { return o[0] === v; }) ? v : pairs[0][0];
  }
  var toastTimer, undoState = null;
  function hideToast() { $("toast").hidden = true; undoState = null; clearTimeout(toastTimer); }
  function toast(msg, before) {
    clearTimeout(toastTimer); undoState = before || null;
    var t = $("toast"); t.firstElementChild.textContent = msg; $("undo").hidden = !before;
    // A modal dialog covers everything outside it, so the message moves into the open one.
    (document.querySelector("dialog[open]") || document.querySelector(".tk-app")).append(t); t.hidden = false;
    toastTimer = setTimeout(hideToast, 9000);
  }
  $("undo").onclick = function () { if (!undoState) return; undoTo(undoState); save(); render(); if (open) drawPanel(); };

  // ---------- planets ----------
  var clip = 0;
  function planet(p, size, ring) {
    var c = LOOKS[p.look], r = 30, g = s("svg", { viewBox: "-50 -50 100 100", width: size, height: size, "aria-hidden": "true" });
    if (p.status === "done" && ring) {
      g.append(s("circle", { r: 34, fill: c[0], opacity: .13 }), s("path", { d: "M0-36Q4-4 36 0Q4 4 0 36Q-4 4-36 0Q-4-4 0-36Z", fill: c[0] }), s("circle", { r: 9, fill: "#fff" }));
      return g;
    }
    var id = "tkc" + (++clip), type = p.look % 4, inner = s("g", { "clip-path": "url(#" + id + ")", transform: "rotate(-18)" });
    inner.append(s("circle", { r: r, fill: c[0] }));
    if (type === 0) [[-17, 6], [-3, 9], [14, 5]].forEach(function (b) { inner.append(s("rect", { x: -32, y: b[0], width: 64, height: b[1], fill: c[1], opacity: .6 })); });
    if (type === 1) inner.append(s("path", { d: "M-32-12Q-14-26-6-10T14-8Q22 4 6 8T-12 4Q-24 8-32 0ZM4 32Q6 16 20 16T34 8V32Z", fill: c[1], opacity: .75 }));
    if (type === 2) inner.append(s("rect", { x: -32, y: -8, width: 64, height: 7, fill: c[1], opacity: .55 }), s("rect", { x: -32, y: 9, width: 64, height: 12, fill: c[1], opacity: .35 }));
    if (type === 3) [[-10, -10, 7], [10, 4, 9], [-8, 14, 5], [12, -17, 4]].forEach(function (b) { inner.append(s("circle", { cx: b[0], cy: b[1], r: b[2], fill: c[1], opacity: .55 })); });
    inner.append(s("path", { d: "M10-32A34 34 0 0 1 10 32H40V-32Z", fill: "#070D22", opacity: .34, transform: "rotate(18)" }));
    var half = function (sweep) { return s("path", { d: "M-46 0A46 11 0 0 " + sweep + " 46 0", fill: "none", stroke: c[0], "stroke-width": 4, opacity: .8, transform: "rotate(-18)" }); };
    g.append(s("defs", {}, s("clipPath", { id: id }, s("circle", { r: r }))));
    if (type === 2) g.append(half(1));
    g.append(inner);
    if (type === 2) g.append(half(0));
    if (ring && p.tasks.length) {
      var f = p.tasks.filter(function (t) { return t.done; }).length / p.tasks.length, C = 2 * Math.PI * 41;
      g.append(s("circle", { r: 41, fill: "none", stroke: "#46568A", "stroke-width": 3 }));
      if (f) g.append(s("circle", { r: 41, fill: "none", stroke: "#5EEAD4", "stroke-width": 4, "stroke-dasharray": f * C + " " + C, transform: "rotate(-90)" }));
    }
    return g;
  }
  function subline(p) {
    if (p.status === "done") return null;
    if (p.due) { var n = daysTo(p.due); if (n <= 30) return { t: (n < 0 ? "Was due " : "Due ") + nice(p.due) + ", " + away(n), soon: true }; }
    if (p.status === "waiting" && p.waitingOn) return { t: "Waiting on " + p.waitingOn };
    if (p.next) return { t: p.next };
    return p.due ? { t: "Due " + nice(p.due) } : null;
  }

  // ---------- map ----------
  var geo = null, nodes = {}, justDragged = false;
  function orbitX(i, y) { var r = geo.W * AT[i] + 300, dy = y - geo.H / 2; return Math.sqrt(Math.max(0, r * r - dy * dy)) - 300; }
  function drawMap(rows) {
    // Names are never cut. If one wraps onto more lines than its row allows, "rows" carries the height needed.
    rows = Array.isArray(rows) ? rows : [72, 72, 72, 72, 44];
    var map = $("map"), W = map.clientWidth, asList = W < 900, none = !S.projects.length;
    var groups = ORBITS.map(function (st) { return S.projects.filter(function (p) { return p.status === st; }); });
    var most = Math.max.apply(null, groups.map(function (g, i) { return g.length * rows[i]; }));
    var H = Math.max(440, most + 110);
    geo = { W: W, H: H }; map.classList.toggle("list", asList); map.style.height = H + "px";
    $("empty").hidden = !none; $("hint").hidden = none || asList; $("desk").hidden = $("jump").hidden = none;
    var svg = $("orbits"), box = $("bodies"), focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.p : null;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.replaceChildren(s("defs", {}, s("radialGradient", { id: "sun" }, s("stop", { offset: ".35", "stop-color": "#FFB86B", "stop-opacity": .32 }), s("stop", { offset: 1, "stop-color": "#FFB86B", "stop-opacity": 0 }))),
      s("circle", { cx: -40, cy: H / 2, r: 170, fill: "url(#sun)" }), s("circle", { cx: -40, cy: H / 2, r: 72, fill: "#FFB86B" }));
    if (!none) ORBITS.forEach(function (st, i) { svg.append(s("circle", { cx: -300, cy: H / 2, r: W * AT[i] + 300, class: "o-line" + (st === "done" ? " fixed" : ""), "data-o": i })); });
    var items = [], old = nodes; nodes = {};
    if (!none) groups.forEach(function (g, i) {
      if (asList && !g.length) return;
      var head = h("div", { className: "o-head" }, STATUS[ORBITS[i]], h("span", { text: g.length })); head.style.left = orbitX(i, 22) + 14 + "px"; items.push(head);
      var step = Math.min(Math.max(i === 4 ? 56 : 104, rows[i]), (H - 80) / Math.max(1, g.length)), prev = null;
      g.forEach(function (p, j) {
        // Finished stars zigzag a little around their line, so they read as a constellation.
        var y = 50 + (H - 60) / 2 + (j - (g.length - 1) / 2) * step, x = orbitX(i, y) + (i === 4 ? (j % 2 ? 9 : -9) : 0);
        var n = logsOf(p.id).length, size = i === 4 ? 30 + Math.min(12, n) : 58 + Math.min(24, n * 2);
        var room = (i < 4 ? orbitX(i + 1, y) - (i === 3 ? 20 : 44) : W - 16) - x - size / 2 - 6;
        var sub = subline(p), el = h("button", { type: "button", className: "body", "data-p": p.id, "aria-label": p.name + ", " + STATUS[p.status] + (sub ? ", " + sub.t : "") }, planet(p, size, true),
          h("span", { className: "txt" }, h("b", { text: p.name }), sub && h("small", { text: sub.t, className: sub.soon ? "soon" : "" })));
        el.title = p.name; el.style.width = size + 6 + Math.max(50, room) + "px";
        var to = "translate(" + (x - size / 2) + "px," + y + "px) translateY(-50%)", was = old[p.id];
        el.style.transform = was && was.to ? was.to : reduce.matches ? to : "translate(" + (x - size / 2) + "px," + (y - 60) + "px) translateY(-50%)";
        el.onclick = function () { if (justDragged) { justDragged = false; return; } openPanel(p.id); };
        if (!asList) dragging(el, p, x, y, size);
        nodes[p.id] = { el: el, to: to }; items.push(el);
        if (i === 4 && prev) svg.append(s("line", { x1: prev[0], y1: prev[1], x2: x, y2: y, class: "o-const" }));
        prev = [x, y];
      });
    });
    box.replaceChildren.apply(box, items);
    if (!asList) {
      var need = groups.map(function (g, i) { return g.reduce(function (m, p) { return Math.max(m, nodes[p.id].el.querySelector(".txt").offsetHeight + 10); }, rows[i]); });
      if (need.some(function (n, i) { return n > rows[i]; })) { nodes = old; drawMap(need); return; }
    }
    void box.offsetWidth; // start from the old positions, then glide to the new ones
    Object.keys(nodes).forEach(function (id) { nodes[id].el.style.transform = nodes[id].to; });
    if (focused && nodes[focused]) nodes[focused].el.focus({ preventScroll: true });
  }
  function dragging(el, p, x, y, size) {
    var start = null, on = false, target = -1;
    function mark(i) { $("orbits").querySelectorAll(".o-line").forEach(function (c) { c.classList.toggle("over", +c.dataset.o === i); }); }
    el.onpointerdown = function (e) { if (e.button) return; justDragged = false; start = [e.clientX, e.clientY]; on = false; target = -1; el.setPointerCapture(e.pointerId); };
    el.onpointermove = function (e) {
      if (!start) return;
      var dx = e.clientX - start[0], dy = e.clientY - start[1];
      if (!on && Math.hypot(dx, dy) < 7) return;
      on = true; el.classList.add("drag");
      el.style.transform = "translate(" + (x + dx - size / 2) + "px," + (y + dy) + "px) translateY(-50%)";
      var best = 1e9; ORBITS.forEach(function (_, i) { var d = Math.abs(orbitX(i, y + dy) - x - dx); if (d < best) { best = d; target = i; } });
      mark(target);
    };
    el.onpointerup = function () {
      if (!start) return; start = null; if (!on) return;
      justDragged = true; setTimeout(function () { justDragged = false; }, 0);
      el.classList.remove("drag"); mark(-1); nodes[p.id].to = el.style.transform;
      if (ORBITS[target] === p.status) drawMap(); else setStatus(p, ORBITS[target]);
    };
    el.onpointercancel = function () { start = null; el.classList.remove("drag"); mark(-1); drawMap(); };
  }
  function ping(id) { var n = nodes[id]; if (n) n.el.classList.add("ping"); }

  // ---------- log ----------
  var shown = 60;
  function entry(l, inPanel) {
    var p = project(l.p), meta = h("div", { className: "meta" });
    if (!inPanel) meta.append(p ? h("button", { type: "button", className: "link", text: p.name, onclick: function () { openPanel(p.id); } }) : h("span", { text: "General" }));
    meta.append(h("span", { className: "k-" + l.kind, text: KINDS[l.kind] })); if (l.min) meta.append(h("span", { text: mins(l.min) }));
    var d = new Date(l.at), time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
    return h("li", { className: l.kind === "change" ? "auto" : "" }, h("time", { dateTime: d.toISOString(), text: inPanel ? nice(iso(l.at)) : time }), h("div", {}, meta, h("p", { text: l.text })),
      h("button", { type: "button", className: "quiet", text: "Delete", "aria-label": "Delete entry: " + l.text.slice(0, 60), onclick: function () {
        var before = JSON.stringify(S); S.logs = S.logs.filter(function (x) { return x.id !== l.id; }); S.gone[l.id] = Date.now();
        save(); render(); if (open) drawPanel(); toast("Entry deleted.", before);
      } }));
  }
  function drawLog() {
    var names = S.projects.slice().sort(function (a, b) { return ORBITS.indexOf(a.status) - ORBITS.indexOf(b.status) || a.name.localeCompare(b.name); }).map(function (p) { return [p.id, p.name]; });
    options($("c-project"), names.concat([["", "General"]]), $("c-project").options.length ? undefined : null); options($("f-project"), [["*", "All projects"], ["", "General"]].concat(names), $("f-project").value || ($("f-project").options.length ? "" : "*"));
    var q = $("f-text").value.trim().toLowerCase(), fp = $("f-project").value, fk = $("f-kind").value;
    var all = S.logs.filter(function (l) {
      var p = project(l.p);
      return (fp === "*" || l.p === fp) && (fk === "*" || l.kind === fk) && (!q || (l.text + " " + (p ? p.name : "general")).toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) { return b.at - a.at; });
    var out = [], cur = "", ul;
    all.slice(0, shown).forEach(function (l) {
      var d = iso(l.at);
      if (d !== cur) {
        cur = d; ul = h("ul", { className: "entries" });
        var n = daysTo(d), label = local(d).toLocaleDateString("en", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
        out.push(h("section", { className: "day" }, h("h3", { text: n === 0 ? "Today" : n === -1 ? "Yesterday" : label }), ul));
      }
      ul.append(entry(l));
    });
    if (!all.length) out.push(h("p", { className: "none", text: S.logs.length ? "No entries match these filters." : "Nothing logged yet. Write your first entry above." }));
    if (all.length > shown) out.push(h("button", { type: "button", id: "more", className: "btn btn-line", text: "Show older entries", onclick: function () { shown += 60; drawLog(); } }));
    $("entries").replaceChildren.apply($("entries"), out);
  }
  $("compose").onsubmit = function (e) {
    e.preventDefault(); var t = $("c-text").value.trim(); if (!t) return;
    var pid = $("c-project").value; addLog(pid, $("c-kind").value, t, Math.min(1440, Math.max(0, Math.round(+$("c-min").value || 0))));
    $("c-text").value = ""; $("c-min").value = ""; save(); render(); ping(pid); $("c-text").focus();
  };
  $("jump").onclick = function () { $("c-text").focus({ preventScroll: true }); $("compose").scrollIntoView({ block: "center", behavior: reduce.matches ? "auto" : "smooth" }); };
  $("c-text").onkeydown = function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $("compose").requestSubmit(); } };
  ["f-text", "f-project", "f-kind"].forEach(function (id) { $(id).oninput = function () { shown = 60; drawLog(); }; });

  // ---------- needs you, and the star calendar ----------
  function need(p) {
    if (p.status === "done") return null;
    if (p.due) { var n = daysTo(p.due); if (n <= 30) return [n, (n < 0 ? "Was due " : "Due ") + nice(p.due) + ", " + away(n) + "." + (p.next ? " Next: " + p.next : ""), n <= 7]; }
    if (p.checkBack) { var c = daysTo(p.checkBack); if (c <= 0) return [c, "Time to check back" + (p.waitingOn ? " on " + p.waitingOn : "") + ".", true]; }
    if (p.status === "waiting" && !p.checkBack) return [60, "Waiting" + (p.waitingOn ? " on " + p.waitingOn : "") + ". Pick a day to check back.", false];
    if (p.status !== "active") return null;
    if (!p.next && !p.tasks.some(function (t) { return !t.done; })) return [50, "Has no next step.", false];
    var last = logsOf(p.id).reduce(function (m, l) { return Math.max(m, l.at); }, p.created), quiet = -daysTo(iso(last));
    return quiet >= 14 ? [55, "Nothing logged for " + quiet + " days.", false] : null;
  }
  function drawSide() {
    var rows = S.projects.map(function (p) { return { p: p, n: need(p) }; }).filter(function (r) { return r.n; }).sort(function (a, b) { return a.n[0] - b.n[0]; });
    $("needs").replaceChildren.apply($("needs"), rows.length ? rows.map(function (r) {
      return h("li", { className: r.n[2] ? "hot" : "" }, h("button", { type: "button", className: "link", text: r.p.name, onclick: function () { openPanel(r.p.id); } }), h("p", { text: r.n[1] }));
    }) : [h("li", {}, h("p", { text: "Nothing right now." }))]);
    var by = {}, svg = $("weeks"), total = 0, time = 0, days = 0, now = new Date(), dow = (now.getDay() + 6) % 7;
    S.logs.forEach(function (l) { var d = iso(l.at); (by[d] = by[d] || [0, 0])[0]++; by[d][1] += l.min; });
    svg.setAttribute("viewBox", "0 0 312 182"); svg.replaceChildren();
    for (var w = 0; w < 12; w++) for (var d = 0; d < 7; d++) {
      var back = (11 - w) * 7 + dow - d; if (back < 0) continue;
      var key = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() - back)), v = by[key], n = v ? v[0] : 0, R = n ? Math.min(12, 5 + n * 1.4) : 1.5, k = R * .2;
      if (n) { total += n; time += v[1]; days++; }
      var g = s("g", { transform: "translate(" + (13 + w * 26) + " " + (13 + d * 26) + ")" }, s("title", {}, nice(key) + ": " + plural(n, "entry", "entries")));
      g.append(s("circle", { r: 12, fill: "transparent" }), n ? s("path", { d: "M0-" + R + "Q" + k + "-" + k + " " + R + " 0Q" + k + " " + k + " 0 " + R + "Q-" + k + " " + k + "-" + R + " 0Q-" + k + "-" + k + " 0-" + R + "Z", fill: back ? "#EAF0FB" : "#FFB86B" }) : s("circle", { r: R, fill: back ? "#46568A" : "#FFB86B" }));
      svg.append(g);
    }
    var cap = plural(total, "entry", "entries") + " on " + plural(days, "day") + (time ? ", " + mins(time) + " logged" : "") + ".";
    $("weeks-cap").textContent = cap + " Each column is a week, and busier days are bigger stars."; svg.setAttribute("aria-label", cap);
  }

  // ---------- project panel ----------
  var open = null, panel = $("panel");
  function openPanel(id) { open = id; drawPanel(); if (!panel.open) panel.showModal(); panel.scrollTop = 0; }
  function field(p, key, label, attrs, tag) {
    var el = h(tag || "input", Object.assign({ value: p[key], autocomplete: "off" }, attrs));
    el.onchange = function () {
      var v = el.value.trim(); if (key === "name" && !v) { el.value = p.name; return; }
      p[key] = v; touch(p); save(); render();
    };
    return h("label", {}, h("span", { text: label }), el);
  }
  function adder(label, button, attrs, add) {
    var input = h("input", Object.assign({ autocomplete: "off", required: true }, attrs));
    return h("form", { className: "p-add", onsubmit: function (e) {
      e.preventDefault(); var v = input.value.trim(); if (!v) return; if (add(v) === false) return; save(); render(); drawPanel();
      var f = panel.querySelector('.p-add [data-a="' + attrs["data-a"] + '"]'); if (f) f.focus();
    } }, h("label", {}, h("span", { text: label }), input), h("button", { className: "btn btn-line", type: "submit", text: button }));
  }
  function drawPanel() {
    var p = project(open); if (!p) { panel.close(); return; }
    var st = h("select", {}); options(st, ORBITS.map(function (o) { return [o, STATUS[o]]; }), p.status);
    st.onchange = function () { setStatus(p, st.value); drawPanel(); panel.querySelector("select").focus(); };
    var tasks = h("ul", { className: "p-list" }), links = h("ul", { className: "p-list" }), looks = h("div", { className: "p-looks" }), log = h("ul", { className: "entries" });
    function drop(key, item, what) { return h("button", { type: "button", className: "quiet", text: "Remove", "aria-label": "Remove " + what, onclick: function () {
      var before = JSON.stringify(S); p[key] = p[key].filter(function (x) { return x !== item; }); touch(p); save(); render(); drawPanel(); toast("Removed.", before); } }); }
    p.tasks.forEach(function (t) {
      tasks.append(h("li", {}, h("label", {}, h("input", { type: "checkbox", checked: t.done, onchange: function () {
        t.done = this.checked; if (t.done) addLog(p.id, "progress", "Finished: " + t.text); touch(p); save(); render(); drawHead(); drawEntries();
      } }), h("span", { text: t.text })), drop("tasks", t, t.text)));
    });
    p.links.forEach(function (l) { links.append(h("li", {}, h("a", { href: l.url, target: "_blank", rel: "noopener noreferrer", text: l.url.replace(/^https?:\/\/(www\.)?|\/$/g, "") }), drop("links", l, l.url))); });
    LOOKS.forEach(function (_, i) { looks.append(h("button", { type: "button", "aria-label": "Planet " + (i + 1), "aria-pressed": String(p.look === i), onclick: function () {
      p.look = i; touch(p); save(); render(); drawHead(); looks.querySelectorAll("button").forEach(function (b, j) { b.setAttribute("aria-pressed", String(j === i)); }); } }, planet({ look: i, tasks: [] }, 40, false))); });
    var pic = h("span"), total = h("p", { className: "fine" });
    function drawHead() { pic.replaceChildren(planet(p, 84, true)); }
    function drawEntries() {
      var mine = logsOf(p.id).sort(function (a, b) { return b.at - a.at; }), m = mine.reduce(function (a, l) { return a + l.min; }, 0);
      total.textContent = mine.length ? plural(mine.length, "entry", "entries") + (m ? ", " + mins(m) : "") : "Nothing logged yet.";
      log.replaceChildren.apply(log, mine.map(function (l) { return entry(l, true); }));
    }
    drawHead(); drawEntries();
    var top = panel.scrollTop;
    $("panel-body").replaceChildren.apply($("panel-body"), [
      h("div", { className: "p-head" }, pic, field(p, "name", "Name", { maxLength: 80 }), h("button", { type: "button", className: "quiet", text: "Close", onclick: function () { panel.close(); } })),
      h("div", { className: "p-two" }, h("label", {}, h("span", { text: "Status" }), st), field(p, "due", "Deadline", { type: "date" })),
      field(p, "next", "Next step", { maxLength: 200 }),
      p.status === "waiting" ? h("div", { className: "p-two" }, field(p, "waitingOn", "Waiting on", { maxLength: 200 }), field(p, "checkBack", "Check back on", { type: "date" })) : null,
      h("div", { className: "p-sec" }, h("h3", { text: "Tasks" }), tasks, adder("New task", "Add", { maxLength: 300, "data-a": "task" }, function (v) { p.tasks.push({ id: uid(), text: v, done: false }); touch(p); })),
      h("div", { className: "p-sec" }, h("h3", { text: "Log" }), adder("What happened?", "Add", { maxLength: 4000, "data-a": "log" }, function (v) { addLog(p.id, "progress", v); }), h("div", { style: "height:14px" }), total, log),
      h("div", { className: "p-sec" }, h("h3", { text: "Links and notes" }), links, adder("Web address", "Add", { type: "url", maxLength: 2000, placeholder: "https://", "data-a": "link" }, function (v) {
        var u = safeUrl(v); if (!u) { toast("Links must start with http:// or https://"); return false; } p.links.push({ url: u }); touch(p); }), h("div", { style: "height:14px" }), field(p, "notes", "Notes", { rows: 5, maxLength: 20000 }, "textarea")),
      h("div", { className: "p-sec" }, h("h3", { text: "Planet" }), looks),
      h("div", { className: "p-sec" }, h("button", { type: "button", className: "btn btn-line", text: "Delete project", onclick: function () {
        var before = JSON.stringify(S), name = p.name, now = Date.now(), gone = logsOf(p.id);
        S.projects = S.projects.filter(function (x) { return x !== p; }); S.logs = S.logs.filter(function (l) { return l.p !== p.id; });
        S.gone[p.id] = now; gone.forEach(function (l) { S.gone[l.id] = now; });
        panel.close(); save(); render(); toast("Deleted " + name + " and its log.", before);
      } }))].filter(Boolean));
    panel.scrollTop = top;
  }
  panel.onclose = function () { var id = open; open = null; if (nodes[id]) nodes[id].el.focus({ preventScroll: true }); };
  document.querySelectorAll(".tk-app dialog").forEach(function (d) {
    var down = false; // close on a click outside, but not when a text selection ends there
    function outside(e) { var r = d.getBoundingClientRect(); return e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom); }
    d.addEventListener("pointerdown", function (e) { down = outside(e); });
    d.addEventListener("click", function (e) { if (down && outside(e)) d.close(); });
    d.addEventListener("close", function () { document.querySelector(".tk-app").append($("toast")); });
    d.querySelectorAll("[data-close]").forEach(function (b) { b.onclick = function () { d.close(); }; });
  });

  // ---------- new project, backup, import ----------
  function startNew() { $("new-form").reset(); $("n-status").value = "active"; $("new-dialog").showModal(); $("n-name").focus(); }
  $("new").onclick = $("empty-new").onclick = startNew;
  $("new-form").onsubmit = function (e) {
    e.preventDefault(); var name = $("n-name").value.trim(); if (!name) return;
    var now = Date.now(), p = { id: uid(), name: name, status: $("n-status").value, look: S.projects.length % LOOKS.length, next: $("n-next").value.trim(), due: "", waitingOn: "", checkBack: "", notes: "", tasks: [], links: [], created: now, updated: now };
    S.projects.push(p); addLog(p.id, "change", "Project added"); $("new-dialog").close(); save(); render(); ping(p.id);
  };
  function startData() { $("import-err").textContent = ""; $("import").value = ""; $("backup-when").textContent = S.backup ? "Last backup: " + nice(iso(S.backup)) + "." : "You haven't made a backup yet."; $("data-dialog").showModal(); }
  $("data").onclick = $("empty-import").onclick = startData;
  function download(name, type, text) { var a = h("a", { href: URL.createObjectURL(new Blob([text], { type: type })), download: name }); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }
  $("export").onclick = function () { S.backup = Date.now(); save(); download("logbook-" + iso(S.backup) + ".json", "application/json", JSON.stringify(S, null, 2)); $("backup-when").textContent = "Last backup: today."; };
  $("export-md").onclick = function () {
    var o = ["# Logbook, " + iso(Date.now()), ""];
    ORBITS.forEach(function (st) {
      var g = S.projects.filter(function (p) { return p.status === st; }); if (!g.length) return; o.push("## " + STATUS[st], "");
      g.forEach(function (p) {
        o.push("### " + p.name, ""); [["Next", p.next], ["Deadline", p.due], ["Waiting on", p.waitingOn], ["Check back", p.checkBack]].forEach(function (r) { if (r[1]) o.push("- " + r[0] + ": " + r[1]); });
        p.links.forEach(function (l) { o.push("- <" + l.url + ">"); }); p.tasks.forEach(function (t) { o.push("- [" + (t.done ? "x" : " ") + "] " + t.text); }); if (p.notes) o.push("", p.notes); o.push("");
      });
    });
    o.push("## Log", ""); S.logs.slice().sort(function (a, b) { return b.at - a.at; }).forEach(function (l) { var p = project(l.p); o.push("- " + iso(l.at) + " **" + (p ? p.name : "General") + "** (" + KINDS[l.kind] + (l.min ? ", " + mins(l.min) : "") + "): " + l.text.replace(/\n/g, "\n  ")); });
    download("logbook-" + iso(Date.now()) + ".md", "text/markdown", o.join("\n") + "\n");
  };
  $("import").onchange = function () {
    var f = this.files[0]; if (!f) return;
    f.text().then(function (t) {
      var d; try { d = clean(JSON.parse(t)); } catch (e) { $("import-err").textContent = "That file isn't a Logbook backup. Choose a .json file downloaded from this page."; return; }
      var before = JSON.stringify(S); merge(d, true); $("data-dialog").close(); save(); render(); toast("Imported " + plural(d.projects.length, "project") + " and " + plural(d.logs.length, "log entry", "log entries") + ".", before);
    }, function () { $("import-err").textContent = "The browser couldn't read that file. Try choosing it again."; });
  };
  $("example").onclick = function () {
    var before = JSON.stringify(S), now = Date.now(), D = 864e5;
    var mk = function (id, name, status, look, more) { return Object.assign({ id: "ex-" + id, name: name, status: status, look: look, created: now - 60 * D, updated: 1 }, more); };
    var ps = [mk("scope", "Cardboard telescope", "active", 0, { next: "Cut the tube for the eyepiece", due: iso(now + 12 * D), tasks: [{ text: "Order lenses", done: true }, { text: "Cut the tube" }, { text: "First light" }] }),
      mk("club", "Astronomy club site", "active", 1, { next: "Write the meeting page", tasks: [{ text: "Pick a name", done: true }, { text: "Home page", done: true }, { text: "Meeting page" }] }),
      mk("grant", "School grant", "waiting", 2, { waitingOn: "the school board", checkBack: iso(now + 5 * D) }), mk("weather", "Weather station", "paused", 3, { next: "Fix the rain sensor" }),
      mk("game", "Gravity board game", "idea", 5), mk("dial", "Sundial", "done", 4), mk("map", "Star map poster", "done", 7), mk("talk", "Eclipse talk", "done", 6)];
    var ls = [[0, "scope", "progress", "Lenses arrived. Focal length measures 610 mm, close to the label.", 40], [0, "club", "decision", "Plain HTML, no framework, so anyone in the club can edit it.", 0], [1, "club", "progress", "Finished the home page.", 95], [3, "scope", "problem", "The first tube bends. Try a double layer.", 30], [6, "grant", "note", "Sent the application.", 60], [9, "weather", "problem", "The rain sensor reads wet all the time.", 45], [15, "dial", "progress", "Painted the hour lines and set it up in the garden.", 120], [22, "map", "progress", "Printed the final poster.", 25], [31, "talk", "progress", "Gave the talk to two classes.", 80], [33, "dial", "note", "Checked it against a clock at noon.", 15]];
    merge(clean({ app: "openatlas-logbook", projects: ps, logs: ls.map(function (l, i) { return { id: "ex-log" + i, at: now - l[0] * D - i * 6e4, p: "ex-" + l[1], kind: l[2], text: l[3], min: l[4] }; }) }), true);
    save(); render(); toast("This is example data.", before);
  };

  // ---------- start ----------
  function render() { drawMap(); drawLog(); drawSide(); }
  var kindPairs = Object.keys(KINDS).map(function (k) { return [k, KINDS[k]]; });
  options($("c-kind"), kindPairs.filter(function (k) { return k[0] !== "change"; })); options($("f-kind"), [["*", "All types"]].concat(kindPairs));
  options($("n-status"), ORBITS.map(function (o) { return [o, STATUS[o]]; }));
  load(); render();
  if (broken) toast("The saved logbook couldn't be read. Import a backup to restore it.");
  if (navigator.storage && navigator.storage.persist && S.projects.length) navigator.storage.persist();
  var rt, lastW = innerWidth; addEventListener("resize", function () { if (innerWidth === lastW) return; lastW = innerWidth; clearTimeout(rt); rt = setTimeout(drawMap, 100); });
  if (document.fonts) document.fonts.ready.then(function () { drawMap(); });
  addEventListener("storage", function (e) { if (e.key !== KEY) return; load(); render(); if (open) drawPanel(); }); // another tab changed it
})();
