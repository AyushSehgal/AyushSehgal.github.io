/* Site behaviour: theme toggle, terminal search (⌘K), project + painting lists,
   quantized paintings, and the live "this page" speed donuts. No dependencies. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const PROJECTS = (window.PROJECTS || []).filter((p) => !p.draft);
  const PAINTINGS = window.PAINTINGS || [];
  const AREAS = { ai: "AI performance", data: "Data", hardware: "Hardware", fun: "Just for fun" };

  /* ── Theme ─────────────────────────────────────────────── */
  const root = document.documentElement;
  function setTheme(t) {
    root.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch (e) {}
    $$(".theme-btn").forEach((b) => b.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode"));
  }
  $$(".theme-btn").forEach((b) => {
    b.setAttribute("aria-label", root.dataset.theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
    b.addEventListener("click", () => setTheme(root.dataset.theme === "dark" ? "light" : "dark"));
  });

  /* ── Projects ──────────────────────────────────────────── */
  function projectRow(p) {
    const links = (p.links || []).map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("");
    const meta = [p.year, p.status === "in-progress" ? "in progress" : ""].filter(Boolean).join(" · ");
    return `<div class="proj" id="${slug(p.name)}">
      <div class="n">${esc(p.name)}${meta ? ` <span>· ${esc(meta)}</span>` : ""}</div>
      <div class="r${p.area === "ai" ? " ai" : ""}">${esc(p.result || AREAS[p.area] || "")}</div>
      <div class="s">${esc(p.summary)}</div>
      <div class="l">${links}</div>
      ${p.tags && p.tags.length ? `<div class="tags">${p.tags.map(esc).join(" · ")}</div>` : ""}
    </div>`;
  }
  $$("[data-projects]").forEach((el) => {
    if (el.dataset.projects === "featured") { el.innerHTML = PROJECTS.filter((p) => p.featured).map(projectRow).join(""); return; }
    el.innerHTML = Object.keys(AREAS).map((a) => {
      const items = PROJECTS.filter((p) => p.area === a);
      return items.length ? `<h2 class="sec">${esc(AREAS[a])}</h2>${items.map(projectRow).join("")}` : "";
    }).join("");
  });

  /* ── Paintings (shown quantized, hover or tap for full colour) ── */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function quantize(img, canvas) {
    const w = 72, h = Math.round(w * (canvas.dataset.ratio || 1));
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d");
    const s = Math.min(img.naturalWidth / w, img.naturalHeight / h);
    ctx.drawImage(img, (img.naturalWidth - w * s) / 2, (img.naturalHeight - h * s) / 2, w * s, h * s, 0, 0, w, h);
    try {
      const d = ctx.getImageData(0, 0, w, h), px = d.data;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4, t = BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5;
        for (let c = 0; c < 3; c++) px[i + c] = Math.max(0, Math.min(3, Math.round(px[i + c] / 85 + t))) * 85; /* 2 bits per channel */
      }
      ctx.putImageData(d, 0, 0);
    } catch (e) { canvas.remove(); }
  }
  /* Images load only once they are actually on screen, so they never count toward the first load. */
  const seen = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.src = e.target.dataset.src; seen.unobserve(e.target);
      }), { rootMargin: "100px" })
    : { observe: (img) => { img.src = img.dataset.src; } };
  function paintingItem(p, big) {
    const cap = big
      ? `<strong>${esc(p.title)}</strong><br><span class="m">${esc(p.date)}, ${esc(p.medium)}</span>${p.story ? `<div class="st">${esc(p.story)}</div>` : ""}`
      : `<strong>${esc(p.title)}</strong><br><span class="m">${esc(p.date.split(" ").pop())}</span>`;
    return `<li id="${slug(p.title)}"><figure>
      <button type="button" aria-label="${esc(p.title)}: show in full colour"><div class="frame">
        <img data-src="${esc(p.image)}" draggable="false" alt="${esc(p.title)}, ${esc(p.medium)}, ${esc(p.date)}" decoding="async">
        <canvas data-ratio="${big ? 1.25 : 1}" aria-hidden="true"></canvas>
      </div></button>
      <figcaption>${cap}</figcaption></figure></li>`;
  }
  $$("[data-paintings]").forEach((el) => {
    const big = el.dataset.paintings === "all";
    el.innerHTML = (big ? PAINTINGS : PAINTINGS.filter((p) => p.featured)).map((p) => paintingItem(p, big)).join("");
    $$("li", el).forEach((li) => {
      const img = $("img", li), cv = $("canvas", li), frame = $(".frame", li);
      img.addEventListener("load", () => quantize(img, cv), { once: true });
      img.addEventListener("error", () => cv.remove(), { once: true });
      $("button", li).addEventListener("click", () => frame.classList.toggle("full"));
      seen.observe(img);
    });
  });
  /* Discourage saving: no right-click menu, dragging or long-press save on paintings.
     The files themselves carry a baked-in watermark for anything that gets copied anyway. */
  document.addEventListener("contextmenu", (e) => { if (e.target.closest && e.target.closest(".frame")) e.preventDefault(); });
  document.addEventListener("dragstart", (e) => { if (e.target.closest && e.target.closest(".frame")) e.preventDefault(); });
  $$("[data-bits]").forEach((b) => b.addEventListener("click", () => {
    const full = b.dataset.bits === "full";
    /* Discourage saving: no right-click menu, dragging or long-press save on paintings.
     The files themselves carry a baked-in watermark for anything that gets copied anyway. */
  document.addEventListener("contextmenu", (e) => { if (e.target.closest && e.target.closest(".frame")) e.preventDefault(); });
  document.addEventListener("dragstart", (e) => { if (e.target.closest && e.target.closest(".frame")) e.preventDefault(); });
  $$("[data-bits]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    $$(".art .frame").forEach((f) => f.classList.toggle("full", full));
  }));

  /* ── Terminal search ───────────────────────────────────── */
  const INDEX = [
    ...PROJECTS.map((p) => ({ k: "PROJECT", t: p.name, d: p.summary, x: [AREAS[p.area], p.area, ...(p.tags || [])].join(" "), u: "projects.html#" + slug(p.name) })),
    ...PAINTINGS.map((p) => ({ k: "PAINTING", t: p.title, d: `${p.medium}, ${p.date}`, x: "art painting " + p.story, u: "paintings.html#" + slug(p.title) })),
    { k: "PAGE", t: "Home", d: "about me", x: "about bio", u: "index.html" },
    { k: "PAGE", t: "All projects", d: "everything I've built", x: "work code", u: "projects.html" },
    { k: "PAGE", t: "All paintings", d: "every piece, with its story", x: "art gallery", u: "paintings.html" },
    { k: "PAGE", t: "Teaching", d: "math, CS and drums tutoring", x: "teach tutor book class drums", u: "teaching.html" },
    { k: "PAGE", t: "GitHub", d: "github.com/AyushSehgal", x: "code repos", u: "https://github.com/AyushSehgal/" },
    { k: "PAGE", t: "LinkedIn", d: "linkedin.com/in/ayush-sehgal", x: "cv resume work", u: "https://www.linkedin.com/in/ayush-sehgal" }
  ];
  function mountTerm(host, inDialog) {
    host.innerHTML = `<div class="term">
      <div class="bar"><span>~/ayush — search</span><span>${inDialog ? "esc to close" : "⌘K from anywhere"}</span></div>
      <div class="body">
        <label><span class="prompt">ayush ~ %</span><span class="cmd">find</span>
          <input type="text" autocomplete="off" spellcheck="false" placeholder="type anything…" aria-label="Search the site" role="combobox" aria-expanded="true" aria-autocomplete="list"></label>
        <ul role="listbox"></ul>
        <div class="foot"><output></output> <span>· try: ai, data, art, teach · ↑↓ move · ↵ open</span></div>
      </div></div>`;
    const input = $("input", host), list = $("ul", host), out = $("output", host);
    let hits = [], sel = 0;
    const listId = "results-" + Math.random().toString(36).slice(2, 8);
    list.id = listId; input.setAttribute("aria-controls", listId);
    function draw() {
      const q = input.value.trim().toLowerCase();
      const words = q.split(/\s+/).filter(Boolean);
      const all = INDEX.filter((it) => { const hay = (it.k + " " + it.t + " " + it.d + " " + it.x).toLowerCase(); return words.every((w) => hay.includes(w)); });
      hits = q ? all : all.filter((it) => it.k !== "PAINTING" || PAINTINGS.find((p) => p.title === it.t && p.featured));
      const shown = hits.slice(0, inDialog ? 8 : 6);
      sel = Math.min(sel, Math.max(0, shown.length - 1));
      list.innerHTML = shown.map((h, i) => `<li><a role="option" href="${esc(h.u)}" aria-selected="${i === sel}"${/^https?:/.test(h.u) ? ' target="_blank" rel="noopener"' : ""}>
        <span class="k-${h.k}">${h.k}</span><span class="t">${esc(h.t)}</span><span class="d">${esc(h.d)}</span></a></li>`).join("");
      out.textContent = !hits.length ? "no matches" : hits.length + (hits.length === 1 ? " match" : " matches") + (hits.length > shown.length ? `, showing ${shown.length}` : "");
    }
    input.addEventListener("input", () => { sel = 0; draw(); });
    input.addEventListener("keydown", (e) => {
      const n = list.children.length;
      if (e.key === "ArrowDown" && n) { sel = (sel + 1) % n; draw(); e.preventDefault(); }
      else if (e.key === "ArrowUp" && n) { sel = (sel - 1 + n) % n; draw(); e.preventDefault(); }
      else if (e.key === "Enter" && n) { $("a", list.children[sel]).click(); e.preventDefault(); }
      else if (e.key === "Escape" && !inDialog) { input.value = ""; sel = 0; draw(); }
    });
    draw();
    return input;
  }
  $$("[data-term]").forEach((el) => mountTerm(el, false));
  let dialog = null, dialogInput = null;
  function openFinder() {
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.className = "finder";
      dialog.setAttribute("aria-label", "Search the site");
      document.body.appendChild(dialog);
      dialogInput = mountTerm(dialog, true);
      dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); });
    }
    if (!dialog.open) dialog.showModal();
    dialogInput.focus(); dialogInput.select();
  }
  $$(".find-pill").forEach((b) => b.addEventListener("click", openFinder));
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); openFinder(); }
  });

  /* ── Speed donuts: real numbers from this visit ────────── */
  const speed = $("[data-speed]");
  if (speed && window.performance && performance.getEntriesByType) {
    const TYPICAL = { size: 2652 * 1024, reqs: 71, load: 2500 }; /* HTTP Archive Web Almanac 2024 desktop medians; 2.5 s = Google's "good" LCP */
    const fmtBytes = (b) => b < 1024 ? b + " B" : b < 1024 * 1024 ? Math.round(b / 1024) + " KB" : (b / 1048576).toFixed(1) + " MB";
    const fmtMs = (ms) => ms < 1000 ? Math.round(ms) + " ms" : (ms / 1000).toFixed(1) + " s";
    function fill(key, value, label, typical) {
      const li = $(`[data-metric="${key}"]`, speed);
      if (!li) return;
      const f = Math.max(0, value / typical), pct = f * 100;
      $(".ring", li).style.setProperty("--deg", Math.min(360, Math.max(4, f * 360)).toFixed(1) + "deg");
      $(".ring b", li).textContent = label;
      $(".pct", li).textContent = (pct < 1 ? pct.toFixed(1) : Math.round(pct)) + "%";
    }
    function measure() {
      const nav = performance.getEntriesByType("navigation")[0];
      const res = performance.getEntriesByType("resource");
      if (!nav) return;
      const size = [nav, ...res].reduce((s, e) => s + (e.transferSize || e.encodedBodySize || 0), 0);
      const load = (nav.loadEventStart || performance.now()) - nav.startTime;
      if (size > 0) fill("size", size, fmtBytes(size), TYPICAL.size);
      fill("reqs", res.length + 1, String(res.length + 1), TYPICAL.reqs);
      fill("load", load, fmtMs(load), TYPICAL.load);
    }
    document.readyState === "complete" ? setTimeout(measure, 0) : addEventListener("load", () => setTimeout(measure, 0));
  }
})();
