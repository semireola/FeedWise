import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { formatNaira } from '../lib/marketCost.ts';
import { checkBannedGrowthPromoter } from '../lib/supplements.ts';
import type {
  CalculatedSupplementLine,
  Profile,
  Supplement,
  SupplementsProgramSnapshot,
} from '../types.ts';

interface SupplementsCardProps {
  snapshot: SupplementsProgramSnapshot | null;
  allSupplements: Supplement[];
  loading: boolean;
  error: string | null;
  batchKg: number;
  animalCount: number | null;
  profile: Profile | null;
  onToggleInclude: (next: boolean) => void;
  onChangeDoseMg: (supplementId: number, doseMg: number) => void;
  onChangeHeadDays: (days: number) => void;
  onRetryLoad?: () => void;
  onOpenAdminEditor?: (editSupplement?: Supplement) => void;
}

function getCategoryLabel(cat: string): string {
  return cat.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function SupplementsCard({
  snapshot,
  allSupplements,
  loading,
  error,
  batchKg,
  animalCount,
  profile,
  onToggleInclude,
  onChangeDoseMg,
  onChangeHeadDays,
  onRetryLoad,
  onOpenAdminEditor,
}: SupplementsCardProps) {
  const [additiveCheckText, setAdditiveCheckText] = useState('');
  const bannedWarning = useMemo(
    () => checkBannedGrowthPromoter(additiveCheckText),
    [additiveCheckText],
  );

  const isAdmin = profile?.role === 'admin';
  const includeSupplements = snapshot?.includeSupplements ?? true;
  const lines = snapshot?.lines ?? [];
  const hasPerHeadItems = lines.some((l) => l.doseBasis === 'per_head_per_day');
  const suppById = useMemo(
    () => new Map(allSupplements.map((s) => [s.id, s])),
    [allSupplements],
  );

  if (loading && !snapshot) {
    return (
      <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-6 space-y-2">
        <h2 className="text-lg font-bold text-[#EEF3EE]">Recommended Supplements</h2>
        <p className="text-sm text-[#A4B5A8]">
          Loading stage-matched supplements and safety checks...
        </p>
      </section>
    );
  }

  if (error && !snapshot) {
    return (
      <section className="bg-[#2E1815] border border-[#663129] rounded-2xl p-6 space-y-3">
        <div className="text-base font-bold text-[#F4A194]">
          Could not load supplements catalog
        </div>
        <p className="text-sm text-[#F4A194]">{error}</p>
        {onRetryLoad && (
          <button
            type="button"
            onClick={onRetryLoad}
            className="min-h-[44px] px-4 rounded-xl bg-[#A83420] hover:bg-[#BE3E28] text-white text-sm font-semibold"
          >
            Retry
          </button>
        )}
      </section>
    );
  }

  const renderDoseControl = (line: CalculatedSupplementLine) => {
    if (line.alreadyInBaseMix) {
      return (
        <div className="space-y-1">
          <div className="text-xs font-semibold text-[#8CE0AC]">
            Included in base mix
          </div>
          <div className="text-[11px] text-[#A4B5A8]">
            Verify product label rate
          </div>
        </div>
      );
    }

    if (line.doseMg == null || line.minDoseMg == null || line.maxDoseMg == null) {
      return (
        <div className="text-xs font-medium text-[#F5C57A]">
          Follow manufacturer label
        </div>
      );
    }

    const min = line.minDoseMg;
    const max = line.maxDoseMg;
    const hasSlider = min < max;

    if (line.doseBasis === 'per_head_per_day') {
      const doseG = line.doseMg / 1000;
      return (
        <div className="space-y-1.5 min-w-[160px]">
          <div className="font-mono text-xs font-bold text-[#EEF3EE] tabular-nums">
            {doseG.toFixed(1)} g / head / day
          </div>
          {hasSlider && (
            <input
              type="range"
              min={min}
              max={max}
              step={1000}
              value={line.doseMg}
              aria-label={`Adjust dose for ${line.name}`}
              onChange={(e) =>
                onChangeDoseMg(line.supplementId, Number(e.target.value))
              }
              className="no-print w-full accent-[#3BA968] cursor-pointer"
            />
          )}
          <div className="text-[11px] text-[#7D8F82] tabular-nums">
            Allowed: {Math.round(min / 1000)}–{Math.round(max / 1000)} g/head/day
          </div>
        </div>
      );
    }

    const step = max - min >= 1000 ? 100 : max - min >= 100 ? 10 : 5;
    return (
      <div className="space-y-1.5 min-w-[165px]">
        <div className="font-mono text-xs font-bold text-[#EEF3EE] tabular-nums print:text-black">
          {Math.round(line.doseMg)} mg/kg feed
        </div>
        {hasSlider && (
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={line.doseMg}
            aria-label={`Adjust dose for ${line.name}`}
            onChange={(e) =>
              onChangeDoseMg(line.supplementId, Number(e.target.value))
            }
            className="no-print w-full accent-[#3BA968] cursor-pointer"
          />
        )}
        <div className="text-[11px] text-[#7D8F82] tabular-nums print:text-gray-600">
          {min === max
            ? `Ref: ${Math.round(min)} mg/kg`
            : `Range: ${Math.round(min)}–${Math.round(max)} mg/kg`}
        </div>
      </div>
    );
  };

  return (
    <section className="bg-[#151E18] border border-[#26342A] rounded-2xl overflow-hidden print-break-inside-avoid print:bg-white print:border-gray-300 print:text-black">
      {/* Header + Include Supplements Toggle */}
      <div className="px-5 py-4 border-b border-[#223026] print:border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#EEF3EE] print:text-black">
            Recommended Supplements
          </h2>
          <p className="text-xs text-[#A4B5A8] mt-0.5 print:text-gray-600">
            Stage-matched non-antibiotic feed additives with published doses and Nigerian NAFDAC safety checks
          </p>
        </div>

        <div className="no-print flex items-center gap-3 self-start sm:self-auto">
          {isAdmin && onOpenAdminEditor && (
            <button
              type="button"
              onClick={() => onOpenAdminEditor()}
              className="min-h-[40px] px-3 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-xs font-semibold text-[#D6E2D8] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Manage Catalog</span>
            </button>
          )}

          <label className="inline-flex items-center gap-2.5 cursor-pointer min-h-[44px]">
            <span className="text-xs font-semibold text-[#D6E2D8] whitespace-nowrap">
              Include supplements
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={includeSupplements}
              onClick={() => onToggleInclude(!includeSupplements)}
              className={`relative inline-flex h-7 w-12 shrink-0 rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3BA968] ${
                includeSupplements ? 'bg-[#2E8B57]' : 'bg-[#314336]'
              }`}
              aria-label="Include supplements"
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                  includeSupplements ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </label>
        </div>
      </div>

      {/* Additive Safety Checker (blocks antibiotics, colistin, hormones, steroids, beta-agonists) */}
      <div className="no-print px-5 py-3.5 border-b border-[#223026] bg-[#101712] space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7D8F82] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={additiveCheckText}
              onChange={(e) => setAdditiveCheckText(e.target.value)}
              placeholder="Ask or check an additive (e.g. probiotic, phytase, oxytetracycline, colistin)..."
              aria-label="Check if a feed additive or growth promoter is allowed"
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-[#314336] bg-[#151E18] text-xs sm:text-sm text-[#EEF3EE] placeholder:text-[#687A6D] focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
            />
          </div>
          {hasPerHeadItems && includeSupplements && snapshot && (
            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="supp-head-days"
                className="text-xs font-medium text-[#A4B5A8] whitespace-nowrap"
              >
                Ration days:
              </label>
              <input
                id="supp-head-days"
                type="number"
                min={1}
                max={365}
                value={snapshot.headDays}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(365, Number(e.target.value) || 1));
                  onChangeHeadDays(val);
                }}
                className="w-20 min-h-[40px] px-2.5 rounded-xl border border-[#314336] bg-[#151E18] font-mono text-xs text-right text-[#EEF3EE] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
              />
            </div>
          )}
        </div>

        {bannedWarning && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-[#2E1815] border border-[#663129] text-xs sm:text-sm text-[#F4A194] flex items-start gap-2.5"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#F4A194]" />
            <span className="font-semibold">{bannedWarning}</span>
          </div>
        )}
      </div>

      {!includeSupplements ? (
        <div className="p-5 text-sm text-[#A4B5A8]">
          Supplements are currently turned off. Turn on <strong className="text-[#EEF3EE]">Include supplements</strong> above to add stage-matched probiotics, enzymes, toxin binders, or buffers to this {batchKg} kg batch.
        </div>
      ) : lines.length === 0 ? (
        <div className="p-5 text-sm text-[#A4B5A8]">
          No additional supplements match this livestock stage and ingredient mix.
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#101712] border-b border-[#223026] text-xs font-semibold text-[#A4B5A8] print:bg-gray-100 print:border-gray-200 print:text-gray-700">
                  <th className="py-3 px-4 sm:px-5">Supplement</th>
                  <th className="py-3 px-3 min-w-[200px]">Why It Helps</th>
                  <th className="py-3 px-3">Dose</th>
                  <th className="py-3 px-3 text-right">Batch Amount</th>
                  <th className="py-3 px-3 text-right">Cost</th>
                  <th className="py-3 px-4 sm:px-5 text-right">Verification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#223026] print:divide-gray-200 text-sm">
                {lines.map((line) => {
                  const rawSupp = suppById.get(line.supplementId);
                  const isPerHead = line.doseBasis === 'per_head_per_day';
                  return (
                    <tr key={line.supplementId} className="align-top">
                      <td className="py-3.5 px-4 sm:px-5 min-w-[180px]">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-[#EEF3EE] print:text-black">
                              {line.name}
                            </div>
                            <div className="text-[11px] text-[#7D8F82] mt-0.5 print:text-gray-600">
                              {getCategoryLabel(line.category)}
                              {isPerHead ? ' · Daily per head' : ' · Mixed into feed'}
                            </div>
                          </div>
                          {isAdmin && rawSupp && onOpenAdminEditor && (
                            <button
                              type="button"
                              onClick={() => onOpenAdminEditor(rawSupp)}
                              className="no-print p-1.5 rounded-lg text-[#96A89A] hover:text-[#EEF3EE] hover:bg-[#223026]"
                              aria-label={`Edit ${line.name}`}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        {line.notes && (
                          <p className="text-[11px] text-[#96A89A] mt-1 leading-snug print:text-gray-600">
                            {line.notes}
                          </p>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-xs text-[#D6E2D8] leading-relaxed print:text-gray-700">
                        {line.benefit}
                      </td>

                      <td className="py-3.5 px-3">{renderDoseControl(line)}</td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap">
                        {line.alreadyInBaseMix ? (
                          <span className="text-xs font-semibold text-[#8CE0AC]">
                            In base mix
                          </span>
                        ) : line.doseMg == null ? (
                          <span className="text-xs text-[#F5C57A] font-medium">
                            Per label
                          </span>
                        ) : isPerHead ? (
                          <div className="tabular-nums">
                            <div className="font-mono font-bold text-[#68D391] print:text-black">
                              {line.totalGramsForDays != null && line.totalGramsForDays >= 1000
                                ? `${(line.totalGramsForDays / 1000).toFixed(2)} kg`
                                : `${(line.totalGramsForDays ?? 0).toFixed(0)} g`}
                            </div>
                            <div className="text-[11px] text-[#7D8F82] print:text-gray-600">
                              {animalCount ?? 1} head × {line.days ?? 30} days
                            </div>
                          </div>
                        ) : (
                          <div className="tabular-nums">
                            <div className="font-mono font-bold text-[#68D391] print:text-black">
                              {line.gramsForBatch >= 1000
                                ? `${(line.gramsForBatch / 1000).toFixed(3)} kg (${line.gramsForBatch.toFixed(0)} g)`
                                : `${line.gramsForBatch.toFixed(1)} g`}
                            </div>
                            <div className="text-[11px] text-[#7D8F82] print:text-gray-600">
                              {line.gramsPer25KgBag.toFixed(1)} g / 25 kg bag ·{' '}
                              {line.dietPct.toFixed(3)}%
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 text-right whitespace-nowrap tabular-nums">
                        {line.costNgn > 0 ? (
                          <div>
                            <div className="font-mono font-bold text-[#EEF3EE] print:text-black">
                              {formatNaira(line.costNgn)}
                            </div>
                            <div className="text-[11px] text-[#7D8F82] print:text-gray-600">
                              {formatNaira(line.pricePerKg)}/kg
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-[#7D8F82]">—</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 sm:px-5 text-right whitespace-nowrap">
                        {line.verified ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#2C5A3E] bg-[#173322] text-[#8CE0AC] text-[11px] font-semibold print:bg-emerald-50 print:border-emerald-300 print:text-emerald-900">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#5C4421] bg-[#2B2113] text-[#F5C57A] text-[11px] font-semibold print:bg-amber-50 print:border-amber-300 print:text-amber-900">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>Check product label</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {snapshot && snapshot.totalAddedFeedGrams > 0 && (
            <div className="px-5 py-3.5 border-t border-[#223026] bg-[#101712] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#A4B5A8] print:bg-gray-50 print:border-gray-200 print:text-gray-700">
              <div className="tabular-nums">
                Added feed supplements:{' '}
                <strong className="text-[#EEF3EE] print:text-black">
                  {snapshot.totalAddedFeedGrams >= 1000
                    ? `${(snapshot.totalAddedFeedGrams / 1000).toFixed(3)} kg`
                    : `${snapshot.totalAddedFeedGrams.toFixed(1)} g`}
                </strong>
                {snapshot.energyOffsetIngredientName && (
                  <>
                    {' '}
                    (offset from{' '}
                    <strong className="text-[#EEF3EE] print:text-black">
                      {snapshot.energyOffsetIngredientName}
                    </strong>{' '}
                    so total stays 100.00%)
                  </>
                )}
              </div>
              <div className="font-mono font-bold text-[#68D391] tabular-nums print:text-black">
                Feed supplements cost: {formatNaira(snapshot.totalSupplementCostNgn)}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
