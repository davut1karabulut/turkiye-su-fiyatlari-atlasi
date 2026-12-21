/**
 * views/heroView.js — Hero controls, meta coverage card, 5 KPI cards, and Van spotlight banner.
 */

import { esc, fmtNum, fmtPct } from "../utils.js?v=20261221_1";
import { setHtml, setText } from "./dom.js?v=20261221_1";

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
      <div class="kpi-sub"><strong>${esc(topPeriodZam.il)}</strong> · ${fmtNum(topPeriodZam.kat)} kat</div>
    `;
  }
}
