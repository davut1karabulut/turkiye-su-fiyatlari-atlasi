/**
 * views/heroView.js — Global selects, section headers, 4 KPI cards, and compact scope strip.
 */

import { esc, fmtNum, fmtPct } from "../utils.js?v=20261221_10";
import { setHtml, setText } from "./dom.js?v=20261221_10";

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

  setText("regionsSectionTitle", `Bölgelere Göre Sıralama — ${mLabel} (${per.range})`);
  setText("chartsSectionTitle", `${per.label} Grafikler — ${mLabel} (${per.range})`);
  setText("rankingsTitle", `Sıralamalar — ${mLabel} (${per.label}: ${per.range})`);
  setText("tableSectionTitle", `81 İl Veri Matrisi — ${mLabel} (${per.range})`);
  setText("compareSectionTitle", `İl Kıyaslama — ${mLabel} (${per.label}: ${per.range})`);
  setText("regionSortZamBtn", `${per.label} Zam (%)`);
  setText("trendIndexBtn", `Endeks (${per.startYear}=100)`);
  setText("rankTopZamBadge", `${per.range} · ${periodRankable.length} il`);
  setText("rankBotZamBadge", `${per.range} · ${periodRankable.length} il`);
  setText("rankTop26Badge", `2026 · ${mLabel}`);
  setText("rankBot26Badge", `2026 · ${mLabel}`);

  const bsPct = ((sum.bs_filled_cells / sum.bs_possible_cells) * 100).toFixed(1).replace(".", ",");
  const metricDetail = isTot
    ? "Konut 1. Kademe · 1 m³ Su + Atıksu (KDV Hariç)"
    : "Konut 1. Kademe · 1 m³ Sadece Saf Su (KDV Hariç)";
  setHtml(
    "scopeSummaryLine",
    `<span><strong class="mono">${sum.provinces_with_any_data} / 81</strong> verili il</span>` +
      `<span class="scope-dot" aria-hidden="true">·</span>` +
      `<span><strong class="mono">30 Büyükşehir</strong> (%${esc(bsPct)})</span>` +
      `<span class="scope-dot" aria-hidden="true">·</span>` +
      `<span><strong class="mono">${sum.total_filled_cells} / ${sum.total_possible_cells}</strong> kanıtlı kayıt</span>` +
      `<span class="scope-dot" aria-hidden="true">·</span>` +
      `<span>${esc(metricDetail)} · Sıfır Tahmin</span>`
  );

  setText("fpFull11", `Tam 11/11 (${sum.provinces_full_11})`);
  setText("fpRank", `${per.label} Zam (${periodRankable.length})`);
  setText("fp2026", `2026 Verili (${sum.count_2026})`);
  setText("fpEmpty", `Eksik (${sum.provinces_empty})`);

  setText("spWithData", `Verili İller (${anyWithData})`);
  setText("spFull11", `Tam 11/11 (${sum.provinces_full_11})`);
  setText("spMissing", `Bulunamayanlar (${anyMissing})`);

  // Sync the 3 price KPI cards with the selected map year (default 2026)
  const kpiYear = store.mapYear || "2026";
  const yrList = m.prices_by_year?.[kpiYear] || [];
  const yrMax = yrList[0] || null;
  const yrMin = yrList.length ? yrList[yrList.length - 1] : null;
  const yrAvg = m.summary.by_year?.[kpiYear]?.avg ?? null;
  const bsItems = yrList.filter((x) => x.type === "buyuksehir");
  const ilItems = yrList.filter((x) => x.type === "il_belediyesi");
  const bsAvg = bsItems.length ? bsItems.reduce((a, b) => a + b.val, 0) / bsItems.length : null;
  const ilAvg = ilItems.length ? ilItems.reduce((a, b) => a + b.val, 0) / ilItems.length : null;

  const kMax = document.getElementById("kpiMax2026");
  if (kMax && yrMax) {
    kMax.dataset.slug = yrMax.slug;
    const vsAvg = yrAvg && yrAvg > 0 ? `TR ort. <strong class="mono">${fmtNum(yrMax.val / yrAvg, 1)}x</strong>` : esc(yrMax.region);
    kMax.innerHTML = `
      <div class="kpi-label"><span>${esc(kpiYear)} En Pahalı</span><span class="badge badge-rose">#1 / ${yrList.length}</span></div>
      <div class="kpi-value mono">${fmtNum(yrMax.val)} TL/m³</div>
      <div class="kpi-sub"><strong>${esc(yrMax.il)}</strong> · ${vsAvg}</div>
    `;
  }

  const kMin = document.getElementById("kpiMin2026");
  if (kMin && yrMin) {
    kMin.dataset.slug = yrMin.slug;
    const spreadNote =
      yrMax && yrMin.val > 0 && yrMax.val / yrMin.val >= 2
        ? `En pahalıdan <strong class="mono">${fmtNum(yrMax.val / yrMin.val, 0)}x</strong> ucuz`
        : esc(yrMin.region);
    kMin.innerHTML = `
      <div class="kpi-label"><span>${esc(kpiYear)} En Ucuz</span><span class="badge badge-emerald">#${yrList.length} / ${yrList.length}</span></div>
      <div class="kpi-value mono">${fmtNum(yrMin.val)} TL/m³</div>
      <div class="kpi-sub"><strong>${esc(yrMin.il)}</strong> · ${spreadNote}</div>
    `;
  }

  const kAvg = document.getElementById("kpiAvg2026");
  if (kAvg) {
    kAvg.dataset.scrollTarget = "bolgeler";
    kAvg.innerHTML = `
      <div class="kpi-label"><span>${esc(kpiYear)} Türkiye Ort.</span><span class="badge badge-blue">${yrList.length} İl</span></div>
      <div class="kpi-value mono">${fmtNum(yrAvg)} TL/m³</div>
      <div class="kpi-sub">BŞB: <strong class="mono">${fmtNum(bsAvg)} ₺</strong> · İl Bld.: <strong class="mono">${fmtNum(ilAvg)} ₺</strong></div>
    `;
  }

  const kZam = document.getElementById("kpiMaxZam");
  if (kZam && topPeriodZam) {
    kZam.dataset.slug = topPeriodZam.slug;
    kZam.innerHTML = `
      <div class="kpi-label"><span>En Yüksek ${per.label} Zam</span><span class="badge badge-rose">${per.range}</span></div>
      <div class="kpi-value mono">${fmtPct(topPeriodZam.pct)}</div>
      <div class="kpi-sub"><strong>${esc(topPeriodZam.il)}</strong> · ${fmtNum(topPeriodZam.p0)} → ${fmtNum(topPeriodZam.p26)} ₺</div>
    `;
  }
}
