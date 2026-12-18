import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { ANIMAL_TEMPLATES, type AnimalId } from '../config/animalTemplates.ts';
import {
  calculateIngredientSubstitution,
  getSuggestedSubstitutes,
  type SubstitutionPlan,
} from '../lib/substitutions.ts';
import type {
  FormulatedIngredientLine,
  Ingredient,
  NutrientAnalysisLine,
} from '../types.ts';

interface SubstitutionCalculatorCardProps {
  ingredients: Ingredient[];
  /** When provided, runs in live Batch Swap mode inside FormulaResultsView */
  animal?: AnimalId;
  stage?: string;
  batchKg?: number;
  currentLines?: FormulatedIngredientLine[];
  currentNutrientAnalysis?: NutrientAnalysisLine[];
  hasAppliedSwaps?: boolean;
  onApplySwap?: (plan: SubstitutionPlan) => void;
  onResetOriginal?: () => void;
}

export function SubstitutionCalculatorCard({
  ingredients,
  animal: propAnimal,
  stage: propStage,
  batchKg: propBatchKg,
  currentLines,
  currentNutrientAnalysis,
  hasAppliedSwaps = false,
  onApplySwap,
  onResetOriginal,
}: SubstitutionCalculatorCardProps) {
  const isBatchMode = Boolean(currentLines && currentLines.length > 0 && propAnimal && propBatchKg);

  const [standaloneAnimal, setStandaloneAnimal] = useState<AnimalId>('chicken');
  const [standaloneBatchKg, setStandaloneBatchKg] = useState<number>(100);
  const [sourceId, setSourceId] = useState<number>(0);
  const [replaceKgText, setReplaceKgText] = useState<string>('10');
  const [targetId, setTargetId] = useState<number>(0);
  const [appliedFlash, setAppliedFlash] = useState(false);

  const activeAnimal = propAnimal ?? standaloneAnimal;
  const activeStage = propStage ?? (activeAnimal === 'chicken' ? 'broiler_finisher' : 'grower');
  const activeBatchKg = propBatchKg ?? standaloneBatchKg;

  // Selectable source ingredients
  const sourceOptions = useMemo(() => {
    if (isBatchMode && currentLines) {
      return currentLines
        .map((line) => {
          const full = ingredients.find((i) => i.id === line.ingredientId);
          return full ? { ingredient: full, batchWeightKg: line.weightKg } : null;
        })
        .filter(
          (item): item is { ingredient: Ingredient; batchWeightKg: number } =>
            item !== null &&
            item.ingredient.category !== 'Additives' &&
            item.batchWeightKg >= 0.2,
        );
    }
    return ingredients
      .filter((i) => i.suitableFor.includes(activeAnimal) && i.category !== 'Additives')
      .map((i) => ({ ingredient: i, batchWeightKg: activeBatchKg }));
  }, [isBatchMode, currentLines, ingredients, activeAnimal, activeBatchKg]);

  // Keep valid default source selection
  useEffect(() => {
    if (sourceOptions.length === 0) return;
    const stillValid = sourceOptions.some((o) => o.ingredient.id === sourceId);
    if (!stillValid) {
      const preferred =
        sourceOptions.find((o) => o.ingredient.name.toLowerCase().includes('soybean')) ??
        sourceOptions.find((o) => o.ingredient.name.toLowerCase().includes('maize')) ??
        sourceOptions[0];
      setSourceId(preferred.ingredient.id);
      if (isBatchMode) {
        setReplaceKgText(preferred.batchWeightKg.toFixed(1));
      } else {
        setReplaceKgText('10');
      }
    }
  }, [sourceOptions, sourceId, isBatchMode]);

  const selectedSourceEntry = useMemo(
    () => sourceOptions.find((o) => o.ingredient.id === sourceId) ?? sourceOptions[0],
    [sourceOptions, sourceId],
  );

  // Suggested target replacements sorted by nutrient role compatibility
  const targetOptions = useMemo(() => {
    if (!selectedSourceEntry) return [];
    return getSuggestedSubstitutes(
      selectedSourceEntry.ingredient,
      ingredients,
      activeAnimal,
      activeStage,
    );
  }, [selectedSourceEntry, ingredients, activeAnimal, activeStage]);

  useEffect(() => {
    if (targetOptions.length === 0) return;
    if (!targetOptions.some((t) => t.id === targetId)) {
      setTargetId(targetOptions[0].id);
    }
  }, [targetOptions, targetId]);

  const selectedTarget = useMemo(
    () => targetOptions.find((t) => t.id === targetId) ?? targetOptions[0],
    [targetOptions, targetId],
  );

  const replaceKgNum = useMemo(() => {
    const parsed = Number(replaceKgText);
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    const maxAllowed = selectedSourceEntry ? selectedSourceEntry.batchWeightKg : activeBatchKg;
    return Math.min(maxAllowed, parsed);
  }, [replaceKgText, selectedSourceEntry, activeBatchKg]);

  const plan = useMemo(() => {
    if (!selectedSourceEntry || !selectedTarget || replaceKgNum <= 0) return null;
    return calculateIngredientSubstitution({
      animal: activeAnimal,
      stage: activeStage,
      batchKg: activeBatchKg,
      sourceIngredient: selectedSourceEntry.ingredient,
      targetIngredient: selectedTarget,
      replaceKg: replaceKgNum,
      allIngredients: ingredients,
      currentLines,
      requirementAnalysis: currentNutrientAnalysis,
    });
  }, [
    selectedSourceEntry,
    selectedTarget,
    replaceKgNum,
    activeAnimal,
    activeStage,
    activeBatchKg,
    ingredients,
    currentLines,
    currentNutrientAnalysis,
  ]);

  const handleSourceChange = (nextId: number) => {
    setSourceId(nextId);
    const entry = sourceOptions.find((o) => o.ingredient.id === nextId);
    if (entry && isBatchMode) {
      setReplaceKgText(entry.batchWeightKg.toFixed(1));
    }
  };

  const applyPresetScenario = (
    animalVal: AnimalId,
    sourcePattern: string,
    targetPattern: string,
    kg: number,
  ) => {
    setStandaloneAnimal(animalVal);
    setStandaloneBatchKg(100);
    const src = ingredients.find((i) => i.name.toLowerCase().includes(sourcePattern));
    const tgt = ingredients.find((i) => i.name.toLowerCase().includes(targetPattern));
    if (src) setSourceId(src.id);
    if (tgt) setTargetId(tgt.id);
    setReplaceKgText(String(kg));
  };

  const handleApplyClick = () => {
    if (!plan || !plan.feasible || !onApplySwap) return;
    onApplySwap(plan);
    setAppliedFlash(true);
    setTimeout(() => setAppliedFlash(false), 2000);
  };

  return (
    <section className="no-print bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#173322] border border-[#2C5A3E] text-[#68D391] flex items-center justify-center shrink-0">
            <ArrowRightLeft className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#EEF3EE]">
              Local Ingredient Swap Calculator
            </h2>
            <p className="text-sm text-[#A4B5A8] mt-0.5">
              Substitute unavailable feedstuffs using exact nutrient matching (not 1:1) while enforcing safety caps and keeping batch weight constant.
            </p>
          </div>
        </div>

        {isBatchMode && hasAppliedSwaps && onResetOriginal && (
          <button
            type="button"
            onClick={onResetOriginal}
            className="min-h-[40px] px-3.5 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-xs font-semibold text-[#EEF3EE] inline-flex items-center gap-1.5 whitespace-nowrap self-start shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Original Mix</span>
          </button>
        )}
      </div>

      {!isBatchMode && (
        <div className="space-y-3 pt-2 border-t border-[#223026]">
          <div className="text-xs font-semibold text-[#A4B5A8]">
            Quick Nigerian / Sub-Saharan Swap Examples:
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyPresetScenario('chicken', 'soybean meal', 'blood meal', 10)}
              className="min-h-[38px] px-3 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#173322] hover:border-[#3BA968] text-xs font-medium text-[#EEF3EE] transition-colors"
            >
              10 kg SBM → Blood Meal (with 4% cap)
            </button>
            <button
              type="button"
              onClick={() => applyPresetScenario('chicken', 'yellow / white maize', 'sorghum', 25)}
              className="min-h-[38px] px-3 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#173322] hover:border-[#3BA968] text-xs font-medium text-[#EEF3EE] transition-colors"
            >
              25 kg Maize → Guinea Corn (Sorghum)
            </button>
            <button
              type="button"
              onClick={() => applyPresetScenario('pigs', 'yellow / white maize', 'cassava root', 20)}
              className="min-h-[38px] px-3 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#173322] hover:border-[#3BA968] text-xs font-medium text-[#EEF3EE] transition-colors"
            >
              20 kg Maize → Cassava Meal (Pigs)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label
                htmlFor="swap-animal-select"
                className="block text-xs font-semibold text-[#D6E2D8] mb-1.5"
              >
                Livestock Type (for safety caps)
              </label>
              <select
                id="swap-animal-select"
                value={standaloneAnimal}
                onChange={(e) => setStandaloneAnimal(e.target.value as AnimalId)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#314336] bg-[#101712] text-sm font-medium text-[#EEF3EE]"
              >
                {ANIMAL_TEMPLATES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="swap-batch-kg"
                className="block text-xs font-semibold text-[#D6E2D8] mb-1.5"
              >
                Total Batch Weight (kg)
              </label>
              <input
                id="swap-batch-kg"
                type="number"
                min={10}
                max={10000}
                value={standaloneBatchKg}
                onChange={(e) => setStandaloneBatchKg(Math.max(10, Number(e.target.value) || 100))}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm font-semibold text-[#EEF3EE] tabular-nums"
              />
            </div>
          </div>
        </div>
      )}

      {/* Ingredient & Amount Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label
            htmlFor="swap-source-select"
            className="block text-xs font-semibold text-[#D6E2D8] mb-1.5"
          >
            Ingredient to replace
          </label>
          <select
            id="swap-source-select"
            value={selectedSourceEntry?.ingredient.id ?? ''}
            onChange={(e) => handleSourceChange(Number(e.target.value))}
            className="w-full min-h-[46px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-sm font-medium text-[#EEF3EE]"
          >
            {sourceOptions.map(({ ingredient, batchWeightKg }) => (
              <option key={ingredient.id} value={ingredient.id}>
                {ingredient.name}
                {isBatchMode ? ` (${batchWeightKg.toFixed(1)} kg)` : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="swap-replace-kg"
              className="text-xs font-semibold text-[#D6E2D8]"
            >
              Amount to swap (kg)
            </label>
            {isBatchMode && selectedSourceEntry && (
              <button
                type="button"
                onClick={() => setReplaceKgText(selectedSourceEntry.batchWeightKg.toFixed(2))}
                className="text-xs font-semibold text-[#68D391] hover:underline"
              >
                All ({selectedSourceEntry.batchWeightKg.toFixed(1)} kg)
              </button>
            )}
          </div>
          <input
            id="swap-replace-kg"
            type="number"
            inputMode="decimal"
            step="0.5"
            min="0.5"
            max={selectedSourceEntry?.batchWeightKg ?? activeBatchKg}
            value={replaceKgText}
            onChange={(e) => setReplaceKgText(e.target.value)}
            className="w-full min-h-[46px] px-3.5 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm font-semibold text-[#EEF3EE] tabular-nums"
          />
        </div>

        <div>
          <label
            htmlFor="swap-target-select"
            className="block text-xs font-semibold text-[#D6E2D8] mb-1.5"
          >
            Replace with (local available)
          </label>
          <select
            id="swap-target-select"
            value={selectedTarget?.id ?? ''}
            onChange={(e) => setTargetId(Number(e.target.value))}
            className="w-full min-h-[46px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-sm font-medium text-[#EEF3EE]"
          >
            {targetOptions.map((ing) => (
              <option key={ing.id} value={ing.id}>
                {ing.name} ({ing.crudeProtein}% CP · {ing.energy} kcal)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Calculated Substitution Plan Output */}
      {plan && !plan.feasible && (
        <div className="p-4 rounded-xl bg-[#2E1815] border border-[#663129] text-sm text-[#F4A194]">
          <div className="font-bold">Cannot make this substitution</div>
          <p className="mt-1">{plan.errorMessage ?? plan.mathSummary}</p>
        </div>
      )}

      {plan && plan.feasible && (
        <div className="rounded-2xl bg-[#101712] border border-[#26342A] p-4 sm:p-5 space-y-4">
          <div>
            <div className="text-xs font-semibold text-[#68D391] uppercase tracking-wider">
              Nutrient-Equivalent Math ({activeBatchKg} kg batch)
            </div>
            <p className="mt-1.5 text-sm text-[#EEF3EE] leading-relaxed font-medium">
              {plan.mathSummary}
            </p>
          </div>

          {/* Exact Weight Adjustments Table */}
          <div className="bg-[#151E18] border border-[#26342A] rounded-xl divide-y divide-[#223026]">
            {plan.steps.map((step, idx) => {
              const isRemoval = step.deltaKg < 0;
              return (
                <div
                  key={`${step.ingredientId}-${step.role}-${idx}`}
                  className="px-4 py-3 flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#EEF3EE]">{step.name}</div>
                    <div className="text-xs text-[#A4B5A8] mt-0.5">{step.rationale}</div>
                  </div>
                  <div
                    className={`font-mono font-bold tabular-nums whitespace-nowrap shrink-0 ${
                      isRemoval ? 'text-[#F4A194]' : 'text-[#68D391]'
                    }`}
                  >
                    {isRemoval ? '' : '+'}
                    {step.deltaKg.toFixed(2)} kg
                  </div>
                </div>
              );
            })}
          </div>

          {/* Safety & Anti-Nutritional Alerts */}
          {plan.safetyWarnings.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#2B2113] border border-[#5C4421] space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#F5C57A]">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Biological & Anti-Nutritional Safety Limits Enforced</span>
              </div>
              <ul className="space-y-1 text-xs text-[#F5C57A]/90 list-disc pl-5">
                {plan.safetyWarnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Before vs After Nutrient Comparison (in batch mode) */}
          {plan.nutrientImpact && (
            <div>
              <div className="text-xs font-semibold text-[#A4B5A8] mb-2">
                Batch Nutrient Impact (Before → After Swap)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {plan.nutrientImpact.map((n) => (
                  <div
                    key={n.key}
                    className="bg-[#151E18] border border-[#26342A] rounded-xl p-2.5 text-xs"
                  >
                    <div className="text-[#A4B5A8] truncate">{n.label}</div>
                    <div className="mt-1 font-mono font-bold text-[#EEF3EE] tabular-nums">
                      {n.before} → {n.after} {n.unit}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {isBatchMode && onApplySwap && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <p className="text-xs text-[#A4B5A8]">
                Applying updates your ingredient weights, nutrient check, WhatsApp share, and PDF sheet.
              </p>
              <button
                type="button"
                onClick={handleApplyClick}
                className="min-h-[44px] px-4 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                {appliedFlash ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Applied!</span>
                  </>
                ) : (
                  <span>Apply Swap to Batch</span>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {!plan && selectedSourceEntry && selectedTarget && (
        <div className="p-3 rounded-xl bg-[#2B2113] border border-[#5C4421] text-xs text-[#F5C57A] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>Enter a positive kg amount to calculate the substitution.</span>
        </div>
      )}
    </section>
  );
}
