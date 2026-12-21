/**
 * main.js — Composition root & delegated event controller.
 * Single Responsibility: Connects AtlasStore, AtlasViews, and ChartManager,
 * manages theme persistence, drawer transitions, scrollspy, and delegated UI events.
 */

import { ICONS, THEME_STORAGE_KEY, VALID_THEMES } from "./config.js?v=20261221_1";
import { ChartManager } from "./charts.js?v=20261221_1";
import { AtlasStore } from "./store.js?v=20261221_1";
import { debounce, showToast } from "./utils.js?v=20261221_1";
import { AtlasViews } from "./views.js?v=20261221_1";

const VALID_TABS = new Set(["ozet", "bolgeler", "grafikler", "siralamalar", "tablo", "kiyasla", "kaynaklar"]);

class AtlasApp {
  constructor(rawData) {
    this.store = new AtlasStore(rawData);
    this.views = new AtlasViews(this.store);
    this.charts = new ChartManager(this.store, {
      onSelectProvince: (slug) => this.openDrawer(slug),
      onSelectRegion: (rslug) => this.filterTableByRegion(rslug)
    });
    this.activeTab = "ozet";
    this.activeDrawerSlug = null;
    this.lastFocusedEl = null;
    this.evidenceCache = null;
    this.evidencePromise = null;
  }

