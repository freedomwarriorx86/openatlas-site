(function () {
  "use strict";

  var KEY = "openatlas.meteor-counter.v1";
  var $ = function (id) { return document.getElementById(id); };
  var form = {
    target: $("target"),
    site: $("site"),
    conditions: $("conditions"),
    notes: $("notes")
  };
  var state = loadState();
  var timer = 0;

  function loadState() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && Array.isArray(raw.sessions)) {
        return { sessions: raw.sessions.filter(function (s) { return s && s.id && Array.isArray(s.events); }), selectedId: raw.selectedId || null };
      }
    } catch (err) {}
    return { sessions: [], selectedId: null };
  }

  function selected() {
    for (var i = 0; i < state.sessions.length; i++) {
      if (state.sessions[i].id === state.selectedId) return state.sessions[i];
    }
    return null;
  }

  function running() {
    return state.sessions.find(function (session) { return !session.endedAt; }) || null;
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      $("save-state").textContent = "Saved on this device";
      $("save-state").parentElement.classList.remove("unsaved");
      return true;
    } catch (err) {
      $("save-state").textContent = "Could not save in this browser";
      $("save-state").parentElement.classList.add("unsaved");
      return false;
    }
  }

  function formatTime(iso, options) {
    if (!iso) return "—";
    return new Date(iso).toLocaleTimeString([], options || { hour: "2-digit", minute: "2-digit" });
  }

  function formatDuration(seconds) {
    seconds = Math.max(0, Math.floor(seconds));
    var hours = Math.floor(seconds / 3600);
    var minutes = Math.floor((seconds % 3600) / 60);
    var rest = seconds % 60;
    return (hours ? String(hours).padStart(2, "0") + ":" : "") +
      String(minutes).padStart(2, "0") + ":" + String(rest).padStart(2, "0");
  }

  function elapsedSeconds(session) {
    if (!session) return 0;
    var end = session.endedAt ? new Date(session.endedAt).getTime() : Date.now();
    return Math.max(0, (end - new Date(session.startedAt).getTime()) / 1000);
  }

  function setHidden(element, hidden) {
    element.hidden = hidden;
    element.style.display = hidden ? "none" : "";
  }

  function renderHistory() {
    var wrap = $("history-wrap");
    var select = $("history");
    setHidden(wrap, state.sessions.length < 2);
    select.replaceChildren();
    state.sessions.forEach(function (session) {
      var option = document.createElement("option");
      var day = new Date(session.startedAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
      var label = session.target || "All-sky session";
      option.value = session.id;
      option.textContent = label + " · " + day + " · " + session.events.length;
      option.selected = session.id === state.selectedId;
      select.appendChild(option);
    });
  }

  function renderEvents(session) {
    var list = $("events");
    list.replaceChildren();
    $("log-count").textContent = (session ? session.events.length : 0) + ((session && session.events.length === 1) ? " sighting" : " sightings");
    if (!session || !session.events.length) {
      var empty = document.createElement("li");
      empty.className = "mc-empty";
      empty.textContent = session ? "No meteors logged yet. Keep watching." : "Start a session to begin your observing log.";
      list.appendChild(empty);
      return;
    }
    session.events.slice().reverse().forEach(function (event, reverseIndex) {
      var li = document.createElement("li");
      var time = document.createElement("time");
      var title = document.createElement("strong");
      var kind = document.createElement("span");
      var fireball = event.type === "fireball";
      li.className = "mc-event" + (fireball ? " fireball" : "");
      time.dateTime = event.at;
      time.textContent = formatTime(event.at, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      title.textContent = fireball ? "Bright meteor" : "Meteor";
      kind.className = "mc-kind";
      kind.textContent = fireball ? "Fireball" : "Sighting";
      li.appendChild(time);
      li.appendChild(title);
      li.appendChild(kind);
      list.appendChild(li);
    });
  }

  function renderStats(session) {
    var seconds = elapsedSeconds(session);
    $("elapsed").textContent = session ? formatDuration(seconds) : "—";
    $("started-at").textContent = session ? formatTime(session.startedAt) : "—";
    $("rate").textContent = session && seconds >= 60 ? (session.events.length * 3600 / seconds).toFixed(1) : "—";
  }

  function render() {
    var session = selected();
    var active = session && !session.endedAt;
    $("session-state").textContent = active ? "SESSION IN PROGRESS" : session ? "SESSION COMPLETE" : "SESSION NOT STARTED";
    $("meteor-count").textContent = session ? session.events.length : "0";
    $("current-target").textContent = session ?
      (session.target || "All-sky session") + (session.site ? " · " + session.site : "") :
      "Choose a shower or target, then start a session.";
    form.target.value = session ? session.target : "";
    form.site.value = session ? session.site : "";
    form.conditions.value = session ? session.conditions : "Not recorded";
    form.notes.value = session ? session.notes : "";

    var ended = !!session && !!session.endedAt;
    Object.keys(form).forEach(function (key) { form[key].disabled = ended; });
    setHidden($("start-session"), !!active);
    $("start-session").disabled = !!active;
    $("start-session").textContent = running() ? "Return to current session" : session ? "Start new session" : "Start observing";
    setHidden($("end-session"), !active);
    $("mark-meteor").disabled = !active;
    $("mark-fireball").disabled = !active;
    $("undo").disabled = !active || !session.events.length;
    $("export-session").disabled = !session;
    renderHistory();
    renderEvents(session);
    renderStats(session);
  }

  function startSession() {
    var current = running();
    if (current) { // a past session is open while one is still being counted
      state.selectedId = current.id;
      save();
      render();
      $("mark-meteor").focus();
      return;
    }
    var session = {
      id: Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8),
      target: form.target.value.trim(),
      site: form.site.value.trim(),
      conditions: form.conditions.value,
      notes: form.notes.value.trim(),
      startedAt: new Date().toISOString(),
      endedAt: null,
      events: []
    };
    state.sessions.unshift(session);
    state.selectedId = session.id;
    save();
    render();
    $("mark-meteor").focus();
  }

  function updateDetails() {
    var session = selected();
    if (!session || session.endedAt) return;
    session.target = form.target.value.trim();
    session.site = form.site.value.trim();
    session.conditions = form.conditions.value;
    session.notes = form.notes.value.trim();
    save();
    $("current-target").textContent = (session.target || "All-sky session") + (session.site ? " · " + session.site : "");
    renderHistory();
  }

  function addEvent(type) {
    var session = selected();
    if (!session || session.endedAt) return;
    session.events.push({ at: new Date().toISOString(), type: type });
    save();
    render();
    var panel = $("counter-panel");
    panel.classList.remove("mc-pulse", "fireball");
    void panel.offsetWidth;
    panel.classList.add("mc-pulse");
    if (type === "fireball") panel.classList.add("fireball");
  }

  function undoEvent() {
    var session = selected();
    if (!session || session.endedAt || !session.events.length) return;
    session.events.pop();
    save();
    render();
  }

  function endSession() {
    var session = selected();
    if (!session || session.endedAt) return;
    session.endedAt = new Date().toISOString();
    save();
    render();
    $("start-session").focus();
  }

  function csvCell(value) {
    return '"' + String(value == null ? "" : value).replace(/"/g, '""') + '"';
  }

  function exportSession() {
    var session = selected();
    if (!session) return;
    var rows = [["session_id", "target", "site", "sky_conditions", "notes", "started_at", "ended_at", "elapsed_seconds", "event_at", "event_type"]];
    var common = [session.id, session.target, session.site, session.conditions, session.notes, session.startedAt, session.endedAt || "", Math.floor(elapsedSeconds(session))];
    if (!session.events.length) rows.push(common.concat(["", ""]));
    session.events.forEach(function (event) { rows.push(common.concat([event.at, event.type])); });
    var csv = rows.map(function (row) { return row.map(csvCell).join(","); }).join("\r\n");
    var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    var date = session.startedAt.slice(0, 10);
    link.href = url;
    link.download = "openatlas-meteor-counter-" + date + ".csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  $("start-session").addEventListener("click", startSession);
  $("end-session").addEventListener("click", endSession);
  $("mark-meteor").addEventListener("click", function () { addEvent("meteor"); });
  $("mark-fireball").addEventListener("click", function () { addEvent("fireball"); });
  $("undo").addEventListener("click", undoEvent);
  $("export-session").addEventListener("click", exportSession);
  $("history").addEventListener("change", function () { state.selectedId = this.value; save(); render(); });
  Object.keys(form).forEach(function (key) {
    form[key].addEventListener(key === "conditions" ? "change" : "input", updateDetails);
  });
  // After a mouse or touch press, let go of the button: otherwise Space would press it again
  // (a second fireball, or another undo) instead of marking a meteor.
  ["mark-meteor", "mark-fireball", "undo"].forEach(function (id) {
    $(id).addEventListener("click", function (event) { if (event.detail > 0) this.blur(); });
  });
  document.addEventListener("keydown", function (event) {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    var tag = event.target && event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || event.target.isContentEditable) return;
    if (event.code === "Space") {
      if (tag === "BUTTON" || tag === "A") return; // Space already presses a focused button
      event.preventDefault();
      addEvent("meteor");
    } else if (event.key.toLowerCase() === "f") {
      addEvent("fireball");
    }
  });

  if (!state.selectedId || !selected()) {
    var activeSession = running();
    state.selectedId = activeSession ? activeSession.id : (state.sessions[0] ? state.sessions[0].id : null);
  }
  render();
  timer = window.setInterval(function () { renderStats(selected()); }, 1000);
  window.addEventListener("pagehide", function () { window.clearInterval(timer); });
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () { navigator.serviceWorker.register("./sw.js").catch(function () {}); });
  }
})();
