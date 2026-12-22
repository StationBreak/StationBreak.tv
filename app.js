/* stationbreak.tv pass-1 mock: theme toggle, mini-TV (6.3) and sample guide (6.5). Demo data: data/demo-lineup.json */
(function () {
  "use strict";
  var root = document.documentElement;
  var params = new URLSearchParams(location.search);
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- theme ---------- */
  var toggle = document.getElementById("theme-toggle");
  function syncToggle() {
    var light = root.getAttribute("data-theme") === "light";
    toggle.textContent = light ? "Dark" : "Light";
    toggle.setAttribute("aria-pressed", light ? "true" : "false");
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", light ? "#F5F1E7" : "#1C1B19");
    root.style.colorScheme = light ? "light" : "dark";
  }
  toggle.addEventListener("click", function () {
    var next = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", next);
    root.style.colorScheme = next;
    try { localStorage.setItem("sb-theme", next); } catch (e) {}
    syncToggle();
  });
  syncToggle();

  /* ---------- helpers ---------- */
  function mins(t) { // "7:12 PM" -> minutes after midnight (PM demo window)
    var m = /^(\d+):(\d+)\s*(AM|PM)$/i.exec(t.trim());
    var h = parseInt(m[1], 10) % 12;
    if (/pm/i.test(m[3])) h += 12;
    return h * 60 + parseInt(m[2], 10);
  }
  function short(t) { return t.replace(/\s*(AM|PM)$/i, ""); }
  function slotText(s) {
    var ap = (s.end.match(/(AM|PM)$/i) || ["PM"])[0].toUpperCase();
    var sap = (s.start.match(/(AM|PM)$/i) || [ap])[0].toUpperCase();
    return short(s.start) + (sap !== ap ? " " + sap : "") + " – " + short(s.end) + " " + ap;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function pad(n) { return n < 10 ? "0" + n : String(n); }

  fetch("data/demo-lineup.json").then(function (r) { return r.json(); }).then(start).catch(function () { /* static channel 220 remains */ });

  function start(data) {
    var NOW = mins(data.demoClock);
    var W0 = mins(data.window.start), W1 = mins(data.window.end);
    var channels = data.channels;
    var titles = data.titles;
    function idxOf(n) { for (var i = 0; i < channels.length; i++) if (channels[i].number === n) return i; return -1; }
    function chByNum(n) { return channels[idxOf(n)]; }
    function titleOf(s) { return s.offAir ? "Off the air" : s.title; }
    function currentSlot(ch) {
      for (var i = 0; i < ch.slots.length; i++) { var s = ch.slots[i]; if (mins(s.start) <= NOW && NOW < mins(s.end)) return i; }
      return 0;
    }
    function yearOf(t) { return titles[t] && titles[t].year ? titles[t].year : null; }

    /* ================= mini-TV ================= */
    var screen = document.getElementById("tv-screen");
    var layers = {
      live: screen.querySelector('[data-layer="live"]'),
      standby: screen.querySelector('[data-layer="standby"]'),
      ident: screen.querySelector('[data-layer="ident"]')
    };
    var tvLive = document.getElementById("tv-live");
    var pillsBox = document.getElementById("pills");
    var cur = idxOf(data.startChannel);
    var state = "B";
    var timers = [];
    function clearTimers() { timers.forEach(clearTimeout); timers = []; }

    channels.forEach(function (ch, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "preset"; b.dataset.idx = i;
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", "Channel " + ch.number + ", " + ch.name);
      b.textContent = pad(ch.number);
      b.addEventListener("click", function () { tune(i); });
      pillsBox.appendChild(b);
    });

    function markSrc(ch) { return "assets/channelmarks/" + ch.mark; }

    function fillBanner(ch) {
      var i = currentSlot(ch), s = ch.slots[i], next = ch.slots[i + 1];
      var st = mins(s.start), en = mins(s.end);
      document.getElementById("pic-mark").src = markSrc(ch);
      document.getElementById("pic-label").textContent = pad(ch.number) + " · " + ch.name;
      document.getElementById("banner-mark").src = markSrc(ch);
      document.getElementById("banner-num").textContent = pad(ch.number);
      document.getElementById("banner-title").textContent = titleOf(s);
      var y = s.title ? yearOf(s.title) : null;
      document.getElementById("banner-year").textContent = y ? y + " · " : "";
      document.getElementById("banner-slot").textContent = slotText(s);
      document.getElementById("banner-left").textContent = (en - NOW) + " min left";
      document.getElementById("banner-progress").style.width = Math.round(((NOW - st) / (en - st)) * 100) + "%";
      document.getElementById("banner-next").textContent = next ? "Up next: " + titleOf(next) + " at " + next.start : "";
      document.getElementById("standby-status").textContent = "Tuning channel " + ch.number;
      document.getElementById("standby-detail").textContent = titleOf(s);
    }

    function fillIdent(ch) {
      // Off-air gap on this channel, else the next gap-like slot; demo only 220 has one.
      var gap = null, gi = -1;
      ch.slots.forEach(function (s, i) { if (s.offAir && gi < 0) { gap = s; gi = i; } });
      var after = gap ? ch.slots[gi + 1] : null;
      document.getElementById("ident-detail").textContent = gap ? ch.name + " returns at " + gap.end : ch.name + " is off the air";
      document.getElementById("ident-mark").src = markSrc(ch);
      document.getElementById("ident-num").textContent = pad(ch.number);
      var ib = document.getElementById("ident-banner");
      if (after) {
        ib.hidden = false;
        document.getElementById("ident-title").textContent = titleOf(after);
        document.getElementById("ident-slot").textContent = slotText(after);
      } else { ib.hidden = true; }
      return { gap: gap, after: after };
    }

    function show(layer) {
      Object.keys(layers).forEach(function (k) { layers[k].hidden = k !== layer; });
      var identBtn = document.getElementById("show-ident");
      if (identBtn) identBtn.setAttribute("aria-pressed", layer === "ident" ? "true" : "false");
    }

    function announce() {
      var ch = channels[cur];
      if (state === "D") {
        var info = fillIdent(ch);
        tvLive.textContent = info.gap ? ch.name + " is off the air. Returns at " + info.gap.end + "." : ch.name + " is off the air.";
        return;
      }
      var i = currentSlot(ch), s = ch.slots[i], next = ch.slots[i + 1];
      tvLive.textContent = "Channel " + ch.number + ", " + ch.name + ". Now: " + titleOf(s) + ", " + short(s.start) + " to " + s.end + ", " + (mins(s.end) - NOW) + " minutes left." + (next ? " Up next: " + titleOf(next) + " at " + next.start + "." : "");
    }

    function setState(s) {
      state = s;
      var ch = channels[cur];
      if (s === "A") { fillBanner(ch); show("standby"); }
      else if (s === "D") { fillIdent(ch); show("ident"); }
      else { fillBanner(ch); show("live"); layers.live.classList.toggle("clean", s === "C"); }
    }

    function runBannerCycle() {
      setState("B");
      timers.push(setTimeout(function () { setState("C"); }, 6000));
      timers.push(setTimeout(announce, 300));
    }

    function tune(i, opts) {
      opts = opts || {};
      clearTimers();
      var same = i === cur;
      cur = i;
      updatePills();
      if (opts.ident) {
        setState("D"); timers.push(setTimeout(announce, 100)); markPlaying(); return;
      }
      if (same && !opts.force && state !== "D") { runBannerCycle(); markPlaying(); return; }
      if (reduceMotion) { runBannerCycle(); }
      else {
        setState("A");
        timers.push(setTimeout(runBannerCycle, 900));
      }
      markPlaying();
    }
    function step(d) { tune((cur + d + channels.length) % channels.length); }
    function updatePills() {
      Array.prototype.forEach.call(pillsBox.children, function (b, i) { b.setAttribute("aria-pressed", i === cur ? "true" : "false"); });
    }

    document.getElementById("ch-up").addEventListener("click", function () { step(1); });
    document.getElementById("ch-down").addEventListener("click", function () { step(-1); });
    document.getElementById("show-ident").addEventListener("click", function () {
      // Ident demo is channel 220's off-air gap.
      var i = idxOf(220);
      clearTimers(); cur = i; updatePills(); setState("D"); timers.push(setTimeout(announce, 100)); markPlaying();
    });
    document.getElementById("minitv").addEventListener("keydown", function (e) {
      var k = e.key;
      if (k === "ArrowUp" || k === "ArrowRight") { e.preventDefault(); step(1); }
      else if (k === "ArrowDown" || k === "ArrowLeft") { e.preventDefault(); step(-1); }
      else if (k === "Home") { e.preventDefault(); tune(0); }
      else if (k === "End") { e.preventDefault(); tune(channels.length - 1); }
    });

    /* ================= guide ================= */
    var rowsBox = document.getElementById("g-rows");
    var cells = []; // [row][col] = {el, ch, slot, i}
    var sel = { r: idxOf(220), c: 0 };
    var filter = "all";
    var guideLive = document.getElementById("guide-live");
    var pct = function (m) { return ((Math.max(W0, Math.min(W1, m)) - W0) / (W1 - W0)) * 100; };

    channels.forEach(function (ch, r) {
      var row = document.createElement("div");
      row.className = "g-row"; row.dataset.band = ch.band; row.setAttribute("role", "row");
      var tile = document.createElement("div");
      tile.className = "g-chan"; tile.setAttribute("role", "rowheader");
      if (ch.band !== "adults") tile.style.setProperty("--stripe", { tots: "#6FCF97", kids: "#5AB0E8", teens: "#A98BE8" }[ch.band]);
      tile.innerHTML = '<span class="cn">' + ch.number + '</span><img src="' + markSrc(ch) + '" alt="" width="64" height="36"><span class="sr-only">' + esc(ch.name) + '</span>';
      var track = document.createElement("div");
      track.className = "g-track"; track.setAttribute("role", "presentation");
      row.appendChild(tile); row.appendChild(track);
      cells[r] = [];
      ch.slots.forEach(function (s, c) {
        var a = pct(mins(s.start)), b = pct(mins(s.end));
        if (b <= 0 || a >= 100) return;
        var btn = document.createElement("button");
        btn.type = "button"; btn.className = "g-cell" + (s.offAir ? " offair" : "");
        btn.style.left = "calc(" + a + "% + 1.5px)";
        btn.style.width = "calc(" + (b - a) + "% - 3px)";
        btn.tabIndex = -1;
        btn.setAttribute("role", "gridcell");
        btn.setAttribute("aria-label", titleOf(s) + ", " + ch.number + " " + ch.name + ", " + short(s.start) + " to " + s.end);
        btn.innerHTML = '<span class="ct">' + esc(titleOf(s)) + '</span><span class="ce">' + esc(slotText(s)) + '</span>';
        var onNow = mins(s.start) <= NOW && NOW < mins(s.end);
        if (onNow && !s.offAir) {
          var p = document.createElement("span"); p.className = "prog";
          p.style.width = Math.round(((NOW - mins(s.start)) / (mins(s.end) - mins(s.start))) * 100) + "%";
          btn.appendChild(p);
        }
        var ci = cells[r].length;
        btn.addEventListener("click", function () { select(r, ci, true); });
        btn.addEventListener("focus", function () { setRoving(r, ci); });
        track.appendChild(btn);
        cells[r].push({ el: btn, ch: ch, slot: s, i: c });
      });
      rowsBox.appendChild(row);
    });

    // default selection: 220 The Lodger (current programme)
    sel.c = cells[sel.r].findIndex(function (x) { return mins(x.slot.start) <= NOW && NOW < mins(x.slot.end); });

    function visibleRows() {
      var out = [];
      channels.forEach(function (ch, r) { if (filter === "all" || ch.band === filter) out.push(r); });
      return out;
    }
    function setRoving(r, c) {
      cells.forEach(function (row) { row.forEach(function (x) { x.el.tabIndex = -1; }); });
      cells[r][c].el.tabIndex = 0;
    }
    function updateDetails(r, c) {
      var x = cells[r][c], ch = x.ch, s = x.slot;
      document.getElementById("g-chan").textContent = ch.number + " · " + ch.name;
      var dot = document.getElementById("g-dot");
      dot.className = "dot dot-" + ch.band;
      document.getElementById("g-bandflag").textContent = ch.bandFlag;
      document.getElementById("g-title").textContent = titleOf(s);
      var onNow = mins(s.start) <= NOW && NOW < mins(s.end);
      var nowFlag = document.getElementById("g-now");
      nowFlag.hidden = !onNow;
      var y = s.title ? yearOf(s.title) : null;
      var parts = [];
      if (y) parts.push(y);
      parts.push(slotText(s));
      if (onNow) parts.push((mins(s.end) - NOW) + " min left");
      else if (mins(s.start) > NOW) parts.push("Starts at " + s.start);
      document.getElementById("g-meta").textContent = (onNow ? " · " : "") + parts.join(" · ");
    }
    function paintFocus() {
      cells.forEach(function (row) { row.forEach(function (x) { x.el.classList.remove("focused"); x.el.removeAttribute("aria-selected"); }); });
      cells[sel.r][sel.c].el.classList.add("focused");
      cells[sel.r][sel.c].el.setAttribute("aria-selected", "true");
      setRoving(sel.r, sel.c);
    }
    function revealSelected() {
      var row = rowsBox.children[sel.r];
      var top = row.getBoundingClientRect().top - rowsBox.getBoundingClientRect().top + rowsBox.scrollTop;
      rowsBox.scrollTop = Math.max(0, top + row.offsetHeight - rowsBox.clientHeight + 3);
    }
    function markPlaying() {
      Array.prototype.forEach.call(rowsBox.querySelectorAll(".g-chan"), function (t, r) { t.classList.toggle("playing", r === cur); });
    }
    function select(r, c, user) {
      sel = { r: r, c: c };
      paintFocus(); updateDetails(r, c);
      if (!user) return;
      var x = cells[r][c];
      if (x.slot.offAir) {
        clearTimers(); cur = r; updatePills(); setState("D"); timers.push(setTimeout(announce, 100)); markPlaying();
      } else {
        tune(r, { force: true });
      }
      guideLive.textContent = titleOf(x.slot) + ", " + short(x.slot.start) + " to " + x.slot.end + ", on " + x.ch.number + " " + x.ch.name + ".";
    }
    rowsBox.addEventListener("keydown", function (e) {
      var vis = visibleRows();
      var vi = vis.indexOf(sel.r);
      var r = sel.r, c = sel.c, row = cells[r];
      var k = e.key, handled = true;
      if (k === "ArrowRight") c = Math.min(row.length - 1, c + 1);
      else if (k === "ArrowLeft") c = Math.max(0, c - 1);
      else if (k === "ArrowDown" || k === "ArrowUp") {
        var nv = vis[Math.max(0, Math.min(vis.length - 1, vi + (k === "ArrowDown" ? 1 : -1)))];
        var mid = (pct(mins(row[c].slot.start)) + pct(mins(row[c].slot.end))) / 2;
        r = nv; c = 0;
        cells[r].forEach(function (x, i) { if (pct(mins(x.slot.start)) <= mid && mid < pct(mins(x.slot.end))) c = i; });
      }
      else if (k === "Home") c = 0;
      else if (k === "End") c = row.length - 1;
      else if (k === "Enter" || k === " ") { select(r, c, true); }
      else handled = false;
      if (!handled) return;
      e.preventDefault();
      if (k !== "Enter" && k !== " ") { sel = { r: r, c: c }; paintFocus(); updateDetails(r, c); cells[r][c].el.focus(); cells[r][c].el.scrollIntoView({ block: "nearest", inline: "nearest" }); }
    });

    var bandNames = { all: "All", tots: "Tots", kids: "Kids", teens: "Teens", adults: "Adults" };
    Array.prototype.forEach.call(document.querySelectorAll(".filter"), function (b) {
      b.addEventListener("click", function () {
        filter = b.dataset.band;
        Array.prototype.forEach.call(document.querySelectorAll(".filter"), function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
        var vis = visibleRows();
        Array.prototype.forEach.call(rowsBox.children, function (row, r) { row.hidden = vis.indexOf(r) < 0; });
        var n = vis.length;
        document.getElementById("g-count").textContent = bandNames[filter] + " · " + n + (n === 1 ? " channel" : " channels");
        if (vis.indexOf(sel.r) < 0) { sel = { r: vis[0], c: 0 }; paintFocus(); updateDetails(sel.r, 0); }
        rowsBox.scrollTop = 0;
        placeNowLine();
      });
    });

    function placeNowLine() {
      var inner = document.getElementById("g-inner");
      var track = rowsBox.querySelector(".g-row:not([hidden]) .g-track");
      if (!track) return;
      var ir = inner.getBoundingClientRect(), tr = track.getBoundingClientRect();
      var x = tr.left - ir.left + tr.width * (NOW - W0) / (W1 - W0);
      document.getElementById("now-line").style.left = x + "px";
      var tri = document.querySelector(".now-tri");
      var tt = document.getElementById("g-time-track").getBoundingClientRect();
      tri.style.left = (tr.left - tt.left + tr.width * (NOW - W0) / (W1 - W0)) + "px";
      var rows = rowsBox.getBoundingClientRect();
      document.getElementById("now-line").style.bottom = (ir.bottom - rows.bottom) + "px";
    }
    window.addEventListener("resize", placeNowLine);

    /* initial paint: state B on 220, no timers (nothing changes until the visitor acts) */
    updatePills();
    setState("B");
    paintFocus(); updateDetails(sel.r, sel.c); markPlaying();
    revealSelected();
    placeNowLine();

    /* mock-only view controls for rendering: ?tv=ident|standby|clean, used by the screenshot script */
    var tv = params.get("tv");
    if (tv === "ident") { document.getElementById("show-ident").click(); clearTimers(); setState("D"); }
    else if (tv === "standby" || tv === "clean") { setState(tv === "standby" ? "A" : "C"); }
    var band = params.get("band");
    if (band) { var fb = document.querySelector('.filter[data-band="' + band + '"]'); if (fb) fb.click(); }
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeNowLine);
    window.__sbReady = true;
  }
})();
