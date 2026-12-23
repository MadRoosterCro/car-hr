(() => {
  "use strict";

  const POSITIONS_URL = "./data/positions.json";
  const THEME_KEY = "theme";
  const HITS_URL = "https://count.car.hr";
  const HITS_SEEN_KEY = "carhr:hits-seen";

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value == null) continue;
      if (key === "class") node.className = String(value);
      else if (key === "text") node.textContent = String(value);
      else node.setAttribute(key, String(value));
    }
    for (const child of children) node.append(child);
    return node;
  }

  const MONTHS = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  // "2024-06" -> "Jun 2024"; "Present"/"Now" -> "Present".
  function formatMonth(value) {
    const v = String(value ?? "").trim();
    if (!v) return "";
    if (/^(present|now)$/i.test(v)) return "Present";
    const [year, month] = v.split("-");
    const mi = Number(month);
    if (!year || !mi || mi < 1 || mi > 12) return v;
    return `${MONTHS[mi - 1]} ${year}`;
  }

  // A single client engagement (or, for direct jobs, just a description + stack).
  function renderEngagement(item, headless) {
    const client = String(item?.client ?? "").trim();
    const title = String(item?.title ?? "").trim();
    const location = String(item?.location ?? "").trim();
    const description = String(item?.description ?? "").trim();
    const stack = Array.isArray(item?.stack)
      ? item.stack.map((s) => String(s ?? "").trim()).filter(Boolean)
      : [];

    const node = el("div", { class: "xpEng" });

    if (!headless && (client || title || location)) {
      const head = el("h4", { class: "xpEngHead" });
      if (client) head.append(el("span", { class: "xpClient", text: client }));
      const meta = [title, location].filter(Boolean).join(" · ");
      if (meta) {
        head.append(
          el("span", {
            class: "xpEngMeta",
            text: (client ? " · " : "") + meta,
          }),
        );
      }
      node.append(head);
    }

    if (description) {
      node.append(el("div", { class: "xpEngDesc", text: description }));
    }
    if (stack.length > 0) {
      node.append(el("div", { class: "xpEngStack", text: stack.join(" · ") }));
    }

    return node;
  }

  function renderPositions(container, positions) {
    container.replaceChildren();

    if (!Array.isArray(positions) || positions.length === 0) {
      container.append(
        el("p", { class: "muted", text: "No positions to show yet." }),
      );
      return;
    }

    for (const job of positions) {
      const employer = String(job?.employer ?? "").trim();
      const role = String(job?.role ?? "").trim();
      const note = String(job?.note ?? "").trim();
      const range = [formatMonth(job?.start), formatMonth(job?.end)]
        .filter(Boolean)
        .join(" – ");

      const head = el("div", { class: "xpGroupHead" }, [
        el("div", { class: "xpHeadTop" }, [
          el("h3", { class: "xpRole", text: role || employer || "Role" }),
          el("div", { class: "xpDate", text: range }),
        ]),
      ]);
      const employerLine = [employer, note].filter(Boolean).join(" · ");
      if (employerLine) {
        head.append(el("div", { class: "xpEmployer", text: employerLine }));
      }

      const group = el("div", { class: "xpGroup", "data-reveal": "" }, [head]);

      const engagements = Array.isArray(job?.engagements)
        ? job.engagements
        : [];
      const body = el("div", { class: "xpEngagements" });
      if (engagements.length > 0) {
        for (const e of engagements) body.append(renderEngagement(e, false));
      } else {
        body.append(renderEngagement(job, true));
      }
      if (body.children.length > 0) group.append(body);

      container.append(group);
    }
  }

  // Hides only elements below the viewport, so nothing visible on load flashes.
  // Returns observe(nodes) so rows added after the positions fetch can join.
  function createRevealer() {
    if (!("IntersectionObserver" in window)) return () => {};

    const observer = new IntersectionObserver(
      (entries, obs) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("isVisible");
          obs.unobserve(entry.target);
        }
      },
      { threshold: 0.1, rootMargin: "0px 0px -5% 0px" },
    );

    return (nodes) => {
      for (const node of nodes) {
        if (node.dataset.revealBound) continue;
        node.dataset.revealBound = "1";
        if (node.getBoundingClientRect().top < window.innerHeight) continue;
        node.classList.add("willReveal");
        observer.observe(node);
      }
    };
  }

  // Theme preference: "light", "dark", or "system" (default). The inline
  // script in <head> applies it before first paint; this keeps it in sync.
  function initThemeSwitch() {
    const group = document.getElementById("themeSwitch");
    if (!group) return;

    const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
    const readPreference = () => {
      try {
        const saved = localStorage.getItem(THEME_KEY);
        return saved === "light" || saved === "dark" ? saved : "system";
      } catch {
        return "system";
      }
    };
    const apply = (preference) => {
      const dark =
        preference === "dark" ||
        (preference === "system" && systemDark.matches);
      if (dark) document.documentElement.setAttribute("data-theme", "dark");
      else document.documentElement.removeAttribute("data-theme");
    };

    let preference = readPreference();
    const current = group.querySelector(`input[value="${preference}"]`);
    if (current) current.checked = true;
    group.dataset.choice = preference;
    apply(preference);

    group.addEventListener("change", (event) => {
      preference = event.target.value;
      try {
        localStorage.setItem(THEME_KEY, preference);
      } catch {
        // Storage can be blocked; the choice still applies for this visit.
      }
      group.dataset.choice = preference;
      if (document.startViewTransition) {
        document.startViewTransition(() => apply(preference));
      } else {
        apply(preference);
      }
    });
    systemDark.addEventListener("change", () => apply(preference));

    group.hidden = false;
  }

  // Header hairline once scrolled, and aria-current on the nav link whose
  // section crosses the middle of the viewport.
  function initNav() {
    const nav = document.querySelector(".nav");
    if (nav) {
      const sync = () => nav.classList.toggle("isScrolled", window.scrollY > 8);
      sync();
      window.addEventListener("scroll", sync, { passive: true });
    }

    if (!("IntersectionObserver" in window)) return;
    const linkBySection = new Map();
    for (const link of document.querySelectorAll('.navLinks a[href^="#"]')) {
      const section = document.getElementById(
        link.getAttribute("href").slice(1),
      );
      if (section) linkBySection.set(section, link);
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const link = linkBySection.get(entry.target);
          if (entry.isIntersecting) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const section of linkBySection.keys()) observer.observe(section);
  }

  // Project cards expand in place; several can be open at once.
  // Cards sharing a grid row open to the same height, that of the tallest.
  // Closed bodies are clipped, not collapsed, so they can be measured too.
  function equalizeProjectRows(grid) {
    const bodies = Array.from(grid.querySelectorAll(".projectBody"));
    for (const body of bodies) body.style.minHeight = "";
    const columns =
      getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    if (columns < 2) return;
    const heights = bodies.map((body) => body.getBoundingClientRect().height);
    bodies.forEach((body, i) => {
      const start = i - (i % columns);
      const tallest = Math.max(...heights.slice(start, start + columns));
      body.style.minHeight = `${tallest}px`;
    });
  }

  function initProjectCards() {
    const setOpen = (card, open) => {
      card.dataset.open = String(open);
      card
        .querySelector(".projectToggle")
        .setAttribute("aria-expanded", String(open));
    };

    for (const card of document.querySelectorAll(".projectCard")) {
      const toggle = card.querySelector(".projectToggle");
      if (!toggle) continue;
      toggle.addEventListener("click", () =>
        setOpen(card, card.dataset.open !== "true"),
      );
      card.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || card.dataset.open !== "true") return;
        setOpen(card, false);
        toggle.focus();
      });
      // Deep link: car.hr/#sonda opens that card.
      if (window.location.hash === `#${card.id}`) setOpen(card, true);
    }

    const grid = document.querySelector(".projectGrid");
    if (!grid) return;
    equalizeProjectRows(grid);
    window.addEventListener("resize", () => equalizeProjectRows(grid));
    // Web fonts change how the text wraps.
    document.fonts?.ready.then(() => equalizeProjectRows(grid));
  }

  // Visitor counter (see worker/). Quiet by design: a faint footer number plus
  // a console line. Failures are swallowed so a dead endpoint logs nothing.
  async function loadHitCount() {
    const node = document.getElementById("hits");
    if (!node) return;

    const today = new Date().toISOString().slice(0, 10);
    let countedToday = false;
    try {
      countedToday = window.localStorage.getItem(HITS_SEEN_KEY) === today;
    } catch {
      // Storage can throw (Safari private mode). The Worker dedupes by hashed
      // IP anyway, so a missed local flag only costs one extra request.
    }

    try {
      const res = countedToday
        ? await fetch(HITS_URL, { cache: "no-store" })
        : await fetch(`${HITS_URL}/hit`, { method: "POST", cache: "no-store" });
      if (!res.ok) return;

      const { total, counted } = await res.json();
      if (!Number.isFinite(total) || total <= 0) return;

      try {
        window.localStorage.setItem(HITS_SEEN_KEY, today);
      } catch {
        // Same as above; the flag is an optimisation, not a correctness need.
      }

      const pretty = total.toLocaleString("en-US");
      node.textContent = ` · ${pretty}`;
      node.title = `${pretty} visits`;
      node.hidden = false;

      console.log(
        `%ccar.hr%c  ${counted ? `you are visitor no. ${pretty}` : `${pretty} visits so far`}`,
        "font-weight:700;letter-spacing:0.08em",
        "color:#5b6170",
      );
    } catch {
      // Offline, blocked, or the Worker is down: leave the footer as-is.
    }
  }

  async function load() {
    const year = document.getElementById("year");
    if (year) year.textContent = String(new Date().getFullYear());

    initThemeSwitch();
    initNav();
    initProjectCards();

    // Fire-and-forget: the counter must never delay or block the page content.
    void loadHitCount();

    const observe = createRevealer();
    observe(Array.from(document.querySelectorAll("[data-reveal]")));

    const container = document.getElementById("positions");
    if (!container) return;

    try {
      const res = await fetch(POSITIONS_URL, { cache: "no-cache" });
      if (!res.ok) throw new Error(`Failed to load positions (${res.status})`);
      const data = await res.json();
      renderPositions(container, Array.isArray(data) ? data : []);
      container.removeAttribute("aria-busy");
      observe(Array.from(container.querySelectorAll("[data-reveal]")));
      // The rows just pushed later sections down; return to the linked one.
      document
        .getElementById(window.location.hash.slice(1))
        ?.scrollIntoView({ behavior: "instant" });
    } catch (err) {
      container.removeAttribute("aria-busy");
      container.replaceChildren(
        el("p", {
          class: "muted",
          role: "status",
          text: "Positions unavailable right now.",
        }),
      );
      // Keep a console signal for debugging without impacting UI.
      console.warn(err);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load, { once: true });
  } else {
    load();
  }
})();
