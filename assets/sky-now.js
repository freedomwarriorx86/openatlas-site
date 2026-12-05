// Home page hero: the real sky over a city tonight, drawn as a panorama of the
// southern horizon (northern horizon for places south of the equator).
// Planet and Moon positions come from lab/tonight/sky.js (window.OASky).
(function () {
  "use strict";
  var S = window.OASky, svg = document.getElementById("sky-now"), cap = document.getElementById("sky-now-cap");
  if (!S || !svg) return;
  var NS = "http://www.w3.org/2000/svg";

  // name, RA (deg), Dec (deg), magnitude
  var STARS = [
    ["Sirius", 101.29, -16.72, -1.46], ["Canopus", 95.99, -52.70, -0.74], ["Arcturus", 213.92, 19.18, -0.05],
    ["Vega", 279.23, 38.78, 0.03], ["Capella", 79.17, 45.99, 0.08], ["Rigel", 78.63, -8.20, 0.13],
    ["Procyon", 114.83, 5.22, 0.34], ["Achernar", 24.43, -57.24, 0.46], ["Betelgeuse", 88.79, 7.41, 0.50],
    ["Altair", 297.70, 8.87, 0.76], ["Aldebaran", 68.98, 16.51, 0.86], ["Antares", 247.35, -26.43, 0.96],
    ["Spica", 201.30, -11.16, 0.97], ["Pollux", 116.33, 28.03, 1.14], ["Fomalhaut", 344.41, -29.62, 1.16],
    ["Deneb", 310.36, 45.28, 1.25], ["Regulus", 152.09, 11.97, 1.35], ["Adhara", 104.66, -28.97, 1.50],
    ["Castor", 113.65, 31.89, 1.58], ["Bellatrix", 81.28, 6.35, 1.64], ["Elnath", 81.57, 28.61, 1.65],
    ["Alnilam", 84.05, -1.20, 1.69], ["Alnitak", 85.19, -1.94, 1.77], ["Alioth", 193.51, 55.96, 1.77],
    ["Dubhe", 165.93, 61.75, 1.79], ["Mirfak", 51.08, 49.86, 1.79], ["Wezen", 107.10, -26.39, 1.83],
    ["Alkaid", 206.89, 49.31, 1.86], ["Menkalinan", 89.88, 44.95, 1.90], ["Alhena", 99.43, 16.40, 1.93],
    ["Polaris", 37.95, 89.26, 1.98], ["Mirzam", 95.67, -17.96, 1.98], ["Alphard", 141.90, -8.66, 1.99],
    ["Hamal", 31.79, 23.46, 2.00], ["Saiph", 86.94, -9.67, 2.06], ["Alpheratz", 2.10, 29.09, 2.06],
    ["Mirach", 17.43, 35.62, 2.07], ["Denebola", 177.26, 14.57, 2.14], ["Algol", 47.04, 40.96, 2.12],
    ["Almach", 30.97, 42.33, 2.10], ["Mizar", 200.98, 54.93, 2.23], ["Schedar", 10.13, 56.54, 2.24],
    ["Mintaka", 83.00, -0.30, 2.23], ["Caph", 2.29, 59.15, 2.28], ["Merak", 165.46, 56.38, 2.37],
    ["Enif", 326.05, 9.88, 2.38], ["Scheat", 345.94, 28.08, 2.42], ["Markab", 346.19, 15.21, 2.49],
    ["Phecda", 178.46, 53.69, 2.44], ["Algenib", 3.31, 15.18, 2.83], ["Megrez", 183.86, 57.03, 3.31],
    ["Navi", 14.18, 60.72, 2.47], ["Ruchbah", 21.45, 60.24, 2.68], ["Segin", 28.60, 63.67, 3.37],
    ["Alcyone", 56.87, 24.11, 2.87]
  ];
  var FIGURES = [ // a few figures everyone can find
    ["Betelgeuse", "Bellatrix"], ["Betelgeuse", "Alnitak"], ["Bellatrix", "Mintaka"], ["Mintaka", "Alnilam"],
    ["Alnilam", "Alnitak"], ["Alnitak", "Saiph"], ["Mintaka", "Rigel"],
    ["Dubhe", "Merak"], ["Merak", "Phecda"], ["Phecda", "Megrez"], ["Megrez", "Dubhe"], ["Megrez", "Alioth"],
    ["Alioth", "Mizar"], ["Mizar", "Alkaid"],
    ["Caph", "Schedar"], ["Schedar", "Navi"], ["Navi", "Ruchbah"], ["Ruchbah", "Segin"],
    ["Markab", "Scheat"], ["Scheat", "Alpheratz"], ["Alpheratz", "Algenib"], ["Algenib", "Markab"],
    ["Alpheratz", "Mirach"], ["Mirach", "Almach"], ["Castor", "Pollux"]
  ];
  var LABEL_STARS = { Sirius: 1, Betelgeuse: 1, Rigel: 1, Aldebaran: 1, Capella: 1, Vega: 1, Arcturus: 1, Altair: 1,
    Deneb: 1, Procyon: 1, Regulus: 1, Spica: 1, Antares: 1, Fomalhaut: 1, Polaris: 1, Pollux: 1, Canopus: 1, Achernar: 1 };
  var PLANET = { Mercury: "#C9D1E3", Venus: "#FFF3C4", Mars: "#FF8A65", Jupiter: "#FFD9A8", Saturn: "#E8D28A" };
  var WORDS = { N: "north", NE: "northeast", E: "east", SE: "southeast", S: "south", SW: "southwest", W: "west", NW: "northwest" };

  var W = 1200, H = 440, HORIZON = 372, TOP = 22, ALTMAX = 78, HALF = 115;
  var place = { label: "Istanbul", lat: 41.01, lon: 28.98 };
  try {
    var saved = JSON.parse(localStorage.getItem("oa-tonight-place") || "null");
    if (saved && isFinite(saved.lat) && isFinite(saved.lon)) place = saved;
  } catch (e) {}
  var facing = place.lat >= 0 ? 180 : 0;

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function compass(az) { return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(az / 45) % 8]; }
  function xy(alt, az) {
    var d = ((az - facing + 540) % 360) - 180;
    if (Math.abs(d) > HALF + 4 || alt < -1) return null;
    return [W / 2 + d / HALF * (W / 2), HORIZON - alt / ALTMAX * (HORIZON - TOP)];
  }

  // When to show: now if it's dark, otherwise an hour and a half into tonight's darkness.
  function pickTime() {
    var now = new Date(), t = new Date(now);
    var sunNow = S.altAz("Sun", now, place.lat, place.lon).alt;
    if (sunNow < -10) return { t: now, now: true };
    for (var i = 1; i < 24 * 6; i++) {
      t = new Date(now.getTime() + i * 600000);
      if (S.altAz("Sun", t, place.lat, place.lon).alt < -12) return { t: new Date(t.getTime() + 60 * 60000), now: false };
    }
    return { t: now, now: true };
  }

  var when = pickTime(), t = when.t;
  var defs = el("defs", {}, svg);
  var g = el("linearGradient", { id: "skyfade", x1: 0, y1: 0, x2: 0, y2: 1 }, defs);
  el("stop", { offset: 0, "stop-color": "#060B1D" }, g);
  el("stop", { offset: 0.72, "stop-color": "#0B1533" }, g);
  el("stop", { offset: 1, "stop-color": "#1A2650" }, g);
  el("rect", { width: W, height: H, fill: "url(#skyfade)" }, svg);

  // altitude guides, labelled like an atlas grid
  var grid = el("g", { class: "sn-grid" }, svg);
  [20, 40, 60].forEach(function (a) {
    var y = HORIZON - a / ALTMAX * (HORIZON - TOP);
    el("line", { x1: 0, x2: W, y1: y, y2: y }, grid);
    var tx = el("text", { x: 8, y: y - 5, class: "sn-tick" }, grid); tx.textContent = a + "°";
  });

  var starPos = {};
  STARS.forEach(function (s) {
    var h = S.horizontal({ ra: s[1], dec: s[2] }, t, place.lat, place.lon);
    starPos[s[0]] = { p: xy(h.alt, h.az), mag: s[3], alt: h.alt };
  });
  var figs = el("g", { class: "sn-fig" }, svg);
  FIGURES.forEach(function (f) {
    var a = starPos[f[0]], b = starPos[f[1]];
    if (a && b && a.p && b.p && a.alt > 0 && b.alt > 0) el("line", { x1: a.p[0], y1: a.p[1], x2: b.p[0], y2: b.p[1] }, figs);
  });
  var stars = el("g", { fill: "#EAF0FB" }, svg), labels = el("g", {}, svg);
  STARS.forEach(function (s) {
    var sp = starPos[s[0]]; if (!sp.p || sp.alt <= 0) return;
    el("circle", { cx: sp.p[0].toFixed(1), cy: sp.p[1].toFixed(1), r: Math.max(0.8, 2.9 - 0.62 * s[3]).toFixed(2), opacity: Math.min(1, 1.15 - 0.17 * s[3]).toFixed(2) }, stars);
    if (LABEL_STARS[s[0]]) {
      var lt = el("text", { x: sp.p[0] + 6, y: sp.p[1] + 4, class: "sn-star" }, labels); lt.textContent = s[0];
    }
  });

  // planets and the Moon
  var visible = [];
  ["Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"].forEach(function (name) {
    var h = S.altAz(name, t, place.lat, place.lon), p = xy(h.alt, h.az);
    if (!p || h.alt <= 0) return;
    visible.push({ name: name, alt: h.alt, az: h.az });
    if (name === "Moon") {
      var ph = S.moonPhase(t), k = 1 - 2 * ph.fraction, rx = Math.abs(k) * 9, side = ph.waxing ? 1 : -1;
      var mg = el("g", { transform: "translate(" + p[0].toFixed(1) + " " + p[1].toFixed(1) + ")" }, svg);
      el("circle", { r: 9, fill: "#22305A" }, mg);
      el("path", { d: "M0 -9 A9 9 0 0 " + (side > 0 ? 1 : 0) + " 0 9 A" + rx + " 9 0 0 " + ((k > 0) === (side > 0) ? 0 : 1) + " 0 -9Z", fill: "#EAF0FB" }, mg);
      var ml = el("text", { x: p[0] + 15, y: p[1] + 5, class: "sn-planet" }, labels); ml.textContent = "Moon";
      return;
    }
    el("circle", { cx: p[0], cy: p[1], r: 9, fill: PLANET[name], opacity: 0.14 }, svg);
    el("circle", { cx: p[0], cy: p[1], r: name === "Venus" || name === "Jupiter" ? 4.2 : 3.4, fill: PLANET[name] }, svg);
    var pl = el("text", { x: p[0] + 11, y: p[1] + 5, class: "sn-planet", fill: PLANET[name] }, labels); pl.textContent = name;
  });

  // a low, hand-drawn-looking horizon: sum of a few slow sine waves, fixed seed
  var d = "M0 " + H, x;
  for (x = 0; x <= W; x += 8) {
    var y = HORIZON + 6 - 9 * Math.sin(x / 97 + 1.3) - 5 * Math.sin(x / 41 + 0.4) - 3 * Math.sin(x / 17) - 14 * Math.exp(-Math.pow((x - 860) / 90, 2));
    d += " L" + x + " " + y.toFixed(1);
  }
  el("path", { d: d + " L" + W + " " + H + "Z", fill: "#050A18" }, svg);
  var cards = el("g", { class: "sn-card" }, svg);
  [-90, -45, 0, 45, 90].forEach(function (off) {
    var az = (facing + off + 360) % 360, px = W / 2 + off / HALF * (W / 2);
    var c = el("text", { x: px, y: H - 22, "text-anchor": "middle" }, cards); c.textContent = compass(az);
  });

  // caption, written like an atlas plate
  var clock = pad(t.getHours()) + ":" + pad(t.getMinutes());
  var lead = "The sky over " + (place.label === "My location" ? "your location" : place.label) + (when.now ? " right now, " + clock : " tonight at " + clock) +
    ", looking " + WORDS[compass(facing)] + ".";
  var order = ["Venus", "Jupiter", "Mars", "Saturn", "Moon", "Mercury"], pick = null;
  order.some(function (n) { return visible.some(function (v) { if (v.name === n && v.alt > 8) { pick = v; return true; } }); });
  var more = pick ? " " + (pick.name === "Moon" ? "The Moon" : pick.name) + " is " + Math.round(pick.alt) + "° up in the " + WORDS[compass(pick.az)] + "." : "";
  cap.firstChild.textContent = lead + more + " ";
  svg.setAttribute("aria-label", lead + more);
})();
