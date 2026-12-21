/**
 * views/rankingsView.js — Trend chips, Top/Bottom 10 ranking tables, and 4-province comparator.
 */

import { PALETTE } from "../config.js?v=20261221_10";
import { esc, fmtNum, fmtPct, rankGradientColor, rankGradientTextColor } from "../utils.js?v=20261221_10";
import { setHtml, setText } from "./dom.js?v=20261221_10";

export function populateTrendSelect(store) {
  const sel = document.getElementById("trendAddSelect");
  if (!sel) return;
  sel.innerHTML = store.provinces
    .filter((p) => store.filled(p) > 0)
    .map((p) => `<option value="${esc(p.slug)}">${esc(p.il)} — ${esc(p.region)} (${store.filled(p)}/11)</option>`)
    .join("");
}

export function renderTrendChips(store) {
  setText("trendCollapseLabel", `İlleri Seç & Düzenle (${store.trendSlugs.length} il)`);
  setHtml(
    "trendChips",
    store.trendSlugs
      .map((slug, idx) => {
        const p = store.getProvince(slug);
        if (!p) return "";
        const color = PALETTE[idx % PALETTE.length];
        return `<span class="prov-chip">
          <span class="prov-chip-dot" style="background:${color}"></span>
          <span>${esc(p.il)}</span>
          <button type="button" data-remove="${esc(slug)}" title="Kaldır" aria-label="${esc(p.il)} kaldır">×</button>
        </span>`;
      })
      .join("")
  );
}

export function renderRankings(store) {
  const m = store.mode();
  const per = store.period();
  const isTot = store.isTotal();

  const rankable = store.getPeriodRankable();
  const zamLimit = Math.min(15, Math.floor(rankable.length / 2));
  const p26Limit = Math.min(15, Math.floor(m.prices_2026_sorted.length / 2));

  setText("rankTopZamHeading", `En Fazla Zam Yapan ${zamLimit} İl`);
  setText("rankBotZamHeading", `En Az Zam Yapan ${zamLimit} İl`);
  setText("rankTop26Heading", `2026'da En Pahalı ${p26Limit} İl`);
  setText("rankBot26Heading", `2026'da En Ucuz ${p26Limit} İl`);

  const topZam = rankable.slice(0, zamLimit);
  const botZam = [...rankable].slice(-zamLimit).reverse();
  const top26 = m.prices_2026_sorted.slice(0, p26Limit);
  const bot26 = [...m.prices_2026_sorted].slice(-p26Limit).reverse();

  const maxZamPct = rankable.length ? Math.max(...rankable.map((x) => Math.max(0, x.pct)), 1) : 1;
  const max26Price = m.prices_2026_sorted.length ? Math.max(...m.prices_2026_sorted.map((x) => x.p26), 1) : 1;

  const makeZamTable = (arr, isBot) => `
    <table class="mini-table">
      <thead><tr><th>Sıra</th><th>İl</th><th class="num">${per.startYear}</th><th class="num">2026</th><th class="num">Zam %</th><th class="num">Kat</th></tr></thead>
      <tbody>
        ${arr
          .map((x, i) => {
            const t = isBot
              ? 0.0 + (i / Math.max(1, arr.length - 1)) * 0.35
              : 1.0 - (i / Math.max(1, arr.length - 1)) * 0.35;
            const col = rankGradientColor(t);
            const txtCol = rankGradientTextColor(t);
            const bg = rankGradientColor(t, 0.14);
            const barW = Math.max(6, Math.min(100, (Math.max(0, x.pct) / maxZamPct) * 100)).toFixed(1);
            return `
          <tr data-slug="${esc(x.slug)}" tabindex="0">
            <td><span class="rank-num mono" style="background:${bg};color:${txtCol}">${i + 1}.</span></td>
            <td><strong>${esc(x.il)}</strong></td>
            <td class="num mono">${fmtNum(x.p0)}</td>
            <td class="num mono">${fmtNum(x.p26)}</td>
            <td class="num mono">
              <div class="mini-bar-wrap">
                <span style="color:${txtCol};font-weight:700">${fmtPct(x.pct)}</span>
                <span class="mini-bar-track" aria-hidden="true"><span class="mini-bar-fill" style="width:${barW}%;background:${col}"></span></span>
              </div>
            </td>
            <td class="num mono">${fmtNum(x.kat)}x</td>
          </tr>
        `;
          })
          .join("")}
      </tbody>
    </table>
  `;

  const make26Table = (arr, isBot) => `
    <table class="mini-table">
      <thead><tr><th>Sıra</th><th>İl</th><th>Bölge</th><th class="num">${isTot ? "Su+Atıksu" : "Saf Su"}</th><th class="num">${isTot ? "Su / Atıksu" : "Atıksu"}</th></tr></thead>
      <tbody>
        ${arr
          .map((x, i) => {
            const t = isBot
              ? 0.0 + (i / Math.max(1, arr.length - 1)) * 0.35
              : 1.0 - (i / Math.max(1, arr.length - 1)) * 0.35;
            const col = rankGradientColor(t);
            const txtCol = rankGradientTextColor(t);
            const bg = rankGradientColor(t, 0.14);
            const barW = Math.max(6, Math.min(100, (x.p26 / max26Price) * 100)).toFixed(1);
            return `
          <tr data-slug="${esc(x.slug)}" tabindex="0">
            <td><span class="rank-num mono" style="background:${bg};color:${txtCol}">${i + 1}.</span></td>
            <td><strong>${esc(x.il)}</strong></td>
            <td class="td-region">${esc(x.region)}</td>
            <td class="num mono">
              <div class="mini-bar-wrap">
                <strong style="color:${txtCol}">${fmtNum(x.p26)} ₺</strong>
                <span class="mini-bar-track" aria-hidden="true"><span class="mini-bar-fill" style="width:${barW}%;background:${col}"></span></span>
              </div>
            </td>
            <td class="num mono td-sub-mono">${
              isTot
                ? x.su26 !== null && x.atiksu26 !== null
                  ? `${fmtNum(x.su26)} + ${fmtNum(x.atiksu26)}`
                  : "Birleşik"
                : x.atiksu26 !== null
                ? `${fmtNum(x.atiksu26)} ₺`
                : "—"
            }</td>
          </tr>
        `;
          })
          .join("")}
      </tbody>
    </table>
  `;

  setHtml("rankTopZam", makeZamTable(topZam, false));
  setHtml("rankBotZam", makeZamTable(botZam, true));
  setHtml("rankTop2026", make26Table(top26, false));
  setHtml("rankBot2026", make26Table(bot26, true));
}

