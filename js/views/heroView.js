/**
 * views/heroView.js — Hero controls, meta coverage card, 5 KPI cards, and Van spotlight banner.
 */

import { esc, fmtNum, fmtPct } from "../utils.js";
import { setHtml, setText } from "./dom.js";

export function populateSelects(store) {
  const m = store.mode();
  const yrOpts = [...store.years]
    .reverse()
    .map((y) => `<option value="${esc(y)}">${esc(y)} (${m.summary.by_year?.[y]?.count || 0} il)</option>`)
    .join("");

  const barYrSel = document.getElementById("barYearSelect");
  if (barYrSel) {
    barYrSel.innerHTML = yrOpts;
    barYrSel.value = store.barYear;
  }

  const regYrSel = document.getElementById("regionYearSelect");
  if (regYrSel) {
    regYrSel.innerHTML = [...store.years]
      .reverse()
      .map((y) => `<option value="${esc(y)}">${esc(y)} Yılı</option>`)
      .join("");
    regYrSel.value = store.regionYear;
  }

  const regOpts =
    `<option value="all">Tüm Bölgeler (7)</option>` +
    store.regionsMeta.map((r) => `<option value="${esc(r.slug)}">${esc(r.name)} (${r.count})</option>`).join("");

  const barRegSel = document.getElementById("barRegionFilter");
  if (barRegSel) {
    barRegSel.innerHTML = regOpts;
    barRegSel.value = store.barRegion;
  }

  const tblRegSel = document.getElementById("tableRegionSelect");
  if (tblRegSel) {
    tblRegSel.innerHTML = regOpts;
    tblRegSel.value = store.tableRegion;
  }
}

