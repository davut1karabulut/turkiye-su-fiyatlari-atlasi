/**
 * store.js — Application state, pre-indexed search keys, and pure data selectors.
 * Single Responsibility: Data access, caching, filtering, and state management.
 */

import { PERIODS } from "./config.js?v=20261221_1";
import { trNorm } from "./utils.js?v=20261221_1";

export class AtlasStore {
  constructor(rawData) {
    this.data = rawData;
    this.years = rawData.years || [];
    this.yearSet = new Set(this.years);
    this.yoyAnnual = rawData.yoy_annual_keys || [];
    this.provinces = rawData.provinces || [];
    this.regionsMeta = rawData.regions_meta || [];

    this.bySlug = new Map();
    this.regionNameBySlug = new Map(this.regionsMeta.map((r) => [r.slug, r.name]));

    // Pre-index normalized search keys once at startup for O(1) filter checks
    for (const p of this.provinces) {
      p._searchKey = trNorm(`${p.il} ${p.region} ${p.kurum}`);
      const titles = this.years.map((y) => p.details?.[y]?.source_title || "").join(" ");
      p._sourceSearchKey = trNorm(`${p.il} ${p.region} ${p.kurum} ${titles}`);
      this.bySlug.set(p.slug, p);
    }

    // Pre-compute column maxima per metric once at startup
    this.colMaxByMetric = {
      total: this._computeColMax("totals"),
      su: this._computeColMax("prices")
    };

    // Memoization cache for period rankable series & rank lookup: key = `${metric}:${period}`
    this._rankableCache = new Map();
    this._rankMapCache = new Map();

    // UI State
    this.activeMetric = rawData.default_metric === "su" ? "su" : "total";
    this.activePeriod = "5y"; // 1y | 3y | 5y | 7y | 10y
    this.mapMode = "price"; // price | zam
    this.mapYear = "2026";
    this.regionYear = "2026";
    this.regionSort = "avg"; // avg | zam

    this.trendSlugs = ["istanbul", "ankara", "izmir", "bursa", "antalya", "gaziantep"];
    this.trendMode = "price"; // price | yoy | index
    this.showTrAvg = true;

    this.zamMetric = "pct"; // pct | kat

    this.barYear = "2026";
    this.barRegion = "all";
    this.bar2026Filter = "all";
    this.bar2026Dir = "desc";

    this.tableView = "prices"; // prices | yoy
    this.tableFilter = "all";
    this.tableRegion = "all";
    this.tableSearch = "";
    this.tableSortKey = "il";
    this.tableSortDir = "asc";
    this.useHeatmap = true;

    this.sourceFilter = "with_data";
    this.sourceSearch = "";

    this.compareSlugs = ["istanbul", "ankara", "izmir", "bursa"];
  }

  _computeColMax(field) {
    const out = {};
    for (const y of this.years) {
      let max = 0;
      for (const p of this.provinces) {
        const v = p[field]?.[y];
        if (v !== null && v !== undefined && v > max) max = v;
      }
      out[y] = max || 1;
    }
    return out;
  }

  // Metric-aware selectors
  mode() {
    return this.data.modes[this.activeMetric];
  }

  isTotal() {
    return this.activeMetric === "total";
  }

  colMax() {
    return this.colMaxByMetric[this.activeMetric];
  }

  getProvince(slug) {
    return this.bySlug.get(slug) || null;
  }

  vals(p) {
    return this.activeMetric === "total" ? p.totals : p.prices;
  }

  yoy(p) {
    return this.activeMetric === "total" ? p.yoy_total : p.yoy_su;
  }

  totPct(p) {
    return this.activeMetric === "total" ? p.tot_pct_total : p.tot_pct_su;
  }

  kat(p) {
    return this.activeMetric === "total" ? p.kat_total : p.kat_su;
  }

  filled(p) {
    return this.activeMetric === "total" ? p.filled_count : p.filled_count_su;
  }

  rank26(p) {
    return this.activeMetric === "total" ? p.rank_2026_total : p.rank_2026_su;
  }

