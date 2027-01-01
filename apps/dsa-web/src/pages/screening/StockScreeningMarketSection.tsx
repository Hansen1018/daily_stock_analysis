import type React from 'react';
import type { ScreeningHotspot, ScreeningHotspotDetail } from '../../api/screening';
import { Button } from '../../components/common';
import type { UiLanguage } from '../../i18n/uiText';
import { screeningText } from '../../locales/screening';
import { MiniSparkline } from './screeningPageComponents';
import { formatHotspotMetric, formatHotspotRouteDescription, formatHotspotRouteTitle, formatHotspotUpdatedAt, formatNumber, formatStockChangeText, getHotspotDiagnosticMessages, getHotspotFallbackLabel, getHotspotIcon, getHotspotLeadersText, getHotspotMissingFieldLabels, getHotspotQualityLabel, getHotspotRoleLabel, getHotspotRouteItems, getHotspotSampleText, getHotspotStrength, getHotspotSummaryText, getRouteTimeLabel, hasHotspotDetailDegradation } from './screeningPageUtils';
import type { ScreeningPageCopy } from './screeningPageUtils';
import { Bookmark, ChevronDown, Clock3, Flame, Play, RefreshCw, Search } from 'lucide-react';

export interface StockScreeningMarketSectionProps {
  copy: ScreeningPageCopy;
  handleAnalyzeHotspotStock: (stock: ScreeningHotspotDetail["stocks"][number]) => void;
  handleHotspotSelect: (topic: string) => void;
  hotspotDetail: ScreeningHotspotDetail | null;
  hotspotDetailError: string;
  hotspotError: string;
  hotspots: ScreeningHotspot[];
  hotspotsExpanded: boolean;
  hotspotsUpdatedAt: string | null;
  isScreeningEnabled: boolean;
  language: UiLanguage;
  loadHotspotDetail: (topic: string, options?: { refresh?: boolean; includeSearch?: boolean; }) => Promise<void>;
  loadHotspots: (refresh?: boolean) => Promise<void>;
  loadingHotspotDetail: boolean;
  loadingHotspots: boolean;
  market: string;
  searchingHotspotNews: boolean;
  selectedHotspot: ScreeningHotspot | undefined;
  selectedHotspotTopic: string | null;
  toggleHotspotsExpanded: () => void;
}