export function renderHeroAndKPIs(store) {
  const m = store.mode();
  const per = store.period();
  const periodRankable = store.getPeriodRankable();
  const topPeriodZam = periodRankable[0] || null;
  const sum = m.summary;
  const isTot = store.isTotal();
  const mLabel = m.short_label;
  const anyWithData = store.provinces.filter((p) => p.filled_count_any > 0).length;
  const anyMissing = 81 - anyWithData;

  setText("navActiveState", `${per.label} · ${mLabel}`);
  setText(
    "heroMetricPill",
    isTot
      ? "Konut 1. Kademe · 1 m³ Su + Atıksu (KDV Hariç)"
      : "Konut 1. Kademe · 1 m³ Sadece Saf Su (Atıksu & KDV Hariç)"
  );
  setText("regionsSectionTitle", `Bölgelere Göre Sıralama — ${mLabel} (${per.range})`);
  setText("chartsSectionTitle", `${per.label} Grafikler — ${mLabel} (${per.range})`);
  setText("rankingsTitle", `Sıralamalar — ${mLabel} (${per.label}: ${per.range})`);
  setText("tableSectionTitle", `81 İl Veri Matrisi — ${mLabel} (${per.range})`);
  setText("regionSortZamBtn", `${per.label} Zam (%)`);
  setText("trendIndexBtn", `Endeks (${per.startYear}=100)`);
  setText("rankTopZamBadge", `${per.range} · ${periodRankable.length} il`);
  setText("rankBotZamBadge", `${per.range} · ${periodRankable.length} il`);
  setText("rankTop26Badge", `2026 · ${mLabel}`);
  setText("rankBot26Badge", `2026 · ${mLabel}`);

  setText("metaProvinces", `${sum.provinces_with_any_data} / 81`);
  setText("metaCells", `${sum.total_filled_cells} / ${sum.total_possible_cells}`);
  const bsPctNum = (sum.bs_filled_cells / sum.bs_possible_cells) * 100;
  const bsPct = bsPctNum.toFixed(1).replace(".", ",");
  setText("metaBs", `${sum.bs_filled_cells} / 330 (%${bsPct})`);
  setText("metaRankable", `${sum.provinces_full_11} tam · ${periodRankable.length} zam`);

  const setBar = (id, pct) => {
    const el = document.getElementById(id);
    if (el) el.style.width = `${Math.max(4, Math.min(100, pct)).toFixed(1)}%`;
  };
  setBar("metaBarProvinces", (sum.provinces_with_any_data / 81) * 100);
  setBar("metaBarCells", (sum.total_filled_cells / sum.total_possible_cells) * 100);
  setBar("metaBarBs", bsPctNum);
  setBar("metaBarFull", (sum.provinces_full_11 / 30) * 100);

  setText("fpFull11", `Tam 11/11 (${sum.provinces_full_11})`);
  setText("fpRank", `${per.label} Zam (${periodRankable.length})`);
  setText("fp2026", `2026 Verili (${sum.count_2026})`);
  setText("fpEmpty", `Eksik (${sum.provinces_empty})`);

  setText("spWithData", `Verili İller (${anyWithData})`);
  setText("spFull11", `Tam 11/11 (${sum.provinces_full_11})`);
  setText("spMissing", `Bulunamayanlar (${anyMissing})`);

  const kMax = document.getElementById("kpiMax2026");
  if (kMax) {
    kMax.dataset.slug = sum.max_2026.slug;
    kMax.innerHTML = `
      <div class="kpi-label"><span>2026 En Pahalı</span><span class="badge badge-rose">#1 / ${sum.count_2026}</span></div>
      <div class="kpi-value mono">${fmtNum(sum.max_2026.p26)} TL/m³</div>
      <div class="kpi-sub"><strong>${esc(sum.max_2026.il)}</strong> · ${esc(sum.max_2026.region)}</div>
    `;
  }

  const kMin = document.getElementById("kpiMin2026");
  if (kMin) {
    kMin.dataset.slug = sum.min_2026.slug;
    kMin.innerHTML = `
      <div class="kpi-label"><span>2026 En Ucuz</span><span class="badge badge-emerald">#${sum.count_2026} / ${sum.count_2026}</span></div>
      <div class="kpi-value mono">${fmtNum(sum.min_2026.p26)} TL/m³</div>
      <div class="kpi-sub"><strong>${esc(sum.min_2026.il)}</strong> · ${esc(sum.min_2026.region)}</div>
    `;
  }

  const kAvg = document.getElementById("kpiAvg2026");
  if (kAvg) {
    kAvg.dataset.scrollTarget = "bolgeler";
    kAvg.innerHTML = `
      <div class="kpi-label"><span>2026 Türkiye Ort.</span><span class="badge badge-blue">${sum.count_2026} İl</span></div>
      <div class="kpi-value mono">${fmtNum(sum.avg_2026)} TL/m³</div>
      <div class="kpi-sub">BŞB: <strong class="mono">${fmtNum(sum.avg_2026_ski)} ₺</strong> · İl Bld.: <strong class="mono">${fmtNum(sum.avg_2026_il)} ₺</strong></div>
    `;
  }

  const kZam = document.getElementById("kpiMaxZam");
  if (kZam && topPeriodZam) {
    kZam.dataset.slug = topPeriodZam.slug;
    kZam.innerHTML = `
      <div class="kpi-label"><span>En Yüksek ${per.label} Zam</span><span class="badge badge-rose">${per.range}</span></div>
      <div class="kpi-value mono">${fmtPct(topPeriodZam.pct)}</div>
      <div class="kpi-sub"><strong>${topPeriodZam.slug === "van" ? "★ " : ""}${esc(topPeriodZam.il)}</strong> · ${fmtNum(topPeriodZam.kat)} kat</div>
    `;
  }

  const van = store.getProvince("van");
  if (van) {
    const vVals = store.vals(van);
    const vRank26 = store.rank26(van);
    const vPeriodStats = store.periodStats(van);
    const vPeriodRank = store.getPeriodZamRank("van");
    const vRegRank = store.regRank26(van);
    const dogu = m.regions.find((r) => r.slug === "dogu_anadolu");

    const kVan = document.getElementById("kpiVan");
    if (kVan) {
      kVan.dataset.slug = "van";
      kVan.innerHTML = `
        <div class="kpi-label"><span>★ Van (VASKİ)</span><span class="badge badge-amber">${per.label} Zam: #${vPeriodRank || "—"} / ${periodRankable.length}</span></div>
        <div class="kpi-value mono">${fmtNum(vVals["2026"])} TL/m³</div>
        <div class="kpi-sub">Doğu Anadolu Ort.: <strong class="mono">${fmtNum(dogu?.avg_2026)} ₺</strong> · <strong>${fmtNum(vPeriodStats.kat)} kat</strong></div>
      `;
    }

    const diffTrPct = sum.avg_2026 ? ((vVals["2026"] / sum.avg_2026) - 1) * 100 : null;
    const diffRegPct = dogu?.avg_2026 ? ((vVals["2026"] / dogu.avg_2026) - 1) * 100 : null;
    const fmtSignedPct = (val) => (val === null || val === undefined ? "—" : `${val >= 0 ? "+" : ""}${fmtPct(val, 1)}`);
    const stripHtml = store
      .periodYears()
      .map((y) => `<span class="van-pill"><b>${esc(y)}</b><span>${fmtNum(vVals[y])} ₺</span></span>`)
      .join("");

    const vanBannerEl = document.getElementById("vanBanner");
    const isVanCollapsed = vanBannerEl?.classList.contains("is-collapsed") || false;
    setHtml(
      "vanBanner",
      `
      <div>
        <div class="pill-row">
          <span class="badge badge-amber">★ Van (VASKİ) · 11/11 Resmî PDF</span>
          <span class="badge badge-slate">Doğu Anadolu #${vRegRank ? `${vRegRank[0]}/${vRegRank[1]}` : "—"}</span>
          <span class="badge badge-rose">${per.label} Zam #${vPeriodRank || "—"}/${periodRankable.length}</span>
        </div>
        <h3>Van (VASKİ): <span class="mono">${fmtNum(vPeriodStats.p0)} ₺</span> (${per.startYear}) → <span class="mono">${fmtNum(vVals["2026"])} ₺</span> (2026)</h3>
        <p class="van-collapsible">
          Aralık 2026 VASKİ: <strong>34,63 ₺</strong> Saf Su + <strong>17,31 ₺</strong> Atıksu = <strong>51,94 ₺</strong> (KDV hariç). Türkiye #${vRank26}/${sum.count_2026} (TR ort. ${fmtSignedPct(diffTrPct)}, Doğu Anadolu ort. ${fmtSignedPct(diffRegPct)}).
        </p>
        <div class="van-strip van-collapsible">${stripHtml}</div>
      </div>
      <div class="van-metrics van-collapsible">
        <div class="van-metric">
          <span>Doğu Anadolu Ort.</span>
          <strong class="mono">${fmtNum(dogu?.avg_2026)} ₺</strong>
        </div>
        <div class="van-metric">
          <span>${per.range} (%)</span>
          <strong class="mono">${fmtSignedPct(vPeriodStats.pct)}</strong>
        </div>
        <div class="van-metric">
          <span>${per.range} (Kat)</span>
          <strong class="mono">${vPeriodStats.kat !== null ? `${fmtNum(vPeriodStats.kat)} kat` : "—"}</strong>
        </div>
      </div>
      <div class="van-actions-col">
        <button type="button" class="btn btn-primary btn-sm" id="vanDetailBtn" data-slug="van">Van PDF Kanıtları</button>
        <button type="button" class="btn btn-sm" data-toggle-van="1" aria-expanded="${!isVanCollapsed}">${isVanCollapsed ? "Detayı Göster" : "Daralt"}</button>
      </div>
      `
    );
  }
}
