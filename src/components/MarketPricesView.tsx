import { useMemo, useState } from 'react';
import {
  ExternalLink,
  Minus,
  RefreshCw,
  Search,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { ANIMAL_TEMPLATES } from '../config/animalTemplates.ts';
import { formatNaira } from '../lib/marketCost.ts';
import type {
  IngredientMarketSummary,
  MarketPricesResponse,
  Profile,
} from '../types.ts';

interface MarketPricesViewProps {
  marketData: MarketPricesResponse | null;
  loading: boolean;
  error: string | null;
  profile: Profile | null;
  refreshing: boolean;
  refreshFeedback: { type: 'success' | 'error'; message: string } | null;
  onRefreshPrices: () => Promise<void>;
  onRetryLoad: () => void;
}

type ActiveSection = 'ingredients' | 'commercial';
type SourceFilter = 'all' | 'Afrimash' | 'HTS Farms' | 'Jiji';

function safeExternalUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getSourceBadgeClass(source: string): string {
  if (source === 'Afrimash') {
    return 'bg-[#173322] border-[#2C5A3E] text-[#8CE0AC]';
  }
  if (source === 'HTS Farms') {
    return 'bg-[#1A2D34] border-[#2A4D5A] text-[#8CD3E8]';
  }
  if (source === 'Jiji') {
    return 'bg-[#2B2113] border-[#5C4421] text-[#F5C57A]';
  }
  return 'bg-[#1B261F] border-[#314336] text-[#A4B5A8]';
}

function formatUpdatedDate(iso: string | null): string {
  if (!iso) return 'Not yet fetched';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recently updated';
  return d.toLocaleString('en-NG', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function TrendIndicator({ summary }: { summary: IngredientMarketSummary }) {
  if (summary.trendDirection === 'up' && summary.trendPct != null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#F4A194] tabular-nums">
        <TrendingUp className="w-3.5 h-3.5 shrink-0" />
        <span>+{summary.trendPct}% vs last wk</span>
      </span>
    );
  }
  if (summary.trendDirection === 'down' && summary.trendPct != null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#68D391] tabular-nums">
        <TrendingDown className="w-3.5 h-3.5 shrink-0" />
        <span>{summary.trendPct}% vs last wk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#96A89A] tabular-nums">
      <Minus className="w-3.5 h-3.5 shrink-0" />
      <span>Stable vs last wk</span>
    </span>
  );
}

export function MarketPricesView({
  marketData,
  loading,
  error,
  profile,
  refreshing,
  refreshFeedback,
  onRefreshPrices,
  onRetryLoad,
}: MarketPricesViewProps) {
  const [section, setSection] = useState<ActiveSection>('ingredients');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [animalFilter, setAnimalFilter] = useState<string>('all');

  const isAdmin = profile?.role === 'admin';
  const summaries = marketData?.summaries ?? [];
  const commercialFeeds = marketData?.commercialFeeds ?? [];

  const categories = useMemo(() => {
    const unique = Array.from(new Set(summaries.map((s) => s.category))).sort();
    return ['All', ...unique];
  }, [summaries]);

  const filteredSummaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summaries.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) {
        return false;
      }
      if (sourceFilter !== 'all' && !item.sources.includes(sourceFilter)) {
        return false;
      }
      if (q) {
        const matchesName = item.ingredientName.toLowerCase().includes(q);
        const matchesCat = item.category.toLowerCase().includes(q);
        const matchesSource = item.sourcePrices.some(
          (sp) =>
            sp.rawTitle.toLowerCase().includes(q) ||
            (sp.location ?? '').toLowerCase().includes(q),
        );
        if (!matchesName && !matchesCat && !matchesSource) {
          return false;
        }
      }
      return true;
    });
  }, [summaries, categoryFilter, sourceFilter, search]);

  const filteredCommercial = useMemo(() => {
    const q = search.trim().toLowerCase();
    return commercialFeeds.filter((feed) => {
      if (animalFilter !== 'all' && feed.animal !== animalFilter) {
        return false;
      }
      if (q) {
        const matchesFeed = feed.feedName.toLowerCase().includes(q);
        const matchesBrand = (feed.brand ?? '').toLowerCase().includes(q);
        const matchesStage = feed.stage.toLowerCase().includes(q);
        if (!matchesFeed && !matchesBrand && !matchesStage) {
          return false;
        }
      }
      return true;
    });
  }, [commercialFeeds, animalFilter, search]);

  const sourceStats = useMemo(() => {
    const counts: Record<'Afrimash' | 'HTS Farms' | 'Jiji', number> = {
      Afrimash: 0,
      'HTS Farms': 0,
      Jiji: 0,
    };
    for (const s of summaries) {
      for (const row of s.sourcePrices) {
        if (row.source === 'Afrimash') counts.Afrimash += 1;
        else if (row.source === 'HTS Farms') counts['HTS Farms'] += 1;
        else if (row.source === 'Jiji') counts.Jiji += 1;
      }
    }
    return counts;
  }, [summaries]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 sm:px-6 pb-24 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#EEF3EE] tracking-tight">
            Nigerian Market Prices
          </h1>
          <p className="text-sm text-[#A4B5A8] mt-1">
            Normalized Naira per kg prices from Afrimash, HTS Farms, and Jiji Nigeria.{' '}
            <span className="text-[#D6E2D8] font-medium">
              Updated: {formatUpdatedDate(marketData?.lastUpdatedAt ?? null)}
            </span>
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onRefreshPrices}
            disabled={refreshing}
            className="min-h-[44px] px-4 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing Prices...' : 'Refresh Prices'}</span>
          </button>
        )}
      </div>

      {refreshFeedback && (
        <div
          role={refreshFeedback.type === 'error' ? 'alert' : 'status'}
          className={`p-3.5 rounded-xl border text-sm ${
            refreshFeedback.type === 'error'
              ? 'bg-[#2E1815] border-[#663129] text-[#F4A194]'
              : 'bg-[#173322] border-[#2C5A3E] text-[#8CE0AC]'
          }`}
        >
          {refreshFeedback.message}
        </div>
      )}

      {/* Source Breakdown Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="bg-[#151E18] border border-[#26342A] rounded-xl p-3 sm:p-4">
          <div className="text-xs font-semibold text-[#8CE0AC]">Afrimash</div>
          <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#EEF3EE] tabular-nums">
            {sourceStats.Afrimash + commercialFeeds.length}
          </div>
          <div className="text-[11px] text-[#7D8F82] mt-0.5">
            {sourceStats.Afrimash} ingredients · {commercialFeeds.length} bagged
          </div>
        </div>

        <div className="bg-[#151E18] border border-[#26342A] rounded-xl p-3 sm:p-4">
          <div className="text-xs font-semibold text-[#8CD3E8]">HTS Farms</div>
          <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#EEF3EE] tabular-nums">
            {sourceStats['HTS Farms']}
          </div>
          <div className="text-[11px] text-[#7D8F82] mt-0.5">Bulk feedstuffs</div>
        </div>

        <div className="bg-[#151E18] border border-[#26342A] rounded-xl p-3 sm:p-4">
          <div className="text-xs font-semibold text-[#F5C57A]">Jiji Nigeria</div>
          <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#EEF3EE] tabular-nums">
            {sourceStats.Jiji}
          </div>
          <div className="text-[11px] text-[#7D8F82] mt-0.5">Lower weight (0.5x)</div>
        </div>
      </div>

      {/* Section Switch + Search */}
      <div className="space-y-3">
        <div className="inline-flex rounded-xl border border-[#314336] bg-[#101712] p-1 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSection('ingredients')}
            className={`flex-1 sm:flex-initial min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors ${
              section === 'ingredients'
                ? 'bg-[#2E8B57] text-white'
                : 'text-[#A4B5A8] hover:text-[#EEF3EE]'
            }`}
          >
            Feed Ingredients ({summaries.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('commercial')}
            className={`flex-1 sm:flex-initial min-h-[40px] px-4 rounded-lg text-sm font-semibold transition-colors ${
              section === 'commercial'
                ? 'bg-[#2E8B57] text-white'
                : 'text-[#A4B5A8] hover:text-[#EEF3EE]'
            }`}
          >
            Commercial Bagged Feeds ({commercialFeeds.length})
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#7D8F82] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              section === 'ingredients'
                ? 'Search ingredient, market listing, or city (e.g. Ibadan, Kano)...'
                : 'Search commercial feed brand, stage, or product...'
            }
            className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#314336] bg-[#151E18] text-base text-[#EEF3EE] placeholder:text-[#687A6D] focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
          />
        </div>

        {section === 'ingredients' ? (
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex flex-wrap gap-2">
              {(['all', 'Afrimash', 'HTS Farms', 'Jiji'] as SourceFilter[]).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setSourceFilter(src)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                    sourceFilter === src
                      ? 'bg-[#173322] border-[#3BA968] text-[#8CE0AC]'
                      : 'bg-[#151E18] border-[#26342A] text-[#A4B5A8] hover:text-[#EEF3EE]'
                  }`}
                >
                  {src === 'all' ? 'All Sources' : src}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 sm:ml-auto">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                    categoryFilter === cat
                      ? 'bg-[#2E8B57] border-[#2E8B57] text-white'
                      : 'bg-[#151E18] border-[#26342A] text-[#A4B5A8] hover:text-[#EEF3EE]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setAnimalFilter('all')}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                animalFilter === 'all'
                  ? 'bg-[#2E8B57] border-[#2E8B57] text-white'
                  : 'bg-[#151E18] border-[#26342A] text-[#A4B5A8] hover:text-[#EEF3EE]'
              }`}
            >
              All Livestock
            </button>
            {ANIMAL_TEMPLATES.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAnimalFilter(a.id)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                  animalFilter === a.id
                    ? 'bg-[#2E8B57] border-[#2E8B57] text-white'
                    : 'bg-[#151E18] border-[#26342A] text-[#A4B5A8] hover:text-[#EEF3EE]'
                }`}
              >
                {a.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main List */}
      {loading && !marketData ? (
        <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-8 text-center text-sm text-[#A4B5A8]">
          Loading Nigerian market prices...
        </div>
      ) : error && !marketData ? (
        <div className="bg-[#2E1815] border border-[#663129] rounded-2xl p-6 space-y-3">
          <div className="text-base font-bold text-[#F4A194]">
            Could not load market prices
          </div>
          <p className="text-sm text-[#F4A194]">{error}</p>
          <button
            type="button"
            onClick={onRetryLoad}
            className="min-h-[44px] px-4 rounded-xl bg-[#A83420] hover:bg-[#BE3E28] text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      ) : section === 'ingredients' ? (
        filteredSummaries.length === 0 ? (
          <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-8 text-center text-sm text-[#A4B5A8]">
            No ingredients match your search or filter.
          </div>
        ) : (
          <div className="space-y-3">
            {filteredSummaries.map((item) => {
              const visibleSources =
                sourceFilter === 'all'
                  ? item.sourcePrices
                  : item.sourcePrices.filter((s) => s.source === sourceFilter);

              return (
                <article
                  key={item.ingredientId}
                  className="bg-[#151E18] border border-[#26342A] rounded-2xl p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-[#EEF3EE]">
                          {item.ingredientName}
                        </h2>
                        <span className="text-xs text-[#96A89A]">{item.category}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3">
                        <TrendIndicator summary={item} />
                        <span className="text-xs text-[#7D8F82] tabular-nums">
                          Range: {formatNaira(item.lowPricePerKg)} –{' '}
                          {formatNaira(item.highPricePerKg)}/kg
                        </span>
                      </div>
                    </div>

                    <div className="sm:text-right shrink-0">
                      <div className="text-[11px] uppercase tracking-wider text-[#96A89A] font-semibold">
                        Weighted Avg
                      </div>
                      <div className="font-mono text-xl sm:text-2xl font-extrabold text-[#68D391] tabular-nums">
                        {formatNaira(item.avgPricePerKg)}
                        <span className="text-xs font-normal text-[#A4B5A8]">/kg</span>
                      </div>
                    </div>
                  </div>

                  {/* Source Breakdown Rows */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2 border-t border-[#223026]">
                    {visibleSources.map((sp) => {
                      const extUrl = safeExternalUrl(sp.url);
                      return (
                        <div
                          key={sp.id}
                          className="p-3 rounded-xl bg-[#101712] border border-[#26342A] flex items-start justify-between gap-2.5"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getSourceBadgeClass(sp.source)}`}
                              >
                                {sp.source}
                              </span>
                              <span className="text-[11px] text-[#7D8F82] tabular-nums">
                                {sp.bagSizeKg} kg unit
                              </span>
                            </div>
                            <p className="text-xs text-[#D6E2D8] line-clamp-1" title={sp.rawTitle}>
                              {sp.rawTitle}
                            </p>
                            {sp.location && (
                              <p className="text-[11px] text-[#7D8F82]">{sp.location}</p>
                            )}
                          </div>

                          <div className="text-right shrink-0 space-y-1">
                            <div className="font-mono text-sm font-bold text-[#EEF3EE] tabular-nums">
                              {formatNaira(sp.pricePerKg)}/kg
                            </div>
                            {extUrl && (
                              <a
                                href={extUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] text-[#68D391] hover:underline"
                              >
                                <span>Listing</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : filteredCommercial.length === 0 ? (
        <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-8 text-center text-sm text-[#A4B5A8]">
          No commercial bagged feeds match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredCommercial.map((feed) => {
            const extUrl = safeExternalUrl(feed.url);
            const animalName =
              ANIMAL_TEMPLATES.find((a) => a.id === feed.animal)?.name ?? feed.animal;
            return (
              <article
                key={feed.id}
                className="bg-[#151E18] border border-[#26342A] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#A4B5A8]">
                      {animalName} · {feed.stage.replace(/_/g, ' ')}
                      {feed.brand ? ` · ${feed.brand}` : ''}
                    </div>
                    <h3 className="text-base font-bold text-[#EEF3EE] mt-0.5">
                      {feed.feedName}
                    </h3>
                  </div>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold shrink-0 ${getSourceBadgeClass(feed.source)}`}
                  >
                    {feed.source}
                  </span>
                </div>

                <div className="pt-3 border-t border-[#223026] flex items-end justify-between gap-3">
                  <div>
                    <div className="text-xs text-[#96A89A] tabular-nums">
                      {feed.bagSizeKg} kg bag: {formatNaira(feed.bagPriceNgn)}
                    </div>
                    {feed.location && (
                      <div className="text-[11px] text-[#7D8F82] mt-0.5">{feed.location}</div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-lg font-extrabold text-[#68D391] tabular-nums">
                      {formatNaira(feed.pricePerKg)}
                      <span className="text-xs font-normal text-[#A4B5A8]">/kg</span>
                    </div>
                    {extUrl && (
                      <a
                        href={extUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-[#68D391] hover:underline mt-0.5"
                      >
                        <span>View on {feed.source}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="text-xs text-[#7D8F82] leading-relaxed">
        Market prices are scraped daily from Afrimash, HTS Farms, and Jiji Nigeria and normalized to Naira per kg. Values more than 2 standard deviations from the median are excluded, and Jiji listings carry half the weight of verified agro-dealers. Always confirm local haulage and bagging fees before bulk purchase.
      </p>
    </div>
  );
}