  async loadEvidence() {
    if (this.evidenceCache) return this.evidenceCache;
    if (!this.evidencePromise) {
      this.evidencePromise = fetch("./data_evidence.json?v=20261214_solid10", { credentials: "same-origin" })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (json && typeof json === "object") this.evidenceCache = json;
          return this.evidenceCache;
        })
        .catch(() => null);
    }
    return this.evidencePromise;
  }

  init() {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    this.restoreTheme();
    this.wireEvents();
    this.renderAll();
    const hashTab = window.location.hash.replace("#", "");
    this.switchTab(VALID_TABS.has(hashTab) ? hashTab : "ozet", false);
  }

  switchTab(tabId, updateHash = true) {
    const next = VALID_TABS.has(tabId) ? tabId : "ozet";
    this.activeTab = next;

    document.querySelectorAll(".tab-panel[data-tab-panel]").forEach((panel) => {
      panel.classList.toggle("active", panel.dataset.tabPanel === next);
    });
    document.querySelectorAll("a[data-tab]").forEach((link) => {
      const isAct = link.dataset.tab === next;
      link.classList.toggle("active", isAct);
      link.setAttribute("aria-selected", String(isAct));
    });

    if (updateHash && window.location.hash !== `#${next}`) {
      history.replaceState(null, "", `#${next}`);
    }

    window.scrollTo({ top: 0, behavior: "instant" });
    const progressEl = document.getElementById("scrollProgress");
    if (progressEl) progressEl.style.width = "0%";
    document.getElementById("backToTop")?.classList.remove("visible");

    // Prevent browser native fragment anchor auto-scroll from hiding the global control bar
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "instant" });
      this.renderActiveTabCharts();
    });
  }

  renderActiveTabCharts() {
    if (this.activeTab === "bolgeler") {
      this.renderRegions();
    } else if (this.activeTab === "grafikler") {
      this.charts.renderTrendChart();
      this.charts.renderZamChart();
      this.charts.renderBarYearChart();
    } else if (this.activeTab === "kiyasla") {
      this.renderCompare();
    }
  }

  restoreTheme() {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (VALID_THEMES.has(saved)) {
        document.documentElement.setAttribute("data-theme", saved);
        const ico = document.getElementById("themeIcon");
        if (ico) ico.innerHTML = saved === "dark" ? ICONS.sun : ICONS.moon;
      }
    } catch {
      // Storage unavailable (e.g. strict privacy mode)
    }
  }

  toggleTheme() {
    const cur = document.documentElement.getAttribute("data-theme");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    const ico = document.getElementById("themeIcon");
    if (ico) ico.innerHTML = next === "dark" ? ICONS.sun : ICONS.moon;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / privacy errors
    }
    this.views.renderTurkeyMap();
    this.views.renderRankings();
    const sorted = this.store.getSortedRegions();
    this.views.renderRegionCards(sorted);
    this.views.renderRegionTable(sorted);
    this.renderActiveTabCharts();
    if (this.activeDrawerSlug) {
      const p = this.store.getProvince(this.activeDrawerSlug);
      if (p) this.charts.renderDrawerChart(p);
    }
  }

  renderAll() {
    this.views.populateSelects();
    this.views.renderHeroAndKPIs();
    this.views.renderTurkeyMap();
    this.renderRegions();
    this.views.populateTrendSelect();
    this.views.renderTrendChips();
    this.charts.renderTrendChart();
    this.charts.renderZamChart();
    this.charts.renderBarYearChart();
    this.views.renderRankings();
    this.views.renderMainTable();
    this.views.renderCompareSelectors();
    this.renderCompare();
    this.views.renderSources();
  }

  renderPeriodChange() {
    const s = this.store;
    const validCols = new Set([
      "il",
      "region",
      "tot_pct",
      "period_pct",
      "kat",
      "filled",
      ...s.periodYears(),
      ...s.periodYoyKeys()
    ]);
    if (!validCols.has(s.tableSortKey)) {
      s.tableSortKey = "il";
      s.tableSortDir = "asc";
    }
    this.views.renderHeroAndKPIs();
    this.views.renderTurkeyMap();
    this.views.renderRankings();
    this.views.renderMainTable();
    this.renderActiveTabCharts();
    if (this.activeTab !== "bolgeler") {
      const sorted = this.store.getSortedRegions();
      this.views.renderRegionCards(sorted);
      this.views.renderRegionTable(sorted);
    }
    if (this.activeTab !== "kiyasla") {
      const active = this.store.compareSlugs
        .map((slug) => (slug ? this.store.getProvince(slug) : null))
        .filter(Boolean);
      this.views.renderCompareTable(active);
    }
  }

  renderRegions() {
    const sorted = this.store.getSortedRegions();
    this.views.renderRegionCards(sorted);
    this.charts.renderRegionCharts(sorted);
    this.views.renderRegionTable(sorted);
  }

  renderCompare() {
    const active = this.store.compareSlugs
      .map((slug) => (slug ? this.store.getProvince(slug) : null))
      .filter(Boolean);
    this.charts.renderCompareChart(active);
    this.views.renderCompareTable(active);
  }

  resetTableFilters() {
    const s = this.store;
    s.tableRegion = "all";
    s.tableFilter = "all";
    s.tableSearch = "";
    const regSel = document.getElementById("tableRegionSelect");
    if (regSel) regSel.value = "all";
    const searchEl = document.getElementById("tableSearch");
    if (searchEl) searchEl.value = "";
    document.querySelectorAll("#tableFilterPills .pill-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.filter === "all");
    });
    this.views.renderMainTable();
    showToast("Tablo filtreleri sıfırlandı");
  }

  filterTableByRegion(regionSlug) {
    this.store.tableRegion = regionSlug;
    const sel = document.getElementById("tableRegionSelect");
    if (sel) sel.value = regionSlug;
    this.views.renderMainTable();
    this.switchTab("tablo");
    const name = this.store.regionNameBySlug.get(regionSlug);
    if (name) showToast(`${name} illeri 81 İl Matrisi'nde süzüldü`);
  }

  openDrawer(slug) {
    const province = this.store.getProvince(slug);
    if (!province) return;
    this.lastFocusedEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    this.activeDrawerSlug = slug;

    const cachedEv = this.evidenceCache?.[slug] || null;
    this.views.renderDrawerContent(province, cachedEv, !this.evidenceCache);

    const backdrop = document.getElementById("drawerBackdrop");
    const drawer = document.getElementById("provinceDrawer");
    if (!backdrop || !drawer) return;

    backdrop.classList.remove("hidden");
    drawer.classList.remove("hidden");
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => {
      backdrop.classList.add("open");
      drawer.classList.add("open");
      document.getElementById("drawerClose")?.focus();
    });

    this.charts.renderDrawerChart(province);

    if (!this.evidenceCache) {
      this.loadEvidence().then((allEv) => {
        if (this.activeDrawerSlug !== slug) return;
        this.views.renderDrawerContent(province, allEv?.[slug] || null, false);
        this.charts.renderDrawerChart(province);
      });
    }
  }

  closeDrawer() {
    const backdrop = document.getElementById("drawerBackdrop");
    const drawer = document.getElementById("provinceDrawer");
    if (!backdrop || !drawer || drawer.classList.contains("hidden")) return;

    this.activeDrawerSlug = null;
    backdrop.classList.remove("open");
    drawer.classList.remove("open");
    document.body.style.overflow = "";
    const restoreEl = this.lastFocusedEl;
    this.lastFocusedEl = null;
    setTimeout(() => {
      if (!drawer.classList.contains("open")) {
        backdrop.classList.add("hidden");
        drawer.classList.add("hidden");
        this.charts.destroy("drawer");
        if (restoreEl && document.contains(restoreEl)) restoreEl.focus();
      }
    }, 260);
  }

  _bindSegmented(groupSelector, onSelect) {
    const container = document.querySelector(groupSelector);
    if (!container) return;
    container.addEventListener("click", (e) => {
      const btn = e.target.closest(".seg-btn");
      if (!btn || !container.contains(btn)) return;
      container.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      onSelect(btn);
    });
  }

  _bindPills(groupSelector, onSelect) {
    const container = document.querySelector(groupSelector);
    if (!container) return;
    container.addEventListener("click", (e) => {
      const btn = e.target.closest(".pill-btn");
      if (!btn || !container.contains(btn)) return;
      container.querySelectorAll(".pill-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      onSelect(btn);
    });
  }

  wireEvents() {
    const s = this.store;

    // Drawer controls & focus trap
    document.getElementById("drawerClose")?.addEventListener("click", () => this.closeDrawer());
    document.getElementById("drawerBackdrop")?.addEventListener("click", () => this.closeDrawer());
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        this.closeDrawer();
        return;
      }
      if (e.key === "Tab" && this.activeDrawerSlug) {
        const drawer = document.getElementById("provinceDrawer");
        if (!drawer || drawer.classList.contains("hidden")) return;
        const focusables = [...drawer.querySelectorAll('a[href], button:not([disabled]), input, select, [tabindex]:not([tabindex="-1"])')];
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // Global keyboard activation for accessible interactive cards & table rows
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.matches("button, a, input, select, textarea")) return;
      if (target.dataset.slug) {
        e.preventDefault();
        this.openDrawer(target.dataset.slug);
      } else if (target.dataset.rslug) {
        e.preventDefault();
        this.filterTableByRegion(target.dataset.rslug);
      } else if (target.dataset.scrollTarget) {
        e.preventDefault();
        this.switchTab(target.dataset.scrollTarget);
      }
    });

    // Tab navigation (Desktop navbar + Mobile strip + Brand logo + Hash back/forward)
    document.querySelectorAll(".nav-links, .mobile-nav-strip").forEach((nav) => {
      nav.addEventListener("click", (e) => {
        const link = e.target.closest("a[data-tab]");
        if (!link) return;
        e.preventDefault();
        this.switchTab(link.dataset.tab);
      });
    });
    document.querySelector(".brand")?.addEventListener("click", (e) => {
      e.preventDefault();
      this.switchTab("ozet");
    });
    document.getElementById("navActiveState")?.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    window.addEventListener("hashchange", () => {
      const hashTab = window.location.hash.replace("#", "");
      if (VALID_TABS.has(hashTab) && hashTab !== this.activeTab) {
        this.switchTab(hashTab, false);
      }
    });

    // Global metric toggle
    this._bindSegmented("#globalMetricGroup", (btn) => {
      const metric = btn.dataset.metric;
      if (!metric || s.activeMetric === metric) return;
      s.activeMetric = metric;
      this.renderAll();
      showToast(metric === "total" ? "Görünüm: Su + Atıksu (KDV Hariç)" : "Görünüm: Sadece Saf Su");
    });

    // Synchronized 3 / 5 / 7 / 10 Year period selector across hero, charts, and rankings
    document.querySelectorAll(".period-sync-group").forEach((group) => {
      group.addEventListener("click", (e) => {
        const btn = e.target.closest(".seg-btn[data-period]");
        if (!btn) return;
        const nextPeriod = btn.dataset.period;
        if (!nextPeriod || s.activePeriod === nextPeriod) return;
        s.activePeriod = nextPeriod;
        document.querySelectorAll(".period-sync-group .seg-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.period === nextPeriod);
        });
        this.renderPeriodChange();
        const per = s.period();
        showToast(`Dönem: ${per.label} (${per.range})`);
      });
    });

    // Theme toggle
    document.getElementById("themeToggle")?.addEventListener("click", () => this.toggleTheme());

    // Delegated KPI clicks
    document.querySelector(".kpi-grid")?.addEventListener("click", (e) => {
      const card = e.target.closest(".kpi-card");
      if (!card) return;
      if (card.dataset.slug) {
        this.openDrawer(card.dataset.slug);
      } else if (card.dataset.scrollTarget) {
        this.switchTab(card.dataset.scrollTarget);
      }
    });

    // Interactive Turkey Map controls & delegated hover/click
    this._bindSegmented("#mapModeGroup", (btn) => {
      s.mapMode = btn.dataset.mapmode;
      this.views.renderTurkeyMap();
    });
    document.getElementById("mapYearSelect")?.addEventListener("change", (e) => {
      s.mapYear = e.target.value;
      this.views.renderTurkeyMap();
    });
    this._wireMapEvents();

    // Delegated Region cards & table rows
    document.getElementById("regionCardsGrid")?.addEventListener("click", (e) => {
      const card = e.target.closest(".region-card[data-rslug]");
      if (card) this.filterTableByRegion(card.dataset.rslug);
    });
    document.getElementById("regionTableWrap")?.addEventListener("click", (e) => {
      const row = e.target.closest("tbody tr[data-rslug]");
      if (row) this.filterTableByRegion(row.dataset.rslug);
    });

    // Region controls
    document.getElementById("regionYearSelect")?.addEventListener("change", (e) => {
      s.regionYear = e.target.value;
      this.renderRegions();
    });
    this._bindSegmented("#regionSortGroup", (btn) => {
      s.regionSort = btn.dataset.rsort;
      const regYrSel = document.getElementById("regionYearSelect");
      if (regYrSel) regYrSel.classList.toggle("is-dimmed", s.regionSort === "zam");
      this.renderRegions();
    });

    // Trend controls
    document.getElementById("showTrAvgToggle")?.addEventListener("change", (e) => {
      s.showTrAvg = e.target.checked;
      this.charts.renderTrendChart();
    });
    this._bindSegmented("#trendModeGroup", (btn) => {
      s.trendMode = btn.dataset.mode;
      this.charts.renderTrendChart();
    });
    document.querySelector(".preset-btns")?.addEventListener("click", (e) => {
      const btn = e.target.closest(".chip-btn[data-preset]");
      if (!btn) return;
      s.applyTrendPreset(btn.dataset.preset);
      this.views.renderTrendChips();
      this.charts.renderTrendChart();
    });
    document.getElementById("trendAddBtn")?.addEventListener("click", () => {
      const slug = document.getElementById("trendAddSelect")?.value;
      if (slug && !s.trendSlugs.includes(slug)) {
        s.trendSlugs.push(slug);
        this.views.renderTrendChips();
        this.charts.renderTrendChart();
      }
    });
    document.getElementById("trendChips")?.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-remove]");
      if (!btn) return;
      s.trendSlugs = s.trendSlugs.filter((slug) => slug !== btn.dataset.remove);
      this.views.renderTrendChips();
      this.charts.renderTrendChart();
    });

    // Zam chart metric toggle (% / Kat)
    this._bindSegmented("#zamMetricGroup", (btn) => {
      s.zamMetric = btn.dataset.metric;
      this.charts.renderZamChart();
    });

    // Bar year chart controls
    document.getElementById("barYearSelect")?.addEventListener("change", (e) => {
      s.barYear = e.target.value;
      this.charts.renderBarYearChart();
    });
    document.getElementById("barRegionFilter")?.addEventListener("change", (e) => {
      s.barRegion = e.target.value;
      this.charts.renderBarYearChart();
    });
    this._bindSegmented("#bar2026Filter", (btn) => {
      s.bar2026Filter = btn.dataset.filter;
      this.charts.renderBarYearChart();
    });
    document.getElementById("bar2026Sort")?.addEventListener("click", (e) => {
      s.bar2026Dir = s.bar2026Dir === "desc" ? "asc" : "desc";
      e.currentTarget.textContent = s.bar2026Dir === "desc" ? "↓ Pahalıdan" : "↑ Ucuzdan";
      this.charts.renderBarYearChart();
    });

    // Delegated Rankings clicks
    document.getElementById("panel-siralamalar")?.addEventListener("click", (e) => {
      const row = e.target.closest("tr[data-slug]");
      if (row) this.openDrawer(row.dataset.slug);
    });

    // Table controls & delegated sorting / row clicks
    this._bindSegmented("#tableViewMode", (btn) => {
      s.tableView = btn.dataset.view;
      s.tableSortKey = "il";
      s.tableSortDir = "asc";
      this.views.renderMainTable();
    });
    document.getElementById("heatmapToggle")?.addEventListener("change", (e) => {
      s.useHeatmap = e.target.checked;
      this.views.renderMainTable();
    });
    document.getElementById("tableRegionSelect")?.addEventListener("change", (e) => {
      s.tableRegion = e.target.value;
      this.views.renderMainTable();
    });
    document.getElementById("tableSearch")?.addEventListener(
      "input",
      debounce((e) => {
        s.tableSearch = e.target.value;
        this.views.renderMainTable();
      }, 180)
    );
    this._bindPills("#tableFilterPills", (btn) => {
      s.tableFilter = btn.dataset.filter || btn.dataset.tfilter || "all";
      this.views.renderMainTable();
    });
    document.getElementById("mainTableHead")?.addEventListener("click", (e) => {
      const th = e.target.closest("th[data-sort]");
      if (!th) return;
      const key = th.dataset.sort;
      if (s.tableSortKey === key) {
        s.tableSortDir = s.tableSortDir === "asc" ? "desc" : "asc";
      } else {
        s.tableSortKey = key;
        s.tableSortDir = key === "il" || key === "region" ? "asc" : "desc";
      }
      this.views.renderMainTable();
    });
    document.getElementById("tableResetBtn")?.addEventListener("click", () => this.resetTableFilters());
    document.getElementById("mainTableBody")?.addEventListener("click", (e) => {
      if (e.target.closest("[data-reset-table]")) {
        this.resetTableFilters();
        return;
      }
      const row = e.target.closest("tr[data-slug]");
      if (row) this.openDrawer(row.dataset.slug);
    });

    // Delegated Compare selectors & clickable compare table headers
    document.getElementById("compareSelectors")?.addEventListener("change", (e) => {
      const sel = e.target.closest(".compare-sel");
      if (!sel) return;
      s.compareSlugs[Number(sel.dataset.idx)] = sel.value;
      this.renderCompare();
    });
    document.getElementById("compareTableWrap")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-slug]");
      if (btn) this.openDrawer(btn.dataset.slug);
    });

    // Sources controls & delegated drawer links
    document.getElementById("sourceSearch")?.addEventListener(
      "input",
      debounce((e) => {
        s.sourceSearch = e.target.value;
        this.views.renderSources();
      }, 180)
    );
    this._bindPills("#sourceFilterPills", (btn) => {
      s.sourceFilter = btn.dataset.sfilter;
      this.views.renderSources();
    });
    document.getElementById("sourcesList")?.addEventListener("click", (e) => {
      const link = e.target.closest("a[data-open]");
      if (!link) return;
      e.preventDefault();
      this.openDrawer(link.dataset.open);
    });

    // Scrollspy, Scroll Progress & Back-to-Top (rAF-throttled)
    this._wireScrollUI();
    this._wireQuickJump();
  }

  _wireMapEvents() {
    const stage = document.getElementById("turkeyMapStage");
    const wrap = document.getElementById("turkeyMapWrap");
    const tooltip = document.getElementById("mapTooltip");
    if (!stage || !wrap || !tooltip) return;

    let hoveredSlug = null;

    const positionTooltip = (clientX, clientY) => {
      const rect = stage.getBoundingClientRect();
      const ttW = tooltip.offsetWidth || 220;
      const ttH = tooltip.offsetHeight || 110;
      let left = clientX - rect.left + 14;
      let top = clientY - rect.top - ttH - 10;
      if (left + ttW > rect.width - 8) left = clientX - rect.left - ttW - 14;
      if (left < 8) left = 8;
      if (top < 8) top = clientY - rect.top + 16;
      if (top + ttH > rect.height - 8) top = Math.max(8, rect.height - ttH - 8);
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
    };

    wrap.addEventListener("mouseover", (e) => {
      const pathEl = e.target.closest(".map-prov[data-slug]");
      if (!pathEl) return;
      const slug = pathEl.dataset.slug;
      if (slug !== hoveredSlug) {
        hoveredSlug = slug;
        tooltip.innerHTML = this.views.renderMapTooltipHtml(slug);
      }
      tooltip.classList.remove("hidden");
      positionTooltip(e.clientX, e.clientY);
    });

    wrap.addEventListener("mousemove", (e) => {
      if (!hoveredSlug) return;
      const pathEl = e.target.closest(".map-prov[data-slug]");
      if (!pathEl) {
        hoveredSlug = null;
        tooltip.classList.add("hidden");
        return;
      }
      positionTooltip(e.clientX, e.clientY);
    });

    wrap.addEventListener("mouseleave", () => {
      hoveredSlug = null;
      tooltip.classList.add("hidden");
    });

    wrap.addEventListener("click", (e) => {
      const pathEl = e.target.closest(".map-prov[data-slug]");
      if (pathEl) this.openDrawer(pathEl.dataset.slug);
    });
  }

  _wireQuickJump() {
    const wrap = document.getElementById("quickJumpWrap");
    const input = document.getElementById("quickJumpInput");
    const box = document.getElementById("quickJumpResults");
    if (!wrap || !input || !box) return;

    let activeIdx = 0;

    const close = () => {
      box.classList.add("hidden");
      activeIdx = 0;
    };

    const highlight = () => {
      const items = [...box.querySelectorAll(".qj-item")];
      items.forEach((el, i) => el.classList.toggle("is-active", i === activeIdx));
      if (items[activeIdx]) items[activeIdx].scrollIntoView({ block: "nearest" });
    };

    const openList = () => {
      this.views.renderQuickJump(input.value);
      activeIdx = 0;
      box.classList.remove("hidden");
    };

    input.addEventListener("focus", openList);
    input.addEventListener("input", openList);

    input.addEventListener("keydown", (e) => {
      const items = [...box.querySelectorAll(".qj-item")];
      if (e.key === "ArrowDown" && items.length) {
        e.preventDefault();
        activeIdx = (activeIdx + 1) % items.length;
        highlight();
      } else if (e.key === "ArrowUp" && items.length) {
        e.preventDefault();
        activeIdx = (activeIdx - 1 + items.length) % items.length;
        highlight();
      } else if (e.key === "Enter" && items[activeIdx]) {
        e.preventDefault();
        const slug = items[activeIdx].dataset.qjSlug;
        if (slug) {
          this.openDrawer(slug);
          input.value = "";
          input.blur();
          close();
        }
      } else if (e.key === "Escape") {
        input.blur();
        close();
      }
    });

    box.addEventListener("click", (e) => {
      const btn = e.target.closest(".qj-item[data-qj-slug]");
      if (!btn) return;
      this.openDrawer(btn.dataset.qjSlug);
      input.value = "";
      close();
    });

    document.addEventListener("click", (e) => {
      if (!wrap.contains(e.target)) close();
    });

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.focus();
        input.select();
      }
    });
  }

  _wireScrollUI() {
    const backBtn = document.getElementById("backToTop");
    const progressEl = document.getElementById("scrollProgress");

    backBtn?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    let ticking = false;
    const update = () => {
      ticking = false;
      const y = window.scrollY;
      if (backBtn) backBtn.classList.toggle("visible", y > 320);
      if (progressEl) {
        const docH = document.documentElement.scrollHeight - window.innerHeight;
        const pct = docH > 0 ? Math.min(100, Math.max(0, (y / docH) * 100)) : 0;
        progressEl.style.width = `${pct.toFixed(1)}%`;
      }
    };

    window.addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }
}

// Bootstrap
if (window.SU_DATA) {
  const app = new AtlasApp(window.SU_DATA);
  app.init();
}
