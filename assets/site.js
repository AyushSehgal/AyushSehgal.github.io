/* Site behaviour: theme toggle, terminal search (⌘K), project + painting lists,
   quantized paintings, and the live "this page" speed donuts. No dependencies. */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  let PROJECTS = []; /* loaded from data/projects.json (edited with Pages CMS) */
  const PAINTINGS = window.PAINTINGS || [];
  /* Areas are free text. Older entries may use the original short codes, so map those. */
  const LEGACY_AREAS = { ai: "AI performance", data: "Data", hardware: "Hardware", fun: "Just for fun" };
  const areaOf = (p) => { const a = String(p.area || "").trim(); return LEGACY_AREAS[a] || a || "Other"; };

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
  /* Full description: blank lines become paragraphs. Older entries may still use "summary". */
  const descOf = (p) => String(p.description || p.summary || "").trim();
  /* Web addresses in a description become links. Punctuation right after an address (a full stop,
     a closing bracket that has no opening bracket in the address) is left outside the link. */
  const linkify = (html) => html.replace(/https?:\/\/[^\s<]+/g, (m) => {
    let url = m, tail = "";
    for (;;) {
      if (/&(quot|#39|gt|lt);$/.test(url)) { const e = url.match(/&(quot|#39|gt|lt);$/)[0]; tail = e + tail; url = url.slice(0, -e.length); continue; }
      const last = url.slice(-1);
      if (/[.,;:!?'"]/.test(last)) { tail = last + tail; url = url.slice(0, -1); continue; }
      if (last === ")" && (url.match(/\(/g) || []).length < (url.match(/\)/g) || []).length) { tail = last + tail; url = url.slice(0, -1); continue; }
      break;
    }
    return `<a href="${url}" target="_blank" rel="noopener">${url}</a>${tail}`;
  });
  const paras = (t) => t.split(/\n\s*\n/).map((x) => `<p>${linkify(esc(x.trim())).replace(/\n/g, "<br>")}</p>`).join("");
  /* A short version for search results: the first sentence, cut to about 140 characters. */
  const shortOf = (t) => { const f = (t.split(/(?<=[.!?])\s/)[0] || t).replace(/\s+/g, " "); return f.length > 140 ? f.slice(0, 137).trimEnd() + "…" : f; };
  function projectRow(p, clamp) {
    /* A link is either a web address or an uploaded PDF (shown in the on-page viewer). */
    const links = (p.links || []).filter((l) => l && l.label && (l.url || l.file)).map((l) => l.file
      ? `<a href="${esc(l.file)}" target="_blank" rel="noopener" data-pdf data-title="${esc(p.name + " · " + l.label)}">${esc(l.label)} <span class="pdf-tag">PDF</span></a>`
      : `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join("");
    const meta = p.status === "in-progress" ? "in progress" : "";
    return `<div class="proj" id="${slug(p.name)}">
      <div class="n">${esc(p.name)}${meta ? ` <span>· ${esc(meta)}</span>` : ""}</div>
      <div class="r${p.result ? " ai" : ""}">${esc(p.result || areaOf(p))}</div>
      <div class="s${clamp ? " clamp" : ""}">${paras(descOf(p))}</div>
      <div class="l">${links}<button type="button" class="ask" data-ask="${esc(p.name)}">Request more info</button></div>
      ${clamp ? `<button type="button" class="more" hidden aria-expanded="false">Show more</button>` : ""}
      ${p.tags && p.tags.length ? `<div class="tags">${p.tags.map(esc).join(" · ")}</div>` : ""}
    </div>`;
  }
  /* While scrolling the projects page, the top breadcrumb and the topic links show which
     section you're in: ~ / ayush / projects / data. */
  let onScrollFollow = null;
  function followSections(el) {
    const crumbs = $(".crumbs"), links = $$(".jump a", el), secs = $$("section.area", el);
    if (!crumbs || !secs.length) return;
    let tail = $(".crumb-area", crumbs);
    if (!tail) {
      crumbs.insertAdjacentHTML("beforeend", '<span class="sep crumb-sep" hidden>/</span><a class="crumb-area" hidden></a>');
      tail = $(".crumb-area", crumbs);
    }
    const sep = $(".crumb-sep", crumbs);
    let pinned = null;
    const show = (cur) => {
      links.forEach((a) => a.toggleAttribute("aria-current", !!cur && a.dataset.area === cur.dataset.area));
      tail.hidden = !cur;
      sep.hidden = !cur;
      if (cur) { tail.textContent = cur.dataset.area.toLowerCase(); tail.href = "#" + cur.id; }
    };
    /* The current section is the last one whose heading has reached the top; at the very bottom
       of the page it's the last section, even if it's too short to reach the top. */
    const pick = () => {
      if (pinned) return show(pinned);
      const atBottom = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      let cur = null;
      secs.forEach((x) => { if (x.getBoundingClientRect().top <= 120) cur = x; });
      show(atBottom && scrollY > 0 ? secs[secs.length - 1] : cur);
    };
    /* A clicked topic stays highlighted until the reader scrolls on their own. */
    links.forEach((a) => a.addEventListener("click", () => {
      pinned = document.getElementById(a.getAttribute("href").slice(1));
      show(pinned);
      const release = () => { pinned = null; };
      setTimeout(() => {
        addEventListener("wheel", release, { once: true, passive: true });
        addEventListener("touchmove", release, { once: true, passive: true });
        addEventListener("keydown", release, { once: true });
      }, 50);
    }));
    /* Any jump to a section (a link, the back button, a shared #link) updates the highlight. */
    addEventListener("hashchange", () => {
      const t = document.getElementById(location.hash.slice(1));
      pinned = t && secs.includes(t) ? t : null;
      pick();
    });
    if (onScrollFollow) removeEventListener("scroll", onScrollFollow);
    let ticking = false;
    onScrollFollow = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; pick(); });
    };
    addEventListener("scroll", onScrollFollow, { passive: true });
    pick();
  }
  function renderProjects() {
    $$("[data-projects]").forEach((el) => {
      if (el.dataset.projects === "featured") {
        el.innerHTML = PROJECTS.filter((p) => p.featured).map((p) => projectRow(p, true)).join("");
        $$(".proj", el).forEach((row) => {
          const box = $(".s", row), more = $(".more", row);
          if (box.scrollHeight > box.clientHeight + 2) more.hidden = false;
          more.addEventListener("click", () => {
            const open = box.classList.toggle("open");
            more.textContent = open ? "Show less" : "Show more";
            more.setAttribute("aria-expanded", String(open));
          });
        });
        return;
      }
      /* Groups appear in the order their area first shows up in projects.json. */
      const order = [...new Set(PROJECTS.map(areaOf))];
      const id = (a) => "area-" + (slug(a) || "other");
      /* Topic links to jump to each section; they stay at the top while you scroll. */
      const jump = order.length > 1 ? `<nav class="jump" aria-label="Project topics">${order.map((a) => {
        const n = PROJECTS.filter((p) => areaOf(p) === a).length;
        return `<a href="#${id(a)}" data-area="${esc(a)}">${esc(a)} <span>${n}</span></a>`;
      }).join("")}</nav>` : "";
      el.innerHTML = jump + order.map((a) => {
        const items = PROJECTS.filter((p) => areaOf(p) === a);
        return items.length ? `<section class="area" id="${id(a)}" data-area="${esc(a)}"><h2 class="sec">${esc(a)}</h2>${items.map((p) => projectRow(p, false)).join("")}</section>` : "";
      }).join("");
      followSections(el);
      if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); }
    });
  }

  /* ── Paintings: shown at a reduced colour depth, hover for full colour, click to view whole ── */
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const DEPTHS = { 2: { n: 4, amp: 56 }, 4: { n: 16, amp: 30 }, 8: { n: 256, amp: 10 } };
  let depth = "2";
  try { depth = localStorage.getItem("bits") || "2"; } catch (e) {}
  /* Median cut: split the colour cube until there are n boxes, then average each box. */
  function palette(px, n) {
    const pts = [];
    for (let i = 0; i < px.length; i += 4) pts.push([px[i], px[i + 1], px[i + 2]]);
    let boxes = [pts];
    while (boxes.length < n) {
      let bi = -1, bc = 0, br = -1;
      boxes.forEach((bx, i) => {
        if (bx.length < 2) return;
        for (let c = 0; c < 3; c++) {
          let lo = 255, hi = 0;
          for (const q of bx) { if (q[c] < lo) lo = q[c]; if (q[c] > hi) hi = q[c]; }
          if (hi - lo > br) { br = hi - lo; bi = i; bc = c; }
        }
      });
      if (bi < 0 || br <= 0) break;
      const bx = boxes[bi].sort((u, v) => u[bc] - v[bc]), m = bx.length >> 1;
      boxes.splice(bi, 1, bx.slice(0, m), bx.slice(m));
    }
    return boxes.map((bx) => [0, 1, 2].map((c) => bx.reduce((s, q) => s + q[c], 0) / bx.length));
  }
  function paint(cv) {
    const src = cv._src;
    if (!src) return;
    const ctx = cv.getContext("2d");
    if (depth === "full") { ctx.putImageData(src, 0, 0); cv.dataset.depth = "full"; return; }
    const { n, amp } = DEPTHS[depth], w = src.width, h = src.height;
    const pal = palette(src.data, n), out = new ImageData(new Uint8ClampedArray(src.data), w, h), px = out.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, t = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * amp;
      const r = px[i] + t, g = px[i + 1] + t, b = px[i + 2] + t;
      let best = 0, bd = Infinity;
      for (let k = 0; k < pal.length; k++) {
        const c = pal[k], d = (r - c[0]) ** 2 + (g - c[1]) ** 2 + (b - c[2]) ** 2;
        if (d < bd) { bd = d; best = k; }
      }
      px[i] = pal[best][0]; px[i + 1] = pal[best][1]; px[i + 2] = pal[best][2];
    }
    ctx.putImageData(out, 0, 0);
    cv.dataset.depth = depth;
  }
  function capture(img, cv) {
    const w = 80, h = Math.round(w * (cv.dataset.ratio || 1));
    cv.width = w; cv.height = h;
    const ctx = cv.getContext("2d");
    const s = Math.min(img.naturalWidth / w, img.naturalHeight / h);
    ctx.drawImage(img, (img.naturalWidth - w * s) / 2, (img.naturalHeight - h * s) / 2, w * s, h * s, 0, 0, w, h);
    try { cv._src = ctx.getImageData(0, 0, w, h); paint(cv); } catch (e) { cv.remove(); }
  }
  function setDepth(d) {
    depth = d;
    try { localStorage.setItem("bits", d); } catch (e) {}
    $$("[data-bits]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.bits === d)));
    $$(".art canvas").forEach(paint);
  }
  $$("[data-bits]").forEach((b) => b.addEventListener("click", () => setDepth(b.dataset.bits)));
  $$("[data-bits]").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.bits === depth)));

  /* Images load only once they are actually on screen, so they never count toward the first load. */
  const seen = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.src = e.target.dataset.src; seen.unobserve(e.target);
      }), { rootMargin: "100px" })
    : { observe: (img) => { img.src = img.dataset.src; } };
  function paintingItem(p, i, big) {
    const cap = big
      ? `<strong>${esc(p.title)}</strong><br><span class="m">${esc(p.date)}, ${esc(p.medium)}</span>${p.story ? `<div class="st">${esc(p.story)}</div>` : ""}`
      : `<strong>${esc(p.title)}</strong><br><span class="m">${esc(p.date.split(" ").pop())}</span>`;
    return `<li id="${slug(p.title)}"><figure>
      <button type="button" data-view="${i}" aria-label="View ${esc(p.title)} in full"><div class="frame">
        <img data-src="${esc(p.image)}" draggable="false" alt="${esc(p.title)}, ${esc(p.medium)}, ${esc(p.date)}" decoding="async">
        <canvas data-ratio="${big ? 1.25 : 1}" aria-hidden="true"></canvas>
      </div></button>
      <figcaption>${cap}</figcaption></figure></li>`;
  }
  $$("[data-paintings]").forEach((el) => {
    const big = el.dataset.paintings === "all";
    const list = PAINTINGS.map((p, i) => [p, i]).filter(([p]) => big || p.featured);
    el.innerHTML = list.map(([p, i]) => paintingItem(p, i, big)).join("");
    $$("li", el).forEach((li) => {
      const img = $("img", li), cv = $("canvas", li);
      img.addEventListener("load", () => capture(img, cv), { once: true });
      img.addEventListener("error", () => cv.remove(), { once: true });
      seen.observe(img);
    });
    el.addEventListener("click", (e) => {
      const b = e.target.closest("[data-view]");
      if (b) openViewer(+b.dataset.view, list.map(([, i]) => i));
    });
  });

  /* Full view: the whole painting, uncropped, with its story. Arrow keys move between pieces. */
  let viewer = null, order = [], at = 0;
  function showAt(k) {
    at = (k + order.length) % order.length;
    const p = PAINTINGS[order[at]];
    const img = $("img", viewer);
    img.src = p.large || p.image; img.alt = `${p.title}, ${p.medium}, ${p.date}`;
    $(".vt", viewer).textContent = p.title;
    $(".vm", viewer).textContent = `${p.date}, ${p.medium}`;
    $(".vs", viewer).textContent = p.story || "";
    $(".vc", viewer).textContent = `${at + 1} of ${order.length}`;
  }
  function openViewer(i, ids) {
    if (!viewer) {
      viewer = document.createElement("dialog");
      viewer.className = "viewer";
      viewer.setAttribute("aria-label", "Painting");
      viewer.innerHTML = `<div class="vbox">
        <div class="vimg frame-guard"><img alt="" draggable="false"></div>
        <div class="vbar">
          <div><strong class="vt"></strong> <span class="vm"></span><div class="vs"></div></div>
          <div class="vnav"><span class="vc"></span>
            <button type="button" class="vprev" aria-label="Previous painting">←</button>
            <button type="button" class="vnext" aria-label="Next painting">→</button>
            <button type="button" class="vclose" aria-label="Close">✕</button></div>
        </div></div>`;
      document.body.appendChild(viewer);
      $(".vprev", viewer).addEventListener("click", () => showAt(at - 1));
      $(".vnext", viewer).addEventListener("click", () => showAt(at + 1));
      $(".vclose", viewer).addEventListener("click", () => viewer.close());
      viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });
      viewer.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") showAt(at - 1);
        if (e.key === "ArrowRight") showAt(at + 1);
      });
    }
    order = ids; showAt(ids.indexOf(i));
    if (!viewer.open) viewer.showModal();
  }

  /* Discourage saving: no right-click menu, dragging or long-press save on paintings.
     The files themselves carry a baked-in watermark for anything that gets copied anyway. */
  const guarded = (t) => t.closest && t.closest(".frame, .frame-guard");
  document.addEventListener("contextmenu", (e) => { if (guarded(e.target)) e.preventDefault(); });
  document.addEventListener("dragstart", (e) => { if (guarded(e.target)) e.preventDefault(); });

  /* ── Terminal search ───────────────────────────────────── */
  const indexOf = () => [
    ...PROJECTS.map((p) => ({ k: "PROJECT", t: p.name, d: shortOf(descOf(p)), x: descOf(p) + " " + [areaOf(p), ...(p.tags || [])].join(" "), u: "projects.html#" + slug(p.name) })),
    ...PAINTINGS.map((p) => ({ k: "PAINTING", t: p.title, d: `${p.medium}, ${p.date}`, x: "art painting " + p.story, u: "paintings.html#" + slug(p.title) })),
    { k: "PAGE", t: "Home", d: "about me", x: "about bio", u: "index.html" },
    { k: "PAGE", t: "All projects", d: "everything I've built", x: "work code", u: "projects.html" },
    { k: "PAGE", t: "All paintings", d: "every piece, with its story", x: "art gallery", u: "paintings.html" },
    { k: "PAGE", t: "Experience", d: "work, teaching and education", x: "experience work jobs resume cv education school google ea berkeley carnegie mellon cmu", u: "experience.html" },
    { k: "PAGE", t: "GitHub", d: "github.com/AyushSehgal", x: "code repos", u: "https://github.com/AyushSehgal/" },
    { k: "PAGE", t: "LinkedIn", d: "linkedin.com/in/ayush-sehgal", x: "cv resume work", u: "https://www.linkedin.com/in/ayush-sehgal" },
    { k: "PAGE", t: "Google Scholar", d: "papers and citations", x: "research publications papers scholar", u: "https://scholar.google.com/citations?user=EIXe9GAAAAAJ&hl=en" }
  ];
  let INDEX = indexOf();
  const terms = []; /* redraw hooks, run again once projects have loaded */

  /* Projects arrive after the page is up; then fill the lists and the search. */
  fetch("data/projects.json", { cache: "no-cache" }) /* always check for edits made in Pages CMS */
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => [])
    .then((list) => {
      PROJECTS = (Array.isArray(list) ? list : []).filter((p) => p && p.name && !p.draft);
      renderProjects();
      INDEX = indexOf();
      terms.forEach((d) => d());
    });

  /* ── Experience page: entries come from data/experience.json (edited with Pages CMS) ──
     Sections appear in the order they first show up in the file; entries keep their file order. */
  const expHost = $("[data-experience]");
  if (expHost) {
    fetch("data/experience.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((list) => {
        const items = (Array.isArray(list) ? list : []).filter((x) => x && x.org && !x.draft);
        const sections = [...new Set(items.map((x) => String(x.section || "Experience").trim()))];
        const when = (x) => { const a = String(x.start || "").trim(), b = String(x.end || "").trim(); return a && b ? `${a} – ${b}` : a || b; };
        const entry = (x) => {
          const logo = x.logo
            ? `<img src="${esc(x.logo)}" alt="" width="40" height="40" loading="lazy">`
            : `<span aria-hidden="true">${esc(String(x.org).trim().charAt(0))}</span>`;
          /* One entry can cover several linked names, e.g. two halves of the same course. */
          const link = (n) => n.url ? `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.org)}</a>` : esc(n.org);
          const name = [x, ...(x.also || []).filter((n) => n && n.org)].map((n) => `<span class="xp-name">${link(n)}</span>`).join("");
          const under = [x.school, x.role].filter(Boolean).map(esc).join(" · ");
          const about = String(x.description || "").trim();
          const bullets = (x.bullets || []).filter(Boolean);
          return `<article class="xp">
            <div class="xp-logo">${logo}</div>
            <div class="xp-main">
              <h3>${name}</h3>
              ${under ? `<div class="xp-role">${under}</div>` : ""}
              ${about ? `<div class="xp-about">${paras(about)}</div>` : ""}
              ${bullets.length ? `<ul class="xp-bullets">${bullets.map((t) => `<li>${linkify(esc(t))}</li>`).join("")}</ul>` : ""}
            </div>
            <div class="xp-meta">${when(x) ? `<div class="xp-dates">${esc(when(x))}</div>` : ""}${x.location ? `<div class="xp-loc">${esc(x.location)}</div>` : ""}</div>
          </article>`;
        };
        expHost.innerHTML = sections.map((sec) =>
          `<section class="xp-section"><h2 class="sec">${esc(sec)}</h2>${items.filter((x) => String(x.section || "Experience").trim() === sec).map(entry).join("")}</section>`
        ).join("") || `<p class="hint">Nothing here yet.</p>`;
      });
  }

  /* ── Find: search projects, paintings and pages ─────────────────────────
     Opens with ⌘K, / or the "% find" button. Typing "stats" offers one command, which switches
     to the stats card. Nothing else runs in here. */
  let finder = null, finderInput = null;
  function buildFinder() {
    finder = document.createElement("dialog");
    finder.className = "finder";
    finder.setAttribute("aria-label", "Search the site");
    finder.innerHTML = `<div class="term">
      <div class="bar"><span>~/ayush — find</span><button type="button" class="term-x" aria-label="Close">esc</button></div>
      <div class="body">
        <label class="promptline"><span class="prompt">ayush ~ %</span><span class="cmd">find</span>
          <input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go"
            placeholder="type anything" aria-label="Search the site"
            role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="find-list"></label>
        <ul role="listbox" id="find-list"></ul>
        <div class="foot"><output></output> <span>· ↑↓ move · ↵ open · type stats for page speed</span></div>
      </div></div>`;
    document.body.appendChild(finder);
    const input = $("input", finder), list = $("#find-list", finder), out = $("output", finder);
    finderInput = input;
    let items = [], sel = 0;
    function draw() {
      const typed = input.value.trim().toLowerCase();
      const words = typed.split(/\s+/).filter(Boolean);
      const cmd = typed.length >= 2 && "stats".startsWith(typed) ? [{ k: "CMD", t: "stats", d: "open this page's speed stats", run: "stats" }] : [];
      let found = INDEX.filter((it) => { const hay = (it.k + " " + it.t + " " + it.d + " " + it.x).toLowerCase(); return words.every((w) => hay.includes(w)); });
      if (!words.length) found = found.filter((it) => it.k !== "PAINTING" || PAINTINGS.find((p) => p.title === it.t && p.featured));
      items = [...cmd, ...found.slice(0, 8 - cmd.length)];
      sel = Math.min(sel, Math.max(0, items.length - 1));
      list.innerHTML = items.map((h, i) => {
        const inner = `<span class="k-${h.k}">${h.k === "CMD" ? "RUN" : h.k}</span><span class="t">${esc(h.t)}</span><span class="d">${esc(h.d)}</span>`;
        return h.run
          ? `<li><a role="option" href="#" data-run="${h.run}" aria-selected="${i === sel}">${inner}</a></li>`
          : `<li><a role="option" href="${esc(h.u)}" aria-selected="${i === sel}"${/^https?:/.test(h.u) ? ' target="_blank" rel="noopener"' : ""}>${inner}</a></li>`;
      }).join("");
      out.textContent = !found.length ? (words.length ? "no matches" : "")
        : found.length + (found.length === 1 ? " match" : " matches") + (found.length > items.length - cmd.length ? `, showing ${items.length - cmd.length}` : "");
    }
    const toStats = () => { finder.close(); input.value = ""; draw(); openStats(); };
    input.addEventListener("input", () => { sel = 0; draw(); });
    input.addEventListener("keydown", (e) => {
      const n = items.length;
      if (e.key === "ArrowDown" && n) { sel = (sel + 1) % n; draw(); e.preventDefault(); }
      else if (e.key === "ArrowUp" && n) { sel = (sel - 1 + n) % n; draw(); e.preventDefault(); }
      else if (e.key === "Enter") {
        e.preventDefault();
        if (input.value.trim().toLowerCase() === "stats") return toStats();
        const pick = items[sel];
        if (!pick) return;
        if (pick.run) return toStats();
        $("a", list.children[sel]).click();
      }
    });
    list.addEventListener("click", (e) => { if (e.target.closest("[data-run]")) { e.preventDefault(); toStats(); } });
    $(".term-x", finder).addEventListener("click", () => finder.close());
    finder.addEventListener("click", (e) => { if (e.target === finder) finder.close(); });
    draw();
    terms.push(draw);
  }
  function openFinder() {
    if (statsCard && statsCard.open) statsCard.close();
    if (!finder) buildFinder();
    if (!finder.open) finder.showModal();
    finderInput.focus();
    finderInput.select();
  }

  /* ── Stats card: this page's speed, a Refresh button and a Speed test button ── */
  let statsCard = null;
  function buildStatsCard() {
    statsCard = document.createElement("dialog");
    statsCard.className = "finder stats-card";
    statsCard.setAttribute("aria-label", "This page's speed");
    statsCard.innerHTML = `<div class="term">
      <div class="bar"><span>~/ayush — stats</span><button type="button" class="term-x" aria-label="Close">esc</button></div>
      <div class="body">
        <div class="stats-out" aria-live="polite"></div>
        <div class="st-out" aria-live="polite"></div>
        <div class="st-actions">
          <button type="button" class="run" data-refresh>↻ refresh</button>
          <button type="button" class="run" data-speedtest>▸ speed test</button>
        </div>
      </div></div>`;
    document.body.appendChild(statsCard);
    const out = $(".stats-out", statsCard), test = $(".st-out", statsCard);
    $("[data-refresh]", statsCard).addEventListener("click", () => refreshStats());
    $("[data-speedtest]", statsCard).addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      if (testing) return;
      test.textContent = "";
      btn.disabled = true;
      await speedtest(test, () => {});
      btn.disabled = false;
      btn.textContent = "▸ run again";
    });
    out.addEventListener("click", (e) => {
      const row = e.target.closest(".srow");
      if (!row) return;
      const exp = row.nextElementSibling, open = row.getAttribute("aria-expanded") !== "true";
      row.setAttribute("aria-expanded", String(open));
      exp.hidden = !open;
    });
    $(".term-x", statsCard).addEventListener("click", () => statsCard.close());
    statsCard.addEventListener("click", (e) => { if (e.target === statsCard) statsCard.close(); });
  }
  let refreshing = false;
  async function refreshStats() {
    if (refreshing) return;
    refreshing = true;
    const out = $(".stats-out", statsCard), btn = $("[data-refresh]", statsCard);
    const rows = $(".stat-rows", out);
    if (rows) rows.classList.add("busy"); else out.innerHTML = `<div class="hint">measuring…</div>`;
    btn.disabled = true;
    const html = await statsBlock();
    out.innerHTML = html;
    out.classList.remove("fresh"); void out.offsetWidth; out.classList.add("fresh");
    btn.disabled = false;
    refreshing = false;
  }
  function openStats() {
    if (finder && finder.open) finder.close();
    if (!statsCard) buildStatsCard();
    if (!statsCard.open) statsCard.showModal();
    $("[data-refresh]", statsCard).focus();
    refreshStats();
  }

  $$(".find-pill:not([data-stats])").forEach((b) => b.addEventListener("click", () => openFinder()));
  $$("[data-stats]").forEach((b) => b.addEventListener("click", () => openStats()));
  document.addEventListener("keydown", (e) => {
    const mod = e.metaKey || e.ctrlKey, key = (e.key || "").toLowerCase();
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if (mod && key === "k") { e.preventDefault(); openFinder(); }
    else if (mod && key === "s") { e.preventDefault(); openStats(); }
    else if (key === "/" && !typing && !mod) { e.preventDefault(); openFinder(); }
  });

  /* ── Request more info about a project ──────────────────
     A static site can't send email by itself. If FORM_ENDPOINT is set (e.g. a Formspree form URL),
     the request is posted there and arrives in your inbox. If it's empty, "Send" opens the visitor's
     own email app with the message already written, addressed to you. */
  const CONTACT = { user: "ayush25sehgal", domain: "gmail.com", FORM_ENDPOINT: "" };
  let askDlg = null;
  function openAsk(project) {
    if (!askDlg) {
      askDlg = document.createElement("dialog");
      askDlg.className = "ask-dlg";
      askDlg.innerHTML = `<form method="dialog" novalidate>
        <h2 id="ask-title">Ask about a project</h2>
        <p class="ask-sub">Tell me what you'd like to know and I'll get back to you.</p>
        <label for="ask-msg">What are you looking for?</label>
        <textarea id="ask-msg" name="message" rows="5" required placeholder="e.g. How did you measure the speed-up? Is the code available?"></textarea>
        <label for="ask-from">Your email</label>
        <input id="ask-from" name="email" type="email" autocomplete="email" required placeholder="you@example.com">
        <p class="ask-err" role="alert" hidden></p>
        <p class="ask-note"></p>
        <div class="ask-actions"><button type="button" class="btn-sm" data-cancel>Cancel</button><button type="submit" class="btn">Send</button></div>
      </form>`;
      askDlg.setAttribute("aria-labelledby", "ask-title");
      document.body.appendChild(askDlg);
      $("[data-cancel]", askDlg).addEventListener("click", () => askDlg.close());
      $("form", askDlg).addEventListener("input", () => { $(".ask-err", askDlg).hidden = true; });
      askDlg.addEventListener("click", (e) => { if (e.target === askDlg) askDlg.close(); });
      $("form", askDlg).addEventListener("submit", async (e) => {
        e.preventDefault();
        const msg = $("#ask-msg", askDlg).value.trim(), from = $("#ask-from", askDlg).value.trim();
        const err = $(".ask-err", askDlg), proj = askDlg.dataset.project;
        if (!msg) { err.textContent = "Add a line about what you're looking for."; err.hidden = false; return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) { err.textContent = "Add an email I can reply to."; err.hidden = false; return; }
        err.hidden = true;
        const subject = `More info: ${proj}`;
        const body = `Project: ${proj}\nFrom: ${from}\n\n${msg}\n\n(Sent from ayushsehgal.com)`;
        if (CONTACT.FORM_ENDPOINT) {
          try {
            const r = await fetch(CONTACT.FORM_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ project: proj, email: from, message: msg, _subject: subject }) });
            if (!r.ok) throw new Error(r.status);
            $("form", askDlg).innerHTML = `<h2>Thanks!</h2><p class="ask-sub">Your question about ${esc(proj)} is on its way. I'll reply to ${esc(from)}.</p><div class="ask-actions"><button type="button" class="btn" onclick="this.closest('dialog').close()">Close</button></div>`;
            askDlg.dataset.sent = "1";
          } catch (x) { err.textContent = "That didn't go through. Please try again in a moment."; err.hidden = false; }
          return;
        }
        location.href = `mailto:${CONTACT.user}@${CONTACT.domain}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
        askDlg.close();
      });
    }
    if (askDlg.dataset.sent) { askDlg.remove(); askDlg = null; return openAsk(project); }
    askDlg.dataset.project = project;
    $("#ask-title", askDlg).textContent = `Ask about ${project}`;
    $(".ask-note", askDlg).textContent = CONTACT.FORM_ENDPOINT ? "" : "Send opens your email app with this message ready to go.";
    $(".ask-err", askDlg).hidden = true;
    askDlg.showModal();
    $("#ask-msg", askDlg).focus();
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-ask]");
    if (b) openAsk(b.dataset.ask);
  });

  /* ── PDF viewer: opens uploaded PDFs on the page. Small screens open them in a new tab instead,
     because phone browsers don't show PDFs well inside a page. ── */
  let pdfDlg = null;
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[data-pdf]");
    if (!a || matchMedia("(max-width: 700px)").matches || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    if (!pdfDlg) {
      pdfDlg = document.createElement("dialog");
      pdfDlg.className = "pdf-dlg";
      pdfDlg.innerHTML = `<div class="pdf-bar"><strong class="pdf-title"></strong>
        <span class="pdf-actions"><a class="btn-sm pdf-open" target="_blank" rel="noopener">Open in new tab</a>
        <button type="button" class="btn-sm" data-close aria-label="Close">✕</button></span></div>
        <iframe class="pdf-frame" title="PDF"></iframe>`;
      document.body.appendChild(pdfDlg);
      $("[data-close]", pdfDlg).addEventListener("click", () => pdfDlg.close());
      pdfDlg.addEventListener("click", (ev) => { if (ev.target === pdfDlg) pdfDlg.close(); });
      pdfDlg.addEventListener("close", () => { $(".pdf-frame", pdfDlg).src = "about:blank"; });
    }
    const href = a.getAttribute("href");
    $(".pdf-title", pdfDlg).textContent = a.dataset.title || "PDF";
    $(".pdf-open", pdfDlg).href = href;
    $(".pdf-frame", pdfDlg).title = a.dataset.title || "PDF";
    $(".pdf-frame", pdfDlg).src = href;
    pdfDlg.showModal();
  });

  /* ── Email: shown only when asked, and never written whole in the page source ── */
  $$("[data-email]").forEach((btn) => {
    const out = document.getElementById(btn.getAttribute("aria-controls"));
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      if (open && !out.textContent) out.textContent = btn.dataset.u + "@" + btn.dataset.d;
      out.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
    });
  });

  /* ── % stats: this page's speed, printed like a benchmark ─────────────────
     Size and requests are compared with the HTTP Archive Web Almanac 2024 desktop medians;
     server and reload with Google's "good" lines (0.8 s, 2.5 s); latency with the 100 ms
     "feels instant" line. */
  const fmtBytes = (b) => b < 1024 ? b + " B" : b < 1024 * 1024 ? Math.round(b / 1024) + " KB" : (b / 1048576).toFixed(1) + " MB";
  const fmtMs = (ms) => ms < 10 ? ms.toFixed(1) + " ms" : ms < 1000 ? Math.round(ms) + " ms" : (ms / 1000).toFixed(1) + " s";
  /* Every line is a fresh measurement each time stats runs: the three timings are live checks
     against the server, and size and requests count everything this visit has downloaded so far,
     including those checks (the 2 MB speed-test file is left out). */
  const STATS = [
    { k: "size", label: "size", typical: 2652 * 1024, vs: "of a typical page", fmt: fmtBytes, grow: true,
      why: "Everything downloaded during this visit so far: the page, styles, scripts, images, and the small checks each stats run makes. A typical web page downloads about 2.6 MB just to load." },
    { k: "reqs", label: "requests", typical: 71, vs: "of a typical page", fmt: String, grow: true,
      why: "How many separate files your browser has fetched during this visit, including each stats run's checks. A typical page makes about 71 just to load." },
    { k: "lat", label: "latency", typical: 100, vs: "of the 100 ms line", fmt: fmtMs,
      why: "How long a tiny request takes to reach this site's server and come back, measured just now (the middle of 3 tries). Under 100 ms feels instant." },
    { k: "srv", label: "server", typical: 800, vs: "of the 0.8 s line", fmt: fmtMs,
      why: "How long the server takes to start answering a fresh request for this page, measured just now (time to first byte). Under 0.8 seconds is good." },
    { k: "rel", label: "reload", typical: 2500, vs: "of the 2.5 s line", fmt: fmtMs,
      why: "How long it takes right now to download this page's own files again, fresh from the server. Google's line for a good load is 2.5 seconds." }
  ];
  /* Live checks: a few tiny requests and a fresh download of this page's own files. */
  async function liveChecks() {
    const now = () => performance.now(), tag = () => "probe=" + Date.now() + "-" + Math.random().toString(36).slice(2, 7);
    const pings = [];
    for (let i = 0; i < 3; i++) {
      const t = now();
      await fetch(`assets/ping.txt?${tag()}`, { cache: "no-store" }).then((r) => r.text());
      pings.push(now() - t);
    }
    pings.sort((a, b) => a - b);
    const page = new URL(location.pathname || "/", location.href);
    page.search = tag();
    const t0 = now();
    await fetch(page.href, { cache: "no-store" }).then((r) => r.text());
    const tPage = now() - t0;
    const e = performance.getEntriesByName(page.href).pop();
    const srv = e && e.responseStart > 0 ? e.responseStart - (e.requestStart || e.startTime) : tPage;
    const files = [page.pathname, "assets/site.css", "assets/site.js", "data/projects.json"].map((u) => `${u}?${tag()}`);
    const t1 = now();
    await Promise.all(files.map((u) => fetch(u, { cache: "no-store" }).then((r) => r.arrayBuffer())));
    return { lat: pings[1], srv, rel: now() - t1 };
  }
  function measure() {
    const out = {};
    if (!window.performance || !performance.getEntriesByType) return out;
    const nav = performance.getEntriesByType("navigation")[0];
    if (!nav) return out;
    const res = performance.getEntriesByType("resource").filter((e) => !/speedtest\.bin/.test(e.name));
    const size = [nav, ...res].reduce((s, e) => s + (e.transferSize || e.encodedBodySize || 0), 0);
    if (size > 0) out.size = size;
    out.reqs = res.length + 1;
    const paint = performance.getEntriesByType("paint").find((e) => e.name === "first-contentful-paint");
    if (paint) out.fcp = paint.startTime;
    out.load = (nav.loadEventStart || performance.now()) - nav.startTime;
    if (nav.responseStart > 0) out.ttfb = nav.responseStart - nav.startTime;
    return out;
  }
  const bar = (f) => { const n = Math.max(0, Math.min(10, Math.round(f * 10))); return "▓".repeat(n) + "░".repeat(10 - n); };
  const pctOf = (f) => { const p = f * 100; return p < 1 ? "<1%" : Math.round(p) + "%"; };

  /* Each run shows how every line moved since the previous run. */
  let lastStats = null;
  async function statsBlock() {
    const live = await liveChecks().catch(() => ({}));
    const m = Object.assign(measure(), live), prev = lastStats;
    const delta = (s) => {
      if (!prev || prev[s.k] == null) return "";
      const d = m[s.k] - prev[s.k];
      if (s.grow) return d > 0 ? ` <span class="sd">+${esc(s.fmt(d))}</span>` : "";
      if (Math.abs(d) < 0.05) return ` <span class="sd">±0 ms</span>`;
      return ` <span class="${d < 0 ? "sd" : "su"}">${d < 0 ? "↓" : "↑"}${esc(fmtMs(Math.abs(d)))}</span>`;
    };
    const rows = STATS.filter((s) => m[s.k] != null).map((s) => {
      const f = m[s.k] / s.typical;
      return `<li><button type="button" class="srow" aria-expanded="false">
          <span class="sk">${s.label}</span><span class="sv">${esc(s.fmt(m[s.k]))}</span>
          <span class="sb" aria-hidden="true">${bar(f)}</span><span class="sp">${pctOf(f)} ${s.vs}${delta(s)}</span></button>
        <div class="sexp" hidden># ${esc(s.why)}</div></li>`;
    }).join("");
    lastStats = m;
    const at = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
    return `<ul class="stat-rows">${rows}</ul>
      <div class="hint"># measured at ${esc(at)}${m.fcp != null ? ` · when the page first loaded: first paint ${esc(fmtMs(m.fcp))}, load ${esc(fmtMs(m.load))}` : ""}</div>
      <div class="hint"># click a line to see what it measures</div>`;
  }

  /* Speed test: only runs when asked. Latency = median of 5 one-byte requests; download = a 2 MB file. */
  let testing = false;
  async function speedtest(box, onUpdate) {
    const line = (t, cls) => { const d = document.createElement("div"); if (cls) d.className = cls; d.textContent = t; box.appendChild(d); onUpdate(); return d; };
    if (testing) { line("speedtest: already running", "hint"); return; }
    testing = true;
    try {
      const l1 = line("latency     measuring…");
      const pings = [];
      for (let i = 0; i < 5; i++) {
        const t = performance.now();
        await fetch(`assets/ping.txt?${Date.now()}-${i}`, { cache: "no-store" }).then((r) => r.text());
        pings.push(performance.now() - t);
      }
      pings.sort((x, y) => x - y);
      const latency = pings[2];
      l1.textContent = `latency     ${fmtMs(latency)}`;
      const l2 = line("download    ░░░░░░░░░░   0%");
      const t0 = performance.now();
      const r = await fetch(`assets/speedtest.bin?t=${Date.now()}`, { cache: "no-store" });
      const reader = r.body.getReader(), total = 2097152;
      let got = 0, tFirst = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!tFirst) tFirst = performance.now();
        got += value.length;
        l2.textContent = `download    ${bar(got / total)}  ${String(Math.round((got / total) * 100)).padStart(3)}%`;
      }
      const secs = Math.max(0.001, (performance.now() - (tFirst || t0)) / 1000);
      const mbps = (got * 8) / secs / 1e6;
      l2.textContent = `download    ${mbps >= 100 ? Math.round(mbps) : mbps.toFixed(1)} Mbps`;
      line("# measured to this site's server, using a 2 MB test file", "hint");
    } catch (x) {
      line("speedtest: couldn't finish. Check your connection and run it again.", "err");
    }
    testing = false;
  }
})();
