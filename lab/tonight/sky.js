// Tonight's Sky: a small, dependency-free ephemeris.
// Planets: JPL "Keplerian elements for approximate positions" (Standish), valid 1800-2050,
// good to well under a degree for naked-eye use. Moon: truncated Meeus series (~0.3 deg).
// Everything is computed in the browser. Nothing is sent anywhere.
(function (root) {
  "use strict";
  var D2R = Math.PI / 180, R2D = 180 / Math.PI;
  var OBLIQ = 23.43928 * D2R;

  // a (au), e, I, L, long. perihelion, long. ascending node: [J2000 value, rate per century]
  var ELEMENTS = {
    Mercury: [[0.38709927, 0.00000037], [0.20563593, 0.00001906], [7.00497902, -0.00594749], [252.25032350, 149472.67411175], [77.45779628, 0.16047689], [48.33076593, -0.12534081]],
    Venus:   [[0.72333566, 0.00000390], [0.00677672, -0.00004107], [3.39467605, -0.00078890], [181.97909950, 58517.81538729], [131.60246718, 0.00268329], [76.67984255, -0.27769418]],
    Earth:   [[1.00000261, 0.00000562], [0.01671123, -0.00004392], [-0.00001531, -0.01294668], [100.46457166, 35999.37244981], [102.93768193, 0.32327364], [0, 0]],
    Mars:    [[1.52371034, 0.00001847], [0.09339410, 0.00007882], [1.84969142, -0.00813131], [-4.55343205, 19140.30268499], [-23.94362959, 0.44441088], [49.55953891, -0.29257343]],
    Jupiter: [[5.20288700, -0.00011607], [0.04838624, -0.00013253], [1.30439695, -0.00183714], [34.39644051, 3034.74612775], [14.72847983, 0.21252668], [100.47390909, 0.20469106]],
    Saturn:  [[9.53667594, -0.00125060], [0.05386179, -0.00050991], [2.48599187, 0.00193609], [49.95424423, 1222.49362201], [92.59887831, -0.41897216], [113.66242448, -0.28867794]],
    Uranus:  [[19.18916464, -0.00196176], [0.04725744, -0.00004397], [0.77263783, -0.00242939], [313.23810451, 428.48202785], [170.95427630, 0.40805281], [74.01692503, 0.04240589]],
    Neptune: [[30.06992276, 0.00026291], [0.00859048, 0.00005105], [1.77004347, 0.00035372], [-55.12002969, 218.45945325], [44.96476227, -0.32241464], [131.78422574, -0.00508664]]
  };

  function norm360(x) { x %= 360; return x < 0 ? x + 360 : x; }
  function julian(date) { return date.getTime() / 86400000 + 2440587.5; }

  // Heliocentric ecliptic J2000 position (au) of a planet.
  function helio(name, jd) {
    var el = ELEMENTS[name], T = (jd - 2451545) / 36525;
    var v = el.map(function (p) { return p[0] + p[1] * T; });
    var a = v[0], e = v[1], I = v[2] * D2R, L = v[3], peri = v[4], node = v[5];
    var M = norm360(L - peri); if (M > 180) M -= 360;
    M *= D2R;
    var E = M + e * Math.sin(M);
    for (var i = 0; i < 12; i++) {
      var dE = (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
      E -= dE; if (Math.abs(dE) < 1e-12) break;
    }
    var xp = a * (Math.cos(E) - e), yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
    var w = (peri - node) * D2R, O = node * D2R;
    var cw = Math.cos(w), sw = Math.sin(w), cO = Math.cos(O), sO = Math.sin(O), cI = Math.cos(I), sI = Math.sin(I);
    return [
      (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp,
      (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp,
      (sw * sI) * xp + (cw * sI) * yp
    ];
  }

  function eclToEq(v) {
    var c = Math.cos(OBLIQ), s = Math.sin(OBLIQ);
    return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
  }
  function radec(v) {
    var r = Math.hypot(v[0], v[1], v[2]);
    return { ra: norm360(Math.atan2(v[1], v[0]) * R2D), dec: Math.asin(v[2] / r) * R2D, dist: r };
  }

  // Low-precision Moon (geocentric ecliptic of date, close enough to J2000 for this use).
  function moonEcl(jd) {
    var d = jd - 2451545.0;
    var L = 218.316 + 13.176396 * d, Mm = (134.963 + 13.064993 * d) * D2R, F = (93.272 + 13.229350 * d) * D2R;
    var D = (297.850 + 12.190749 * d) * D2R, Ms = (357.529 + 0.98560028 * d) * D2R;
    var lon = L + 6.289 * Math.sin(Mm) + 1.274 * Math.sin(2 * D - Mm) + 0.658 * Math.sin(2 * D)
      + 0.214 * Math.sin(2 * Mm) - 0.186 * Math.sin(Ms) - 0.114 * Math.sin(2 * F);
    var lat = 5.128 * Math.sin(F) + 0.281 * Math.sin(Mm + F) + 0.278 * Math.sin(Mm - F) + 0.173 * Math.sin(2 * D - F);
    var km = 385001 - 20905 * Math.cos(Mm);
    // Ecliptic of date -> J2000: subtract general precession in longitude.
    lon -= 1.396971 * (d / 36525);
    return { lon: norm360(lon), lat: lat, km: km };
  }

  // Geocentric equatorial position of a body at a Date.
  function position(name, date) {
    var jd = julian(date), earth = helio("Earth", jd), g;
    if (name === "Sun") g = [-earth[0], -earth[1], -earth[2]];
    else if (name === "Moon") {
      var m = moonEcl(jd), lo = m.lon * D2R, la = m.lat * D2R;
      g = [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
      var p = radec(eclToEq(g)); p.dist = m.km / 149597870.7; return p;
    } else {
      var h = helio(name, jd);
      g = [h[0] - earth[0], h[1] - earth[1], h[2] - earth[2]];
    }
    return radec(eclToEq(g));
  }

  // Greenwich mean sidereal time in degrees.
  function gmst(jd) {
    var T = (jd - 2451545) / 36525;
    return norm360(280.46061837 + 360.98564736629 * (jd - 2451545) + 0.000387933 * T * T - T * T * T / 38710000);
  }

  // Altitude/azimuth (degrees, azimuth from north through east) for an observer.
  function horizontal(pos, date, lat, lon) {
    var H = (gmst(julian(date)) + lon - pos.ra) * D2R, d = pos.dec * D2R, f = lat * D2R;
    var alt = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H));
    var az = Math.atan2(-Math.cos(d) * Math.sin(H), Math.sin(d) * Math.cos(f) - Math.cos(d) * Math.cos(H) * Math.sin(f));
    return { alt: alt * R2D, az: norm360(az * R2D) };
  }

  function altAz(name, date, lat, lon) {
    var p = position(name, date), h = horizontal(p, date, lat, lon);
    if (name === "Moon") h.alt -= 0.9507 * Math.cos(h.alt * D2R); // parallax: the Moon sits lower than geocentric
    h.ra = p.ra; h.dec = p.dec; h.dist = p.dist;
    return h;
  }

  function angleBetween(a, b) {
    var ra1 = a.ra * D2R, ra2 = b.ra * D2R, d1 = a.dec * D2R, d2 = b.dec * D2R;
    return Math.acos(Math.max(-1, Math.min(1, Math.sin(d1) * Math.sin(d2) + Math.cos(d1) * Math.cos(d2) * Math.cos(ra1 - ra2)))) * R2D;
  }

  // Moon phase: illuminated fraction 0..1, and whether it is waxing.
  function moonPhase(date) {
    var jd = julian(date), m = moonEcl(jd), s = radec(eclToEq(helio("Earth", jd).map(function (x) { return -x; })));
    var sunLon = norm360(Math.atan2(Math.sin(s.ra * D2R) * Math.cos(OBLIQ) + Math.tan(s.dec * D2R) * Math.sin(OBLIQ), Math.cos(s.ra * D2R)) * R2D);
    var elong = norm360(m.lon - sunLon);
    return { fraction: (1 - Math.cos(elong * D2R)) / 2, waxing: elong < 180, elongation: elong };
  }

  var api = {
    BODIES: ["Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"],
    julian: julian, position: position, altAz: altAz, horizontal: horizontal, gmst: gmst, moonPhase: moonPhase, angleBetween: angleBetween
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.OASky = api;
})(this);
