/**
 * views/mapView.js — Interactive 81-province Turkey SVG choropleth map.
 * Displays per-province price (TL/m³) or period % increase directly on each province.
 * Provinces without data for the selected view/year render pure white (#ffffff).
 */

import { MAP_LAKES, MAP_LAND, MAP_PROVINCES, MAP_SEAS, MAP_VIEWBOX } from "../mapData.js?v=20261230_2";
import { esc, fmtNum, fmtPct, isLightHex, rankGradientColor, severityRatio } from "../utils.js?v=20261230_2";
import { setHtml, setText } from "./dom.js?v=20261230_2";

const SHORT_NAMES = Object.freeze({
  afyonkarahisar: "Afyon",
  kahramanmaras: "K.Maraş",
  sanliurfa: "Ş.Urfa",
  kirklareli: "Kırklareli",
  eskisehir: "Eskişehir",
  diyarbakir: "Diyarbakır",
  gaziantep: "G.Antep",
  canakkale: "Çanakkale",
  zonguldak: "Zonguldak",
  kastamonu: "Kastamonu",
  balikesir: "Balıkesir",
  tekirdag: "Tekirdağ",
  karabuk: "Karabük",
  kirikkale: "Kırıkkale",
  osmaniye: "Osmaniye",
  gumushane: "Gümüşhane",
  adiyaman: "Adıyaman",
  ardahan: "Ardahan",
  bayburt: "Bayburt"
});

// Fine-tuned [dx, dy] offsets for compact / coastal provinces so labels sit cleanly inside borders
const LABEL_OFFSETS = Object.freeze({
  istanbul: [-4, 2.5],
  yalova: [-1, -4.5],
  kocaeli: [-4, -1],
  sakarya: [2.5, 1],
  duzce: [0, -1.5],
  bilecik: [1, 1],
  canakkale: [3, 1],
  izmir: [3, 0],
  mugla: [6, 1],
  karaman: [4, 0],
  hatay: [1, -4],
  batman: [2, 3],
  karabuk: [1, 1]
});

function formatCompactPrice(val) {
  if (val === null || val === undefined) return "";
  if (val >= 100) return fmtNum(val, 0);
  return fmtNum(val, 1);
}

function formatCompactPct(val) {
  if (val === null || val === undefined) return "";
  if (Math.abs(val) >= 1000) return `%${fmtNum(val, 0)}`;
  return `%${fmtNum(val, 0)}`;
}

/** Automatically switch between white and dark ink based on actual WCAG luminance of the fill color. */
function labelClassForFill(hex) {
  return isLightHex(hex) ? "map-lbl-dark" : "map-lbl-light";
}

