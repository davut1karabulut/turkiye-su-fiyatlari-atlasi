/**
 * views/tableView.js — 81-province data matrix, official sources catalog, and ⌘K Quick Jump dropdown.
 */

import { esc, fmtNum, fmtPct, heatBg, safeUrl, trNorm } from "../utils.js?v=20261221_10";
import { setHtml, setText } from "./dom.js?v=20261221_10";

export function renderMainTable(store) {
  const per = store.period();
  const pYears = store.periodYears();
  const pYoyKeys = store.periodYoyKeys();
  const isTot = store.isTotal();

  const pYearsDesc = [...pYears].reverse();
  const prevYearsDesc = pYearsDesc.filter((y) => y !== "2026");
  const pYoyDesc = [...pYoyKeys].reverse();

  const cols =
    store.tableView === "prices"
      ? [
          { key: "il", label: "İl" },
          { key: "2026", label: "2026" },
          { key: "tot_pct", label: `${per.label} %` },
          { key: "kat", label: "Kat" },
          ...prevYearsDesc.map((y) => ({ key: y, label: y })),
          { key: "region", label: "Bölge" },
          { key: "filled", label: "Kapsam" }
        ]
      : [
          { key: "il", label: "İl" },
          { key: "period_pct", label: `${per.label} %` },
          { key: "kat", label: "Kat" },
          ...pYoyDesc.map((k) => ({ key: k, label: `${k.slice(2, 4)}→${k.slice(7, 9)}` })),
          { key: "region", label: "Bölge" }
        ];

  setHtml(
    "mainTableHead",
    `<tr>${cols
      .map((c) => {
        const isSorted = store.tableSortKey === c.key;
        const arrow = isSorted ? (store.tableSortDir === "asc" ? " ▲" : " ▼") : "";
        const alignCls = c.key === "region" ? " th-left" : "";
        return `<th data-sort="${esc(c.key)}" class="${isSorted ? "sorted" : ""}${alignCls}">${esc(c.label)}${arrow}</th>`;
      })
      .join("")}</tr>`
  );

  const rows = store.getFilteredProvinces();
  const hasActiveFilter =
    store.tableRegion !== "all" || store.tableFilter !== "all" || store.tableSearch.trim().length > 0;
  const resetBtn = document.getElementById("tableResetBtn");
  if (resetBtn) resetBtn.classList.toggle("hidden", !hasActiveFilter);

  const activeRegName = store.tableRegion === "all" ? "" : ` (${store.regionNameBySlug.get(store.tableRegion) || ""})`;
  const v26InRows = rows.map((p) => store.vals(p)["2026"]).filter((v) => v !== null);
  const rowAvg26 = v26InRows.length ? v26InRows.reduce((a, b) => a + b, 0) / v26InRows.length : null;
  setText(
    "tableCount",
    `${rows.length} / 81 il${activeRegName}${rowAvg26 !== null ? ` · 2026 Ort.: ${fmtNum(rowAvg26)} ₺` : ""}`
  );
  setText(
    "tableCollapseLabel",
    hasActiveFilter ? `Filtre Aktif · ${rows.length} / 81 il` : `Filtrele & Ara · ${rows.length} / 81 il`
  );
  document
    .querySelector('[data-collapse-target="tableFilterCollapse"]')
    ?.classList.toggle("has-active", hasActiveFilter);

  if (!rows.length) {
    setHtml(
      "mainTableBody",
      `<tr class="table-empty-row"><td colspan="${cols.length}">
        <div class="table-empty-box">
          <span>Seçili filtrelerle eşleşen il bulunamadı.</span>
          <button type="button" class="btn btn-sm btn-primary" data-reset-table="1">Filtreleri Sıfırla</button>
        </div>
      </td></tr>`
    );
    return;
  }

  const colMax = store.colMax();

  setHtml(
    "mainTableBody",
    rows
      .map((p, idx) => {
        const firstTd = `<td><div class="il-cell">
          <span><span class="row-num mono">${idx + 1}.</span> ${esc(p.il)}</span>
          <span class="type-dot ${p.type === "buyuksehir" ? "b" : "i"}" title="${p.type === "buyuksehir" ? "Büyükşehir SKİ" : "İl Belediyesi"}"></span>
        </div></td>`;
        const regTd = `<td class="td-region">${esc(p.region)}</td>`;

        const vals = store.vals(p);
        const pSt = store.periodStats(p);
        const pct = pSt.pct;
        const kat = pSt.kat;
        const fc = store.periodFilled(p);
        const fcTotal = pYears.length;

        if (store.tableView === "prices") {
          const mkYearTd = (y) => {
            const v = vals[y];
            if (v === null) {
              const hint =
                isTot && p.prices[y] !== null
                  ? `Saf Su: ${fmtNum(p.prices[y])} ₺ — Atıksu kaydı yok`
                  : "Resmî arşivde bulunamadı";
              return `<td class="empty-cell" title="${esc(hint)}">—</td>`;
            }
            const inner = y === "2026" ? `<strong>${fmtNum(v)}</strong>` : fmtNum(v);
            const bg = heatBg(v, 0, colMax[y], false, store.useHeatmap);
            return `<td class="mono"${bg ? ` style="${bg}"` : ""}>${inner}</td>`;
          };

          const td2026 = mkYearTd("2026");
          const prevTds = prevYearsDesc.map(mkYearTd).join("");
          const totTd =
            pct !== null
              ? `<td class="mono ${pct < 0 ? "neg-pct" : "pos-pct"}">${fmtPct(pct)}</td>`
              : `<td class="empty-cell">—</td>`;
          const katTd = kat !== null ? `<td class="mono"><strong>${fmtNum(kat)}x</strong></td>` : `<td class="empty-cell">—</td>`;
          const badgeCls =
            fc === fcTotal ? "badge-emerald" : fc >= Math.ceil(fcTotal / 2) ? "badge-blue" : fc > 0 ? "badge-amber" : "badge-slate";
          const capTd = `<td><span class="badge ${badgeCls}">${fc}/${fcTotal}</span></td>`;
          return `<tr data-slug="${esc(p.slug)}" tabindex="0">${firstTd}${td2026}${totTd}${katTd}${prevTds}${regTd}${capTd}</tr>`;
        }

        const yoy = store.yoy(p);
        const mkPct = (v, maxScale) => {
          if (v === null) return `<td class="empty-cell">—</td>`;
          const cls = v < 0 ? "neg-pct" : "pos-pct";
          const bg = heatBg(v, 0, maxScale, true, store.useHeatmap);
          return `<td class="mono ${cls}"${bg ? ` style="${bg}"` : ""}>${fmtPct(v, 0)}</td>`;
        };
        const annualTds = pYoyDesc.map((k) => mkPct(yoy[k], 160)).join("");
        const totTd = mkPct(pct, per.yearsNum <= 1 ? 160 : per.yearsNum <= 3 ? 450 : per.yearsNum <= 5 ? 1100 : 2300);
        const katTd = kat !== null ? `<td class="mono"><strong>${fmtNum(kat)}x</strong></td>` : `<td class="empty-cell">—</td>`;
        return `<tr data-slug="${esc(p.slug)}" tabindex="0">${firstTd}${totTd}${katTd}${annualTds}${regTd}</tr>`;
      })
      .join("")
  );
}