  rankZam(p) {
    return this.activeMetric === "total" ? p.rank_zam_total : p.rank_zam_su;
  }

  regRank26(p) {
    return this.activeMetric === "total" ? p.region_rank_2026_total : p.region_rank_2026_su;
  }

  // Active period (3y / 5y / 7y / 10y) helpers
  period() {
    return PERIODS[this.activePeriod] || PERIODS["10y"];
  }

  periodYears() {
    const start = Number(this.period().startYear);
    return this.years.filter((y) => Number(y) >= start);
  }

  periodYoyKeys() {
    const start = Number(this.period().startYear);
    return this.yoyAnnual.filter((k) => Number(k.slice(0, 4)) >= start);
  }

  periodStats(p) {
    const { startYear, endYear } = this.period();
    const v = this.vals(p);
    const p0 = v[startYear];
    const p26 = v[endYear];
    if (p0 === null || p0 === undefined || p26 === null || p26 === undefined || p0 <= 0) {
      return { p0: p0 ?? null, p26: p26 ?? null, pct: null, kat: null };
    }
    const pct = Number((((p26 - p0) / p0) * 100).toFixed(1));
    const kat = Number((p26 / p0).toFixed(2));
    return { p0, p26, pct, kat };
  }

  periodFilled(p) {
    const v = this.vals(p);
    const yrs = this.periodYears();
    let c = 0;
    for (const y of yrs) {
      if (v[y] !== null && v[y] !== undefined) c++;
    }
    return c;
  }

  getPeriodRankable() {
    const cacheKey = `${this.activeMetric}:${this.activePeriod}`;
    if (this._rankableCache.has(cacheKey)) {
      return this._rankableCache.get(cacheKey);
    }
    const list = [];
    for (const p of this.provinces) {
      const st = this.periodStats(p);
      if (st.pct !== null) {
        list.push({
          slug: p.slug,
          il: p.il,
          region: p.region,
          region_slug: p.region_slug,
          p0: st.p0,
          p26: st.p26,
          pct: st.pct,
          kat: st.kat
        });
      }
    }
    list.sort((a, b) => b.pct - a.pct);
    this._rankableCache.set(cacheKey, list);
    this._rankMapCache.set(cacheKey, new Map(list.map((x, i) => [x.slug, i + 1])));
    return list;
  }

  getPeriodZamRank(slug) {
    const cacheKey = `${this.activeMetric}:${this.activePeriod}`;
    if (!this._rankMapCache.has(cacheKey)) {
      this.getPeriodRankable();
    }
    return this._rankMapCache.get(cacheKey)?.get(slug) ?? null;
  }

  // Computed list selectors
  getSortedRegions() {
    const rankable = this.getPeriodRankable();
    const byRegion = new Map();
    for (const item of rankable) {
      if (!byRegion.has(item.region_slug)) byRegion.set(item.region_slug, []);
      byRegion.get(item.region_slug).push(item.pct);
    }

    const list = this.mode().regions.map((rg) => {
      const ys = rg.by_year?.[this.regionYear] || {};
      const rPcts = byRegion.get(rg.slug) || [];
      const periodAvgZam = rPcts.length
        ? Number((rPcts.reduce((a, b) => a + b, 0) / rPcts.length).toFixed(1))
        : null;
      return {
        ...rg,
        yr_avg: ys.avg ?? null,
        yr_median: ys.median ?? null,
        yr_count: ys.count ?? 0,
        yr_max: ys.max ?? null,
        yr_min: ys.min ?? null,
        period_avg_zam: periodAvgZam,
        period_rankable_count: rPcts.length
      };
    });
    if (this.regionSort === "zam") {
      list.sort((a, b) => (b.period_avg_zam ?? -999) - (a.period_avg_zam ?? -999));
    } else {
      list.sort((a, b) => (b.yr_avg ?? -1) - (a.yr_avg ?? -1));
    }
    return list;
  }

  getZamSeries() {
    const per = this.period();
    return {
      list: this.getPeriodRankable(),
      periodLabel: `${per.range} (${per.label})`
    };
  }