export function renderTurkeyMap(store) {
  const wrap = document.getElementById("turkeyMapWrap");
  if (!wrap) return;

  const m = store.mode();
  const per = store.period();
  const mLabel = m.short_label;
  const isZam = store.mapMode === "zam";
  const year = store.mapYear;
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";

  // Populate map year selector
  const yrSel = document.getElementById("mapYearSelect");
  if (yrSel) {
    const opts = [...store.years]
      .reverse()
      .map((y) => `<option value="${esc(y)}">${esc(y)} (${m.summary.by_year?.[y]?.count || 0} il)</option>`)
      .join("");
    if (yrSel.dataset.metric !== store.activeMetric || !yrSel.options.length) {
      yrSel.innerHTML = opts;
      yrSel.dataset.metric = store.activeMetric;
    }
    yrSel.value = year;
    yrSel.classList.toggle("is-dimmed", isZam);
    yrSel.disabled = isZam;
  }

  // Build value & rank map across all 81 provinces
  const valMap = new Map();
  const rankMap = new Map();
  let rankedList = [];

  if (isZam) {
    rankedList = store.getPeriodRankable();
    rankedList.forEach((item, idx) => {
      valMap.set(item.slug, item.pct);
      rankMap.set(item.slug, idx + 1);
    });
  } else {
    const yrAll = m.prices_by_year?.[year] || [];
    rankedList = yrAll;
    yrAll.forEach((item, idx) => {
      valMap.set(item.slug, item.val);
      rankMap.set(item.slug, idx + 1);
    });
  }

  const filledCount = rankedList.length;
  const missingCount = 81 - filledCount;
  const nums = rankedList.map((x) => (isZam ? x.pct : x.val));
  const minVal = nums.length ? Math.min(...nums) : 0;
  const maxVal = nums.length ? Math.max(...nums) : 1;

  // Dynamic header & summary badges
  setText(
    "mapTitle",
    isZam
      ? `Türkiye 81 İl ${per.label} ${mLabel} Zam Haritası (${per.range})`
      : `Türkiye 81 İl ${year} Yılı ${mLabel} Fiyat Haritası (TL/m³)`
  );
  setText("mapFilledBadge", `${filledCount} / 81 il verili`);
  setText("mapMissingLegend", `Veri yok (${missingCount} il)`);

  const emptyFill = isDark ? "#243044" : "#ffffff";

  // Build SVG shapes first, then labels on top so text is never clipped by neighbor borders
  const pathParts = [];
  const labelParts = [];

  for (const p of store.provinces) {
    const geom = MAP_PROVINCES[p.slug];
    if (!geom) continue;

    const val = valMap.has(p.slug) ? valMap.get(p.slug) : null;
    const rank = rankMap.get(p.slug) || null;
    const hasVal = val !== null && val !== undefined;

    let fill = emptyFill;
    let lblCls = "map-lbl-empty";
    if (hasVal) {
      const t = severityRatio(val, minVal, maxVal, rank - 1, filledCount);
      fill = rankGradientColor(t);
      lblCls = labelClassForFill(fill);
    }

    const displayVal = hasVal ? (isZam ? formatCompactPct(val) : formatCompactPrice(val)) : "";
    const ariaVal = hasVal
      ? isZam
        ? `${fmtPct(val)} (Sıra #${rank})`
        : `${fmtNum(val)} TL/m³ (Sıra #${rank})`
      : "Veri yok";

    pathParts.push(
      `<path class="map-prov${hasVal ? " has-data" : " is-empty"}" data-slug="${esc(p.slug)}" d="${geom.d}" fill="${fill}" tabindex="0" role="button" aria-label="${esc(p.il)}: ${esc(ariaVal)}"></path>`
    );

    // Label sizing based on province polygon area so labels stay readable and uncluttered
    const area = geom.a || 2000;
    const shortName = SHORT_NAMES[p.slug] || p.il;
    const [dx, dy] = LABEL_OFFSETS[p.slug] || [0, 0];
    const lx = +(geom.x + dx).toFixed(1);
    const ly = +(geom.y + dy).toFixed(1);
    if (hasVal) {
      if (area >= 2300) {
        labelParts.push(
          `<g class="map-label ${lblCls}" transform="translate(${lx},${ly})">
            <text class="map-lbl-name" y="-3.2">${esc(shortName)}</text>
            <text class="map-lbl-val" y="6.8">${esc(displayVal)}</text>
          </g>`
        );
      } else if (area >= 1050) {
        labelParts.push(
          `<g class="map-label is-sm ${lblCls}" transform="translate(${lx},${ly})">
            <text class="map-lbl-name" y="-2.2">${esc(shortName)}</text>
            <text class="map-lbl-val" y="5.8">${esc(displayVal)}</text>
          </g>`
        );
      } else if (area >= 650) {
        // Compact provinces (Düzce, Bartın): show both city name & price cleanly
        labelParts.push(
          `<g class="map-label is-xs ${lblCls}" transform="translate(${lx},${ly})">
            <text class="map-lbl-name" y="-1.8">${esc(shortName)}</text>
            <text class="map-lbl-val" y="4.9">${esc(displayVal)}</text>
          </g>`
        );
      } else {
        // Micro provinces (Yalova, Kilis): ultra-compact name + price
        labelParts.push(
          `<g class="map-label is-xxs ${lblCls}" transform="translate(${lx},${ly})">
            <text class="map-lbl-name" y="-1.4">${esc(shortName)}</text>
            <text class="map-lbl-val" y="4.2">${esc(displayVal)}</text>
          </g>`
        );
      }
    } else {
      // Missing-data province (white): always show province name, scaled cleanly to fit
      const sizeCls = area >= 1800 ? "" : area >= 1050 ? " is-sm" : " is-xs";
      labelParts.push(
        `<g class="map-label is-missing-lbl${sizeCls}" transform="translate(${lx},${ly})">
          <text class="map-lbl-name" y="2.2">${esc(shortName)}</text>
        </g>`
      );
    }
  }

  const lakesSvg = MAP_LAKES.map(
    (lk) =>
      `<path class="map-lake" d="${lk.d}"><title>${esc(lk.name)}</title></path>` +
      (lk.lbl
        ? `<text class="map-lake-lbl" x="${lk.x}" y="${lk.y}">${esc(lk.name)}</text>`
        : "")
  ).join("");

  const seasSvg = MAP_SEAS.map(
    (sea) =>
      `<text class="map-sea-lbl${sea.sm ? " is-sm" : ""}" x="${sea.x}" y="${sea.y}">${esc(sea.name)}</text>`
  ).join("");

  const [, , vbW, vbH] = MAP_VIEWBOX.split(" ");

  setHtml(
    "turkeyMapWrap",
    `<svg class="turkey-map-svg" viewBox="${MAP_VIEWBOX}" role="img" aria-label="Türkiye 81 il ${esc(mLabel)} haritası">
      <rect class="map-sea-bg" x="0" y="0" width="${vbW}" height="${vbH}"></rect>
      <path class="map-neighbor-land" d="${MAP_LAND}" aria-hidden="true"></path>
      <g class="map-layer-seas" aria-hidden="true">${seasSvg}</g>
      <g class="map-layer-paths">${pathParts.join("")}</g>
      <g class="map-layer-lakes" aria-hidden="true">${lakesSvg}</g>
      <g class="map-layer-labels" aria-hidden="true">${labelParts.join("")}</g>
    </svg>`
  );
}

