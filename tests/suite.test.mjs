/**
 * tests/suite.test.mjs — Automated zero-dependency unit, security, store & data integrity test suite.
 * Run with: node --test tests/suite.test.mjs
 */

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

import { PERIODS } from "../js/config.js";
import { MAP_PROVINCES, MAP_VIEWBOX } from "../js/mapData.js";
import { AtlasStore } from "../js/store.js";
import { esc, fmtNum, fmtPct, rankGradientColor, safeColor, safeUrl, severityRatio, trNorm } from "../js/utils.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function loadSuData() {
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data.js"), "utf8"), sandbox);
  return sandbox.window.SU_DATA;
}

const SU_DATA = loadSuData();
const EVIDENCE = JSON.parse(fs.readFileSync(path.join(ROOT, "data_evidence.json"), "utf8"));

test("Security: esc() neutralizes HTML & attribute injection", () => {
  assert.equal(esc('<script>alert("x")</script>'), "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;");
  assert.equal(esc("a'b&c"), "a&#39;b&amp;c");
  assert.equal(esc(null), "");
});

test("Security: safeUrl() allows only http/https and rejects dangerous schemes", () => {
  assert.equal(safeUrl("https://vaski.gov.tr/tarife.pdf"), "https://vaski.gov.tr/tarife.pdf");
  assert.equal(safeUrl("http://example.bel.tr/su"), "http://example.bel.tr/su");
  assert.equal(safeUrl("javascript:alert(1)"), "");
  assert.equal(safeUrl("JAVASCRIPT:alert(1)"), "");
  assert.equal(safeUrl("data:text/html,<script>alert(1)</script>"), "");
  assert.equal(safeUrl("vbscript:msgbox(1)"), "");
  assert.equal(safeUrl("file:///etc/passwd"), "");
  assert.equal(safeUrl("not a url"), "");
});

test("Security: safeColor() allows only valid hex colors and blocks CSS injection", () => {
  assert.equal(safeColor("#1a6d8c"), "#1a6d8c");
  assert.equal(safeColor("#fff"), "#fff");
  assert.equal(safeColor("#c44557; background:url(javascript:alert(1))", "#1a6d8c"), "#1a6d8c");
  assert.equal(safeColor("red", "#1a6d8c"), "#1a6d8c");
});

test("Utils: Turkish normalization, number formatting & red-to-green gradient", () => {
  assert.equal(trNorm("İstanbul Şanlıurfa Ağrı Çorum Ömer Ünye"), "istanbul sanliurfa agri corum omer unye");
  assert.equal(fmtNum(51.94), "51,94");
  assert.equal(fmtNum(null), "—");
  assert.equal(fmtPct(125.4), "%125,4");
  assert.equal(rankGradientColor(1), "#c44557");
  assert.equal(rankGradientColor(0), "#208567");
  assert.equal(severityRatio(100, 10, 100, 0, 10), 1);
  assert.equal(severityRatio(10, 10, 100, 9, 10), 0);
});

test("Store: 81 provinces, 7 regions, 5 periods & memoization cache", () => {
  const store = new AtlasStore(SU_DATA);
  assert.equal(store.provinces.length, 81);
  assert.equal(store.regionsMeta.length, 7);
  assert.deepEqual(Object.keys(PERIODS), ["1y", "3y", "5y", "7y", "10y"]);

  for (const metric of ["total", "su"]) {
    store.activeMetric = metric;
    for (const periodKey of Object.keys(PERIODS)) {
      store.activePeriod = periodKey;
      const r1 = store.getPeriodRankable();
      const r2 = store.getPeriodRankable();
      assert.strictEqual(r1, r2, `Expected memoized array reference for ${metric}:${periodKey}`);
      assert.ok(r1.length > 0, `Expected rankable provinces for ${metric}:${periodKey}`);

      // Verify descending sort order
      for (let i = 1; i < r1.length; i++) {
        assert.ok(r1[i - 1].pct >= r1[i].pct, `Rankable not descending at ${i} for ${metric}:${periodKey}`);
      }

      // Verify rank lookup matches index + 1
      const topSlug = r1[0].slug;
      assert.equal(store.getPeriodZamRank(topSlug), 1);

      const regions = store.getSortedRegions();
      assert.equal(regions.length, 7);
    }
  }
});

test("Store: Filtering & sorting across views work without error", () => {
  const store = new AtlasStore(SU_DATA);
  store.tableSearch = "vaski";
  const vanRows = store.getFilteredProvinces();
  assert.equal(vanRows.length, 1);
  assert.equal(vanRows[0].slug, "van");

  store.tableSearch = "";
  store.tableRegion = "dogu_anadolu";
  const doguRows = store.getFilteredProvinces();
  assert.equal(doguRows.length, 14);
});

test("Data Integrity: light data.js + lazy data_evidence.json stay 100% consistent", () => {
  assert.equal(Object.keys(EVIDENCE).length, 81);
  assert.equal(Object.keys(MAP_PROVINCES).length, 81);
  assert.ok(MAP_VIEWBOX.startsWith("0 0 "));
  for (const p of SU_DATA.provinces) {
    assert.ok(MAP_PROVINCES[p.slug]?.d, `Missing SVG geometry for ${p.slug}`);
    assert.ok(EVIDENCE[p.slug], `Missing evidence entry for ${p.slug}`);
    assert.ok(EVIDENCE[p.slug].years, `Missing evidence years for ${p.slug}`);
    for (const y of SU_DATA.years) {
      const su = p.prices[y];
      const atk = p.atiksu[y];
      const tot = p.totals[y];
      if (su !== null && atk !== null && tot !== null) {
        assert.ok(
          Math.abs(su + atk - tot) <= 0.05,
          `Math mismatch for ${p.il} ${y}: ${su} + ${atk} != ${tot}`
        );
      }
      const url = p.details?.[y]?.source_url;
      if (url) {
        assert.ok(safeUrl(url), `Unsafe source_url for ${p.il} ${y}: ${url}`);
      }
    }
  }
});
