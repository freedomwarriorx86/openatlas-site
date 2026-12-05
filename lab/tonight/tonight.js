// Tonight's Sky UI. Depends on sky.js (window.OASky).
(function () {
  "use strict";
  var S = window.OASky;
  var NS = "http://www.w3.org/2000/svg";
  var STEP_MIN = 5, STEPS = 288; // 24 h in 5-minute steps, from noon to noon

  var PLACES = [
    ["Istanbul", 41.01, 28.98], ["Ankara", 39.93, 32.86], ["London", 51.51, -0.13], ["Berlin", 52.52, 13.40],
    ["Cairo", 30.04, 31.24], ["Nairobi", -1.29, 36.82], ["Delhi", 28.61, 77.21], ["Beijing", 39.90, 116.40],
    ["Tokyo", 35.68, 139.69], ["Sydney", -33.87, 151.21], ["New York", 40.71, -74.01], ["Los Angeles", 34.05, -118.24],
    ["Mexico City", 19.43, -99.13], ["São Paulo", -23.55, -46.63]
  ];
  // Colours chosen to read on the night background and to tell neighbours apart.
  var LOOK = {
    Moon:    { color: "#EAF0FB", r: 6.5, hint: "" },
    Mercury: { color: "#B9C3D9", r: 2.6, hint: "Always low near the Sun: look just after sunset or before sunrise." },
    Venus:   { color: "#FFF3C4", r: 4.4, hint: "The brightest thing in the sky after the Sun and Moon." },
    Mars:    { color: "#FF8A65", r: 3.3, hint: "A steady orange-red point." },
    Jupiter: { color: "#FFD9A8", r: 4.0, hint: "Very bright and steady. Binoculars show its four big moons." },
    Saturn:  { color: "#E8D28A", r: 3.3, hint: "Steady and pale gold. Any small telescope shows the rings." },
    Uranus:  { color: "#8FE3E0", r: 2.2, hint: "At the edge of naked-eye sight: use binoculars and a dark sky." },
    Neptune: { color: "#7FA6FF", r: 2.0, hint: "Telescope only." }
  };
  var SUN_COLOR = "#FFB86B";

  var $ = function (id) { return document.getElementById(id); };
  var place = $("place"), dateIn = $("date"), timeIn = $("time"), where = $("where");
  var state = { lat: 41.01, lon: 28.98, label: "Istanbul", start: null, track: null };

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clock(d) { return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function isoDate(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function compass(az) { return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(az / 45) % 8]; }
  var COMPASS_WORD = { N: "north", NE: "northeast", E: "east", SE: "southeast", S: "south", SW: "southwest", W: "west", NW: "northwest" };
  function height(alt) {
    if (alt < 10) return "very low";
    if (alt < 25) return "low";
    if (alt < 55) return "halfway up";
    if (alt < 75) return "high";
    return "almost overhead";
  }

  // ---- places ----
  PLACES.forEach(function (p, i) {
    var o = document.createElement("option"); o.value = i; o.textContent = p[0]; place.appendChild(o);
  });
  var here = document.createElement("option"); here.value = "here"; here.textContent = "My location"; here.hidden = true;
  place.appendChild(here);

  try {
    var saved = JSON.parse(localStorage.getItem("oa-tonight-place") || "null");
    if (saved && isFinite(saved.lat) && isFinite(saved.lon)) {
      state.lat = saved.lat; state.lon = saved.lon; state.label = saved.label;
    }
  } catch (e) { /* private mode: keep the default */ }
  function syncPlaceSelect() {
    var idx = PLACES.findIndex(function (p) { return p[0] === state.label; });
    if (idx >= 0) { place.value = idx; here.hidden = true; } else { here.hidden = false; place.value = "here"; }
  }
  function remember() {
    try { localStorage.setItem("oa-tonight-place", JSON.stringify({ lat: state.lat, lon: state.lon, label: state.label })); } catch (e) {}
  }
  syncPlaceSelect();

  place.addEventListener("change", function () {
    if (place.value === "here") return;
    var p = PLACES[+place.value];
    state.lat = p[1]; state.lon = p[2]; state.label = p[0];
    remember(); compute(true);
  });
  $("locate").addEventListener("click", function () {
    if (!navigator.geolocation) { where.textContent = "This browser can't share a location. Pick the nearest city instead."; return; }
    where.textContent = "Asking your browser for your location…";
    navigator.geolocation.getCurrentPosition(function (pos) {
      state.lat = Math.round(pos.coords.latitude * 100) / 100;
      state.lon = Math.round(pos.coords.longitude * 100) / 100;
      state.label = "My location";
      syncPlaceSelect(); remember(); compute(true);
    }, function () {
      where.textContent = "No location was shared. Pick the nearest city instead.";
    }, { maximumAge: 600000, timeout: 15000 });
  });

  // ---- date ----
  (function () {
    var now = new Date();
    // Before noon, "tonight" still means the night that started yesterday evening.
    if (now.getHours() < 12) now.setDate(now.getDate() - 1);
    dateIn.value = isoDate(now);
  })();
  dateIn.addEventListener("change", function () { if (dateIn.value) compute(true); });

  // ---- compute the night ----
  function compute(resetTime) {
    var p = dateIn.value.split("-").map(Number);
    state.start = new Date(p[0], p[1] - 1, p[2], 12, 0, 0);
    var names = ["Sun"].concat(S.BODIES), track = {};
    names.forEach(function (n) { track[n] = []; });
    for (var i = 0; i <= STEPS; i++) {
      var t = new Date(state.start.getTime() + i * STEP_MIN * 60000);
      names.forEach(function (n) { track[n].push(S.altAz(n, t, state.lat, state.lon)); });
    }
    state.track = track;

    var ns = state.lat >= 0 ? "N" : "S", ew = state.lon >= 0 ? "E" : "W";
    where.textContent = (state.label === "My location" ? "Your location" : state.label) + ": " +
      Math.abs(state.lat).toFixed(2) + "° " + ns + ", " + Math.abs(state.lon).toFixed(2) + "° " + ew;

    if (resetTime) timeIn.value = defaultStep();
    drawTimeline(); render();
  }

  function stepTime(i) { return new Date(state.start.getTime() + i * STEP_MIN * 60000); }
  function crossings(series, limit) {
    var up = [], down = [];
    for (var i = 1; i < series.length; i++) {
      var a = series[i - 1].alt - limit, b = series[i].alt - limit;
      if (a < 0 && b >= 0) up.push(i - 1 + a / (a - b));
      if (a >= 0 && b < 0) down.push(i - 1 + a / (a - b));
    }
    return { up: up, down: down };
  }
  function darkRange() { // steps where the Sun is more than 6 degrees down (past civil twilight)
    var sun = state.track.Sun, first = -1, last = -1;
    for (var i = 0; i < sun.length; i++) if (sun[i].alt < -6) { if (first < 0) first = i; last = i; }
    return first < 0 ? null : [first, last];
  }
  function defaultStep() {
    var nowStep = Math.round((Date.now() - state.start.getTime()) / 60000 / STEP_MIN);
    var dark = darkRange();
    if (nowStep >= 0 && nowStep <= STEPS && dark && nowStep >= dark[0] && nowStep <= dark[1]) return nowStep;
    if (dark) return Math.min(dark[1], dark[0] + 18); // 90 minutes into the dark
    return nowStep >= 0 && nowStep <= STEPS ? nowStep : 120;
  }

  // ---- summary list ----
  function summary(name) {
    var tr = state.track[name], dark = darkRange(), best = -1, bestAlt = -90;
    if (dark) for (var i = dark[0]; i <= dark[1]; i++) if (tr[i].alt > bestAlt) { bestAlt = tr[i].alt; best = i; }
    var c = crossings(tr, name === "Moon" ? 0.125 : -0.5667);
    return { best: best, bestAlt: bestAlt, rise: c.up[0], set: c.down[0] };
  }
  function moonWords(ph) {
    var f = ph.fraction, k = ph.waxing ? "waxing" : "waning";
    if (f < 0.03) return "New Moon";
    if (f > 0.97) return "Full Moon";
    if (Math.abs(f - 0.5) < 0.04) return ph.waxing ? "First quarter" : "Last quarter";
    return (f < 0.5 ? k.charAt(0).toUpperCase() + k.slice(1) + " crescent" : k.charAt(0).toUpperCase() + k.slice(1) + " gibbous");
  }

  function renderList(step) {
    var ul = $("bodies"); ul.textContent = "";
    var sunS = crossings(state.track.Sun, -0.833), dark = darkRange();
    var parts = [];
    if (sunS.down.length) parts.push("Sunset " + clock(stepTime(sunS.down[0])));
    if (dark) parts.push("dark from " + clock(stepTime(dark[0])) + " to " + clock(stepTime(dark[1])));
    if (sunS.up.length) parts.push("sunrise " + clock(stepTime(sunS.up[sunS.up.length - 1])));
    $("sun").textContent = parts.length ? parts.join(", ") + "." : (state.track.Sun[144].alt > 0 ? "The Sun doesn't set tonight." : "The Sun doesn't rise: it's polar night.");

    S.BODIES.forEach(function (name) {
      var s = summary(name), now = state.track[name][step], li = document.createElement("li");
      var visible = s.best >= 0 && s.bestAlt > 5;
      li.className = visible ? "is-up" : "is-down";
      var dot = document.createElement("span"); dot.className = "tn-dot"; dot.style.background = LOOK[name].color;
      if (name === "Moon") {
        dot.style.background = "none"; dot.className += " tn-moon";
        dot.appendChild(moonIcon(S.moonPhase(stepTime(step))));
      }
      var h = document.createElement("b"); h.textContent = name;
      var p = document.createElement("span"); p.className = "tn-say";
      var line;
      if (!visible) line = s.best < 0 ? "No dark sky tonight." : "Not visible tonight: it's below the horizon or lost in the Sun's glare.";
      else {
        var bestT = stepTime(s.best), bestAz = state.track[name][s.best].az;
        line = "Best around " + clock(bestT) + ", " + height(s.bestAlt) + " in the " + COMPASS_WORD[compass(bestAz)] + " (" + Math.round(s.bestAlt) + "°).";
      }
      var times = [];
      if (s.rise !== undefined) times.push("rises " + clock(stepTime(s.rise)));
      if (s.set !== undefined) times.push("sets " + clock(stepTime(s.set)));
      if (times.length) line += " " + times.join(", ").replace(/^./, function (c) { return c.toUpperCase(); }) + ".";
      if (name === "Moon") {
        var ph = S.moonPhase(stepTime(step));
        line = moonWords(ph) + ", " + Math.round(ph.fraction * 100) + "% lit. " + line;
      } else if (visible && LOOK[name].hint) line += " " + LOOK[name].hint;
      p.textContent = line;
      var at = document.createElement("span"); at.className = "tn-at";
      at.textContent = now.alt > 0 ? Math.round(now.alt) + "° " + compass(now.az) : "below";
      li.append(dot, h, at, p);
      ul.appendChild(li);
    });
  }

  function moonIcon(ph) {
    var svg = el("svg", { viewBox: "-10 -10 20 20", width: 18, height: 18, "aria-hidden": "true" });
    el("circle", { r: 8.5, fill: "#22305A" }, svg);
    // Lit part: half disc plus an ellipse whose width follows the phase.
    var k = 1 - 2 * ph.fraction, rx = Math.abs(k) * 8.5, side = ph.waxing ? 1 : -1;
    var d = "M0 -8.5 A8.5 8.5 0 0 " + (side > 0 ? 1 : 0) + " 0 8.5 A" + rx + " 8.5 0 0 " + ((k > 0) === (side > 0) ? 0 : 1) + " 0 -8.5Z";
    el("path", { d: d, fill: "#EAF0FB" }, svg);
    return svg;
  }

  // ---- sky dome ----
  function skyColor(sunAlt) {
    if (sunAlt > 0) return "#1E3366";
    if (sunAlt > -6) return "#16264F";
    if (sunAlt > -12) return "#0F1B3D";
    if (sunAlt > -18) return "#0B1534";
    return "#081028";
  }
  function domeXY(alt, az) {
    var r = (90 - alt) / 90 * 100, a = az * Math.PI / 180;
    return [-Math.sin(a) * r, -Math.cos(a) * r];
  }
  // Labels: try right, left, above, below the dot; take the first spot that doesn't
  // overlap a label already placed (6px text: ~3.4 units per character).
  var placed = [];
  function placeLabel(parent, text, x, y, r) {
    var w = text.length * 3.5, h = 7, gap = r + 3;
    var tries = [[x + gap, y - h / 2], [x - gap - w, y - h / 2], [x - w / 2, y - gap - h], [x - w / 2, y + gap],
                 [x + gap, y + h / 2 + 1], [x + gap, y - h * 1.5 - 1]];
    var spot = tries[0];
    for (var i = 0; i < tries.length; i++) {
      var c = tries[i], hit = placed.some(function (b) { return c[0] < b[0] + b[2] && c[0] + w > b[0] && c[1] < b[1] + b[3] && c[1] + h > b[1]; });
      if (!hit) { spot = c; break; }
    }
    placed.push([spot[0], spot[1], w, h]);
    var t = el("text", { x: spot[0], y: spot[1] + h / 2, class: "tn-label", "dominant-baseline": "central" }, parent);
    t.textContent = text;
  }

  function renderDome(step) {
    var svg = $("dome"); svg.textContent = "";
    var sun = state.track.Sun[step];
    el("circle", { r: 100, fill: skyColor(sun.alt) }, svg);
    var g = el("g", { fill: "none", stroke: "#5EEAD4", "stroke-width": 0.4 }, svg);
    el("circle", { r: 100 / 3, "stroke-opacity": 0.18 }, g);
    el("circle", { r: 200 / 3, "stroke-opacity": 0.18 }, g);
    el("line", { x1: -100, y1: 0, x2: 100, y2: 0, "stroke-opacity": 0.12 }, g);
    el("line", { x1: 0, y1: -100, x2: 0, y2: 100, "stroke-opacity": 0.12 }, g);
    el("circle", { r: 100, fill: "none", stroke: "#22305A", "stroke-width": 1.2 }, svg);
    [["N", 0, -104.5], ["E", -104.5, 0], ["S", 0, 104.5], ["W", 104.5, 0]].forEach(function (c) {
      var t = el("text", { x: c[1], y: c[2], class: "tn-card", "text-anchor": "middle", "dominant-baseline": "central" }, svg);
      t.textContent = c[0];
    });
    var lbl30 = el("text", { x: 2, y: -64.5, class: "tn-alt" }, svg); lbl30.textContent = "30°";
    var lbl60 = el("text", { x: 2, y: -31.2, class: "tn-alt" }, svg); lbl60.textContent = "60°";

    var dots = el("g", {}, svg), labels = el("g", {}, svg);
    placed = [];
    if (sun.alt > -0.833) {
      var sp = domeXY(Math.max(sun.alt, 0), sun.az);
      el("circle", { cx: sp[0], cy: sp[1], r: 7, fill: SUN_COLOR, opacity: 0.9 }, dots);
      placeLabel(labels, "Sun", sp[0], sp[1], 7);
    }
    S.BODIES.forEach(function (name) {
      var b = state.track[name][step];
      if (b.alt < 0) return;
      var p = domeXY(b.alt, b.az), look = LOOK[name];
      if (name === "Moon") {
        var ph = S.moonPhase(stepTime(step)), icon = moonIcon(ph);
        icon.setAttribute("x", p[0] - 6.5); icon.setAttribute("y", p[1] - 6.5);
        icon.setAttribute("width", 13); icon.setAttribute("height", 13);
        dots.appendChild(icon);
      } else {
        el("circle", { cx: p[0], cy: p[1], r: look.r * 2.2, fill: look.color, opacity: 0.12 }, dots);
        el("circle", { cx: p[0], cy: p[1], r: look.r, fill: look.color }, dots);
      }
      placeLabel(labels, name, p[0], p[1], look.r);
    });
  }

  // ---- timeline ----
  var TL = { left: 92, right: 970, top: 34, row: 26 };
  function xOf(i) { return TL.left + (TL.right - TL.left) * i / STEPS; }
  function drawTimeline() {
    var svg = $("timeline"); svg.textContent = "";
    var rows = S.BODIES.length, h = TL.top + rows * TL.row + 10;
    svg.setAttribute("viewBox", "0 0 1000 " + h);
    var sun = state.track.Sun;
    for (var i = 0; i < STEPS; i++) {
      el("rect", { x: xOf(i), y: TL.top - 6, width: xOf(i + 1) - xOf(i) + 0.4, height: rows * TL.row + 6, fill: skyColor(sun[i].alt) }, svg);
    }
    for (var hr = 0; hr <= 24; hr += 2) {
      var x = xOf(hr * 60 / STEP_MIN);
      el("line", { x1: x, y1: TL.top - 6, x2: x, y2: TL.top + rows * TL.row, stroke: "#93A2C4", "stroke-opacity": 0.12 }, svg);
      var t = el("text", { x: x, y: 18, class: "tn-tick", "text-anchor": "middle" }, svg);
      t.textContent = clock(stepTime(hr * 60 / STEP_MIN));
    }
    S.BODIES.forEach(function (name, r) {
      var y = TL.top + r * TL.row, tr = state.track[name];
      var lab = el("text", { x: TL.left - 12, y: y + TL.row / 2 - 2, class: "tn-row", "text-anchor": "end", "dominant-baseline": "central" }, svg);
      lab.textContent = name;
      var runStart = -1, runDark = null;
      function flush(end) {
        if (runStart < 0) return;
        el("rect", { x: xOf(runStart), y: y + 5, width: Math.max(1, xOf(end) - xOf(runStart)), height: TL.row - 14, rx: 6,
          fill: LOOK[name].color, opacity: runDark ? 0.95 : 0.22 }, svg);
        runStart = -1;
      }
      for (var i = 0; i <= STEPS; i++) {
        var up = tr[i].alt > 0, dark = sun[i].alt < -6;
        if (runStart >= 0 && (!up || dark !== runDark)) flush(i);
        if (up && runStart < 0) { runStart = i; runDark = dark; }
      }
      flush(STEPS);
    });
    state.cursor = el("line", { y1: TL.top - 10, y2: TL.top + rows * TL.row + 4, stroke: "#FFB86B", "stroke-width": 2 }, svg);
    var nowStep = (Date.now() - state.start.getTime()) / 60000 / STEP_MIN;
    if (nowStep >= 0 && nowStep <= STEPS) {
      var nx = xOf(nowStep);
      el("line", { x1: nx, x2: nx, y1: TL.top - 10, y2: TL.top + rows * TL.row + 4, stroke: "#EAF0FB", "stroke-width": 1, "stroke-dasharray": "3 3" }, svg);
    }
    svg.onclick = function (ev) {
      var pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY;
      var loc = pt.matrixTransform(svg.getScreenCTM().inverse());
      var i = Math.round((loc.x - TL.left) / (TL.right - TL.left) * STEPS);
      if (i >= 0 && i <= STEPS) { timeIn.value = i; render(); }
    };
  }

  function render() {
    var step = +timeIn.value, t = stepTime(step);
    $("time-out").textContent = clock(t);
    timeIn.setAttribute("aria-valuetext", clock(t));
    if (state.cursor) { var x = xOf(step); state.cursor.setAttribute("x1", x); state.cursor.setAttribute("x2", x); }
    renderDome(step); renderList(step);
  }
  timeIn.addEventListener("input", render);
  $("now").addEventListener("click", function () {
    var now = new Date(); if (now.getHours() < 12) now.setDate(now.getDate() - 1);
    dateIn.value = isoDate(now); compute(false);
    timeIn.value = Math.max(0, Math.min(STEPS, Math.round((Date.now() - state.start.getTime()) / 60000 / STEP_MIN)));
    render();
  });

  compute(true);
})();
