import { useState } from 'react';
import { Info, RefreshCw, TrendingDown } from 'lucide-react';
import { formatNaira } from '../lib/marketCost.ts';
import type { MarketCostSummary } from '../types.ts';

export type CostCaseMode = 'best' | 'average' | 'worst';

interface MarketCostCardProps {
  costSummary: MarketCostSummary | null;
  loading: boolean;
  error: string | null;
  customPricesByIngredientId: Record<number, number>;
  onChangeCustomPrice: (ingredientId: number, value: number | null) => void;
  onRetryLoadPrices?: () => void;
  onOpenMarketPrices?: () => void;
}

function getSourceBadgeClass(source: string): string {
  if (source === 'Afrimash') {
    return 'bg-[#173322] border-[#2C5A3E] text-[#8CE0AC] print:bg-emerald-50 print:border-emerald-300 print:text-emerald-900';
  }
  if (source === 'HTS Farms') {
    return 'bg-[#1A2D34] border-[#2A4D5A] text-[#8CD3E8] print:bg-sky-50 print:border-sky-300 print:text-sky-900';
  }
  if (source === 'Jiji') {
    return 'bg-[#2B2113] border-[#5C4421] text-[#F5C57A] print:bg-amber-50 print:border-amber-300 print:text-amber-900';
  }
  if (source === 'Farmer') {
    return 'bg-[#233226] border-[#3BA968] text-[#EEF3EE] print:bg-gray-100 print:border-gray-400 print:text-black';
  }
  return 'bg-[#1B261F] border-[#314336] text-[#A4B5A8] print:bg-gray-100 print:border-gray-300 print:text-gray-700';
}

