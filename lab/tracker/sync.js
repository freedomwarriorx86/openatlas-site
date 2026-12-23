// Optional sign-in and sync for Logbook, over Supabase's plain HTTP API.
// Sign-in is an emailed link (PKCE, so the link only works in the browser that asked for it).
// Sync downloads, merges, then uploads; "rev" makes sure two devices never overwrite each other.
(function () {
  "use strict";
  var C = window.OA_SYNC || {}, L = window.Logbook, $ = function (id) { return document.getElementById(id); };
  if (!C.url || !C.key || !L || !window.isSecureContext || !/^https?:$/.test(location.protocol)) return;
  var SES = "openatlas-logbook-session", PEND = "openatlas-logbook-signin", OWNER = "openatlas-logbook-owner";
  var state = "", timer = 0;
  function read(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function write(k, v) { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); }
  function fail(msg, code) { var e = new Error(msg); e.code = code; return e; }

  async function api(path, opt, token) {
    var r;
    try {
      r = await fetch(C.url.replace(/\/$/, "") + path, { method: opt.method || "GET", cache: "no-store", body: opt.body ? JSON.stringify(opt.body) : undefined,
        headers: Object.assign({ apikey: C.key, "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}, opt.headers) });
    } catch (e) { throw fail("offline", 0); }
    var t = await r.text(), d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { /* not JSON */ }
    if (!r.ok) throw fail((d && (d.msg || d.message || d.error_description)) || "HTTP " + r.status, r.status);
    return d;
  }
  function keep(t) {
    var s = { access: t.access_token, refresh: t.refresh_token, until: Date.now() + t.expires_in * 1000, id: t.user.id, email: t.user.email };
    write(SES, s); return s;
  }
  async function session() {
    var s = read(SES); if (!s) return null;
    if (s.until - Date.now() > 60000) return s;
    try { return keep(await api("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: s.refresh } })); }
    catch (e) { if (e.code >= 400 && e.code < 500 && e.code !== 429) { write(SES, null); throw fail("expired", 401); } throw e; }
  }

  // ---------- sign in ----------
  function b64(bytes) { return btoa(String.fromCharCode.apply(null, bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, ""); }
  async function requestLink(email) {
    var verifier = b64(crypto.getRandomValues(new Uint8Array(48)));
    var hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    await api("/auth/v1/otp?redirect_to=" + encodeURIComponent(location.origin + location.pathname), { method: "POST",
      body: { email: email, create_user: true, code_challenge: b64(hash), code_challenge_method: "s256" } });
    write(PEND, { verifier: verifier });
  }
  async function finishLink() {
    var q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.slice(1)), code = q.get("code"), err = q.get("error_description") || h.get("error_description");
    if (!code && !err) return;
    history.replaceState(null, "", location.pathname);
    var p = read(PEND);
    if (err || !p) { show(); say(err ? "That link has expired or was already used. Ask for a new one." : "Open the link in the same browser you asked for it from, or ask for a new one here."); return; }
    try {
      var s = keep(await api("/auth/v1/token?grant_type=pkce", { method: "POST", body: { auth_code: code, code_verifier: p.verifier } })), owner = read(OWNER);
      write(PEND, null);
      if (owner && owner !== s.id) L.setAside(); // another account's logbook must not flow into this one
      write(OWNER, s.id);
    } catch (e) { show(); say(e.code ? "That link has expired or was already used. Ask for a new one." : "Couldn't reach the server. Check your connection and ask for a new link."); }
  }

  // ---------- sync ----------
  async function round() {
    for (var tries = 0; tries < 5; tries++) {
      var s = await session(); if (!s) return false;
      var row = (await api("/rest/v1/logbooks?select=data,rev&user_id=eq." + s.id, {}, s.access))[0];
      if (L.busy()) { later(3000); return false; } // someone is typing in a project; merge when they're done
      if (row) L.pull(row.data);
      if (row && L.same(row.data)) return true;
      try {
        var rep = { Prefer: "return=representation" };
        var out = row ? await api("/rest/v1/logbooks?select=rev&user_id=eq." + s.id + "&rev=eq." + row.rev, { method: "PATCH", headers: rep, body: { data: L.payload(), rev: row.rev + 1, updated_at: new Date().toISOString() } }, s.access)
                      : await api("/rest/v1/logbooks?select=rev", { method: "POST", headers: rep, body: { user_id: s.id, data: L.payload(), rev: 1 } }, s.access);
        if (out && out.length) return true;
      } catch (e) { if (e.code !== 409) throw e; }
      await new Promise(function (r) { setTimeout(r, 150 + Math.random() * 400); }); // another device saved first: go again
    }
    throw fail("busy", 1);
  }
  async function sync() {
    clearTimeout(timer); if (!read(SES)) { draw(); return false; }
    state = "Syncing"; draw();
    try {
      var ok = navigator.locks ? await navigator.locks.request("oa-logbook-sync", round) : await round();
      state = ok ? "Synced" : "Waiting to sync"; draw(); return ok;
    } catch (e) {
      state = e.code === 401 ? "Signed out" : e.code ? "Sync failed" : "Offline"; draw();
      if (e.code !== 401) later(60000);
      return false;
    }
  }
  function later(ms) { clearTimeout(timer); if (read(SES)) timer = setTimeout(sync, ms); }

  // ---------- interface ----------
  function say(t) { $("sync-msg").textContent = t; }
  function draw() {
    var s = read(SES);
    $("account").textContent = s ? state || "Syncing" : "Sign in";
    $("sync-out").hidden = !!s; $("sync-in").hidden = !s;
    if (s) {
      $("sync-who").textContent = "Signed in as " + s.email + ".";
      $("sync-state").textContent = { Offline: "You're offline. Changes are saved here and upload when you're back.", "Sync failed": "The last sync didn't go through. Changes are saved here, and it tries again every minute.",
        Synced: "Everything is saved to your account.", "Waiting to sync": "Waiting for you to finish typing." }[state] || "Syncing now.";
    } else if (state === "Signed out") say("Your sign-in expired. Sign in again to keep syncing.");
    $("where").textContent = s ? "Your logbook is saved in this browser and in your account. A backup file is a good extra copy." : "Your logbook is saved only in this browser. Clearing site data erases it, so download a backup now and then.";
  }
  function show() { say(""); draw(); if (!$("sync-dialog").open) $("sync-dialog").showModal(); }
  $("account").hidden = false; $("account").onclick = show;
  $("sync-form").onsubmit = async function (e) {
    e.preventDefault(); var b = $("sync-send"), mail = $("sync-email").value.trim(); b.disabled = true; say("Sending");
    try { await requestLink(mail); say("Check " + mail + " and open the link in this browser."); }
    catch (x) { say(x.code === 429 ? "Too many emails were sent recently. Try again in an hour." : x.code ? "The link couldn't be sent: " + x.message : "Couldn't reach the server. Check your connection and try again."); }
    b.disabled = false;
  };
  $("sync-now").onclick = function () { sync(); };
  $("sync-leave").onclick = async function () {
    if (!(await sync())) { say("Your latest changes haven't uploaded yet, so you're still signed in. Try again when you're online."); return; }
    var s = read(SES); try { await api("/auth/v1/logout?scope=local", { method: "POST" }, s.access); } catch (e) { /* the local sign-out still counts */ }
    write(SES, null); write(OWNER, null); state = ""; L.clear(); $("sync-dialog").close(); draw();
  };
  L.onsave = function () { if (read(SES)) { state = "Syncing"; draw(); later(1500); } };
  addEventListener("online", function () { sync(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) sync(); });
  addEventListener("storage", function (e) { if (e.key === SES) draw(); });
  finishLink().then(function () { draw(); return sync(); });
})();