  getBarYearSeries() {
    const m = this.mode();
    const yrAll = m.prices_by_year[this.barYear] || [];
    let list = yrAll.filter((x) => {
      if (this.bar2026Filter !== "all" && x.type !== this.bar2026Filter) return false;
      if (this.barRegion !== "all" && x.region_slug !== this.barRegion) return false;
      return true;
    });
    if (this.bar2026Dir === "asc") list = [...list].reverse();
    const activeRegion = this.barRegion === "all" ? null : m.regions.find((r) => r.slug === this.barRegion) || null;
    const scopeAvg = list.length
      ? Number((list.reduce((acc, item) => acc + item.val, 0) / list.length).toFixed(2))
      : null;
    return { list, yrAll, activeRegion, scopeAvg };
  }

  getFilteredProvinces() {
    const q = trNorm(this.tableSearch.trim());
    const rows = this.provinces.filter((p) => {
      if (this.tableRegion !== "all" && p.region_slug !== this.tableRegion) return false;
      if (this.tableFilter === "buyuksehir" && p.type !== "buyuksehir") return false;
      if (this.tableFilter === "il_belediyesi" && p.type !== "il_belediyesi") return false;
      if (this.tableFilter === "full11" && this.filled(p) < 11) return false;
      if (this.tableFilter === "rankable" && this.periodStats(p).pct === null) return false;
      if (this.tableFilter === "has2026" && this.vals(p)["2026"] === null) return false;
      if (this.tableFilter === "empty" && this.filled(p) > 0) return false;
      if (q && !p._searchKey.includes(q)) return false;
      return true;
    });

    const sortKey = this.tableSortKey;
    const dir = this.tableSortDir;
    const getVal = (p, k) => {
      if (k === "il") return p.il;
      if (k === "region") return p.region;
      if (k === "tot_pct" || k === "period_pct") return this.periodStats(p).pct;
      if (k === "kat") return this.periodStats(p).kat;
      if (k === "filled") return this.periodFilled(p);
      if (this.yearSet.has(k)) return this.vals(p)[k];
      return this.yoy(p)[k];
    };

    rows.sort((a, b) => {
      if (sortKey === "il" || sortKey === "region") {
        const cmp = getVal(a, sortKey).localeCompare(getVal(b, sortKey), "tr");
        if (cmp !== 0) return dir === "asc" ? cmp : -cmp;
        return a.il.localeCompare(b.il, "tr");
      }
      const va = getVal(a, sortKey);
      const vb = getVal(b, sortKey);
      if (va === null && vb === null) return a.il.localeCompare(b.il, "tr");
      if (va === null) return 1;
      if (vb === null) return -1;
      return dir === "asc" ? va - vb : vb - va;
    });

    return rows;
  }

  getFilteredSources() {
    const q = trNorm(this.sourceSearch.trim());
    return this.provinces.filter((p) => {
      if (this.sourceFilter === "with_data" && p.filled_count_any === 0) return false;
      if (this.sourceFilter === "full11" && this.filled(p) < 11) return false;
      if (this.sourceFilter === "missing_only" && p.filled_count_any > 0) return false;
      if (q && !p._sourceSearchKey.includes(q)) return false;
      return true;
    });
  }

  applyTrendPreset(preset) {
    const m = this.mode();
    if (preset === "full11") {
      this.trendSlugs = this.provinces.filter((p) => this.filled(p) === 11).map((p) => p.slug);
    } else if (preset === "dogu") {
      this.trendSlugs = this.provinces
        .filter((p) => p.region_slug === "dogu_anadolu" && this.filled(p) > 0)
        .map((p) => p.slug);
    } else if (preset === "vanbig") {
      this.trendSlugs = ["istanbul", "ankara", "izmir", "bursa", "antalya"];
    } else if (preset === "topzam") {
      this.trendSlugs = this.getPeriodRankable().slice(0, 6).map((x) => x.slug);
    } else if (preset === "lowzam") {
      this.trendSlugs = this.getPeriodRankable().slice(-5).reverse().map((x) => x.slug);
    } else if (preset === "clear") {
      this.trendSlugs = [];
    }
  }
}