export function renderMapTooltipHtml(store, slug) {
  const p = store.getProvince(slug);
  if (!p) return "";

  const m = store.mode();
  const per = store.period();
  const isZam = store.mapMode === "zam";
  const year = store.mapYear;
  const vals = store.vals(p);
  const yearVal = vals[year];
  const st = store.periodStats(p);
  const suY = p.prices[year];
  const atkY = p.atiksu[year];

  const yrAll = m.prices_by_year?.[year] || [];
  const yrRankIdx = yrAll.findIndex((x) => x.slug === slug);
  const yrRank = yrRankIdx >= 0 ? `#${yrRankIdx + 1} / ${yrAll.length}` : null;
  const zamRank = store.getPeriodZamRank(slug);
  const zamTotal = store.getPeriodRankable().length;

  const primaryBlock = isZam
    ? st.pct !== null
      ? `<div class="mtt-val mono">${fmtPct(st.pct)} <small>(${fmtNum(st.kat)} kat)</small></div>
         <div class="mtt-row">${per.startYear}: <strong class="mono">${fmtNum(st.p0)} ₺</strong> → 2026: <strong class="mono">${fmtNum(st.p26)} ₺</strong></div>
         <div class="mtt-row">TR ${per.label} Zam Sırası: <strong class="mono">#${zamRank} / ${zamTotal}</strong></div>`
      : `<div class="mtt-empty">${per.range} karşılaştırma verisi yok</div>`
    : yearVal !== null
    ? `<div class="mtt-val mono">${fmtNum(yearVal)} TL/m³</div>
       ${
         store.isTotal()
           ? suY !== null && atkY !== null
             ? `<div class="mtt-row">Su: <strong class="mono">${fmtNum(suY)} ₺</strong> + Atıksu: <strong class="mono">${fmtNum(atkY)} ₺</strong></div>`
             : `<div class="mtt-row">Birleşik Su + Atıksu tarifesi</div>`
           : atkY !== null
           ? `<div class="mtt-row">Atıksu: <strong class="mono">+${fmtNum(atkY)} ₺</strong></div>`
           : ""
       }
       <div class="mtt-row">${year} TR Sırası: <strong class="mono">${yrRank}</strong>${st.pct !== null ? ` · ${per.label}: <strong class="mono">${fmtPct(st.pct)}</strong>` : ""}</div>`
    : `<div class="mtt-empty">${year} yılı ${esc(m.short_label)} kaydı arşivde yok${
        store.isTotal() && suY !== null ? ` (Saf Su: ${fmtNum(suY)} ₺)` : ""
      }</div>`;

  return `
    <div class="mtt-head">
      <strong>${esc(p.il)}</strong>
      <span>${esc(p.region)}</span>
    </div>
    <div class="mtt-kurum">${esc(p.kurum)}</div>
    ${primaryBlock}
    <div class="mtt-hint">PDF kanıtları için tıklayın ↗</div>
  `;
}