export function MarketCostCard({
  costSummary,
  loading,
  error,
  customPricesByIngredientId,
  onChangeCustomPrice,
  onRetryLoadPrices,
  onOpenMarketPrices,
}: MarketCostCardProps) {
  const [caseMode, setCaseMode] = useState<CostCaseMode>('average');

  if (loading && !costSummary) {
    return (
      <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-6 space-y-2">
        <h2 className="text-lg font-bold text-[#EEF3EE]">Market Cost</h2>
        <p className="text-sm text-[#A4B5A8]">
          Loading Nigerian market prices from Afrimash, HTS Farms, and Jiji...
        </p>
      </section>
    );
  }

  if (error && !costSummary) {
    return (
      <section className="bg-[#2E1815] border border-[#663129] rounded-2xl p-6 space-y-3">
        <div className="text-base font-bold text-[#F4A194]">
          Could not load Nigerian market prices
        </div>
        <p className="text-sm text-[#F4A194]">{error}</p>
        {onRetryLoadPrices && (
          <button
            type="button"
            onClick={onRetryLoadPrices}
            className="min-h-[44px] px-4 rounded-xl bg-[#A83420] hover:bg-[#BE3E28] text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry Prices</span>
          </button>
        )}
      </section>
    );
  }

  if (!costSummary) return null;

  const activeTotalCost =
    caseMode === 'best'
      ? costSummary.totalBestCost
      : caseMode === 'worst'
        ? costSummary.totalWorstCost
        : costSummary.totalAvgCost;

  const activeCostPerKg =
    caseMode === 'best'
      ? costSummary.costPerKgBest
      : caseMode === 'worst'
        ? costSummary.costPerKgWorst
        : costSummary.costPerKgAvg;

  const activeCostPerAnimalDay =
    caseMode === 'best'
      ? costSummary.costPerAnimalPerDayBest
      : caseMode === 'worst'
        ? costSummary.costPerAnimalPerDayWorst
        : costSummary.costPerAnimalPerDayAvg;

  const caseLabel =
    caseMode === 'best'
      ? 'Best case (lowest)'
      : caseMode === 'worst'
        ? 'Worst case (highest)'
        : 'Market average';

  const commercial = costSummary.commercialComparison;
  const activeCommercialSavings25Kg = commercial
    ? Math.round((commercial.averagePerKg - activeCostPerKg) * 25)
    : 0;

  return (
    <section className="bg-[#151E18] border border-[#26342A] rounded-2xl overflow-hidden print-break-inside-avoid print:bg-white print:border-gray-300 print:text-black">
      {/* Header + Best / Average / Worst Case Toggle */}
      <div className="px-5 py-4 border-b border-[#223026] print:border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#EEF3EE] print:text-black">
            Market Cost
          </h2>
          <p className="text-xs text-[#A4B5A8] mt-0.5 print:text-gray-600">
            Nigerian Naira (₦) cost estimate across Afrimash, HTS Farms, and Jiji
          </p>
        </div>

        <div
          className="no-print inline-flex p-1 rounded-xl bg-[#101712] border border-[#26342A] self-start sm:self-auto"
          role="group"
          aria-label="Cost estimate scenario"
        >
          {(
            [
              { id: 'best', label: 'Best case' },
              { id: 'average', label: 'Average' },
              { id: 'worst', label: 'Worst case' },
            ] as const
          ).map((opt) => {
            const active = caseMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCaseMode(opt.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#2E8B57] text-white'
                    : 'text-[#A4B5A8] hover:text-[#EEF3EE]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="p-5 border-b border-[#223026] print:border-gray-200 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 sm:p-4 rounded-xl bg-[#101712] border border-[#26342A] print:bg-gray-50 print:border-gray-200">
          <div className="text-xs text-[#A4B5A8] print:text-gray-600">
            Total Batch Cost
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-[#68D391] tabular-nums print:text-black">
            {formatNaira(activeTotalCost)}
          </div>
          <div className="text-[11px] text-[#7D8F82] mt-0.5 tabular-nums print:text-gray-600">
            {costSummary.batchKg} kg · {caseLabel}
          </div>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-[#101712] border border-[#26342A] print:bg-gray-50 print:border-gray-200">
          <div className="text-xs text-[#A4B5A8] print:text-gray-600">Cost per kg</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#EEF3EE] tabular-nums print:text-black">
            {formatNaira(activeCostPerKg)}/kg
          </div>
          <div className="text-[11px] text-[#7D8F82] mt-0.5 tabular-nums print:text-gray-600">
            {formatNaira(activeCostPerKg * 25)} per 25 kg bag
          </div>
        </div>

        <div className="p-3.5 sm:p-4 rounded-xl bg-[#101712] border border-[#26342A] print:bg-gray-50 print:border-gray-200">
          <div className="text-xs text-[#A4B5A8] print:text-gray-600">
            Cost per Animal / Day
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-[#EEF3EE] tabular-nums print:text-black">
            {activeCostPerAnimalDay != null
              ? `${formatNaira(activeCostPerAnimalDay, activeCostPerAnimalDay < 50)}/day`
              : '—'}
          </div>
          <div className="text-[11px] text-[#7D8F82] mt-0.5 tabular-nums print:text-gray-600">
            {costSummary.dailyFeedKgPerAnimal != null
              ? `~${costSummary.dailyFeedKgPerAnimal.toFixed(3)} kg feed/animal/day`
              : 'Stage daily feed estimate'}
          </div>
        </div>
      </div>

      {/* Cost Breakdown Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#101712] border-b border-[#223026] text-xs font-semibold text-[#A4B5A8] print:bg-gray-100 print:border-gray-200 print:text-gray-700">
              <th className="py-3 px-4 sm:px-5">Ingredient</th>
              <th className="py-3 px-3 text-right">kg</th>
              <th className="py-3 px-3 text-right">Avg / kg</th>
              <th className="py-3 px-3 text-right hidden md:table-cell">Range / kg</th>
              <th className="py-3 px-3 text-right">Your ₦/kg</th>
              <th className="py-3 px-3 text-right">Cost</th>
              <th className="py-3 px-4 sm:px-5 text-right">Sources</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#223026] print:divide-gray-200 text-sm">
            {costSummary.lines.map((line) => {
              const customVal = customPricesByIngredientId[line.ingredientId];
              const lineActiveCost =
                caseMode === 'best'
                  ? line.lowCost
                  : caseMode === 'worst'
                    ? line.highCost
                    : line.avgCost;

              return (
                <tr key={line.ingredientId}>
                  <td className="py-3 px-4 sm:px-5 min-w-[160px]">
                    <div className="font-semibold text-[#EEF3EE] print:text-black">
                      {line.ingredientName}
                    </div>
                    <div className="text-[11px] text-[#7D8F82] md:hidden tabular-nums print:text-gray-600">
                      Range: {formatNaira(line.lowPricePerKg)}–{formatNaira(line.highPricePerKg)}/kg
                    </div>
                    {line.isEstimated && (
                      <div className="text-[11px] text-[#F5C57A] font-medium mt-0.5 print:text-amber-700">
                        Estimated (default price)
                      </div>
                    )}
                    {line.isCustomOverride && (
                      <div className="text-[11px] text-[#68D391] font-medium mt-0.5 print:text-emerald-800">
                        Custom farmer price
                      </div>
                    )}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-[#D6E2D8] tabular-nums whitespace-nowrap print:text-black">
                    {line.weightKg.toFixed(2)}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-[#EEF3EE] tabular-nums whitespace-nowrap print:text-black">
                    {formatNaira(line.avgPricePerKg)}
                  </td>

                  <td className="py-3 px-3 text-right font-mono text-xs text-[#A4B5A8] tabular-nums whitespace-nowrap hidden md:table-cell print:text-gray-700">
                    {formatNaira(line.lowPricePerKg)}–{formatNaira(line.highPricePerKg)}
                  </td>

                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="10"
                      aria-label={`Custom price per kg for ${line.ingredientName}`}
                      value={customVal != null && customVal > 0 ? String(customVal) : ''}
                      placeholder={String(Math.round(line.avgPricePerKg))}
                      onChange={(e) => {
                        const raw = e.target.value.trim();
                        if (!raw) {
                          onChangeCustomPrice(line.ingredientId, null);
                          return;
                        }
                        const parsed = Number(raw);
                        if (Number.isFinite(parsed) && parsed > 0) {
                          onChangeCustomPrice(line.ingredientId, parsed);
                        }
                      }}
                      className="no-print w-20 min-h-[36px] px-2 text-right rounded-lg border border-[#314336] bg-[#101712] font-mono text-xs text-[#EEF3EE] placeholder:text-[#687A6D] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
                    />
                    <span className="hidden print:inline font-mono text-xs">
                      {customVal != null && customVal > 0 ? formatNaira(customVal) : 'Market'}
                    </span>
                  </td>

                  <td className="py-3 px-3 text-right font-mono font-bold text-[#68D391] tabular-nums whitespace-nowrap print:text-black">
                    {formatNaira(lineActiveCost)}
                  </td>

                  <td className="py-3 px-4 sm:px-5 text-right">
                    <div className="flex flex-wrap justify-end gap-1">
                      {line.sources.map((src) => (
                        <span
                          key={src}
                          className={`inline-block px-2 py-0.5 rounded-md border text-[11px] font-medium whitespace-nowrap ${getSourceBadgeClass(src)}`}
                        >
                          {src}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Commercial Feed Comparison (Afrimash Livestock Feeds) */}
      {commercial && (
        <div className="p-5 border-t border-[#223026] bg-[#101712] space-y-3 print:bg-gray-50 print:border-gray-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#EEF3EE] print:text-black">
                Homemade Mix vs Commercial Bagged Feed (Afrimash)
              </h3>
              <p className="text-xs text-[#A4B5A8] print:text-gray-600">
                {commercial.matchedStageExact
                  ? `Comparing against commercial ${commercial.animal} (${commercial.stage.replace(/_/g, ' ')}) feeds`
                  : `Comparing against commercial ${commercial.animal} feeds`}
              </p>
            </div>
            <div
              className={`px-3 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto tabular-nums ${
                activeCommercialSavings25Kg >= 0
                  ? 'bg-[#173322] border-[#2C5A3E] text-[#8CE0AC] print:bg-emerald-50 print:border-emerald-300 print:text-emerald-900'
                  : 'bg-[#2B2113] border-[#5C4421] text-[#F5C57A]'
              }`}
            >
              <TrendingDown className="w-4 h-4 shrink-0" />
              <span>
                {activeCommercialSavings25Kg >= 0
                  ? `Save ${formatNaira(activeCommercialSavings25Kg)} per 25 kg bag`
                  : `${formatNaira(Math.abs(activeCommercialSavings25Kg))} more per 25 kg bag`}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#151E18] border border-[#26342A] print:bg-white print:border-gray-200">
              <div className="text-[#A4B5A8] print:text-gray-600">Cheapest Commercial</div>
              <div className="mt-1 font-mono text-base font-bold text-[#EEF3EE] tabular-nums print:text-black">
                {formatNaira(commercial.cheapestPerKg)}/kg
              </div>
              <div className="text-[11px] text-[#7D8F82] truncate mt-0.5 print:text-gray-600">
                {commercial.cheapestFeedName}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#151E18] border border-[#26342A] print:bg-white print:border-gray-200">
              <div className="text-[#A4B5A8] print:text-gray-600">Average Commercial</div>
              <div className="mt-1 font-mono text-base font-bold text-[#EEF3EE] tabular-nums print:text-black">
                {formatNaira(commercial.averagePerKg)}/kg
              </div>
              <div className="text-[11px] text-[#7D8F82] mt-0.5 tabular-nums print:text-gray-600">
                {formatNaira(commercial.averagePerKg * 25)} per 25 kg bag
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#151E18] border border-[#26342A] print:bg-white print:border-gray-200">
              <div className="text-[#A4B5A8] print:text-gray-600">Most Expensive Commercial</div>
              <div className="mt-1 font-mono text-base font-bold text-[#EEF3EE] tabular-nums print:text-black">
                {formatNaira(commercial.mostExpensivePerKg)}/kg
              </div>
              <div className="text-[11px] text-[#7D8F82] truncate mt-0.5 print:text-gray-600">
                {commercial.mostExpensiveFeedName}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer Timestamp + Disclaimer */}
      <div className="px-5 py-3.5 border-t border-[#223026] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#A4B5A8] print:border-gray-200 print:text-gray-600">
        <div className="flex items-start sm:items-center gap-2">
          <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 sm:mt-0 text-[#7D8F82]" />
          <span>
            Prices last updated:{' '}
            <strong className="text-[#D6E2D8] print:text-black">
              {costSummary.pricesLastUpdated
                ? new Date(costSummary.pricesLastUpdated).toLocaleString('en-NG', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })
                : 'Default reference'}
            </strong>
            . Prices are Nigerian market estimates and vary by location and date.
          </span>
        </div>
        {onOpenMarketPrices && (
          <button
            type="button"
            onClick={onOpenMarketPrices}
            className="no-print text-xs font-semibold text-[#68D391] hover:underline whitespace-nowrap self-start sm:self-auto"
          >
            View all Market Prices
          </button>
        )}
      </div>
    </section>
  );
}
