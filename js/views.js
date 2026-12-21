/**
 * views.js — Thin Facade composing focused view submodules (SOLID / SRP).
 */

import { renderDrawerContent } from "./views/drawerView.js?v=20261221_1";
import { populateSelects, renderHeroAndKPIs } from "./views/heroView.js?v=20261221_1";
import { renderMapTooltipHtml, renderTurkeyMap } from "./views/mapView.js?v=20261221_1";
import {
  populateTrendSelect,
  renderCompareSelectors,
  renderCompareTable,
  renderRankings,
  renderTrendChips
} from "./views/rankingsView.js?v=20261221_1";
import { renderRegionCards, renderRegionTable } from "./views/regionsView.js?v=20261221_1";
import { renderMainTable, renderQuickJump, renderSources } from "./views/tableView.js?v=20261221_1";

export class AtlasViews {
  constructor(store) {
    this.store = store;
  }

  populateSelects() {
    populateSelects(this.store);
  }

  renderHeroAndKPIs() {
    renderHeroAndKPIs(this.store);
  }

  renderRegionCards(sortedRegions) {
    renderRegionCards(this.store, sortedRegions);
  }

  renderRegionTable(sortedRegions) {
    renderRegionTable(this.store, sortedRegions);
  }

  populateTrendSelect() {
    populateTrendSelect(this.store);
  }

  renderTrendChips() {
    renderTrendChips(this.store);
  }

  renderRankings() {
    renderRankings(this.store);
  }

  renderMainTable() {
    renderMainTable(this.store);
  }

  renderCompareSelectors() {
    renderCompareSelectors(this.store);
  }

  renderCompareTable(activeProvinces) {
    renderCompareTable(this.store, activeProvinces);
  }

  renderSources() {
    renderSources(this.store);
  }

  renderDrawerContent(province, evidence = null, isLoadingEvidence = false) {
    renderDrawerContent(this.store, province, evidence, isLoadingEvidence);
  }

  renderQuickJump(query) {
    return renderQuickJump(this.store, query);
  }

  renderTurkeyMap() {
    renderTurkeyMap(this.store);
  }

  renderMapTooltipHtml(slug) {
    return renderMapTooltipHtml(this.store, slug);
  }
}