export function renderSources(store) {
  const list = store.getFilteredSources();

  setHtml(
    "sourcesList",
    list
      .map((p) => {
        const found = store.years.filter((y) => p.prices[y] !== null || p.totals[y] !== null);
        const miss = store.years.filter((y) => p.prices[y] === null && p.totals[y] === null);
        const badgeCls =
          p.filled_count_any === 11
            ? "badge-emerald"
            : p.filled_count_any >= 6
            ? "badge-blue"
            : p.filled_count_any > 0
            ? "badge-amber"
            : "badge-slate";

        const linksHtml = found
          .map((y) => {
            const d = p.details?.[y] || {};
            const url = safeUrl(d.source_url || p.official_site);
            const totVal = d.total_su_atiksu ?? p.totals[y];
            const suVal = d.price ?? p.prices[y];
            const hasTot = totVal !== null && totVal !== undefined;
            const disp = hasTot ? `${fmtNum(totVal)} ₺` : `${fmtNum(suVal)} ₺ <small class="src-su-tag">saf su</small>`;
            const titleTxt = d.source_title || (hasTot ? "" : "Sadece saf su kaydı (atıksu verisi yok)");
            if (url) {
              return `<a class="src-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer" title="${esc(titleTxt)}">${esc(y)}: <span class="mono">${disp}</span> ↗</a>`;
            }
            return `<span class="src-link" title="${esc(titleTxt)}">${esc(y)}: <span class="mono">${disp}</span></span>`;
          })
          .join("");

        const missText =
          miss.length === 0
            ? ""
            : found.length === 0
            ? "Çevrimiçi resmî tarife kaydı bulunamadı — detay için ile tıklayın."
            : miss.length <= 3
            ? `Arşivde olmayan: ${miss.join(", ")}`
            : `${miss.length} yıl arşivde yok — detay için ile tıklayın.`;

        return `
          <div class="source-item">
            <div class="source-item-head">
              <h4>
                <a href="#tablo" class="source-open-link" data-open="${esc(p.slug)}">${esc(p.il)}</a>
                <span class="source-meta-inline">· ${esc(p.region)} · ${esc(p.kurum)}</span>
              </h4>
              <span class="badge ${badgeCls}">${p.filled_count_any}/11 yıl</span>
            </div>
            ${found.length ? `<div class="source-links">${linksHtml}</div>` : ""}
            ${missText ? `<p class="src-miss">${esc(missText)}</p>` : ""}
          </div>
        `;
      })
      .join("")
  );
}

export function renderQuickJump(store, query) {
  const box = document.getElementById("quickJumpResults");
  if (!box) return [];
  const q = trNorm((query || "").trim());
  const matches = (
    q
      ? store.provinces.filter((p) => p._searchKey.includes(q))
      : [
          store.getProvince("istanbul"),
          store.getProvince("ankara"),
          store.getProvince("izmir"),
          store.getProvince("bursa"),
          store.getProvince("antalya"),
          store.getProvince("adana")
        ].filter(Boolean)
  ).slice(0, 8);

  if (!matches.length) {
    box.innerHTML = `<div class="qj-empty">Eşleşen il bulunamadı</div>`;
    return [];
  }

  box.innerHTML = matches
    .map((p, idx) => {
      const v26 = store.vals(p)["2026"];
      return `
        <button type="button" class="qj-item${idx === 0 ? " is-active" : ""}" role="option" data-qj-slug="${esc(p.slug)}">
          <span>
            <span class="qj-name">${esc(p.il)}</span>
            <span class="qj-meta">${esc(p.region)} · ${esc(p.kurum)}</span>
          </span>
          <span class="qj-val mono">${v26 !== null ? `${fmtNum(v26)} ₺` : "Veri yok"}</span>
        </button>
      `;
    })
    .join("");
  return matches;
}
