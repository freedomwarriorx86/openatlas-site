// Orbit Lab: a gravity sandbox. Units are chosen so that a planet 1 AU from a
// 1-solar-mass star takes exactly 1 "year", which makes Kepler's third law
// (T^2 / a^3 = 1) visible straight from the numbers.
(function () {
  "use strict";
  var AU = 150;                 // world units per AU
  var YEAR = 6;                 // seconds of simulation per year at speed 1
  var SUN_MU = 4 * Math.PI * Math.PI * AU * AU * AU / (YEAR * YEAR); // G * M_sun
  var SUN_MASS = 1000;          // masses are in thousandths of a Sun
  var G = SUN_MU / SUN_MASS;
  var SOFT = 4;                 // softening length, keeps close passes finite
  var DT = 1 / 240;             // fixed physics step (s)
  var COLORS = ["#5EEAD4", "#FFB86B", "#B39DFF", "#FF8A65", "#8FE3E0", "#F5E27A", "#7FA6FF", "#FF9EC7"];

  var canvas = document.getElementById("sky"), ctx = canvas.getContext("2d");
  var tableBody = document.querySelector("#kepler tbody"), empty = document.getElementById("kepler-empty");
  var speedIn = document.getElementById("speed"), pauseBtn = document.getElementById("pause");
  var mutualIn = document.getElementById("mutual"), countOut = document.getElementById("count");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var bodies = [], nextColor = 0, nextName = 1, paused = false, view = { w: 0, h: 0, scale: 1 };
  var drag = null, preview = [], flashes = [];

  function Body(o) {
    this.x = o.x; this.y = o.y; this.vx = o.vx || 0; this.vy = o.vy || 0;
    this.m = o.m; this.star = !!o.star; this.color = o.color; this.name = o.name;
    this.r = o.star ? 7 + Math.cbrt(o.m / SUN_MASS) * 9 : 4.5;
    this.trail = []; this.ax = 0; this.ay = 0;
  }
  function addPlanet(x, y, vx, vy) {
    var b = new Body({ x: x, y: y, vx: vx, vy: vy, m: 1, color: COLORS[nextColor++ % COLORS.length], name: "Planet " + nextName++ });
    bodies.push(b); return b;
  }
  function addStar(x, y, vx, vy, m) {
    var b = new Body({ x: x, y: y, vx: vx, vy: vy, m: m, star: true, color: "#FFF3D6", name: "Star" });
    bodies.push(b); return b;
  }

  // ---- physics: velocity Verlet over all pairs that matter ----
  function accel(list, mutual) {
    for (var i = 0; i < list.length; i++) { list[i].ax = 0; list[i].ay = 0; }
    for (i = 0; i < list.length; i++) {
      var a = list[i];
      for (var j = i + 1; j < list.length; j++) {
        var b = list[j];
        if (!mutual && !a.star && !b.star) continue;
        var dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + SOFT * SOFT, inv = 1 / (d2 * Math.sqrt(d2));
        a.ax += G * b.m * dx * inv; a.ay += G * b.m * dy * inv;
        b.ax -= G * a.m * dx * inv; b.ay -= G * a.m * dy * inv;
      }
    }
  }
  function step(list, dt, mutual) {
    var i, b;
    for (i = 0; i < list.length; i++) { b = list[i]; b.vx += b.ax * dt / 2; b.vy += b.ay * dt / 2; b.x += b.vx * dt; b.y += b.vy * dt; }
    accel(list, mutual);
    for (i = 0; i < list.length; i++) { b = list[i]; b.vx += b.ax * dt / 2; b.vy += b.ay * dt / 2; }
  }
  function collide() {
    for (var i = bodies.length - 1; i >= 0; i--) {
      var p = bodies[i];
      if (p.star) continue;
      for (var j = 0; j < bodies.length; j++) {
        var s = bodies[j];
        if (!s.star) continue;
        if (Math.hypot(p.x - s.x, p.y - s.y) < s.r) {
          flashes.push({ x: p.x, y: p.y, t: 0, color: p.color });
          bodies.splice(i, 1); break;
        }
      }
    }
    // Planets far outside the view have escaped for good.
    var limit = 6 * Math.max(view.w, view.h) / view.scale;
    bodies = bodies.filter(function (b) { return b.star || Math.hypot(b.x, b.y) < limit; });
  }

  // ---- orbit description relative to the heaviest star ----
  // What planets orbit: all the stars together, as one mass at their centre of mass.
  function primary() {
    var m = 0, x = 0, y = 0, vx = 0, vy = 0;
    bodies.forEach(function (b) { if (b.star) { m += b.m; x += b.m * b.x; y += b.m * b.y; vx += b.m * b.vx; vy += b.m * b.vy; } });
    return m ? { m: m, x: x / m, y: y / m, vx: vx / m, vy: vy / m } : null;
  }
  function elements(b, s) {
    var mu = G * (s.m + b.m), rx = b.x - s.x, ry = b.y - s.y, vx = b.vx - s.vx, vy = b.vy - s.vy;
    var r = Math.hypot(rx, ry), v2 = vx * vx + vy * vy, energy = v2 / 2 - mu / r;
    var h = rx * vy - ry * vx;
    var ex = (vy * h) / mu - rx / r, ey = (-vx * h) / mu - ry / r, e = Math.hypot(ex, ey);
    if (energy >= 0) return { bound: false, e: e };
    var a = -mu / (2 * energy), T = 2 * Math.PI * Math.sqrt(a * a * a / mu);
    return { bound: true, a: a, e: e, T: T, ex: ex, ey: ey };
  }
  function circularVelocity(x, y) {
    var s = primary(); if (!s) return [0, 0];
    var rx = x - s.x, ry = y - s.y, r = Math.hypot(rx, ry), v = Math.sqrt(G * s.m / r);
    // counter-clockwise on screen (y down => use (ry, -rx))
    return [s.vx + v * ry / r, s.vy - v * rx / r];
  }

  // ---- presets ----
  var PRESETS = {
    solar: function () {
      addStar(0, 0, 0, 0, SUN_MASS);
      [0.39, 0.72, 1, 1.52].forEach(function (au, i) {
        var a = (i * 1.7) % (2 * Math.PI), x = Math.cos(a) * au * AU, y = Math.sin(a) * au * AU, v = circularVelocity(x, y);
        addPlanet(x, y, v[0], v[1]);
      });
    },
    comet: function () {
      addStar(0, 0, 0, 0, SUN_MASS);
      var v = circularVelocity(AU, 0); addPlanet(AU, 0, v[0], v[1]);
      // A comet thrown slowly from far out falls into a long, thin ellipse.
      var c = addPlanet(-2.6 * AU, 0, 0, 0.32 * Math.sqrt(SUN_MU / (2.6 * AU)));
      c.name = "Comet"; c.color = "#EAF0FB";
    },
    binary: function () {
      var d = 0.3 * AU, m = SUN_MASS / 2, v = Math.sqrt(G * m / (4 * d));
      addStar(-d, 0, 0, v, m); addStar(d, 0, 0, -v, m);
      [1.6, 2.2].forEach(function (au) {
        var vv = Math.sqrt(G * SUN_MASS / (au * AU));
        addPlanet(au * AU, 0, 0, -vv);
      });
    },
    figure8: function () {
      // Chenciner & Montgomery's figure-eight: three equal stars chasing each other.
      mutualIn.checked = true;
      var L = 1.3 * AU, m = SUN_MASS / 2, vs = Math.sqrt(G * m / L);
      var p = [[0.97000436, -0.24308753], [-0.97000436, 0.24308753], [0, 0]];
      var v3 = [-0.93240737, -0.86473146], v = [[-v3[0] / 2, -v3[1] / 2], [-v3[0] / 2, -v3[1] / 2], v3];
      var cols = ["#FFF3D6", "#5EEAD4", "#FFB86B"];
      for (var i = 0; i < 3; i++) {
        var s = addStar(p[i][0] * L, -p[i][1] * L, v[i][0] * vs, -v[i][1] * vs, m);
        s.color = cols[i]; s.name = "Star " + (i + 1);
      }
    }
  };
  function load(name) {
    bodies = []; nextColor = 0; nextName = 1; flashes = []; mutualIn.checked = false;
    PRESETS[name](); accel(bodies, mutualIn.checked);
    document.querySelectorAll("[data-preset]").forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.preset === name); });
  }
  document.querySelectorAll("[data-preset]").forEach(function (b) {
    b.addEventListener("click", function () { load(b.dataset.preset); });
  });
  document.getElementById("clear").addEventListener("click", function () {
    bodies = bodies.filter(function (b) { return b.star; }); nextName = 1; nextColor = 0;
  });
  pauseBtn.addEventListener("click", function () {
    paused = !paused; pauseBtn.textContent = paused ? "Play" : "Pause"; pauseBtn.setAttribute("aria-pressed", paused);
  });
  mutualIn.addEventListener("change", function () { accel(bodies, mutualIn.checked); });

  // ---- view ----
  function resize() {
    var r = canvas.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
    view.w = r.width; view.h = r.height; view.dpr = dpr;
    view.scale = Math.min(r.width, r.height) / (4.6 * AU) * 1; // about +-2.3 AU visible
  }
  window.addEventListener("resize", resize);
  function toScreen(x, y) { return [view.w / 2 + x * view.scale, view.h / 2 + y * view.scale]; }
  function toWorld(px, py) { return [(px - view.w / 2) / view.scale, (py - view.h / 2) / view.scale]; }

  // ---- input: click = circular orbit, drag = throw ----
  function pointer(ev) { var r = canvas.getBoundingClientRect(); return [ev.clientX - r.left, ev.clientY - r.top]; }
  canvas.addEventListener("pointerdown", function (ev) {
    var p = pointer(ev); canvas.setPointerCapture(ev.pointerId);
    drag = { sx: p[0], sy: p[1], x: p[0], y: p[1] };
  });
  canvas.addEventListener("pointermove", function (ev) {
    if (!drag) return; var p = pointer(ev); drag.x = p[0]; drag.y = p[1]; computePreview();
  });
  canvas.addEventListener("pointerup", function () {
    if (!drag) return;
    var w = toWorld(drag.sx, drag.sy), v = launchVelocity();
    addPlanet(w[0], w[1], v[0], v[1]);
    drag = null; preview = [];
  });
  canvas.addEventListener("pointercancel", function () { drag = null; preview = []; });
  function launchVelocity() {
    var w = toWorld(drag.sx, drag.sy), dx = drag.x - drag.sx, dy = drag.y - drag.sy;
    if (Math.hypot(dx, dy) < 6) return circularVelocity(w[0], w[1]);
    // The arrow is the velocity: about 80 world units of drag is orbital speed at 1 AU.
    return [dx / view.scale * 2, dy / view.scale * 2];
  }
  function computePreview() {
    var w = toWorld(drag.sx, drag.sy), v = launchVelocity();
    var ghost = bodies.map(function (b) { var c = new Body(b); c.vx = b.vx; c.vy = b.vy; c.m = b.m; c.star = b.star; return c; });
    var g = new Body({ x: w[0], y: w[1], vx: v[0], vy: v[1], m: 1 }); ghost.push(g);
    accel(ghost, mutualIn.checked); preview = [];
    for (var i = 0; i < 1800; i++) {
      step(ghost, DT * 2, mutualIn.checked);
      if (i % 3 === 0) preview.push([g.x, g.y]);
      if (ghost.some(function (s) { return s.star && Math.hypot(g.x - s.x, g.y - s.y) < s.r; })) break;
    }
  }

  // ---- drawing ----
  var stars = [];
  for (var i = 0; i < 220; i++) stars.push([Math.random(), Math.random(), Math.random() * 0.9 + 0.2, Math.random()]);

  function draw() {
    var c = ctx; c.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    c.fillStyle = "#070D22"; c.fillRect(0, 0, view.w, view.h);
    stars.forEach(function (s) { c.globalAlpha = 0.15 + s[3] * 0.5; c.fillStyle = "#EAF0FB"; c.fillRect(s[0] * view.w, s[1] * view.h, s[2], s[2]); });
    c.globalAlpha = 1;

    // 1 AU guide ring around the primary
    var pr = primary();
    if (pr) {
      var o = toScreen(pr.x, pr.y);
      c.strokeStyle = "rgba(94,234,212,.10)"; c.lineWidth = 1; c.setLineDash([2, 6]);
      [1, 2].forEach(function (au) { c.beginPath(); c.arc(o[0], o[1], au * AU * view.scale, 0, 7); c.stroke(); });
      c.setLineDash([]);
      c.fillStyle = "rgba(147,162,196,.55)"; c.font = "12px 'Atkinson Hyperlegible Next', system-ui";
      c.fillText("1 AU", o[0] + AU * view.scale * 0.707 + 4, o[1] - AU * view.scale * 0.707 - 4);
    }

    // trails
    bodies.forEach(function (b) {
      if (b.trail.length < 2) return;
      c.strokeStyle = b.color; c.lineWidth = b.star ? 1.2 : 1.6;
      for (var i = 1; i < b.trail.length; i++) {
        var p0 = toScreen(b.trail[i - 1][0], b.trail[i - 1][1]), p1 = toScreen(b.trail[i][0], b.trail[i][1]);
        c.globalAlpha = (i / b.trail.length) * 0.55;
        c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(p1[0], p1[1]); c.stroke();
      }
    });
    c.globalAlpha = 1;

    // preview path
    if (drag && preview.length) {
      c.strokeStyle = "#FFB86B"; c.lineWidth = 1.5; c.setLineDash([4, 6]); c.beginPath();
      preview.forEach(function (p, i) { var s = toScreen(p[0], p[1]); if (i) c.lineTo(s[0], s[1]); else c.moveTo(s[0], s[1]); });
      c.stroke(); c.setLineDash([]);
    }
    if (drag) {
      c.strokeStyle = "rgba(255,184,107,.9)"; c.lineWidth = 2; c.beginPath(); c.moveTo(drag.sx, drag.sy); c.lineTo(drag.x, drag.y); c.stroke();
      c.fillStyle = "#FFB86B"; c.beginPath(); c.arc(drag.sx, drag.sy, 5, 0, 7); c.fill();
    }

    // bodies
    bodies.forEach(function (b) {
      var s = toScreen(b.x, b.y), r = b.star ? b.r * Math.max(0.7, view.scale * 1.4) : b.r;
      if (b.star) {
        var g = c.createRadialGradient(s[0], s[1], 0, s[0], s[1], r * 4);
        g.addColorStop(0, "rgba(255,214,150,.45)"); g.addColorStop(1, "rgba(255,184,107,0)");
        c.fillStyle = g; c.beginPath(); c.arc(s[0], s[1], r * 4, 0, 7); c.fill();
      }
      c.fillStyle = b.color; c.beginPath(); c.arc(s[0], s[1], r, 0, 7); c.fill();
    });

    flashes.forEach(function (f) {
      var s = toScreen(f.x, f.y); c.strokeStyle = f.color; c.globalAlpha = 1 - f.t; c.lineWidth = 2;
      c.beginPath(); c.arc(s[0], s[1], 6 + f.t * 30, 0, 7); c.stroke();
    });
    c.globalAlpha = 1;
  }

  // ---- Kepler table ----
  var lastTable = 0;
  function table(now) {
    if (now - lastTable < 250) return; lastTable = now;
    var s = primary(), rows = [];
    bodies.forEach(function (b) {
      if (b.star || !s) return;
      var el = elements(b, s);
      rows.push([b, el]);
    });
    countOut.textContent = rows.length === 1 ? "1 planet" : rows.length + " planets";
    empty.hidden = rows.length > 0;
    tableBody.textContent = "";
    rows.forEach(function (row) {
      var b = row[0], el = row[1], tr = document.createElement("tr");
      function td(t, cls) { var d = document.createElement("td"); d.textContent = t; if (cls) d.className = cls; tr.appendChild(d); }
      var name = document.createElement("td"), dot = document.createElement("span");
      dot.className = "ol-dot"; dot.style.background = b.color; name.append(dot, b.name); tr.appendChild(name);
      if (!el.bound) { td("—"); td("—"); td("—"); td("escaping", "ol-shape esc"); }
      else {
        var a = el.a / AU, T = el.T / YEAR;
        td(a.toFixed(2)); td(T.toFixed(2)); td((T * T / (a * a * a)).toFixed(3), "ol-k");
        td(el.e < 0.05 ? "circle" : el.e < 0.5 ? "oval" : "long oval", "ol-shape");
      }
      tableBody.appendChild(tr);
    });
  }

  // ---- loop ----
  var last = performance.now(), acc = 0, trailTick = 0;
  function frame(now) {
    var dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!paused) {
      acc += dt * +speedIn.value;
      var mutual = mutualIn.checked;
      while (acc >= DT) { step(bodies, DT, mutual); acc -= DT; trailTick++;
        if (trailTick % 4 === 0) bodies.forEach(function (b) { b.trail.push([b.x, b.y]); if (b.trail.length > (b.star ? 160 : 260)) b.trail.shift(); });
      }
      collide();
      flashes.forEach(function (f) { f.t += dt * 1.6; }); flashes = flashes.filter(function (f) { return f.t < 1; });
    }
    draw(); table(now);
    requestAnimationFrame(frame);
  }

  // ?scene=binary&t=8 opens a scene already 8 seconds in (handy for links and screenshots).
  function fastForward(seconds) {
    var n = Math.round(seconds / DT), mutual = mutualIn.checked;
    for (var i = 0; i < n; i++) { step(bodies, DT, mutual);
      if (i % 4 === 0) bodies.forEach(function (b) { b.trail.push([b.x, b.y]); if (b.trail.length > (b.star ? 160 : 260)) b.trail.shift(); });
      if (i % 60 === 0) collide(); }
    lastTable = -1e9;
  }
  resize();
  var q = new URLSearchParams(location.search);
  load(PRESETS[q.get("scene")] ? q.get("scene") : "solar");
  if (+q.get("t") > 0) fastForward(Math.min(120, +q.get("t")));
  if (reduce) { paused = true; pauseBtn.textContent = "Play"; pauseBtn.setAttribute("aria-pressed", "true"); }
  requestAnimationFrame(frame);
})();
