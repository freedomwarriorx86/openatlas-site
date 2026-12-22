// Every section of the page sits on a plate of a star atlas: a real region of sky drawn in a
// stereographic chart projection, with the Milky Way placed from galactic coordinates and
// stars from the Yale Bright Star Catalogue (stars.js, to magnitude 6.5). Each plate is labelled.
// Drawn once per layout; nothing moves.
(function () {
  "use strict";
  var DATA = window.OA_STARS;
  if (!DATA || !document.createElement("canvas").getContext) return;
  var D2R = Math.PI / 180;

  // Plates: name, centre RA/Dec (deg), field width (deg), figure as pairs of [ra, dec] points.
  // Figure points snap to the nearest catalogue star, so the lines always land on real stars.
  var PLATES = [
    { name: "Cygnus and the Milky Way", ra: 305, dec: 38, width: 70, fig: [
      [[310.4, 45.3], [305.6, 40.3]], [[305.6, 40.3], [292.7, 28.0]], [[296.2, 45.1], [305.6, 40.3]], [[305.6, 40.3], [311.6, 34.0]],
      [[279.2, 38.8], [281.2, 37.6]], [[284.7, 32.7], [283.6, 33.4]], [[297.7, 8.9], [296.6, 10.6]], [[297.7, 8.9], [298.8, 6.4]]] },
    { name: "Orion and the winter Milky Way", ra: 88, dec: 3, width: 75, fig: [
      [[88.8, 7.4], [81.3, 6.3]], [[88.8, 7.4], [85.2, -1.9]], [[81.3, 6.3], [83.0, -0.3]], [[83.0, -0.3], [84.1, -1.2]],
      [[84.1, -1.2], [85.2, -1.9]], [[85.2, -1.9], [86.9, -9.7]], [[83.0, -0.3], [78.6, -8.2]], [[86.9, -9.7], [78.6, -8.2]],
      [[101.3, -16.7], [95.7, -18.0]], [[101.3, -16.7], [104.7, -29.0]], [[104.7, -29.0], [107.1, -26.4]]] },
    { name: "Sagittarius, toward the centre of the galaxy", ra: 268, dec: -28, width: 70, fig: [
      [[276.0, -34.4], [274.4, -29.8]], [[274.4, -29.8], [277.0, -25.4]], [[277.0, -25.4], [281.4, -27.0]], [[281.4, -27.0], [283.8, -26.3]],
      [[283.8, -26.3], [286.7, -27.7]], [[286.7, -27.7], [285.7, -29.9]], [[285.7, -29.9], [276.0, -34.4]], [[274.4, -29.8], [271.5, -30.4]],
      [[247.4, -26.4], [240.1, -22.6]], [[247.4, -26.4], [252.5, -34.3]], [[252.5, -34.3], [263.4, -37.1]]] },
    { name: "Cassiopeia and Perseus", ra: 30, dec: 55, width: 70, fig: [
      [[2.3, 59.1], [10.1, 56.5]], [[10.1, 56.5], [14.2, 60.7]], [[14.2, 60.7], [21.5, 60.2]], [[21.5, 60.2], [28.6, 63.7]],
      [[51.1, 49.9], [47.0, 41.0]], [[51.1, 49.9], [55.7, 47.8]], [[51.1, 49.9], [46.2, 53.5]]] },
    { name: "The Southern Cross and Carina", ra: 175, dec: -60, width: 75, fig: [
      [[186.6, -63.1], [187.8, -57.1]], [[191.9, -59.7], [183.8, -58.7]], [[220.0, -60.8], [211.0, -60.4]]] },
    { name: "Scorpius", ra: 250, dec: -32, width: 60, fig: [
      [[240.1, -22.6], [241.4, -19.8]], [[240.1, -22.6], [245.3, -25.6]], [[245.3, -25.6], [247.4, -26.4]], [[247.4, -26.4], [248.97, -28.2]],
      [[248.97, -28.2], [252.5, -34.3]], [[252.5, -34.3], [253.6, -38.0]], [[253.6, -38.0], [258.0, -43.2]], [[258.0, -43.2], [264.3, -43.0]],
      [[264.3, -43.0], [266.9, -40.1]], [[266.9, -40.1], [263.4, -37.1]]] }
  ];
  var PAGE_PLATES = { home: [0, 1, 2, 4], lab: [5, 2, 4, 0], linux: [1, 0, 3, 2, 5], planetview: [0, 2, 1, 3, 4], tonight: [3, 1], orbits: [2, 4], tracker: [3] };

  var stars = [];
  for (var i = 0; i < DATA.length; i += 4) stars.push([DATA[i] * D2R, DATA[i + 1] * D2R, DATA[i + 2], tint(DATA[i + 3] * 100)]);
  function tint(k) {
    if (k >= 10000) return "207,224,255";
    if (k >= 7500) return "226,234,255";
    if (k >= 6000) return "246,244,236";
    if (k >= 5000) return "255,236,206";
    if (k >= 4000) return "255,214,170";
    return "255,190,150";
  }
  function snap(ra, dec) { // nearest catalogue star brighter than magnitude 5
    var best = null, bd = 9;
    stars.forEach(function (s) {
      if (s[2] > 5) return;
      var d = Math.abs(s[0] / D2R - ra) * Math.cos(dec * D2R) + Math.abs(s[1] / D2R - dec);
      if (d < bd) { bd = d; best = s; }
    });
    return bd < 1.5 ? best : null;
  }

  // Milky Way samples along the galactic plane, with the Great Rift as a dark lane.
  var milky = [], aG = 192.85948 * D2R, dG = 27.12825 * D2R, lN = 122.93192 * D2R;
  for (var l = 0; l < 360; l += 1.5) {
    for (var b = -14; b <= 14; b += 2.5) {
      var L = l * D2R, B = b * D2R;
      var sd = Math.sin(B) * Math.sin(dG) + Math.cos(B) * Math.cos(dG) * Math.cos(lN - L);
      var ra = aG + Math.atan2(Math.cos(B) * Math.sin(lN - L), Math.sin(B) * Math.cos(dG) - Math.cos(B) * Math.sin(dG) * Math.cos(lN - L));
      var lc = ((l + 180) % 360) - 180, core = Math.exp(-Math.pow(lc / 40, 2));
      var w = Math.exp(-(b * b) / (40 + 50 * core)) * (0.55 + 0.45 * core);
      if (lc > -5 && lc < 85 && b > -1 && b < 5) w *= 0.35; // the Great Rift, from Cygnus to Sagittarius
      milky.push([ra, Math.asin(sd), w, core]);
    }
  }

  function draw(section, plate) {
    var canvas = section.querySelector(":scope > canvas.atlas-plate");
    if (!canvas) {
      canvas = document.createElement("canvas"); canvas.className = "atlas-plate"; canvas.setAttribute("aria-hidden", "true");
      section.prepend(canvas);
      var label = document.createElement("span"); label.className = "atlas-label"; label.setAttribute("aria-hidden", "true");
      label.textContent = plate.name + ", " + Math.round(plate.ra / 15) + "h " + (plate.dec >= 0 ? "+" : "−") + Math.abs(plate.dec) + "°";
      section.appendChild(label);
    }
    var W = section.clientWidth, H = section.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!W || !H) return;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    var ctx = canvas.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var a0 = plate.ra * D2R, d0 = plate.dec * D2R, sd0 = Math.sin(d0), cd0 = Math.cos(d0);
    var R = W / 2 / (2 * Math.tan(plate.width / 2 * D2R / 2)); // stereographic radius so the field width fits W
    function proj(a, d) {
      var cosc = sd0 * Math.sin(d) + cd0 * Math.cos(d) * Math.cos(a - a0);
      if (cosc < -0.2) return null;
      var k = 2 / (1 + cosc) * R;
      return [W / 2 - k * Math.cos(d) * Math.sin(a - a0), H / 2 - k * (cd0 * Math.sin(d) - sd0 * Math.cos(d) * Math.cos(a - a0))];
    }
    var pxPerDeg = W / plate.width;

    ctx.globalCompositeOperation = "lighter";
    var blob = pxPerDeg * 6;
    milky.forEach(function (m) {
      var p = proj(m[0], m[1]); if (!p || p[0] < -blob || p[0] > W + blob || p[1] < -blob || p[1] > H + blob) return;
      var g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], blob);
      var c = m[3] > 0.25 ? "196,176,214" : "128,150,225";
      g.addColorStop(0, "rgba(" + c + "," + (0.045 * m[2]).toFixed(3) + ")"); g.addColorStop(1, "rgba(" + c + ",0)");
      ctx.fillStyle = g; ctx.fillRect(p[0] - blob, p[1] - blob, 2 * blob, 2 * blob);
    });
    ctx.globalCompositeOperation = "source-over";

    function line(points) {
      ctx.beginPath(); var on = false;
      points.forEach(function (pt) { var p = proj(pt[0], pt[1]); if (!p) { on = false; return; } if (on) ctx.lineTo(p[0], p[1]); else { ctx.moveTo(p[0], p[1]); on = true; } });
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(147,162,196,.09)"; ctx.lineWidth = 1;
    for (var dec = -80; dec <= 80; dec += 10) { var pts = []; for (var r = 0; r <= 360; r += 2) pts.push([r * D2R, dec * D2R]); line(pts); }
    for (var h = 0; h < 24; h++) { var pts2 = []; for (var dd = -88; dd <= 88; dd += 2) pts2.push([h * 15 * D2R, dd * D2R]); line(pts2); }

    ctx.strokeStyle = "rgba(94,234,212,.18)"; ctx.lineWidth = 1.1;
    plate.fig.forEach(function (seg) {
      var s1 = snap(seg[0][0], seg[0][1]), s2 = snap(seg[1][0], seg[1][1]);
      if (s1 && s2) line([[s1[0], s1[1]], [s2[0], s2[1]]]);
    });

    var size = Math.min(1.25, Math.max(0.8, pxPerDeg / 18));
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s], q = proj(st[0], st[1]);
      if (!q || q[0] < -10 || q[0] > W + 10 || q[1] < -10 || q[1] > H + 10) continue;
      var rad = Math.max(0.55, (2.9 - 0.4 * st[2]) * size), al = Math.max(0.3, Math.min(0.95, 1.05 - 0.11 * st[2]));
      if (st[2] < 1.8) {
        var hr = (11 - 3 * st[2]) * size, hg = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], hr);
        hg.addColorStop(0, "rgba(" + st[3] + ",.25)"); hg.addColorStop(1, "rgba(" + st[3] + ",0)");
        ctx.fillStyle = hg; ctx.fillRect(q[0] - hr, q[1] - hr, 2 * hr, 2 * hr);
      }
      ctx.fillStyle = "rgba(" + st[3] + "," + al.toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 6.2832); ctx.fill();
    }
  }

  var path = location.pathname.replace(/index\.html$/, "");
  var key = /\/tonight\/$/.test(path) ? "tonight" : /\/orbits\/$/.test(path) ? "orbits" : /\/tracker\/$/.test(path) ? "tracker" : /\/lab\/$/.test(path) ? "lab" :
            /\/linux\/$/.test(path) ? "linux" : /\/planetview\/$/.test(path) ? "planetview" : "home";
  var order = PAGE_PLATES[key];
  var targets = Array.prototype.slice.call(document.querySelectorAll("main > section:not(.tn-app):not(.ol-app):not(.tk-app):not(.film):not(.intro), .tk-sky"));
  function drawAll() { targets.forEach(function (sec, i) { draw(sec, PLATES[order[i % order.length]]); }); }
  var t = null;
  function later() { clearTimeout(t); t = setTimeout(drawAll, 150); }
  window.addEventListener("resize", later);
  drawAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawAll);
})();
