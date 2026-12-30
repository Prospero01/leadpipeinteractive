(function () {
  const state = {
    site: null,
    projects: [],
    tab: "home",
    category: "all",
    member: "all",
    viewMode: "grid",
    search: "",
    slideIndex: 0
  };

  async function loadJson(path, key) {
    try {
      const res = await fetch(path, { cache: "no-store" });
      if (!res.ok) throw new Error(res.status);
      return await res.json();
    } catch (_) {
      return window.LEADPIPE_FALLBACK ? window.LEADPIPE_FALLBACK[key] : null;
    }
  }

  function esc(v) {
    return String(v ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function statusCls(s) {
    const t = (s || "").toLowerCase();
    if (t.includes("released")) return "st-released";
    if (t.includes("wip") || t.includes("dev")) return "st-wip";
    if (t.includes("test")) return "st-test";
    return "";
  }

  function renderChrome() {
    const s = state.site.studio;
    document.title = `${s.name} - ${s.slogan}`;
    document.getElementById("brand-slogan").textContent = s.slogan;
    document.getElementById("footer-slogan").textContent = s.slogan;
    document.getElementById("footer-copy").textContent = s.copyright;

    document.getElementById("util-links").innerHTML = state.site.platforms
      .map(p => `<a href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.name)}</a>`)
      .join("");
  }

  function renderShowcase() {
    const featured = state.projects.filter(p => p.featured);
    if (!featured.length) return;
    if (state.slideIndex >= featured.length) state.slideIndex = 0;

    const current = featured[state.slideIndex];
    const stage = document.getElementById("showcase-stage");
    stage.style.borderTop = `3px solid ${current.accent || "#df7d16"}`;
    if (current.image) {
      stage.style.backgroundImage = `linear-gradient(180deg, rgba(16,19,23,0.2) 0%, rgba(12,14,18,0.92) 82%), url('${current.image}')`;
    } else {
      stage.style.backgroundImage = "";
    }

    stage.innerHTML = `
      <div class="stage-kicker">${esc(current.game)} / ${esc(current.version)} / Lead: ${esc(current.leadName)}</div>
      <h3>${esc(current.title)}</h3>
      <p>${esc(current.summary)}</p>
      <div class="showcase-actions">
        <button type="button" class="btn primary" id="stage-inspect-btn">View Details</button>
        <a class="btn" href="${esc(current.url)}" target="_blank" rel="noopener">${esc(current.platform)} &rarr;</a>
      </div>
    `;

    document.getElementById("stage-inspect-btn").addEventListener("click", () => openModal(current.id));

    const rail = document.getElementById("showcase-rail");
    rail.innerHTML = featured.map((item, idx) => `
      <button type="button" class="rail-item ${idx === state.slideIndex ? "active" : ""}" data-slide="${idx}">
        <strong>${esc(item.shortTitle || item.title)}</strong>
        <span>${esc(item.game)} / ${esc(item.status)}</span>
      </button>
    `).join("");

    rail.querySelectorAll(".rail-item").forEach(btn => {
      btn.addEventListener("click", () => {
        state.slideIndex = Number(btn.dataset.slide);
        renderShowcase();
      });
    });
  }

  function renderMoreModsBanner() {
    const b = state.site.moreModsBanner;
    if (!b) return;
    const banner = document.getElementById("more-mods-banner");
    banner.innerHTML = `
      <div class="more-mods-copy">
        <div class="more-mods-kicker">${esc(b.kicker)}</div>
        <h3>${esc(b.title)}</h3>
        <p>${esc(b.body)}</p>
      </div>
      <div class="more-mods-interactive">
        <div class="more-mods-choices">
          ${b.choices.map(c => `
            <a class="more-choice-btn" href="${esc(c.url)}" target="_blank" rel="noopener" data-hover-line="${esc(c.hoverLine)}">
              ${esc(c.label)} &rarr;
            </a>
          `).join("")}
        </div>
        <div class="more-mods-whisper" id="more-mods-whisper" aria-live="polite"></div>
      </div>
    `;

    const whisper = document.getElementById("more-mods-whisper");
    banner.querySelectorAll(".more-choice-btn").forEach(btn => {
      const show = () => {
        whisper.textContent = btn.dataset.hoverLine;
        whisper.classList.add("visible");
      };
      const hide = () => {
        whisper.classList.remove("visible");
      };
      btn.addEventListener("mouseenter", show);
      btn.addEventListener("focus", show);
      btn.addEventListener("mouseleave", hide);
      btn.addEventListener("blur", hide);
    });
  }

  function getFilteredProjects() {
    const q = state.search.trim().toLowerCase();
    return state.projects.filter(p => {
      if (state.category !== "all" && p.category !== state.category) return false;
      if (state.member !== "all" && p.leadId !== state.member) return false;
      if (!q) return true;
      const hay = [p.title, p.game, p.leadName, p.platform, p.summary, ...(p.tags || [])].join(" ").toLowerCase();
      return hay.includes(q);
    });
  }

  function renderProjects() {
    const list = getFilteredProjects();
    const container = document.getElementById("projects-container");

    if (!list.length) {
      container.innerHTML = `<div class="empty-msg">No matching releases found.</div>`;
      return;
    }

    if (state.viewMode === "table") {
      container.innerHTML = `
        <table class="archive-table">
          <thead>
            <tr>
              <th>Title</th>
              <th>Target</th>
              <th>Lead</th>
              <th>Status</th>
              <th>Link</th>
            </tr>
          </thead>
          <tbody>
            ${list.map(p => `
              <tr>
                <td><span class="tbl-title" data-open="${esc(p.id)}">${esc(p.title)}</span></td>
                <td>${esc(p.game)}</td>
                <td>${esc(p.leadName)}</td>
                <td><span class="tag-status ${statusCls(p.status)}">${esc(p.status)}</span></td>
                <td><a class="btn" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.platform)}</a></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      `;
    } else {
      container.innerHTML = `<div class="project-grid">
        ${list.map(p => {
          const thumbStyle = p.image
            ? `background-image: linear-gradient(180deg, rgba(16,19,23,0.12) 0%, rgba(16,19,23,0.9) 100%), url('${esc(p.image)}'); border-top: 2px solid ${esc(p.accent || "#df7d16")};`
            : `border-top: 2px solid ${esc(p.accent || "#df7d16")};`;
          return `
            <article class="project-card">
              <div class="card-thumb" style="${thumbStyle}">
                <span class="thumb-engine">${esc(p.engine)}</span>
                <span class="tag-status ${statusCls(p.status)}">${esc(p.status)}</span>
              </div>
              <div class="card-content">
                <h3 class="card-title">${esc(p.title)}</h3>
                <div class="card-meta">${esc(p.game)} / Lead: <strong>${esc(p.leadName)}</strong> / ${esc(p.date)}</div>
                <p class="card-desc">${esc(p.summary)}</p>
              </div>
              <div class="card-foot">
                <button type="button" class="btn" data-open="${esc(p.id)}">Specs</button>
                <a class="btn primary" href="${esc(p.url)}" target="_blank" rel="noopener">${esc(p.platform)} &rarr;</a>
              </div>
            </article>
          `;
        }).join("")}
      </div>`;
    }

    container.querySelectorAll("[data-open]").forEach(el => {
      el.addEventListener("click", () => openModal(el.dataset.open));
    });
  }

  function renderSidebar() {
    document.getElementById("sidebar-hubs").innerHTML = state.site.platforms.map(p => `
      <a class="hub-link" href="${esc(p.url)}" target="_blank" rel="noopener">
        <div>
          <strong>${esc(p.name)}</strong>
          <span>${esc(p.subtitle)}</span>
        </div>
        <span class="hub-arrow">&rarr;</span>
      </a>
    `).join("");

    document.getElementById("sidebar-socials").innerHTML = state.site.socials.map(s => `
      <a class="hub-link" href="${esc(s.url)}" target="_blank" rel="noopener">
        <div>
          <strong>${esc(s.network)} / ${esc(s.owner)}</strong>
          <span>${esc(s.handle)}</span>
        </div>
        <span class="hub-arrow">&rarr;</span>
      </a>
    `).join("");

    document.getElementById("sidebar-roster").innerHTML = state.site.team.map(m => `
      <div class="roster-card">
        <div class="roster-top">
          <span class="roster-name">${esc(m.handle)}</span>
          <button type="button" class="btn" data-filter-member="${esc(m.id)}">Projects</button>
        </div>
        <div class="roster-role">${esc(m.role)}</div>
        <div class="roster-focus">${esc(m.focus)}</div>
      </div>
    `).join("");

    document.querySelectorAll("[data-filter-member]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.member = btn.dataset.filterMember;
        document.getElementById("member-select").value = state.member;
        switchTab("projects");
        renderProjects();
      });
    });
  }

  function renderCrewView() {
    document.getElementById("crew-grid").innerHTML = state.site.team.map(m => `
      <article class="crew-dossier">
        <h3>${esc(m.handle)}</h3>
        <div class="roster-role">${esc(m.role)}</div>
        <p style="font-size:12px; color:var(--ink-main);">${esc(m.focus)}</p>
        <div class="crew-skills">
          ${m.skills.map(s => `<span class="mini-tag">${esc(s)}</span>`).join("")}
        </div>
        <div style="display:flex; flex-wrap:wrap; gap:6px; margin-top:4px;">
          ${m.links.map(l => `<a class="btn" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} &rarr;</a>`).join("")}
        </div>
      </article>
    `).join("");
  }

  function switchTab(tab) {
    state.tab = tab;
    document.querySelectorAll(".nav-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));

    const names = { home: "HOME", projects: "PROJECTS", team: "TEAM" };
    document.getElementById("crumb-current").textContent = names[tab] || "HOME";

    document.getElementById("sec-showcase").style.display = tab === "home" ? "" : "none";
    document.getElementById("sec-projects").style.display = (tab === "home" || tab === "projects") ? "" : "none";
    document.getElementById("more-mods-banner").style.display = (tab === "home" || tab === "projects") ? "" : "none";
    document.getElementById("sec-crew").style.display = tab === "team" ? "" : "none";
  }

  function openModal(id) {
    const p = state.projects.find(x => x.id === id);
    if (!p) return;

    document.getElementById("m-title").textContent = p.title;
    document.getElementById("m-specs").innerHTML = `
      <div><span>Lead</span><strong>${esc(p.leadName)}</strong></div>
      <div><span>Target</span><strong>${esc(p.game)}</strong></div>
      <div><span>Engine</span><strong>${esc(p.engine)}</strong></div>
      <div><span>Version</span><strong>${esc(p.version)}</strong></div>
      <div><span>Status</span><strong>${esc(p.status)}</strong></div>
      <div><span>Date</span><strong>${esc(p.date)}</strong></div>
    `;
    document.getElementById("m-summary").textContent = p.summary;
    document.getElementById("m-bullets").innerHTML = (p.specs || []).map(s => `<li>${esc(s)}</li>`).join("");
    const link = document.getElementById("m-link");
    link.href = p.url;
    link.textContent = `Open on ${p.platform} ->`;

    document.getElementById("modal-bg").classList.add("open");
  }

  function closeModal() {
    document.getElementById("modal-bg").classList.remove("open");
  }

  function bindEvents() {
    document.querySelectorAll(".nav-tab").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll("[data-cat]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-cat]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        state.category = btn.dataset.cat;
        renderProjects();
      });
    });

    document.getElementById("member-select").addEventListener("change", e => {
      state.member = e.target.value;
      renderProjects();
    });

    document.querySelectorAll("[data-view]").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("[data-view]").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        state.viewMode = btn.dataset.view;
        renderProjects();
      });
    });

    const searchInput = document.getElementById("search-input");
    const runSearch = () => {
      state.search = searchInput.value;
      if (state.tab !== "home" && state.tab !== "projects") switchTab("projects");
      renderProjects();
    };
    searchInput.addEventListener("input", runSearch);
    document.getElementById("search-btn").addEventListener("click", runSearch);

    document.getElementById("m-close").addEventListener("click", closeModal);
    document.getElementById("modal-bg").addEventListener("click", e => {
      if (e.target.id === "modal-bg") closeModal();
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") closeModal();
    });
  }

  async function init() {
    const [site, projects] = await Promise.all([
      loadJson("data/site.json", "site"),
      loadJson("data/projects.json", "projects")
    ]);
    state.site = site;
    state.projects = projects || [];

    renderChrome();
    renderShowcase();
    renderProjects();
    renderMoreModsBanner();
    renderSidebar();
    renderCrewView();
    switchTab("home");
    bindEvents();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