export const StockScreeningMarketSection: React.FC<StockScreeningMarketSectionProps> = ({
  copy,
  handleAnalyzeHotspotStock,
  handleHotspotSelect,
  hotspotDetail,
  hotspotDetailError,
  hotspotError,
  hotspots,
  hotspotsExpanded,
  hotspotsUpdatedAt,
  isScreeningEnabled,
  language,
  loadHotspotDetail,
  loadHotspots,
  loadingHotspotDetail,
  loadingHotspots,
  market,
  searchingHotspotNews,
  selectedHotspot,
  selectedHotspotTopic,
  toggleHotspotsExpanded,
}) => (
  market === 'cn' ? (
  <section className="rounded-2xl border border-border/80 bg-card/95 p-4 shadow-soft-card">
    <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-orange-500/10 text-orange-500 shadow-[0_10px_30px_rgba(249,115,22,0.16)]">
          <Flame className="h-5 w-5" />
        </span>
        <h2 className="text-lg font-bold tracking-normal text-foreground">{copy.hotspots}</h2>
      </div>
      <div className="flex flex-col items-start gap-2 lg:items-end">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!isScreeningEnabled}
            onClick={toggleHotspotsExpanded}
          >
            <Bookmark className="h-4 w-4" />
            {hotspotsExpanded ? copy.collapseHotspots : screeningText(language, 'expandHotspots', { count: hotspots.length ? (language === 'en' ? ` (${hotspots.length})` : `（${hotspots.length}）`) : '' })}
            <ChevronDown className={`h-4 w-4 transition-transform ${hotspotsExpanded ? 'rotate-180' : ''}`} />
          </Button>
          {hotspotsExpanded ? (
          <Button
            size="sm"
            variant="secondary"
            isLoading={loadingHotspots}
            loadingText={copy.refreshing}
            disabled={!isScreeningEnabled || loadingHotspots}
            onClick={() => void loadHotspots(true)}
          >
            <RefreshCw className="h-4 w-4" />
            {copy.refreshHotspots}
          </Button>
          ) : null}
        </div>
        {hotspotsUpdatedAt ? (
          <p className="text-xs text-secondary-text">{copy.updatedAt} {formatHotspotUpdatedAt(language, hotspotsUpdatedAt)}</p>
        ) : null}
      </div>
    </div>

    {hotspotsExpanded && hotspotError ? (
      <p className="mb-3 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
        {hotspotError}
      </p>
    ) : null}

    {!hotspotsExpanded ? null : hotspots.length === 0 ? (
      <div className="rounded-xl border border-dashed border-border bg-surface/70 px-4 py-6 text-sm text-secondary-text">
        {copy.emptyHotspots}
      </div>
    ) : (
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {hotspots.map((item, index) => {
          const selected = selectedHotspotTopic === item.topic;
          const strength = getHotspotStrength(language, item, index);
          const iconMeta = getHotspotIcon(item.name || item.topic);
          const Icon = iconMeta.icon;
          return (
          <button
            key={`${item.topic}-${item.rank ?? ''}`}
            className={`group relative min-h-[116px] overflow-hidden rounded-xl border px-3 py-3 text-left transition-all ${
              selected
                ? 'border-orange-400 bg-gradient-to-br from-orange-500/10 via-card to-card shadow-[0_0_0_1px_rgba(249,115,22,0.16),0_18px_44px_rgba(249,115,22,0.14)]'
                : 'border-border/80 bg-card hover:-translate-y-0.5 hover:border-orange-300/70 hover:shadow-soft-card'
            }`}
            type="button"
            onClick={() => handleHotspotSelect(item.topic)}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    index < 3 ? 'bg-orange-500 text-white shadow-[0_8px_24px_rgba(249,115,22,0.24)]' : 'bg-surface text-secondary-text'
                  }`}
                >
                  {index + 1}
                </span>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${iconMeta.className}`}>
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-foreground">{item.name || item.topic}</p>
                  <span className={`mt-1 inline-flex rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${strength.className}`}>
                    {strength.label}
                  </span>
                </div>
              </div>
              <span className="shrink-0 text-2xl font-black leading-none text-orange-500">
                {formatNumber(item.heatScore, 0)}
              </span>
            </div>
            <div className="mt-4 grid max-w-[72%] gap-1 text-[11px] text-secondary-text">
              <span>{copy.change} <strong className="font-semibold text-foreground">{formatHotspotMetric(language, item.changePct)}%</strong></span>
              <span>{copy.trend} <strong className="font-semibold text-foreground">{formatHotspotMetric(language, item.trendScore)}</strong> {copy.persistenceLabel} <strong className="font-semibold text-foreground">{formatHotspotMetric(language, item.persistenceScore)}</strong></span>
              <span>{getHotspotSampleText(language, item)} {copy.leaderLabel} {getHotspotLeadersText(language, item)}</span>
            </div>
            <div className="absolute bottom-3 right-3 opacity-95 transition-transform group-hover:scale-105">
              <MiniSparkline score={item.heatScore} selected={selected} />
            </div>
          </button>
          );
        })}
      </div>
    )}

    {hotspotsExpanded && selectedHotspotTopic ? (
      <div className="mt-4 rounded-xl border border-border/80 bg-surface/80 p-4">
        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              {hotspotDetail?.name || selectedHotspotTopic}
            </h3>
            <p className="mt-1 text-xs leading-5 text-secondary-text">
              {hotspotDetail
                ? getHotspotSummaryText(language, hotspotDetail, selectedHotspot)
                : loadingHotspotDetail
                  ? copy.loadingRoute
                  : copy.selectTopicHint}
            </p>
            {hotspotDetail?.canonicalTopic && hotspotDetail.canonicalTopic !== selectedHotspotTopic ? (
              <p className="mt-1 text-[11px] text-secondary-text">{copy.canonicalTopicLabel}{hotspotDetail.canonicalTopic}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              isLoading={searchingHotspotNews}
              loadingText={copy.searching}
              disabled={loadingHotspotDetail || searchingHotspotNews}
              onClick={() => void loadHotspotDetail(selectedHotspotTopic, { includeSearch: true })}
            >
              <Search className="h-3.5 w-3.5" />
              {copy.searchNews}
            </Button>
            {loadingHotspotDetail ? (
              <span className="w-fit rounded-full bg-cyan/10 px-3 py-1 text-xs font-semibold text-cyan">
                {copy.loadingDetails}
              </span>
            ) : null}
            {hotspotDetail?.qualityStatus ? (
              <span className="w-fit rounded-full bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
                {copy.quality} {getHotspotQualityLabel(language, hotspotDetail.qualityStatus)}
              </span>
            ) : null}
            {hotspotDetail?.fallbackUsed || hotspotDetail?.stale ? (
              <span className="w-fit rounded-full bg-warning/10 px-3 py-1 text-xs font-semibold text-warning">
                {getHotspotFallbackLabel(language, hotspotDetail)}
              </span>
            ) : null}
            {hotspotDetail?.stockCount != null ? (
              <span className="w-fit rounded-full bg-orange-500/10 px-3 py-1 text-xs font-semibold text-orange-500">
                {copy.themeStocks} {hotspotDetail.stockCount}
              </span>
            ) : null}
          </div>
        </div>

        {hotspotDetailError ? (
          <p className="mb-3 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
            {hotspotDetailError}
          </p>
        ) : null}

        {hotspotDetail && hasHotspotDetailDegradation(hotspotDetail) ? (
          <details className="mb-3 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning">
            <summary className="cursor-pointer font-semibold">{copy.degradedDetails}</summary>
            <div className="mt-2 space-y-1 leading-5">
              {(hotspotDetail.missingFields || []).length > 0 ? (
                <p>{copy.missingLabel}{getHotspotMissingFieldLabels(language, hotspotDetail.missingFields).join(language === 'en' ? ', ' : '、')}</p>
              ) : null}
              {getHotspotDiagnosticMessages(language, hotspotDetail.sourceErrors).map((message, index) => (
                <p key={`${message}-${index}`}>{message}</p>
              ))}
            </div>
          </details>
        ) : null}

        {hotspotDetail ? (
          <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-secondary-text">
                <Clock3 className="h-3.5 w-3.5 text-orange-500" />
                {copy.timeline}
              </p>
              <div className="relative space-y-0 pl-4 before:absolute before:bottom-3 before:left-[5px] before:top-2 before:w-px before:bg-border">
                {getHotspotRouteItems(hotspotDetail).map((item, index) => (
                  <div key={`${item.title}-${index}`} className="relative pb-4 last:pb-0">
                    <span className="absolute -left-4 top-1 h-2.5 w-2.5 rounded-full border border-orange-400 bg-card" />
                    <div className="rounded-lg border border-border/70 bg-card/80 p-3">
                      <p className="text-[11px] font-semibold text-orange-500">{getRouteTimeLabel(language, item)}</p>
                      <p className="mt-1 text-xs font-semibold text-foreground">{formatHotspotRouteTitle(language, item.title)}</p>
                      <p className="mt-1 text-xs leading-5 text-secondary-text">{formatHotspotRouteDescription(language, item.description)}</p>
                      {item.url ? (
                        <a
                          className="mt-2 inline-flex text-[11px] font-semibold text-cyan hover:text-foreground"
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {copy.viewNews}
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold text-secondary-text">{copy.themeStocks}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(hotspotDetail.stocks || []).slice(0, 10).map((stock) => (
                  <div key={`${stock.code || stock.name}`} className="rounded-lg border border-border/70 bg-card/80 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-foreground">{stock.name || stock.code || '-'}</p>
                        <p className="mt-1 text-[11px] text-secondary-text">{stock.code || '-'}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <span className="rounded-full bg-cyan/10 px-2 py-1 text-[11px] font-semibold text-cyan">
                          {getHotspotRoleLabel(language, stock.role)}
                        </span>
                        {stock.code ? (
                          <button
                            type="button"
                            aria-label={screeningText(language, 'analyzeStock', { name: stock.name || stock.code || '' })}
                            className="inline-flex h-7 items-center gap-1 rounded-full border border-cyan/30 bg-cyan/10 px-2 text-[11px] font-semibold text-cyan transition-colors hover:border-cyan hover:bg-cyan/15 hover:text-foreground"
                            onClick={() => handleAnalyzeHotspotStock(stock)}
                          >
                            <Play className="h-3 w-3" />
                            {copy.analyze}
                          </button>
                        ) : null}
                      </div>
                    </div>
                    <p className="mt-2 text-[11px] text-secondary-text">
                      {copy.change} {formatStockChangeText(language, stock.changePct)} {copy.heatLabel} {formatNumber(stock.hotStockScore, 0)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    ) : null}
  </section>
  ) : null
);
