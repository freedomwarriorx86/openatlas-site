// Home page intro: the real sky over a city tonight, behind the headline.
// Looks south (north for places south of the equator), with every star from the Yale Bright
// Star Catalogue (stars.js), the Milky Way from galactic coordinates, and the Moon and planets
// from lab/tonight/sky.js. Istanbul gets its own skyline; other places get hills.
(function () {
  "use strict";
  var S = window.OASky, DATA = window.OA_STARS;
  var canvas = document.getElementById("sky-now"), cap = document.getElementById("sky-now-cap");
  if (!S || !DATA || !canvas || !canvas.getContext) return;
  var D2R = Math.PI / 180;

  var NAMED = [ // for labels and figures: name, RA, Dec
    ["Sirius", 101.29, -16.72], ["Canopus", 95.99, -52.70], ["Arcturus", 213.92, 19.18], ["Vega", 279.23, 38.78],
    ["Capella", 79.17, 45.99], ["Rigel", 78.63, -8.20], ["Procyon", 114.83, 5.22], ["Betelgeuse", 88.79, 7.41],
    ["Altair", 297.70, 8.87], ["Aldebaran", 68.98, 16.51], ["Antares", 247.35, -26.43], ["Spica", 201.30, -11.16],
    ["Pollux", 116.33, 28.03], ["Fomalhaut", 344.41, -29.62], ["Deneb", 310.36, 45.28], ["Regulus", 152.09, 11.97],
    ["Castor", 113.65, 31.89], ["Bellatrix", 81.28, 6.35], ["Alnilam", 84.05, -1.20], ["Alnitak", 85.19, -1.94],
    ["Mintaka", 83.00, -0.30], ["Saiph", 86.94, -9.67], ["Dubhe", 165.93, 61.75], ["Merak", 165.46, 56.38],
    ["Phecda", 178.46, 53.69], ["Megrez", 183.86, 57.03], ["Alioth", 193.51, 55.96], ["Mizar", 200.98, 54.93],
    ["Alkaid", 206.89, 49.31], ["Caph", 2.29, 59.15], ["Schedar", 10.13, 56.54], ["Navi", 14.18, 60.72],
    ["Ruchbah", 21.45, 60.24], ["Segin", 28.60, 63.67], ["Markab", 346.19, 15.21], ["Scheat", 345.94, 28.08],
    ["Alpheratz", 2.10, 29.09], ["Algenib", 3.31, 15.18], ["Mirach", 17.43, 35.62], ["Almach", 30.97, 42.33],
    ["Polaris", 37.95, 89.26], ["Achernar", 24.43, -57.24], ["Alcyone", 56.87, 24.11]
  ];
  var LABEL = { Sirius: 1, Betelgeuse: 1, Rigel: 1, Aldebaran: 1, Capella: 1, Vega: 1, Arcturus: 1, Altair: 1, Deneb: 1,
    Procyon: 1, Regulus: 1, Spica: 1, Antares: 1, Fomalhaut: 1, Pollux: 1, Canopus: 1, Achernar: 1, Alcyone: "Pleiades" };
  var FIGURES = [["Betelgeuse", "Bellatrix"], ["Betelgeuse", "Alnitak"], ["Bellatrix", "Mintaka"], ["Mintaka", "Alnilam"],
    ["Alnilam", "Alnitak"], ["Alnitak", "Saiph"], ["Mintaka", "Rigel"], ["Dubhe", "Merak"], ["Merak", "Phecda"],
    ["Phecda", "Megrez"], ["Megrez", "Dubhe"], ["Megrez", "Alioth"], ["Alioth", "Mizar"], ["Mizar", "Alkaid"],
    ["Caph", "Schedar"], ["Schedar", "Navi"], ["Navi", "Ruchbah"], ["Ruchbah", "Segin"], ["Markab", "Scheat"],
    ["Scheat", "Alpheratz"], ["Alpheratz", "Algenib"], ["Algenib", "Markab"], ["Alpheratz", "Mirach"],
    ["Mirach", "Almach"], ["Castor", "Pollux"]];
  var PLANET = { Mercury: "201,209,227", Venus: "255,243,196", Mars: "255,138,101", Jupiter: "255,217,168", Saturn: "232,210,138" };
  var WORDS = { N: "north", NE: "northeast", E: "east", SE: "southeast", S: "south", SW: "southwest", W: "west", NW: "northwest" };

  var place = { label: "Istanbul", lat: 41.01, lon: 28.98 };
  try {
    var saved = JSON.parse(localStorage.getItem("oa-tonight-place") || "null");
    if (saved && isFinite(saved.lat) && isFinite(saved.lon)) place = saved;
  } catch (e) {}
  var facing = place.lat >= 0 ? 180 : 0;
  function compass(az) { return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(az / 45) % 8]; }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  // When: now if it's dark, otherwise an hour into tonight's full darkness.
  var t = new Date(), isNow = true;
  if (S.altAz("Sun", t, place.lat, place.lon).alt > -10) {
    for (var i = 1; i < 144; i++) {
      var c = new Date(Date.now() + i * 600000);
      if (S.altAz("Sun", c, place.lat, place.lon).alt < -12) { t = new Date(c.getTime() + 3600000); isNow = false; break; }
    }
  }

  // Everything in alt/az once; drawing only maps it to pixels.
  var stars = [];
  for (var s = 0; s < DATA.length; s += 4) {
    var h = S.horizontal({ ra: DATA[s], dec: DATA[s + 1] }, t, place.lat, place.lon);
    if (h.alt > -2) stars.push([h.alt, h.az, DATA[s + 2], tint(DATA[s + 3] * 100)]);
  }
  function tint(k) {
    return k >= 10000 ? "207,224,255" : k >= 7500 ? "226,234,255" : k >= 6000 ? "246,244,236" : k >= 5000 ? "255,236,206" : k >= 4000 ? "255,214,170" : "255,190,150";
  }
  var named = {};
  NAMED.forEach(function (n) { named[n[0]] = S.horizontal({ ra: n[1], dec: n[2] }, t, place.lat, place.lon); });
  var milky = [], aG = 192.85948 * D2R, dG = 27.12825 * D2R, lN = 122.93192 * D2R;
  for (var l = 0; l < 360; l += 2) {
    for (var b = -14; b <= 14; b += 3.5) {
      var L = l * D2R, B = b * D2R;
      var sd = Math.sin(B) * Math.sin(dG) + Math.cos(B) * Math.cos(dG) * Math.cos(lN - L);
      var ra = aG + Math.atan2(Math.cos(B) * Math.sin(lN - L), Math.sin(B) * Math.cos(dG) - Math.cos(B) * Math.sin(dG) * Math.cos(lN - L));
      var lc = ((l + 180) % 360) - 180, core = Math.exp(-Math.pow(lc / 40, 2));
      var w = Math.exp(-(b * b) / (40 + 50 * core)) * (0.55 + 0.45 * core);
      if (lc > -5 && lc < 85 && b > -1 && b < 5) w *= 0.35;
      var hz = S.horizontal({ ra: ra / D2R, dec: Math.asin(sd) / D2R }, t, place.lat, place.lon);
      if (hz.alt > -5) milky.push([hz.alt, hz.az, w, core]);
    }
  }
  var bodies = [];
  ["Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn"].forEach(function (n) {
    var hb = S.altAz(n, t, place.lat, place.lon); if (hb.alt > 0) bodies.push({ name: n, alt: hb.alt, az: hb.az });
  });
  var phase = S.moonPhase(t);

  // a fixed pseudo-random sequence so the skyline is the same on every visit
  function rng(seed) { return function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }

  function skylineIstanbul(ctx, W, base, u) {
    var r = rng(41), x;
    ctx.beginPath(); ctx.moveTo(0, base + 40);
    // rooftops of the old city, rising gently toward the hills of the peninsula
    for (x = 0; x <= W; x += 0) {
      var w = (10 + r() * 22) * u, hgt = (4 + r() * 10 + 10 * Math.sin(x / W * Math.PI * 1.2)) * u;
      ctx.lineTo(x, base - hgt); ctx.lineTo(x + w, base - hgt); x += w;
    }
    ctx.lineTo(W, base + 40); ctx.closePath(); ctx.fill();
    function minaret(mx, top) {
      ctx.fillRect(mx - 2.2 * u, top, 4.4 * u, base - top);
      ctx.beginPath(); ctx.moveTo(mx - 3 * u, top); ctx.lineTo(mx, top - 16 * u); ctx.lineTo(mx + 3 * u, top); ctx.fill();
      ctx.fillRect(mx - 3.6 * u, top + (base - top) * 0.32, 7.2 * u, 2.2 * u); // balcony
    }
    function dome(cx, rad, y) { ctx.beginPath(); ctx.ellipse(cx, y, rad, rad * 0.9, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(cx - rad, y, 2 * rad, base - y); }
    function mosque(cx, rad, mins, spread) {
      var y = base - 22 * u;
      ctx.fillRect(cx - rad * 2.1, y, rad * 4.2, base - y);
      dome(cx - rad * 1.35, rad * 0.5, y); dome(cx + rad * 1.35, rad * 0.5, y);
      dome(cx, rad, y - rad * 0.35);
      ctx.fillRect(cx - 1 * u, y - rad * 1.25 - 7 * u, 2 * u, 7 * u); // finial
      for (var m = 0; m < mins; m++) {
        var f = mins === 1 ? 0 : m / (mins - 1) - 0.5, mx = cx + f * spread * rad * 2;
        minaret(mx, base - (Math.abs(f) > 0.4 ? 62 : 74) * u);
      }
    }
    mosque(W * 0.2, 26 * u, 4, 2.6);   // Süleymaniye
    mosque(W * 0.6, 30 * u, 4, 2.3);   // Hagia Sophia
    mosque(W * 0.74, 24 * u, 6, 3.4);  // Sultan Ahmed
    mosque(W * 0.43, 15 * u, 2, 2.4);
  }
  function skylineHills(ctx, W, base) {
    ctx.beginPath(); ctx.moveTo(0, base + 40);
    for (var x = 0; x <= W; x += 8) {
      ctx.lineTo(x, base + 6 - 9 * Math.sin(x / 97 + 1.3) - 5 * Math.sin(x / 41 + 0.4) - 3 * Math.sin(x / 17) - 14 * Math.exp(-Math.pow((x - W * 0.7) / 90, 2)));
    }
    ctx.lineTo(W, base + 40); ctx.closePath(); ctx.fill();
  }

  function draw() {
    var W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var ctx = canvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var ground = Math.max(110, H * 0.15), horizon = H - ground, k = horizon / 84; // px per degree
    var u = Math.min(1.25, Math.max(0.7, W / 1440));
    // keep labels and figure lines off the headline, lead and buttons
    var keep = [];
    var host = canvas.getBoundingClientRect();
    document.querySelectorAll(".intro-text > *, .sky-cap").forEach(function (el) {
      var r = el.getBoundingClientRect();
      keep.push([r.left - host.left - 14, r.top - host.top - 10, r.right - host.left + 14, r.bottom - host.top + 10]);
    });
    function clear(x, y) { return !keep.some(function (b) { return x > b[0] && x < b[2] && y > b[1] && y < b[3]; }); }
    function clearSeg(p1, p2) { for (var f = 0; f <= 1; f += 0.1) if (!clear(p1[0] + (p2[0] - p1[0]) * f, p1[1] + (p2[1] - p1[1]) * f)) return false; return true; }
    function xy(alt, az) {
      var d = ((az - facing + 540) % 360) - 180, x = W / 2 + d * k;
      return x < -40 || x > W + 40 ? null : [x, horizon - alt * k];
    }

    // sky: the page colour overhead, lighter toward the horizon
    var g = ctx.createLinearGradient(0, 0, 0, horizon);
    g.addColorStop(0, "#0B1430"); g.addColorStop(0.65, "#0E1A3E"); g.addColorStop(1, "#1B2A5A");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, horizon + 2);
    if (place.label === "Istanbul") { // the glow of a city of sixteen million
      var cg = ctx.createLinearGradient(0, horizon - 150 * u, 0, horizon);
      cg.addColorStop(0, "rgba(255,170,110,0)"); cg.addColorStop(1, "rgba(255,170,110,.16)");
      ctx.fillStyle = cg; ctx.fillRect(0, horizon - 150 * u, W, 150 * u);
    }

    ctx.globalCompositeOperation = "lighter";
    var blob = k * 6;
    milky.forEach(function (m) {
      var p = xy(m[0], m[1]); if (!p) return;
      var mg = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], blob);
      var col = m[3] > 0.25 ? "196,176,214" : "128,150,225";
      var fade = Math.min(1, Math.max(0, m[0] / 25)); // extinction: the band fades toward the horizon
      mg.addColorStop(0, "rgba(" + col + "," + (0.05 * m[2] * fade).toFixed(3) + ")"); mg.addColorStop(1, "rgba(" + col + ",0)");
      ctx.fillStyle = mg; ctx.fillRect(p[0] - blob, p[1] - blob, 2 * blob, 2 * blob);
    });
    ctx.globalCompositeOperation = "source-over";

    // altitude guides
    ctx.strokeStyle = "rgba(147,162,196,.08)"; ctx.setLineDash([2, 6]);
    [30, 60].forEach(function (a) { var y = horizon - a * k; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); });
    ctx.setLineDash([]);

    ctx.strokeStyle = "rgba(147,162,196,.32)"; ctx.lineWidth = 1;
    FIGURES.forEach(function (f) {
      var a = named[f[0]], b2 = named[f[1]]; if (!a || !b2 || a.alt < 0 || b2.alt < 0) return;
      var p1 = xy(a.alt, a.az), p2 = xy(b2.alt, b2.az); if (!p1 || !p2 || Math.abs(p1[0] - p2[0]) > W / 2 || !clearSeg(p1, p2)) return;
      ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
    });

    stars.forEach(function (st) {
      if (st[0] < 0) return;
      var p = xy(st[0], st[1]); if (!p) return;
      var ext = Math.min(1, 0.35 + st[0] / 20);
      var r = Math.max(0.55, 2.6 - 0.36 * st[2]), al = Math.max(0.25, Math.min(0.95, 1.05 - 0.12 * st[2])) * ext;
      if (st[2] < 1.6) {
        var hr = 10 - 3 * st[2], hg = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], hr);
        hg.addColorStop(0, "rgba(" + st[3] + "," + (0.25 * ext).toFixed(2) + ")"); hg.addColorStop(1, "rgba(" + st[3] + ",0)");
        ctx.fillStyle = hg; ctx.fillRect(p[0] - hr, p[1] - hr, 2 * hr, 2 * hr);
      }
      ctx.fillStyle = "rgba(" + st[3] + "," + al.toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 6.2832); ctx.fill();
    });

    ctx.font = "italic 13px 'Atkinson Hyperlegible Next', system-ui"; ctx.fillStyle = "rgba(147,162,196,.85)";
    Object.keys(LABEL).forEach(function (n) {
      var a = named[n]; if (!a || a.alt < 9) return; var p = xy(a.alt, a.az); if (!p || !clear(p[0], p[1]) || !clear(p[0] + 70, p[1])) return;
      ctx.fillText(LABEL[n] === 1 ? n : LABEL[n], p[0] + 7, p[1] + 4);
    });

    bodies.forEach(function (bd) {
      var p = xy(bd.alt, bd.az); if (!p) return;
      if (bd.name === "Moon") {
        ctx.fillStyle = "#22305A"; ctx.beginPath(); ctx.arc(p[0], p[1], 9, 0, 6.2832); ctx.fill();
        var kk = 1 - 2 * phase.fraction, side = phase.waxing ? 1 : -1;
        ctx.fillStyle = "#EAF0FB"; ctx.beginPath();
        ctx.ellipse(p[0], p[1], 9, 9, 0, -Math.PI / 2, Math.PI / 2, side < 0);
        ctx.ellipse(p[0], p[1], Math.abs(kk) * 9, 9, 0, Math.PI / 2, -Math.PI / 2, (kk > 0) === (side > 0) ? side > 0 : side < 0);
        ctx.fill();
      } else {
        var c = PLANET[bd.name];
        var pg = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 14);
        pg.addColorStop(0, "rgba(" + c + ",.35)"); pg.addColorStop(1, "rgba(" + c + ",0)");
        ctx.fillStyle = pg; ctx.fillRect(p[0] - 14, p[1] - 14, 28, 28);
        ctx.fillStyle = "rgb(" + c + ")"; ctx.beginPath(); ctx.arc(p[0], p[1], bd.name === "Venus" || bd.name === "Jupiter" ? 4.4 : 3.6, 0, 6.2832); ctx.fill();
      }
      ctx.font = "italic 700 16px 'Atkinson Hyperlegible Next', system-ui"; ctx.fillStyle = "#EAF0FB";
      var tw = ctx.measureText(bd.name).width, right = p[0] + 13, left = p[0] - 13 - tw;
      if (right + tw < W - 6 && clear(right, p[1]) && clear(right + tw, p[1])) ctx.fillText(bd.name, right, p[1] + 5);
      else if (left > 6 && clear(left, p[1]) && clear(left + tw, p[1])) ctx.fillText(bd.name, left, p[1] + 5);
    });

    // the ground: a silhouette, then darkness that fades into the next section
    var gg = ctx.createLinearGradient(0, horizon, 0, H);
    gg.addColorStop(0, "#070C1F"); gg.addColorStop(0.6, "#08102A"); gg.addColorStop(1, "#0B1430");
    ctx.fillStyle = gg;
    if (place.label === "Istanbul") skylineIstanbul(ctx, W, horizon, u); else skylineHills(ctx, W, horizon);
    ctx.fillRect(0, horizon + 30, W, H - horizon);
    ctx.font = "600 12px Unbounded, system-ui"; ctx.fillStyle = "rgba(147,162,196,.55)"; ctx.textAlign = "center";
    [-90, -45, 0, 45, 90].forEach(function (off) {
      var x = W / 2 + off * k; if (x < 20 || x > W - 20) return;
      ctx.fillText(compass((facing + off + 360) % 360), x, horizon + 34);
    });
    ctx.textAlign = "left";
  }

  // caption, written like an atlas plate
  var clock = pad(t.getHours()) + ":" + pad(t.getMinutes());
  var lead = "The sky over " + (place.label === "My location" ? "your location" : place.label) + (isNow ? " right now, " + clock : " tonight at " + clock) +
    ", looking " + WORDS[compass(facing)] + ".";
  var pick = null;
  ["Venus", "Jupiter", "Mars", "Saturn", "Moon", "Mercury"].some(function (n) { return bodies.some(function (v) { if (v.name === n && v.alt > 8) { pick = v; return true; } }); });
  var more = pick ? " " + (pick.name === "Moon" ? "The Moon" : pick.name) + " is " + Math.round(pick.alt) + "° up in the " + WORDS[compass(pick.az)] + "." : "";
  if (cap) cap.firstChild.textContent = lead + more + " ";
  canvas.setAttribute("aria-label", lead + more);

  var timer = null;
  window.addEventListener("resize", function () { clearTimeout(timer); timer = setTimeout(draw, 120); });
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
})();
