(() => {
  const RUBRIQUES = window.RUBRIQUES || [];
  const META = window.SITE_META || {};

  const els = {
    main: document.getElementById("mainContent"),
    sidebar: document.getElementById("sidebar"),
    sidebarNav: document.getElementById("sidebarNav"),
    sidebarBackdrop: document.getElementById("sidebarBackdrop"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    sidebarCloseBtn: document.getElementById("sidebarCloseBtn"),
    searchInput: document.getElementById("searchInput"),
    searchKbd: document.getElementById("searchKbd"),
    searchClearBtn: document.getElementById("searchClearBtn"),
    themeToggleBtn: document.getElementById("themeToggleBtn"),
    fontDecreaseBtn: document.getElementById("fontDecreaseBtn"),
    fontIncreaseBtn: document.getElementById("fontIncreaseBtn"),
    viewModeBtn: document.getElementById("viewModeBtn"),
    viewModeLabel: document.getElementById("viewModeLabel"),
    progressBar: document.getElementById("readingProgressBar"),
    scrollTopBtn: document.getElementById("scrollTopBtn"),
    brandLink: document.getElementById("brandLink"),
    installBanner: document.getElementById("installBanner"),
    installBannerBtn: document.getElementById("installBannerBtn"),
    installBannerClose: document.getElementById("installBannerClose"),
    installSheet: document.getElementById("installSheet"),
    installSheetBody: document.getElementById("installSheetBody"),
    themeColorMeta: document.querySelector('meta[name="theme-color"]')
  };

  const state = {
    route: "accueil", // "accueil" | "tout" | "credits" | rubrique.id
    targetSection: null,
    resumeRatio: null, // position dans la section lors d'une reprise de lecture
    searchQuery: "",
    fontScale: parseFloat(localStorage.getItem("di_font_scale") || "1"),
    theme: localStorage.getItem("di_theme") || "light"
  };

  /* --------------------------------------------------------------------------
     Utilitaires
     -------------------------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInlineText(str) {
    return escapeHtml(str).replace(/\[(\d+)\]/g, '<sup class="fn-ref">[$1]</sup>');
  }

  function highlightMatch(text, query) {
    const safe = escapeHtml(text);
    if (!query) return safe;
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escapedQuery})`, "gi");
    return safe.replace(regex, "<mark>$1</mark>");
  }

  /* --------------------------------------------------------------------------
     Thème & Taille de police
     -------------------------------------------------------------------------- */
  function applyTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("di_theme", theme);
    // Couleur de la barre d'état du téléphone (application installée / Chrome Android)
    if (els.themeColorMeta) els.themeColorMeta.setAttribute("content", theme === "dark" ? "#101316" : "#faf8f5");
  }

  function applyFontScale(scale) {
    const clamped = Math.min(1.35, Math.max(0.85, Math.round(scale * 100) / 100));
    state.fontScale = clamped;
    document.documentElement.style.setProperty("--font-scale", String(clamped));
    localStorage.setItem("di_font_scale", String(clamped));
  }

  /* --------------------------------------------------------------------------
     Menu mobile
     -------------------------------------------------------------------------- */
  function closeMobileMenu() {
    els.sidebar.classList.remove("is-open");
    els.sidebarBackdrop.classList.remove("is-open");
    els.mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  function openMobileMenu() {
    els.sidebar.classList.add("is-open");
    els.sidebarBackdrop.classList.add("is-open");
    els.mobileMenuBtn.setAttribute("aria-expanded", "true");
  }

  /* --------------------------------------------------------------------------
     Rendu de la barre latérale
     -------------------------------------------------------------------------- */
  function renderSidebar() {
    const isHome = state.route === "accueil" && !state.searchQuery;
    const isAll = state.route === "tout" && !state.searchQuery;

    let html = `
      <button class="nav-item ${isHome ? "is-active" : ""}" data-nav="accueil">
        <span class="nav-item__num">★</span>
        <span>Accueil &amp; Sommaire</span>
      </button>
      <button class="nav-item ${isAll ? "is-active" : ""}" data-nav="tout">
        <span class="nav-item__num">≡</span>
        <span>Lecture continue (tout)</span>
      </button>
    `;

    RUBRIQUES.forEach((rub) => {
      const isActive = state.route === rub.id && !state.searchQuery;
      html += `
        <button class="nav-item ${isActive ? "is-active" : ""}" data-nav="${rub.id}">
          <span class="nav-item__num">${escapeHtml(rub.number)}</span>
          <span>${escapeHtml(rub.shortTitle)}</span>
        </button>
      `;

      if (isActive && rub.sections.length > 1) {
        html += `<div class="nav-sublist">`;
        rub.sections.forEach((sec) => {
          html += `<a class="nav-sublink" href="#${rub.id}/${sec.id}">${escapeHtml(sec.title)}</a>`;
        });
        html += `</div>`;
      }
    });

    const isCredits = state.route === "credits" && !state.searchQuery;
    html += `
      <button class="nav-item ${isCredits ? "is-active" : ""}" data-nav="credits">
        <span class="nav-item__num">♥</span>
        <span>Crédits &amp; remerciements</span>
      </button>
    `;

    if (canOfferInstall()) {
      html += `
        <button class="nav-item" data-install>
          <span class="nav-item__num">⤓</span>
          <span>Installer l’application</span>
        </button>
      `;
    }

    els.sidebarNav.innerHTML = html;

    els.sidebarNav.querySelectorAll("[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-nav");
        clearSearch(false);
        navigateTo(target);
        closeMobileMenu();
      });
    });

    els.sidebarNav.querySelectorAll("[data-install]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeMobileMenu();
        startInstall();
      });
    });

    els.sidebarNav.querySelectorAll(".nav-sublink").forEach((link) => {
      link.addEventListener("click", () => closeMobileMenu());
    });

    // Mettre à jour le bouton "Tout lire" dans la topbar
    els.viewModeBtn.classList.toggle("is-active", state.route === "tout");
    els.viewModeLabel.textContent = state.route === "tout" ? "Vue rubriques" : "Tout lire";
  }

  /* --------------------------------------------------------------------------
     Rendu des blocs de contenu
     -------------------------------------------------------------------------- */
  function renderBlock(block) {
    switch (block.type) {
      case "p":
        return `<p>${formatInlineText(block.text)}</p>`;
      case "h3":
        return `<h3>${escapeHtml(block.text)}</h3>`;
      case "h4":
        return `<h4>${escapeHtml(block.text)}</h4>`;
      case "note-banner":
        return `<div class="note-banner">${escapeHtml(block.text)}</div>`;
      case "quote":
        return `
          <blockquote class="quote-block">
            <p class="quote-block__text">${formatInlineText(block.text)}</p>
            ${block.source ? `<footer class="quote-block__source">${escapeHtml(block.source)}</footer>` : ""}
          </blockquote>
        `;
      case "ul":
        return `<ul>${block.items.map((item) => `<li>${formatInlineText(item)}</li>`).join("")}</ul>`;
      case "ol":
        return `<ol>${block.items.map((item) => `<li>${formatInlineText(item)}</li>`).join("")}</ol>`;
      case "hadith-list":
        return `
          <div class="hadith-grid">
            ${block.items
              .map(
                (item, idx) => `
              <article class="hadith-card">
                <span class="hadith-card__num">${idx + 1}</span>
                <p class="hadith-card__text">${formatInlineText(item)}</p>
              </article>
            `
              )
              .join("")}
          </div>
        `;
      case "jesus-list":
        return `
          <div class="jesus-grid">
            ${block.items
              .map(
                (item) => `
              <article class="jesus-card">
                <div class="jesus-card__label">${escapeHtml(item.label)}</div>
                <p class="jesus-card__quote">${formatInlineText(item.quote)}</p>
                <div class="jesus-card__ref">${escapeHtml(item.ref)}</div>
              </article>
            `
              )
              .join("")}
          </div>
        `;
      default:
        return "";
    }
  }

  function renderSection(sec, showTitle = true) {
    const blocksHtml = sec.blocks.map(renderBlock).join("");
    const notesHtml =
      sec.notes && sec.notes.length
        ? `
        <details class="notes-box">
          <summary>Notes &amp; références (${sec.notes.length})</summary>
          <ul>
            ${sec.notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("")}
          </ul>
        </details>
      `
        : "";

    return `
      <section class="article-section" id="${sec.id}">
        ${showTitle ? `<h2>${escapeHtml(sec.title)}</h2>` : ""}
        ${blocksHtml}
        ${notesHtml}
      </section>
    `;
  }

  /* --------------------------------------------------------------------------
     Vues principales
     -------------------------------------------------------------------------- */
  function renderHome() {
    const cardsHtml = RUBRIQUES.map((rub) => {
      const subPills = rub.sections
        .slice(0, 4)
        .map((s) => `<span class="sub-pill">${escapeHtml(s.title)}</span>`)
        .join("");
      const moreCount = rub.sections.length > 4 ? `<span class="sub-pill">+${rub.sections.length - 4}</span>` : "";

      return `
        <button class="rubrique-card" data-open-rubrique="${rub.id}">
          <div>
            <div class="rubrique-card__top">
              <span class="rubrique-card__num">Rubrique ${escapeHtml(rub.number)}</span>
            </div>
            <h3 class="rubrique-card__title">${escapeHtml(rub.title)}</h3>
            <p class="rubrique-card__summary">${escapeHtml(rub.summary)}</p>
          </div>
          <div class="rubrique-card__subs">${subPills}${moreCount}</div>
        </button>
      `;
    }).join("");

    els.main.innerHTML = `
      <div class="content-wrap">
        ${renderResumeCard()}
        <section class="hero">
          <span class="hero__eyebrow">Ouvrage intégral · ${escapeHtml(META.author)}</span>
          <h1 class="hero__title">Découvrir l’islam</h1>
          <p class="hero__lead">
            Une édition numérique moderne structurée en rubriques claires pour explorer l’ensemble du livre :
            le sens de l’islam, qui est Allah, le prophète Mohamed, le Coran, les six piliers de la foi et
            les réponses aux préjugés contemporains.
          </p>
          <div class="hero__stats">
            <span><strong>${RUBRIQUES.length}</strong> rubriques</span>
            <span><strong>65</strong> pages d’origine</span>
          </div>
          <div class="hero__cta">
            <button class="btn-primary" id="startReadingBtn">
              Commencer par l’Introduction
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>
            </button>
            <button class="btn-secondary" id="readAllBtn">Mode lecture continue</button>
          </div>
        </section>

        <h2 class="section-heading">Explorer par rubrique</h2>
        <div class="rubriques-grid">
          ${cardsHtml}
        </div>
      </div>
    `;

    document.getElementById("startReadingBtn").addEventListener("click", () => navigateTo("introduction"));
    document.getElementById("readAllBtn").addEventListener("click", () => navigateTo("tout"));
    const resumeBtn = document.getElementById("resumeBtn");
    if (resumeBtn) resumeBtn.addEventListener("click", resumeReading);
    els.main.querySelectorAll("[data-open-rubrique]").forEach((card) => {
      card.addEventListener("click", () => navigateTo(card.getAttribute("data-open-rubrique")));
    });
  }

  function renderRubrique(rubId) {
    const idx = RUBRIQUES.findIndex((r) => r.id === rubId);
    if (idx === -1) {
      renderHome();
      return;
    }

    const rub = RUBRIQUES[idx];
    const prev = idx > 0 ? RUBRIQUES[idx - 1] : null;
    const next = idx < RUBRIQUES.length - 1 ? RUBRIQUES[idx + 1] : null;

    const tocPills =
      rub.sections.length > 1
        ? `<div class="toc-pills">
            ${rub.sections.map((s) => `<a class="toc-pill" href="#${rub.id}/${s.id}">${escapeHtml(s.title)}</a>`).join("")}
          </div>`
        : "";

    const sectionsHtml = rub.sections
      .map((sec) => renderSection(sec, rub.sections.length > 1 || sec.title !== rub.title))
      .join("");

    els.main.innerHTML = `
      <div class="content-wrap">
        <nav class="breadcrumb" aria-label="Fil d'Ariane">
          <a href="#accueil">Accueil</a>
          <span>/</span>
          <span>Rubrique ${escapeHtml(rub.number)}</span>
        </nav>

        <header class="rubrique-header">
          <div class="rubrique-header__meta">
            <span>Rubrique ${escapeHtml(rub.number)}</span>
          </div>
          <h1 class="rubrique-header__title">${escapeHtml(rub.title)}</h1>
          <p class="rubrique-header__summary">${escapeHtml(rub.summary)}</p>
          ${tocPills}
        </header>

        ${sectionsHtml}

        <nav class="rubrique-pager" aria-label="Navigation entre rubriques">
          ${
            prev
              ? `<button class="pager-btn" data-go="${prev.id}">
                  <span class="pager-btn__dir">← Rubrique précédente</span>
                  <span class="pager-btn__title">${escapeHtml(prev.title)}</span>
                </button>`
              : `<div></div>`
          }
          ${
            next
              ? `<button class="pager-btn pager-btn--next" data-go="${next.id}">
                  <span class="pager-btn__dir">Rubrique suivante →</span>
                  <span class="pager-btn__title">${escapeHtml(next.title)}</span>
                </button>`
              : `<button class="pager-btn pager-btn--next" data-go="accueil">
                  <span class="pager-btn__dir">Fin de l’ouvrage →</span>
                  <span class="pager-btn__title">Retour à l’accueil</span>
                </button>`
          }
        </nav>
      </div>
    `;

    els.main.querySelectorAll("[data-go]").forEach((btn) => {
      btn.addEventListener("click", () => navigateTo(btn.getAttribute("data-go")));
    });
  }

  function renderAllContinuous() {
    const allHtml = RUBRIQUES.map((rub, idx) => {
      const sectionsHtml = rub.sections
        .map((sec) => renderSection(sec, rub.sections.length > 1 || sec.title !== rub.title))
        .join("");

      return `
        ${idx > 0 ? '<hr class="continuous-divider" />' : ""}
        <div id="rub-${rub.id}">
          <header class="rubrique-header">
            <div class="rubrique-header__meta">
              <span>Rubrique ${escapeHtml(rub.number)}</span>
            </div>
            <h1 class="rubrique-header__title">${escapeHtml(rub.title)}</h1>
            <p class="rubrique-header__summary">${escapeHtml(rub.summary)}</p>
          </header>
          ${sectionsHtml}
        </div>
      `;
    }).join("");

    els.main.innerHTML = `
      <div class="content-wrap">
        <nav class="breadcrumb" aria-label="Fil d'Ariane">
          <a href="#accueil">Accueil</a>
          <span>/</span>
          <span>Lecture continue intégrale</span>
        </nav>
        ${allHtml}
      </div>
    `;
  }

  function renderCredits() {
    els.main.innerHTML = `
      <div class="content-wrap">
        <nav class="breadcrumb" aria-label="Fil d'Ariane">
          <a href="#accueil">Accueil</a>
          <span>/</span>
          <span>Crédits</span>
        </nav>

        <header class="rubrique-header">
          <h1 class="rubrique-header__title">Crédits &amp; remerciements</h1>
          <p class="rubrique-header__summary">Ce site est la version numérique de l’ouvrage « Découvrir l’islam ».</p>
        </header>

        <section class="article-section">
          <h2>L’auteur</h2>
          <p>
            Tout le texte de ce site est tiré de <em>Découvrir l’islam</em>, écrit par
            <strong>${escapeHtml(META.author)}</strong> (1ère édition : 2020).
          </p>
          <p>
            Nous le remercions chaleureusement d’avoir écrit cet ouvrage et de l’avoir publié
            <strong>libre de droits</strong> : c’est ce choix qui rend possible cette édition en ligne,
            ouverte à tous et gratuite.
          </p>
        </section>

        <section class="article-section">
          <h2>Cette édition numérique</h2>
          <p>
            Le texte, les citations et les références de l’ouvrage original sont repris sans modification de fond.
            Seules la mise en page et la découpe en rubriques ont été adaptées pour la lecture à l’écran,
            et quelques coquilles typographiques ont été corrigées.
          </p>
          <p>
            Polices de caractères : Cormorant Garamond et Plus Jakarta Sans, sous licence SIL Open Font License.
          </p>
        </section>
      </div>
    `;
  }

  /* --------------------------------------------------------------------------
     Recherche plein texte
     -------------------------------------------------------------------------- */
  function extractSectionPlainText(sec) {
    const parts = [sec.title];
    sec.blocks.forEach((b) => {
      if (b.text) parts.push(b.text);
      if (b.source) parts.push(b.source);
      if (b.items) {
        b.items.forEach((it) => {
          if (typeof it === "string") parts.push(it);
          else parts.push(`${it.label} ${it.quote} ${it.ref}`);
        });
      }
    });
    if (sec.notes) parts.push(...sec.notes);
    return parts.join(" ");
  }

  function renderSearchResults(query) {
    const q = query.trim().toLowerCase();
    const results = [];

    RUBRIQUES.forEach((rub) => {
      rub.sections.forEach((sec) => {
        const fullText = extractSectionPlainText(sec);
        const idx = fullText.toLowerCase().indexOf(q);
        if (idx !== -1) {
          const start = Math.max(0, idx - 70);
          const end = Math.min(fullText.length, idx + q.length + 130);
          let snippet = fullText.slice(start, end).trim();
          if (start > 0) snippet = "…" + snippet;
          if (end < fullText.length) snippet += "…";
          results.push({ rub, sec, snippet });
        }
      });
    });

    const listHtml = results.length
      ? results
          .map(
            (r) => `
          <button class="search-result-card" data-jump="${r.rub.id}/${r.sec.id}">
            <div class="search-result-card__meta">Rubrique ${escapeHtml(r.rub.number)} · ${escapeHtml(r.rub.title)}</div>
            <h3 class="search-result-card__title">${highlightMatch(r.sec.title, query.trim())}</h3>
            <p class="search-result-card__snippet">${highlightMatch(r.snippet, query.trim())}</p>
          </button>
        `
          )
          .join("")
      : `<p class="hero__lead">Aucun passage ne correspond à « ${escapeHtml(query.trim())} ». Essayez un autre mot-clé (ex. <em>Coran</em>, <em>Jésus</em>, <em>Paraclet</em>, <em>Napoléon</em>, <em>prédestination</em>…).</p>`;

    els.main.innerHTML = `
      <div class="content-wrap">
        <div class="search-results-header">
          <h1 class="rubrique-header__title">Résultats de recherche</h1>
          <p class="rubrique-header__summary">${results.length} section(s) trouvée(s) pour « ${escapeHtml(query.trim())} »</p>
        </div>
        ${listHtml}
      </div>
    `;

    els.main.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [rubId, secId] = btn.getAttribute("data-jump").split("/");
        clearSearch(false);
        navigateTo(rubId, secId);
      });
    });
  }

  function clearSearch(rerender = true) {
    state.searchQuery = "";
    els.searchInput.value = "";
    els.searchClearBtn.hidden = true;
    els.searchKbd.hidden = false;
    if (rerender) render();
  }

  /* --------------------------------------------------------------------------
     Routage & Rendu global
     -------------------------------------------------------------------------- */
  function navigateTo(route, sectionId = null) {
    const hash = sectionId ? `#${route}/${sectionId}` : `#${route}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      handleHashChange();
    }
  }

  function handleHashChange() {
    const raw = window.location.hash.replace(/^#/, "");
    const [routeId, secId] = raw.split("/");
    if (!routeId || routeId === "accueil") {
      state.route = "accueil";
      state.targetSection = null;
    } else if (routeId === "credits") {
      state.route = "credits";
      state.targetSection = null;
    } else if (routeId === "tout") {
      state.route = "tout";
      state.targetSection = secId || null;
    } else {
      const exists = RUBRIQUES.some((r) => r.id === routeId);
      state.route = exists ? routeId : "accueil";
      state.targetSection = exists ? secId || null : null;
    }
    render();
  }

  function render() {
    renderSidebar();

    if (state.searchQuery.trim().length >= 2) {
      renderSearchResults(state.searchQuery);
      updateProgress();
      return;
    }

    if (state.route === "accueil") {
      renderHome();
    } else if (state.route === "tout") {
      renderAllContinuous();
    } else if (state.route === "credits") {
      renderCredits();
    } else {
      renderRubrique(state.route);
    }

    if (state.targetSection) {
      const ratio = state.resumeRatio;
      state.resumeRatio = null;
      if (ratio !== null) {
        // Reprise de lecture : on attend les polices pour que la position soit exacte.
        const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
        fontsReady.then(() => requestAnimationFrame(() => scrollToSectionPosition(state.targetSection, ratio)));
      } else {
        requestAnimationFrame(() => {
          const target = document.getElementById(state.targetSection);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    updateProgress();
  }

  /* --------------------------------------------------------------------------
     Barre de progression & Bouton haut de page
     -------------------------------------------------------------------------- */
  function updateProgress() {
    const scrollTop = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
    els.progressBar.style.width = `${pct}%`;
    els.scrollTopBtn.hidden = scrollTop < 320;
  }

  /* --------------------------------------------------------------------------
     Reprise de lecture
     La position (rubrique, section, avancement dans la section) est gardée
     sur l'appareil du lecteur uniquement (localStorage).
     -------------------------------------------------------------------------- */
  const RESUME_KEY = "di_resume";
  let resumeSaveTimer = null;

  function getReadingLine() {
    const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    return Number.isFinite(pad) ? pad : 84;
  }

  function isReadingView() {
    if (state.searchQuery.trim().length >= 2) return false;
    return state.route === "tout" || RUBRIQUES.some((r) => r.id === state.route);
  }

  function saveReadingPosition() {
    if (!isReadingView()) return;
    const sections = els.main.querySelectorAll(".article-section[id]");
    if (!sections.length) return;

    const line = getReadingLine();
    let current = sections[0];
    for (const sec of sections) {
      if (sec.getBoundingClientRect().top - line <= 1) current = sec;
      else break;
    }
    const rect = current.getBoundingClientRect();
    const ratio = rect.height > 0 ? Math.min(1, Math.max(0, (line - rect.top) / rect.height)) : 0;

    try {
      localStorage.setItem(
        RESUME_KEY,
        JSON.stringify({ route: state.route, section: current.id, ratio: Math.round(ratio * 1000) / 1000, savedAt: Date.now() })
      );
    } catch (e) {
      /* stockage indisponible (navigation privée) : on ignore */
    }
  }

  function scheduleSaveReadingPosition() {
    clearTimeout(resumeSaveTimer);
    resumeSaveTimer = setTimeout(saveReadingPosition, 400);
  }

  function getSavedPosition() {
    let data = null;
    try {
      data = JSON.parse(localStorage.getItem(RESUME_KEY) || "null");
    } catch (e) {
      return null;
    }
    if (!data || !data.section) return null;

    for (const rub of RUBRIQUES) {
      const sec = rub.sections.find((s) => s.id === data.section);
      if (sec) {
        if (data.route !== "tout" && data.route !== rub.id) return null;
        return { route: data.route, section: sec.id, ratio: Number(data.ratio) || 0, rub, sec };
      }
    }
    return null; // section supprimée depuis : on ne propose rien
  }

  function renderResumeCard() {
    const pos = getSavedPosition();
    if (!pos) return "";
    // Rien à reprendre si le lecteur n'a pas dépassé le tout début de l'ouvrage
    if (pos.rub === RUBRIQUES[0] && pos.sec === pos.rub.sections[0] && pos.ratio < 0.05) return "";

    return `
      <button class="resume-card" id="resumeBtn">
        <span class="resume-card__icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
        </span>
        <span class="resume-card__body">
          <span class="resume-card__label">Reprendre la lecture</span>
          <span class="resume-card__title">${escapeHtml(pos.sec.title)}</span>
          <span class="resume-card__meta">Rubrique ${escapeHtml(pos.rub.number)} · ${escapeHtml(pos.rub.title)}${
            pos.route === "tout" ? " · lecture continue" : ""
          }</span>
        </span>
      </button>
    `;
  }

  function resumeReading() {
    const pos = getSavedPosition();
    if (!pos) return;
    state.resumeRatio = pos.ratio;
    navigateTo(pos.route, pos.section);
  }

  function scrollToSectionPosition(sectionId, ratio) {
    const target = document.getElementById(sectionId);
    if (!target) return;
    const rect = target.getBoundingClientRect();
    const top = rect.top + window.scrollY - getReadingLine() + ratio * rect.height;
    window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: "instant" });
  }

  /* --------------------------------------------------------------------------
     Installation de l'application (PWA)
     - Android : bouton « Installer » natif quand le navigateur le permet,
       sinon guide pas à pas.
     - iPhone / iPad : guide pas à pas (Apple n'autorise pas de bouton).
     - Ordinateur : pas de bandeau, seulement l'entrée du menu si possible.
     -------------------------------------------------------------------------- */
  const INSTALL_DISMISS_KEY = "di_install_dismissed";
  const INSTALL_DISMISS_DAYS = 30;
  const INSTALL_BANNER_DELAY_MS = 2500;

  const install = {
    platform: detectPlatform(),
    inAppBrowser: /FBAN|FBAV|FB_IAB|Instagram|Snapchat|TikTok|musical_ly|LinkedInApp|Pinterest|Line\//i.test(navigator.userAgent),
    deferredPrompt: null,
    lastFocus: null
  };

  function detectPlatform() {
    const ua = navigator.userAgent || "";
    const isIPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
    if (/iPad|iPhone|iPod/.test(ua) || isIPadOS) return "ios";
    if (/Android/i.test(ua)) return "android";
    return "other";
  }

  function isStandalone() {
    return (
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
      window.navigator.standalone === true
    );
  }

  function canOfferInstall() {
    if (isStandalone()) return false;
    return install.platform !== "other" || Boolean(install.deferredPrompt);
  }

  function installDismissedRecently() {
    const at = Number(localStorage.getItem(INSTALL_DISMISS_KEY) || 0);
    return at > 0 && Date.now() - at < INSTALL_DISMISS_DAYS * 24 * 60 * 60 * 1000;
  }

  function showInstallBanner() {
    if (!canOfferInstall() || install.platform === "other" || installDismissedRecently()) return;
    updateInstallBannerButton();
    els.installBanner.hidden = false;
    document.body.classList.add("has-install-banner");
  }

  function hideInstallBanner(remember) {
    els.installBanner.hidden = true;
    document.body.classList.remove("has-install-banner");
    if (remember) {
      try {
        localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
      } catch (e) {
        /* ignore */
      }
    }
  }

  function updateInstallBannerButton() {
    els.installBannerBtn.textContent = install.deferredPrompt ? "Installer" : "Comment faire ?";
  }

  async function startInstall() {
    if (install.deferredPrompt) {
      const promptEvent = install.deferredPrompt;
      install.deferredPrompt = null; // un événement ne peut servir qu'une fois
      promptEvent.prompt();
      try {
        const choice = await promptEvent.userChoice;
        hideInstallBanner(choice.outcome !== "accepted");
      } catch (e) {
        hideInstallBanner(false);
      }
      renderSidebar();
    } else {
      hideInstallBanner(true);
      openInstallGuide();
    }
  }

  const GLYPH_SHARE =
    '<span class="install-glyph" aria-label="icône Partager"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg></span>';
  const GLYPH_ADD =
    '<span class="install-glyph" aria-label="icône Ajouter"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg></span>';
  const GLYPH_MENU = '<span class="install-glyph" aria-label="icône Menu">⋮</span>';
  const GLYPH_MORE = '<span class="install-glyph" aria-label="icône Plus">•••</span>';

  function installGuideHtml() {
    if (install.platform === "ios") {
      return `
        <p class="install-sheet__intro">Sur iPhone et iPad, l’installation se fait en trois gestes depuis le navigateur.</p>
        ${
          install.inAppBrowser
            ? `<p class="install-sheet__note">Vous lisez cette page à l’intérieur d’une autre application. Ouvrez-la d’abord dans Safari : touchez ${GLYPH_MORE} ou le menu, puis « Ouvrir dans Safari » ou « Ouvrir dans le navigateur ».</p>`
            : ""
        }
        <ol class="install-steps">
          <li>
            Touchez le bouton <strong>Partager</strong> ${GLYPH_SHARE}
            <small>Dans Safari : en bas de l’écran sur iPhone (s’il n’apparaît pas, touchez d’abord ${GLYPH_MORE}), en haut sur iPad. Dans Chrome : dans la barre d’adresse.</small>
          </li>
          <li>
            Faites défiler puis touchez <strong>« Sur l’écran d’accueil »</strong> ${GLYPH_ADD}
            <small>Si l’option n’apparaît pas, touchez « Plus » ou « Modifier les actions » en bas de la liste.</small>
          </li>
          <li>
            Touchez <strong>« Ajouter »</strong> en haut à droite.
            <small>L’icône « Découvrir l’islam » apparaît sur votre écran d’accueil : l’ouvrage s’y lit comme une application, même sans connexion.</small>
          </li>
        </ol>
      `;
    }

    return `
      <p class="install-sheet__intro">Votre navigateur ne propose pas l’installation automatique. Voici comment faire en quelques secondes.</p>
      ${
        install.inAppBrowser
          ? `<p class="install-sheet__note">Vous lisez cette page à l’intérieur d’une autre application. Ouvrez-la d’abord dans votre navigateur : touchez ${GLYPH_MENU} puis « Ouvrir dans Chrome » ou « Ouvrir dans le navigateur ».</p>`
          : ""
      }
      <ol class="install-steps">
        <li>
          Ouvrez le <strong>menu</strong> du navigateur ${GLYPH_MENU}
          <small>En haut à droite dans Chrome, en bas de l’écran dans Samsung Internet (☰).</small>
        </li>
        <li>
          Touchez <strong>« Installer l’application »</strong> ou <strong>« Ajouter à l’écran d’accueil »</strong>.
        </li>
        <li>
          Confirmez avec <strong>« Installer »</strong> ou <strong>« Ajouter »</strong>.
          <small>L’icône « Découvrir l’islam » apparaît avec vos applications : l’ouvrage s’y lit même sans connexion.</small>
        </li>
      </ol>
    `;
  }

  function openInstallGuide() {
    install.lastFocus = document.activeElement;
    els.installSheetBody.innerHTML = `
      ${installGuideHtml()}
      <button class="btn-primary install-sheet__done" data-close-install>J’ai compris</button>
    `;
    els.installSheet.hidden = false;
    const closeBtn = els.installSheet.querySelector(".install-sheet__close");
    if (closeBtn) closeBtn.focus();
  }

  function closeInstallGuide() {
    if (els.installSheet.hidden) return;
    els.installSheet.hidden = true;
    if (install.lastFocus && install.lastFocus.focus) install.lastFocus.focus();
  }

  /* --------------------------------------------------------------------------
     Écouteurs d'événements
     -------------------------------------------------------------------------- */
  applyTheme(state.theme);
  applyFontScale(state.fontScale);

  els.themeToggleBtn.addEventListener("click", () => {
    applyTheme(state.theme === "dark" ? "light" : "dark");
  });

  els.fontDecreaseBtn.addEventListener("click", () => applyFontScale(state.fontScale - 0.08));
  els.fontIncreaseBtn.addEventListener("click", () => applyFontScale(state.fontScale + 0.08));

  els.viewModeBtn.addEventListener("click", () => {
    clearSearch(false);
    navigateTo(state.route === "tout" ? "introduction" : "tout");
  });

  els.mobileMenuBtn.addEventListener("click", openMobileMenu);
  els.sidebarCloseBtn.addEventListener("click", closeMobileMenu);
  els.sidebarBackdrop.addEventListener("click", closeMobileMenu);

  els.brandLink.addEventListener("click", (e) => {
    e.preventDefault();
    clearSearch(false);
    navigateTo("accueil");
  });

  els.scrollTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  els.searchInput.addEventListener("input", (e) => {
    state.searchQuery = e.target.value;
    const hasText = state.searchQuery.length > 0;
    els.searchClearBtn.hidden = !hasText;
    els.searchKbd.hidden = hasText;
    render();
  });

  els.searchClearBtn.addEventListener("click", () => {
    clearSearch(true);
    els.searchInput.focus();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== els.searchInput && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      els.searchInput.focus();
    } else if (e.key === "Escape" && !els.installSheet.hidden) {
      closeInstallGuide();
    } else if (e.key === "Escape" && document.activeElement === els.searchInput) {
      clearSearch(true);
      els.searchInput.blur();
    }
  });

  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("scroll", scheduleSaveReadingPosition, { passive: true });
  window.addEventListener("pagehide", saveReadingPosition);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") saveReadingPosition();
  });
  window.addEventListener("hashchange", handleHashChange);

  // Installation
  els.installBannerBtn.addEventListener("click", startInstall);
  els.installBannerClose.addEventListener("click", () => hideInstallBanner(true));
  els.installSheet.addEventListener("click", (e) => {
    if (e.target.closest("[data-close-install]")) closeInstallGuide();
  });

  window.addEventListener("beforeinstallprompt", (e) => {
    // Chrome / Edge / Samsung Internet : on garde l'événement pour notre propre bouton.
    e.preventDefault();
    install.deferredPrompt = e;
    if (!els.installBanner.hidden) updateInstallBannerButton();
    renderSidebar();
  });

  window.addEventListener("appinstalled", () => {
    install.deferredPrompt = null;
    hideInstallBanner(true);
    renderSidebar();
  });

  setTimeout(showInstallBanner, INSTALL_BANNER_DELAY_MS);

  // Lecture hors connexion (nécessite HTTPS, ce qui est le cas sur GitHub Pages)
  if (
    "serviceWorker" in navigator &&
    (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")
  ) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  handleHashChange();
})();
