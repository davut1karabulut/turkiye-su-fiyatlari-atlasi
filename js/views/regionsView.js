/**
 * views/regionsView.js — 7 geographical region cards and summary table.
 */

import { esc, fmtNum, fmtPct, rankGradientColor, rankGradientTextColor, severityRatio } from "../utils.js";
import { setHtml } from "./dom.js";

export function renderRegionCards(store, sortedRegions) {
  const per = store.period();
  const trYearAvg = store.mode().summary.by_year?.[store.regionYear]?.avg ?? null;
  const regVals = sortedRegions.map((rg) => (store.regionSort === "zam" ? rg.period_avg_zam : rg.yr_avg));
  const validVals = regVals.filter((v) => v !== null && v !== undefined);
  const minVal = validVals.length ? Math.min(...validVals) : 0;
  const maxVal = validVals.length ? Math.max(...validVals) : 1;

  setHtml(
    "regionCardsGrid",
    sortedRegions
      .map((rg, idx) => {
        const isDogu = rg.slug === "dogu_anadolu";
        const t = severityRatio(regVals[idx], minVal, maxVal, idx, sortedRegions.length);
        const gradColor = rankGradientColor(t);
        const textColor = rankGradientTextColor(t);
        const gradBg = rankGradientColor(t, 0.13);
        const diffTr = rg.yr_avg !== null && trYearAvg ? rg.yr_avg - trYearAvg : null;
        const diffSign = diffTr !== null ? (diffTr >= 0 ? "+" : "") : "";
        const mainVal = store.regionSort === "zam" ? fmtPct(rg.period_avg_zam, 1) : `${fmtNum(rg.yr_avg)} TL/m³`;
        const subMetric =
          store.regionSort === "zam"
            ? `${esc(store.regionYear)} Ort.: <strong class="mono">${fmtNum(rg.yr_avg)} ₺</strong> · ${rg.yr_count}/${rg.total_provinces} il`
            : `Medyan: <strong class="mono">${fmtNum(rg.yr_median)} ₺</strong> · ${rg.yr_count}/${rg.total_provinces} il`;
        const barWidth =
          maxVal > 0 && regVals[idx] !== null
            ? Math.max(8, Math.min(100, (regVals[idx] / maxVal) * 100)).toFixed(1)
            : 0;

        return `
          <article class="region-card ${isDogu ? "is-dogu" : ""}" tabindex="0" role="button" data-rslug="${esc(rg.slug)}" title="${esc(rg.name)} illerini tabloda süz">
            <div class="region-card-top">
              <span class="region-rank mono" style="background:${gradBg};color:${textColor}">${idx + 1}.</span>
              <span class="region-name">${isDogu ? "★ " : ""}${esc(rg.name)}</span>
              ${diffTr !== null && store.regionSort === "avg" ? `<span class="region-diff mono ${diffTr >= 0 ? "pos-pct" : "neg-pct"}">${diffSign}${fmtNum(diffTr)} ₺</span>` : ""}
            </div>
            <div class="region-card-val mono" style="color:${textColor}">${mainVal}</div>
            <div class="inline-bar-track" aria-hidden="true">
              <div class="inline-bar-fill" style="width:${barWidth}%;background:${gradColor}"></div>
            </div>
            <div class="region-card-meta">${subMetric}</div>
            <div class="region-card-hl">
              <div><span class="rhl-k">En pahalı:</span> <strong>${rg.yr_max ? esc(rg.yr_max.il) : "—"}</strong> <span class="mono">${rg.yr_max ? `${fmtNum(rg.yr_max.val)} ₺` : ""}</span></div>
              <div><span class="rhl-k">En ucuz:</span> <strong>${rg.yr_min ? esc(rg.yr_min.il) : "—"}</strong> <span class="mono">${rg.yr_min ? `${fmtNum(rg.yr_min.val)} ₺` : ""}</span></div>
              <div><span class="rhl-k">${per.label} zam:</span> <strong class="mono pos-pct">${rg.period_avg_zam !== null ? fmtPct(rg.period_avg_zam, 1) : "—"}</strong></div>
            </div>
          </article>
        `;
      })
      .join("")
  );
}

export function renderRegionTable(store, sortedRegions) {
  const per = store.period();
  const regVals = sortedRegions.map((rg) => (store.regionSort === "zam" ? rg.period_avg_zam : rg.yr_avg));
  const validVals = regVals.filter((v) => v !== null && v !== undefined);
  const minVal = validVals.length ? Math.min(...validVals) : 0;
  const maxVal = validVals.length ? Math.max(...validVals) : 1;

  setHtml(
    "regionTableWrap",
    `
    <table class="data-table region-summary-table">
      <thead>
        <tr>
          <th>Bölge</th>
          <th>Sıra</th>
          <th>2026 İl</th>
          <th>2016 Ort.</th>
          <th>2019 Ort.</th>
          <th>2021 Ort.</th>
          <th>2023 Ort.</th>
          <th>2025 Ort.</th>
          <th>2026 Ort.</th>
          <th>2026 Medyan</th>
          <th>2026 En Pahalı</th>
          <th>2026 En Ucuz</th>
          <th>${per.label} Zam</th>
        </tr>
      </thead>
      <tbody>
        ${sortedRegions
          .map((rg, idx) => {
            const isDogu = rg.slug === "dogu_anadolu";
            const t = severityRatio(regVals[idx], minVal, maxVal, idx, sortedRegions.length);
            const col = rankGradientColor(t);
            const txtCol = rankGradientTextColor(t);
            return `
              <tr data-rslug="${esc(rg.slug)}" tabindex="0" class="${isDogu ? "is-van" : ""}">
                <td>
                  <div class="il-cell">
                    <span><span class="reg-dot" style="background:${col}"></span>${isDogu ? "★ " : ""}${esc(rg.name)}</span>
                  </div>
                </td>
                <td class="mono"><strong style="color:${txtCol}">${idx + 1}.</strong></td>
                <td class="mono">${rg.count_2026}/${rg.total_provinces}</td>
                <td class="mono">${fmtNum(rg.by_year?.["2016"]?.avg)}</td>
                <td class="mono">${fmtNum(rg.by_year?.["2019"]?.avg)}</td>
                <td class="mono">${fmtNum(rg.by_year?.["2021"]?.avg)}</td>
                <td class="mono">${fmtNum(rg.by_year?.["2023"]?.avg)}</td>
                <td class="mono">${fmtNum(rg.by_year?.["2025"]?.avg)}</td>
                <td class="mono"><strong>${fmtNum(rg.avg_2026)} ₺</strong></td>
                <td class="mono">${fmtNum(rg.median_2026)} ₺</td>
                <td class="td-left-sm">${rg.max_2026 ? `${esc(rg.max_2026.il)} (<span class="mono">${fmtNum(rg.max_2026.val)}</span>)` : "—"}</td>
                <td class="td-left-sm">${rg.min_2026 ? `${esc(rg.min_2026.il)} (<span class="mono">${fmtNum(rg.min_2026.val)}</span>)` : "—"}</td>
                <td class="mono pos-pct">${rg.period_avg_zam !== null ? fmtPct(rg.period_avg_zam, 1) : "—"}</td>
              </tr>
            `;
          })
          .join("")}
      </tbody>
    </table>
    `
  );
}
