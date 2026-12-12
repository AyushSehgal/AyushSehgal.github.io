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
    { k: "PAGE", t: "Teaching", d: "math, CS and drums tutoring", x: "teach tutor book class drums", u: "teaching.html" },
    { k: "PAGE", t: "GitHub", d: "github.com/AyushSehgal", x: "code repos", u: "https://github.com/AyushSehgal/" },
    { k: "PAGE", t: "LinkedIn", d: "linkedin.com/in/ayush-sehgal", x: "cv resume work", u: "https://www.linkedin.com/in/ayush-sehgal" }
  ];
  let INDEX = indexOf();
  const terms = [];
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
    terms.push(draw);
    return input;
  }
  $$("[data-term]").forEach((el) => mountTerm(el, false));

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
  $$(".find-pill:not([data-stats])").forEach((b) => b.addEventListener("click", openFinder));
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName);
    if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing)) { e.preventDefault(); openFinder(); }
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
     first paint, load and server with Google's "good" lines (1.8 s, 2.5 s, 0.8 s). */
  const fmtBytes = (b) => b < 1024 ? b + " B" : b < 1024 * 1024 ? Math.round(b / 1024) + " KB" : (b / 1048576).toFixed(1) + " MB";
  const fmtMs = (ms) => ms < 1000 ? Math.round(ms) + " ms" : (ms / 1000).toFixed(1) + " s";
  const STATS = [
    { k: "size", label: "size", typical: 2652 * 1024, vs: "of a typical page", fmt: fmtBytes,
      why: "Everything this page downloaded to show you: the HTML, styles, scripts and images. A typical web page downloads about 2.6 MB." },
    { k: "reqs", label: "requests", typical: 71, vs: "of a typical page", fmt: String,
      why: "How many separate files your browser had to fetch. Each one is a round trip, so fewer is faster. A typical page makes about 71." },
    { k: "fcp", label: "first paint", typical: 1800, vs: "of the 1.8 s line", fmt: fmtMs,
      why: "How long until anything first appeared on your screen. Google counts under 1.8 seconds as good." },
    { k: "load", label: "load", typical: 2500, vs: "of the 2.5 s line", fmt: fmtMs,
      why: "How long until the page and everything it needs finished loading. Google's line for a good load is 2.5 seconds." },
    { k: "ttfb", label: "server", typical: 800, vs: "of the 0.8 s line", fmt: fmtMs,
      why: "How long the server took to start answering after your browser asked (time to first byte). Under 0.8 seconds is good." }
  ];
  function measure() {
    const out = {};
    if (!window.performance || !performance.getEntriesByType) return out;
    const nav = performance.getEntriesByType("navigation")[0];
    if (!nav) return out;
    const res = performance.getEntriesByType("resource").filter((e) => !/speedtest\.bin|ping\.txt/.test(e.name));
    const size = [nav, ...res].reduce((s, e) => s + (e.transferSize || e.encodedBodySize || 0), 0);
    if (size > 0) out.size = size;
    out.reqs = res.length + 1;
    const paint = performance.getEntriesByType("paint").find((e) => e.name === "first-contentful-paint");
    if (paint) out.fcp = paint.startTime;
    out.load = (nav.loadEventStart || performance.now()) - nav.startTime;
    if (nav.responseStart > 0) out.ttfb = nav.responseStart - nav.startTime;
    return out;
  }
  let snapshot = null; /* taken once the page has loaded, so later clicks don't change the numbers */
  document.readyState === "complete" ? setTimeout(() => { snapshot = measure(); }, 0)
    : addEventListener("load", () => setTimeout(() => { snapshot = measure(); }, 0));
  const bar = (f) => { const n = Math.max(0, Math.min(10, Math.round(f * 10))); return "▓".repeat(n) + "░".repeat(10 - n); };
  const pctOf = (f) => { const p = f * 100; return p < 1 ? "<1%" : Math.round(p) + "%"; };

  let statsDlg = null;
  function openStats() {
    if (!statsDlg) {
      statsDlg = document.createElement("dialog");
      statsDlg.className = "finder stats-dlg";
      statsDlg.setAttribute("aria-label", "This page's speed stats");
      statsDlg.innerHTML = `<div class="term">
        <div class="bar"><span>~/ayush — stats</span><button type="button" class="term-x" aria-label="Close">esc</button></div>
        <div class="body">
          <div class="cmdline"><span class="prompt">ayush ~ %</span> <span class="cmd">stats</span></div>
          <ul class="stat-rows"></ul>
          <div class="hint"># click a line to see what it measures</div>
          <div class="cmdline st-run"><span class="prompt">ayush ~ %</span> <span class="cmd">speedtest</span>
            <button type="button" class="run" data-speedtest>▸ run</button></div>
          <div class="st-out" aria-live="polite"></div>
        </div></div>`;
      document.body.appendChild(statsDlg);
      $(".term-x", statsDlg).addEventListener("click", () => statsDlg.close());
      statsDlg.addEventListener("click", (e) => { if (e.target === statsDlg) statsDlg.close(); });
      $(".stat-rows", statsDlg).addEventListener("click", (e) => {
        const row = e.target.closest(".srow");
        if (!row) return;
        const exp = row.nextElementSibling, open = row.getAttribute("aria-expanded") !== "true";
        row.setAttribute("aria-expanded", String(open));
        exp.hidden = !open;
      });
      $("[data-speedtest]", statsDlg).addEventListener("click", runSpeedtest);
    }
    const m = snapshot || measure();
    $(".stat-rows", statsDlg).innerHTML = STATS.filter((s) => m[s.k] != null).map((s) => {
      const f = m[s.k] / s.typical;
      return `<li><button type="button" class="srow" aria-expanded="false">
          <span class="sk">${s.label}</span><span class="sv">${esc(s.fmt(s.k === "size" ? m[s.k] : m[s.k]))}</span>
          <span class="sb" aria-hidden="true">${bar(f)}</span><span class="sp">${pctOf(f)} ${s.vs}</span></button>
        <div class="sexp" hidden># ${esc(s.why)}</div></li>`;
    }).join("");
    if (!statsDlg.open) statsDlg.showModal();
    $("[data-speedtest]", statsDlg).focus();
  }
  $$("[data-stats]").forEach((b) => b.addEventListener("click", openStats));

  /* Speed test: only runs when asked. Latency = median of 5 one-byte requests; download = a 2 MB file. */
  async function runSpeedtest(e) {
    const btn = e.currentTarget, out = $(".st-out", statsDlg);
    if (btn.dataset.busy) return;
    btn.dataset.busy = "1";
    btn.textContent = "running…";
    const line = (t, cls) => { const d = document.createElement("div"); if (cls) d.className = cls; d.textContent = t; out.appendChild(d); return d; };
    out.textContent = "";
    try {
      const l1 = line("measuring latency…");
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
    btn.textContent = "▸ run again";
    delete btn.dataset.busy;
  }
})();