export function renderCompareSelectors(store) {
  const opts =
    `<option value="">(Seçilmedi)</option>` +
    store.provinces
      .map((p) => `<option value="${esc(p.slug)}">${esc(p.il)} (${esc(p.region)} · ${store.filled(p)}/11)</option>`)
      .join("");

  const wrap = document.getElementById("compareSelectors");
  if (!wrap) return;

  wrap.innerHTML = [0, 1, 2, 3]
    .map(
      (i) => `
      <div class="compare-slot">
        <label for="compareSel${i}">İl ${i + 1}</label>
        <select id="compareSel${i}" class="select-input compare-sel" data-idx="${i}">${opts}</select>
      </div>
    `
    )
    .join("");

  wrap.querySelectorAll(".compare-sel").forEach((sel) => {
    sel.value = store.compareSlugs[Number(sel.dataset.idx)] || "";
  });
}

export function renderCompareTable(store, activeProvinces) {
  const per = store.period();
  if (!activeProvinces.length) {
    setHtml("compareTableWrap", `<p class="card-sub">Karşılaştırmak için en az bir il seçin.</p>`);
    return;
  }

  const metricRows = [
    ["Bölge", ...activeProvinces.map((p) => `<span class="td-region">${esc(p.region)}</span>`)],
    [
      "Kapsam",
      ...activeProvinces.map(
        (p) => `<span class="badge ${store.filled(p) === 11 ? "badge-emerald" : "badge-blue"}">${store.filled(p)}/11 yıl</span>`
      )
    ],
    [
      per.startYear,
      ...activeProvinces.map((p) => `<span class="mono">${store.vals(p)[per.startYear] !== null ? `${fmtNum(store.vals(p)[per.startYear])} ₺` : "—"}</span>`)
    ],
    ...(per.startYear !== "2025"
      ? [["2025", ...activeProvinces.map((p) => `<span class="mono">${store.vals(p)["2025"] !== null ? `${fmtNum(store.vals(p)["2025"])} ₺` : "—"}</span>`)]]
      : []),
    ["2026", ...activeProvinces.map((p) => `<strong class="mono">${store.vals(p)["2026"] !== null ? `${fmtNum(store.vals(p)["2026"])} ₺` : "—"}</strong>`)],
    [
      "2026 Su / Atıksu",
      ...activeProvinces.map((p) => {
        const su26 = p.prices["2026"];
        const atk26 = p.atiksu["2026"];
        const tot26 = p.totals["2026"];
        const txt =
          su26 !== null && atk26 !== null
            ? `${fmtNum(su26)} + ${fmtNum(atk26)}`
            : tot26 !== null
            ? "Birleşik"
            : su26 !== null
            ? `${fmtNum(su26)} (Saf su)`
            : "—";
        return `<span class="mono td-sub-mono">${txt}</span>`;
      })
    ],
    [
      `${per.label} Zam`,
      ...activeProvinces.map((p) => {
        const st = store.periodStats(p);
        const cls = st.pct !== null && st.pct < 0 ? "neg-pct" : "pos-pct";
        return `<strong class="mono ${cls}">${st.pct !== null ? `${fmtPct(st.pct)} (${fmtNum(st.kat)}x)` : "—"}</strong>`;
      })
    ]
  ];

  setHtml(
    "compareTableWrap",
    `
    <table class="mini-table">
      <thead><tr><th>Gösterge</th>${activeProvinces.map((p) => `<th><button type="button" class="compare-th-btn" data-slug="${esc(p.slug)}" title="${esc(p.il)} PDF kanıtlarını aç">${esc(p.il)} ↗</button></th>`).join("")}</tr></thead>
      <tbody>
        ${metricRows.map((r) => `<tr><td><strong>${r[0]}</strong></td>${r.slice(1).map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}
      </tbody>
    </table>
    `
  );
}
