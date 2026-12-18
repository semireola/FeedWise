import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  FileDown,
  Lock,
  Printer,
  RefreshCw,
  Share2,
} from 'lucide-react';
import {
  getAnimalTemplate,
  getResolvedSteps,
} from '../config/animalTemplates.ts';
import {
  type FormulationResponse,
  type Ingredient,
  type MarketPricesResponse,
  type Profile,
  type SavedFormula,
  type Supplement,
  type VetMedicine,
  type WizardSubmission,
} from '../types.ts';
import type { SubstitutionPlan } from '../lib/substitutions.ts';
import { authFetch } from '../lib/firebase.ts';
import { calculateMarketCost, formatNaira } from '../lib/marketCost.ts';
import { downloadFormulaPdf } from '../lib/pdfExport.ts';
import {
  buildSupplementsAndAdjustedFormula,
  filterApplicableSupplements,
  filterApplicableVetMedicines,
  formatSupplementDose,
  getAnimalCountFromWizardAnswers,
} from '../lib/supplements.ts';
import { AdminSupplementsModal } from './AdminSupplementsModal.tsx';
import { AnimalIcon } from './AnimalIcons.tsx';
import { HealthProgramCard } from './HealthProgramCard.tsx';
import { MarketCostCard } from './MarketCostCard.tsx';
import { SubstitutionCalculatorCard } from './SubstitutionCalculatorCard.tsx';
import { SupplementsCard } from './SupplementsCard.tsx';

interface FormulaResultsViewProps {
  submission: WizardSubmission;
  reopenedFormula?: SavedFormula | null;
  ingredients: Ingredient[];
  marketData: MarketPricesResponse | null;
  marketLoading: boolean;
  marketError: string | null;
  supplements: Supplement[];
  supplementsLoading: boolean;
  supplementsError: string | null;
  vetMedicines: VetMedicine[];
  vetMedicinesLoading: boolean;
  vetMedicinesError: string | null;
  onRetryLoadPrices?: () => void;
  onRetryLoadSupplements?: () => void;
  onReloadSupplementsCatalog?: () => Promise<void>;
  onOpenMarketPrices?: () => void;
  profile: Profile | null;
  onBackToEdit: () => void;
  onMakeAnother: () => void;
  onRequireAuthForSave: (pendingSave: () => Promise<void>) => void;
  onSaveFormula: (payload: {
    title: string;
    animal: string;
    purpose: string;
    stage: string;
    batchKg: number;
    cost: number;
    resultJson: Record<string, unknown>;
  }) => Promise<void>;
}

function formatTargetRange(min: number | null, max: number | null, unit: string): string {
  if (min == null && max == null) return 'Flexible';
  if (min != null && max != null) return `${min}–${max} ${unit}`;
  if (min != null) return `Min ${min} ${unit}`;
  return `Max ${max} ${unit}`;
}

export function FormulaResultsView({
  submission,
  reopenedFormula,
  ingredients,
  marketData,
  marketLoading,
  marketError,
  supplements,
  supplementsLoading,
  supplementsError,
  vetMedicines,
  vetMedicinesLoading,
  vetMedicinesError,
  onRetryLoadPrices,
  onRetryLoadSupplements,
  onReloadSupplementsCatalog,
  onOpenMarketPrices,
  profile,
  onBackToEdit,
  onMakeAnother,
  onRequireAuthForSave,
  onSaveFormula,
}: FormulaResultsViewProps) {
  const template = getAnimalTemplate(submission.animal);
  const initialReopened = useMemo<FormulationResponse | null>(() => {
    if (reopenedFormula && reopenedFormula.resultJson?.status === 'formulated') {
      const savedIngredients = reopenedFormula.resultJson.ingredients ?? [];
      const savedSupp = reopenedFormula.resultJson.supplementsProgram;
      // Restore base lines cleanly if supplement rows were baked into saved ingredients
      let cleanBaseLines = savedIngredients.filter((l) => l.ingredientId >= 0);
      if (
        savedSupp?.includeSupplements &&
        savedSupp.totalAddedFeedGrams > 0 &&
        savedSupp.energyOffsetIngredientName
      ) {
        const addedKg = savedSupp.totalAddedFeedGrams / 1000;
        cleanBaseLines = cleanBaseLines.map((l) => {
          if (l.name !== savedSupp.energyOffsetIngredientName) return l;
          const restoredKg = Math.round((l.weightKg + addedKg) * 1000) / 1000;
          const restoredPct =
            reopenedFormula.batchKg > 0
              ? Math.round((restoredKg / reopenedFormula.batchKg) * 10000) / 100
              : l.inclusionPct;
          return { ...l, weightKg: restoredKg, inclusionPct: restoredPct };
        });
      }
      return {
        feasible: true,
        animal: submission.animal,
        purpose: reopenedFormula.purpose,
        stage: reopenedFormula.stage,
        batchKg: reopenedFormula.batchKg,
        ingredientMode: reopenedFormula.resultJson.ingredientMode,
        recommendedPelletSize: reopenedFormula.resultJson.recommendedPelletSize,
        feedRoleLabel: reopenedFormula.resultJson.feedRoleLabel,
        estimatedDailyKg: reopenedFormula.resultJson.estimatedDailyKg,
        estimatedDaysLast: reopenedFormula.resultJson.estimatedDaysLast,
        estimatedPerAnimalLabel: reopenedFormula.resultJson.estimatedPerAnimalLabel,
        requirementNotes: reopenedFormula.resultJson.requirementNotes,
        requirementVerified: reopenedFormula.resultJson.requirementVerified,
        roughageRecommendation: reopenedFormula.resultJson.roughageRecommendation,
        acidosisWarning: reopenedFormula.resultJson.acidosisWarning,
        caPRatio: reopenedFormula.resultJson.caPRatio,
        ingredients: cleanBaseLines,
        nutrientAnalysis: reopenedFormula.resultJson.nutrientAnalysis ?? [],
        mixingNotes: reopenedFormula.resultJson.mixingNotes ?? [],
        feedingNotes: reopenedFormula.resultJson.feedingNotes ?? [],
      };
    }
    return null;
  }, [reopenedFormula, submission.animal]);

  const [result, setResult] = useState<FormulationResponse | null>(initialReopened);
  const [originalResult, setOriginalResult] = useState<FormulationResponse | null>(initialReopened);
  const [hasAppliedSwaps, setHasAppliedSwaps] = useState(false);
  const [loading, setLoading] = useState(!result);
  const [error, setError] = useState<string | null>(null);
  const [forceAutoMode, setForceAutoMode] = useState(false);
  const [customPricesByIngredientId, setCustomPricesByIngredientId] = useState<
    Record<number, number>
  >(() => {
    const initial: Record<number, number> = {};
    if (reopenedFormula?.resultJson?.customPricesByIngredientId) {
      for (const [k, v] of Object.entries(reopenedFormula.resultJson.customPricesByIngredientId)) {
        if (Number(v) > 0) initial[Number(k)] = Number(v);
      }
    }
    for (const sel of submission.selectedIngredients ?? []) {
      if (sel.pricePerKg && sel.pricePerKg > 0 && !(sel.id in initial)) {
        initial[sel.id] = sel.pricePerKg;
      }
    }
    return initial;
  });

  const [includeSupplements, setIncludeSupplements] = useState<boolean>(
    reopenedFormula?.resultJson?.supplementsProgram?.includeSupplements ?? true,
  );
  const [customSupplementDoses, setCustomSupplementDoses] = useState<
    Record<number, number>
  >(() => {
    const map: Record<number, number> = {};
    for (const l of reopenedFormula?.resultJson?.supplementsProgram?.lines ?? []) {
      if (l.doseMg != null) {
        map[l.supplementId] = l.doseMg;
      }
    }
    return map;
  });
  const [headDays, setHeadDays] = useState<number>(
    reopenedFormula?.resultJson?.supplementsProgram?.headDays ??
      (initialReopened?.estimatedDaysLast && initialReopened.estimatedDaysLast > 0
        ? Math.round(initialReopened.estimatedDaysLast)
        : 30),
  );
  const [healthProgramConfirmedByVet, setHealthProgramConfirmedByVet] = useState<boolean>(
    Boolean(reopenedFormula?.resultJson?.healthProgramConfirmedByVet),
  );
  const [adminModalState, setAdminModalState] = useState<{
    initialTab: 'supplement' | 'vet';
    supplement?: Supplement;
    vetMedicine?: VetMedicine;
  } | null>(null);

  const purposeLabel = useMemo(() => {
    if (!template) return submission.answers.purpose ?? '';
    const step = template.steps.find((s) => s.id === 'purpose');
    return (
      step?.options?.find((o) => o.value === submission.answers.purpose)?.label ??
      submission.answers.purpose ??
      ''
    );
  }, [template, submission.answers.purpose]);

  const stageLabel = useMemo(() => {
    if (!template) return submission.answers.stage ?? '';
    const resolved = getResolvedSteps(template, submission.answers);
    const step = resolved.find((s) => s.id === 'stage');
    const opts = step?.getOptions ? step.getOptions(submission.answers) : step?.options;
    return (
      opts?.find((o) => o.value === submission.answers.stage)?.label ??
      submission.answers.stage ??
      ''
    );
  }, [template, submission.answers]);

  const [title, setTitle] = useState(() => {
    if (reopenedFormula?.title) return reopenedFormula.title;
    const animalName = template?.name ?? submission.animal;
    const cleanStage = stageLabel.split('(')[0].trim();
    return `${animalName} · ${cleanStage} (${submission.batchKg} kg)`;
  });

  useEffect(() => {
    if (!reopenedFormula && stageLabel && template) {
      const cleanStage = stageLabel.split('(')[0].trim();
      setTitle(`${template.name} · ${cleanStage} (${submission.batchKg} kg)`);
    }
  }, [reopenedFormula, stageLabel, template, submission.batchKg]);

  const [saving, setSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(Boolean(reopenedFormula));
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const runFormulation = async (overrideAuto = false) => {
    setLoading(true);
    setError(null);
    try {
      const useCustom = overrideAuto ? false : submission.useCustomIngredients;
      const res = await authFetch('/api/formulate', {
        method: 'POST',
        body: JSON.stringify({
          animal: submission.animal,
          purpose: submission.answers.purpose ?? '',
          stage: submission.answers.stage ?? '',
          batchKg: submission.batchKg,
          answers: submission.answers,
          availableIngredients: useCustom
            ? submission.selectedIngredients.map((i) => ({
                id: i.id,
              }))
            : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not calculate formula.');
      }
      const typedResult = data as FormulationResponse;
      setResult(typedResult);
      setOriginalResult(typedResult);
      setHasAppliedSwaps(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not calculate formula.');
    } finally {
      setLoading(false);
    }
  };

  const handleApplySwap = (plan: SubstitutionPlan) => {
    if (!result || !plan.feasible || !plan.updatedLines) return;
    setResult({
      ...result,
      ingredients: plan.updatedLines,
      nutrientAnalysis: plan.updatedNutrientAnalysis ?? result.nutrientAnalysis,
      mixingNotes: [
        ...(result.mixingNotes ?? []),
        `Local Swap Applied: ${plan.mathSummary}`,
      ],
    });
    setHasAppliedSwaps(true);
    setSavedSuccess(false);
  };

  const handleResetOriginal = () => {
    if (!originalResult) return;
    setResult(originalResult);
    setHasAppliedSwaps(false);
    setSavedSuccess(Boolean(reopenedFormula));
  };

  useEffect(() => {
    if (result) return;
    runFormulation(forceAutoMode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const animalCount = useMemo(
    () => getAnimalCountFromWizardAnswers(submission.answers),
    [submission.answers],
  );

  const applicableSupplements = useMemo(() => {
    if (!result || !result.feasible) return [];
    return filterApplicableSupplements(supplements, {
      animal: submission.animal,
      purpose: submission.answers.purpose ?? result.purpose,
      stage: submission.answers.stage ?? result.stage,
      feedingSystem: submission.answers.feeding_system,
      formulaLines: result.ingredients ?? [],
    });
  }, [
    supplements,
    result,
    submission.animal,
    submission.answers.purpose,
    submission.answers.stage,
    submission.answers.feeding_system,
  ]);

  const { medicines: applicableVetMedicines, layingBirdBlocked } = useMemo(
    () =>
      filterApplicableVetMedicines(vetMedicines, {
        animal: submission.animal,
        purpose: submission.answers.purpose ?? result?.purpose ?? '',
        stage: submission.answers.stage ?? result?.stage ?? '',
      }),
    [vetMedicines, submission.animal, submission.answers.purpose, submission.answers.stage, result],
  );

  const supplementsComputed = useMemo(() => {
    if (!result || !result.feasible) return null;
    return buildSupplementsAndAdjustedFormula({
      applicableSupplements,
      baseLines: result.ingredients ?? [],
      batchKg: result.batchKg,
      includeSupplements,
      customDosesMg: customSupplementDoses,
      animalCount,
      headDays,
      marketData,
    });
  }, [
    result,
    applicableSupplements,
    includeSupplements,
    customSupplementDoses,
    animalCount,
    headDays,
    marketData,
  ]);

  const displayedResult = useMemo<FormulationResponse | null>(() => {
    if (!result) return null;
    if (!result.feasible || !supplementsComputed) return result;
    return {
      ...result,
      ingredients: supplementsComputed.adjustedIngredients,
    };
  }, [result, supplementsComputed]);

  const marketCost = useMemo(() => {
    if (!displayedResult || !displayedResult.feasible) return null;
    if (
      !marketData &&
      reopenedFormula?.resultJson?.marketCost &&
      !hasAppliedSwaps &&
      Object.keys(customPricesByIngredientId).length === 0 &&
      !supplementsComputed?.snapshot?.includeSupplements
    ) {
      return reopenedFormula.resultJson.marketCost;
    }
    return calculateMarketCost({
      result: displayedResult,
      ingredients,
      marketData,
      answers: submission.answers,
      customPricesByIngredientId,
      supplementsProgram: supplementsComputed?.snapshot ?? null,
    });
  }, [
    displayedResult,
    ingredients,
    marketData,
    submission.answers,
    customPricesByIngredientId,
    reopenedFormula,
    hasAppliedSwaps,
    supplementsComputed,
  ]);

  const handleChangeCustomPrice = (ingredientId: number, value: number | null) => {
    setCustomPricesByIngredientId((prev) => {
      const next = { ...prev };
      if (value == null || value <= 0) {
        delete next[ingredientId];
      } else {
        next[ingredientId] = value;
      }
      return next;
    });
    setSavedSuccess(false);
  };

  const performSave = async () => {
    if (!displayedResult || !displayedResult.feasible) return;
    setSaveError(null);
    setSaving(true);
    try {
      await onSaveFormula({
        title: title.trim() || `${template?.name ?? submission.animal} Formula`,
        animal: submission.animal,
        purpose: submission.answers.purpose ?? '',
        stage: submission.answers.stage ?? '',
        batchKg: submission.batchKg,
        cost: marketCost?.totalAvgCost ?? 0,
        resultJson: {
          status: 'formulated',
          ingredientMode: displayedResult.ingredientMode,
          answers: submission.answers,
          selectedIngredients:
            displayedResult.ingredientMode === 'custom'
              ? submission.selectedIngredients
              : undefined,
          estimatedDailyKg: displayedResult.estimatedDailyKg,
          estimatedDaysLast: displayedResult.estimatedDaysLast,
          estimatedPerAnimalLabel: displayedResult.estimatedPerAnimalLabel,
          recommendedPelletSize: displayedResult.recommendedPelletSize,
          feedRoleLabel: displayedResult.feedRoleLabel,
          requirementNotes: displayedResult.requirementNotes,
          requirementVerified: displayedResult.requirementVerified,
          roughageRecommendation: displayedResult.roughageRecommendation,
          acidosisWarning: displayedResult.acidosisWarning,
          caPRatio: displayedResult.caPRatio,
          customPricesByIngredientId:
            Object.keys(customPricesByIngredientId).length > 0
              ? customPricesByIngredientId
              : undefined,
          marketCost: marketCost ?? undefined,
          supplementsProgram: supplementsComputed?.snapshot ?? undefined,
          healthProgramConfirmedByVet,
          ingredients: displayedResult.ingredients ?? [],
          nutrientAnalysis: displayedResult.nutrientAnalysis ?? [],
          mixingNotes: displayedResult.mixingNotes ?? [],
          feedingNotes: displayedResult.feedingNotes ?? [],
        },
      });
      setSavedSuccess(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save formula.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (!profile) {
      onRequireAuthForSave(performSave);
      return;
    }
    performSave();
  };

  const shareText = useMemo(() => {
    if (!displayedResult || !displayedResult.feasible) return '';
    const extraMeta: string[] = [];
    if (displayedResult.feedRoleLabel) extraMeta.push(`Role: ${displayedResult.feedRoleLabel}`);
    if (displayedResult.caPRatio != null) {
      extraMeta.push(`Ca:P Ratio: ${displayedResult.caPRatio}:1`);
    }
    if (displayedResult.recommendedPelletSize) {
      extraMeta.push(`Recommended Pellet Size: ${displayedResult.recommendedPelletSize}`);
    }
    if (displayedResult.roughageRecommendation) {
      const rr = displayedResult.roughageRecommendation;
      extraMeta.push(
        `Daily Forage (${rr.forageExamples}): ${rr.dailyAmountPerAnimalLabel}${rr.dailyAmountHerdLabel ? ` | Herd: ${rr.dailyAmountHerdLabel}` : ''}`,
      );
    }
    if (displayedResult.acidosisWarning) {
      extraMeta.push(`Note: ${displayedResult.acidosisWarning}`);
    }
    const kgEstimateLine =
      displayedResult.estimatedDailyKg && displayedResult.estimatedDaysLast
        ? `Batch: ${displayedResult.batchKg} kg | Est. Daily Feed: ~${displayedResult.estimatedDailyKg} kg/day (~${displayedResult.estimatedDaysLast} days)`
        : `Batch: ${displayedResult.batchKg} kg`;
    const costLines: string[] = [];
    if (marketCost) {
      costLines.push(
        `Est. Market Cost: ${formatNaira(marketCost.totalAvgCost)} (${formatNaira(marketCost.costPerKgAvg)}/kg)`,
      );
      if (marketCost.costPerAnimalPerDayAvg != null) {
        costLines.push(
          `Est. Cost/Animal/Day: ${formatNaira(marketCost.costPerAnimalPerDayAvg, marketCost.costPerAnimalPerDayAvg < 50)}`,
        );
      }
      if (marketCost.commercialComparison && marketCost.commercialComparison.savingsPer25KgBag > 0) {
        costLines.push(
          `Savings vs Commercial Feed: ${formatNaira(marketCost.commercialComparison.savingsPer25KgBag)} saved per 25 kg bag`,
        );
      }
    }
    const lineCostMap = new Map((marketCost?.lines ?? []).map((l) => [l.ingredientId, l]));
    const supplementLines: string[] = [];
    if (supplementsComputed?.snapshot?.includeSupplements && supplementsComputed.snapshot.lines.length > 0) {
      supplementLines.push('');
      supplementLines.push('*Recommended Supplements:*');
      for (const s of supplementsComputed.snapshot.lines) {
        const badge = s.verified ? 'Verified' : 'Check label';
        const qty =
          s.alreadyInBaseMix
            ? 'In base mix'
            : s.doseMg == null
              ? 'Follow label'
              : s.doseBasis === 'per_head_per_day'
                ? `${Math.round(s.totalGramsForDays ?? 0)} g (${s.days ?? 30}d)`
                : `${s.gramsForBatch.toFixed(1)} g (${s.gramsPer25KgBag.toFixed(1)} g/25kg bag)`;
        supplementLines.push(
          `- ${s.name}: ${formatSupplementDose(s)} -> ${qty} [${badge}]`,
        );
      }
    }
    const lines = [
      `*${title}*`,
      `${template?.name ?? submission.animal} · ${purposeLabel} · ${stageLabel}`,
      ...extraMeta,
      kgEstimateLine,
      ...costLines,
      '',
      '*Ingredients (kg):*',
      ...(displayedResult.ingredients ?? []).map((ing) => {
        const lc = lineCostMap.get(ing.ingredientId);
        const priceSuffix = lc ? ` — ${formatNaira(lc.avgCost)}` : '';
        return `- ${ing.name}: ${ing.weightKg.toFixed(2)} kg (${ing.inclusionPct.toFixed(1)}%)${priceSuffix}`;
      }),
      ...supplementLines,
    ];
    return lines.join('\n');
  }, [
    displayedResult,
    title,
    template,
    submission.animal,
    purposeLabel,
    stageLabel,
    marketCost,
    supplementsComputed,
  ]);

  const whatsappHref = useMemo(
    () => `https://wa.me/?text=${encodeURIComponent(shareText)}`,
    [shareText],
  );

  const handleCopySummary = async () => {
    if (!shareText) return;
    try {
      await navigator.clipboard.writeText(shareText);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  const pigCount = Number(submission.answers.number_of_pigs);
  const pigAvgWeight = Number(submission.answers.avg_body_weight_kg);
  const birdCount = Number(submission.answers.number_of_birds);
  const birdAgeWeeks = Number(submission.answers.age_weeks);
  const cattleCount = Number(submission.answers.number_of_cattle);
  const cattleAvgWeight = Number(submission.answers.avg_body_weight_kg);
  const cattleMilkYield = Number(submission.answers.daily_milk_yield_litres);
  const goatCount = Number(submission.answers.number_of_goats);
  const goatAvgWeight = Number(submission.answers.avg_body_weight_kg);
  const goatMilkYield = Number(submission.answers.daily_milk_yield_litres);
  const goatBreedLabel =
    submission.answers.breed_type === 'west_african_dwarf'
      ? 'West African Dwarf'
      : submission.answers.breed_type === 'red_sokoto'
        ? 'Red Sokoto'
        : submission.answers.breed_type === 'sahel'
          ? 'Sahel'
          : submission.answers.breed_type === 'boer'
            ? 'Boer'
            : submission.answers.breed_type === 'crossbred'
              ? 'Crossbred'
              : submission.answers.breed_type === 'other'
                ? 'Other breed'
                : '';
  const goatSystemLabel =
    submission.answers.feeding_system === 'intensive'
      ? 'Intensive (confined)'
      : submission.answers.feeding_system === 'semi_intensive'
        ? 'Semi-intensive'
        : submission.answers.feeding_system === 'free_grazing'
          ? 'Free grazing'
          : '';
  const rabbitCount = Number(submission.answers.number_of_rabbits);
  const rabbitAvgWeight = Number(submission.answers.avg_body_weight_kg);
  const fishCount = Number(submission.answers.number_of_fish);
  const fishAvgWeightG = Number(submission.answers.avg_weight_g);
  const cultureSystemLabel =
    submission.answers.culture_system === 'earthen_pond'
      ? 'Earthen pond'
      : submission.answers.culture_system === 'concrete_tank'
        ? 'Concrete tank'
        : submission.answers.culture_system === 'tarpaulin_pond'
          ? 'Tarpaulin pond'
          : submission.answers.culture_system === 'ras'
            ? 'RAS'
            : '';

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 pb-28 space-y-6">
      <div className="no-print flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToEdit}
          className="min-h-[44px] px-3 -ml-2 rounded-xl text-sm font-semibold text-[#68D391] hover:bg-[#173322] inline-flex items-center gap-1.5 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{reopenedFormula ? 'Back to My Formulas' : 'Edit answers'}</span>
        </button>

        <button
          type="button"
          onClick={onMakeAnother}
          className="min-h-[44px] px-3.5 rounded-xl text-sm font-medium text-[#A4B5A8] hover:bg-[#1B261F] hover:text-[#EEF3EE] transition-colors"
        >
          Make another
        </button>
      </div>

      {loading ? (
        <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-8 text-center space-y-2">
          <div className="text-base font-semibold text-[#EEF3EE]">
            Calculating balanced feed formula...
          </div>
          <p className="text-sm text-[#A4B5A8]">
            Balancing nutrient requirements and ingredient weights in kg for {submission.batchKg} kg.
          </p>
        </div>
      ) : error ? (
        <div className="bg-[#2E1815] border border-[#663129] rounded-2xl p-6 space-y-4">
          <div className="text-base font-bold text-[#F4A194]">Could not run formulation</div>
          <p className="text-sm text-[#F4A194]">{error}</p>
          <button
            type="button"
            onClick={() => runFormulation(forceAutoMode)}
            className="min-h-[44px] px-4 rounded-xl bg-[#A83420] hover:bg-[#BE3E28] text-white text-sm font-semibold transition-colors"
          >
            Try again
          </button>
        </div>
      ) : result && !result.feasible ? (
        /* Infeasible Diagnostics Card */
        <div className="bg-[#151E18] border border-[#663129] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#2E1815] border border-[#663129] text-[#F4A194] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#EEF3EE]">
                Selected ingredients cannot meet this stage’s needs
              </h1>
              <p className="mt-1 text-sm text-[#A4B5A8] leading-relaxed">
                {result.reason}
              </p>
            </div>
          </div>

          {result.excludedUnsuitableNames && result.excludedUnsuitableNames.length > 0 && (
            <div className="p-3.5 rounded-xl bg-[#2B2113] border border-[#5C4421] text-sm text-[#F5C57A]">
              Excluded because unsuitable for {template?.name}:{' '}
              <span className="font-semibold">
                {result.excludedUnsuitableNames.join(', ')}
              </span>
              .
            </div>
          )}

          {result.deficits && result.deficits.length > 0 && (
            <div>
              <h2 className="text-sm font-bold text-[#EEF3EE] mb-2.5">
                Nutrients that could not be reached
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {result.deficits.map((d) => (
                  <div
                    key={d.nutrient}
                    className="p-3 rounded-xl bg-[#2E1815] border border-[#663129] text-sm"
                  >
                    <div className="font-semibold text-[#F4A194]">{d.nutrient}</div>
                    <div className="text-xs text-[#E5B8B0] mt-0.5 tabular-nums">
                      Best possible: {d.actual} {d.unit} · Need {d.target} {d.unit}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result.suggestions && result.suggestions.length > 0 && (
            <div>
              <h2 className="text-sm font-bold text-[#EEF3EE] mb-2">
                What to add so this mix works
              </h2>
              <ul className="space-y-1.5 text-sm text-[#A4B5A8] list-disc pl-5">
                {result.suggestions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={onBackToEdit}
              className="min-h-[48px] px-5 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-sm font-semibold text-[#EEF3EE] transition-colors"
            >
              Change Selected Ingredients
            </button>
            <button
              type="button"
              onClick={() => {
                setForceAutoMode(true);
                runFormulation(true);
              }}
              className="min-h-[48px] px-5 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Formulate Automatically Instead</span>
            </button>
          </div>
        </div>
      ) : result && result.feasible ? (
        /* Feasible Formulation Result */
        <>
          {/* Overview & kg Estimate Strip */}
          <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 print-break-inside-avoid print:bg-white print:border-gray-300 print:text-black">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#1F2C24] flex items-center justify-center shrink-0 print:bg-transparent">
                <AnimalIcon animal={submission.animal} className="w-12 h-12" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#A4B5A8] print:text-gray-600">
                  {template?.name} · {purposeLabel} ·{' '}
                  {result.ingredientMode === 'custom'
                    ? 'Your Available Ingredients'
                    : 'Automatic Balanced Mix'}
                </p>
                <h1 className="text-xl sm:text-2xl font-bold text-[#EEF3EE] mt-0.5 text-balance print:text-black">
                  {stageLabel}
                </h1>
                {submission.animal === 'pigs' &&
                  Number.isFinite(pigCount) &&
                  pigCount > 0 &&
                  Number.isFinite(pigAvgWeight) &&
                  pigAvgWeight > 0 && (
                    <p className="mt-1 text-sm text-[#A4B5A8] tabular-nums print:text-gray-700">
                      Herd: {pigCount} pigs · {pigAvgWeight} kg average weight
                    </p>
                  )}
                {(submission.animal === 'chicken' ||
                  submission.animal === 'turkey' ||
                  submission.animal === 'ducks') &&
                  Number.isFinite(birdCount) &&
                  birdCount > 0 && (
                    <p className="mt-1 text-sm text-[#A4B5A8] tabular-nums print:text-gray-700">
                      Flock: {birdCount} birds
                      {Number.isFinite(birdAgeWeeks) && birdAgeWeeks > 0
                        ? ` · ${birdAgeWeeks} weeks old`
                        : ''}
                    </p>
                  )}
                {submission.animal === 'cow' &&
                  Number.isFinite(cattleCount) &&
                  cattleCount > 0 && (
                    <p className="mt-1 text-sm text-[#A4B5A8] tabular-nums print:text-gray-700">
                      Herd: {cattleCount} cattle
                      {Number.isFinite(cattleAvgWeight) && cattleAvgWeight > 0
                        ? ` · ${cattleAvgWeight} kg avg`
                        : ''}
                      {submission.answers.stage === 'lactating_cow' &&
                      Number.isFinite(cattleMilkYield) &&
                      cattleMilkYield > 0
                        ? ` · ${cattleMilkYield} L milk/day`
                        : ''}
                    </p>
                  )}
                {submission.animal === 'goat' &&
                  Number.isFinite(goatCount) &&
                  goatCount > 0 && (
                    <p className="mt-1 text-sm text-[#A4B5A8] tabular-nums print:text-gray-700">
                      Herd: {goatCount} goats
                      {Number.isFinite(goatAvgWeight) && goatAvgWeight > 0
                        ? ` · ${goatAvgWeight} kg avg`
                        : ''}
                      {goatSystemLabel ? ` · ${goatSystemLabel}` : ''}
                      {goatBreedLabel ? ` · ${goatBreedLabel}` : ''}
                      {submission.answers.stage === 'lactating_doe' &&
                      Number.isFinite(goatMilkYield) &&
                      goatMilkYield > 0
                        ? ` · ${goatMilkYield} L milk/day`
                        : ''}
                    </p>
                  )}
                {submission.animal === 'rabbit' &&
                  Number.isFinite(rabbitCount) &&
                  rabbitCount > 0 && (
                    <p className="mt-1 text-sm text-[#A4B5A8] tabular-nums print:text-gray-700">
                      Colony: {rabbitCount} rabbits
                      {Number.isFinite(rabbitAvgWeight) && rabbitAvgWeight > 0
                        ? ` · ${rabbitAvgWeight} kg avg`
                        : ''}
                    </p>
                  )}
                {submission.animal === 'catfish' &&
                  Number.isFinite(fishCount) &&
                  fishCount > 0 && (
                    <p className="mt-1 text-sm text-[#A4B5A8] tabular-nums print:text-gray-700">
                      Stock: {fishCount.toLocaleString()} fish
                      {Number.isFinite(fishAvgWeightG) && fishAvgWeightG > 0
                        ? ` · ${fishAvgWeightG} g avg`
                        : ''}
                      {cultureSystemLabel ? ` · ${cultureSystemLabel}` : ''}
                    </p>
                  )}
              </div>
            </div>

            {result.feedRoleLabel && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#173322] border border-[#2C5A3E] text-xs sm:text-sm text-[#8CE0AC] print:bg-gray-100 print:border-gray-300 print:text-black">
                <span className="font-bold">Ruminant Feed Role: </span>
                <span>{result.feedRoleLabel}</span>
              </div>
            )}

            {result.roughageRecommendation && (
              <div className="mt-4 p-4 rounded-xl bg-[#101712] border border-[#2C5A3E] space-y-2.5 print:bg-gray-50 print:border-gray-300">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs sm:text-sm font-bold text-[#8CE0AC] print:text-black">
                    Daily Forage / Roughage &amp; Concentrate Plan
                  </div>
                  {result.caPRatio != null && (
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#173322] border border-[#2C5A3E] text-[#8CE0AC] tabular-nums print:bg-gray-200 print:text-black">
                      Ca:P {result.caPRatio}:1
                    </span>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-2 text-xs text-[#D3DFD6] print:text-black">
                  <div className="p-2.5 rounded-lg bg-[#151E18] border border-[#26342A] print:bg-white print:border-gray-200">
                    <div className="text-[11px] text-[#A4B5A8] print:text-gray-600">
                      Daily Concentrate Allowance
                    </div>
                    <div className="mt-0.5 font-semibold text-[#EEF3EE] tabular-nums print:text-black">
                      {result.estimatedDailyKg != null
                        ? `${result.estimatedDailyKg} kg/day for herd`
                        : 'Feed alongside forage'}
                      {result.estimatedPerAnimalLabel ? ` (${result.estimatedPerAnimalLabel})` : ''}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#151E18] border border-[#26342A] print:bg-white print:border-gray-200">
                    <div className="text-[11px] text-[#A4B5A8] print:text-gray-600">
                      Daily Forage / Roughage
                    </div>
                    <div className="mt-0.5 font-semibold text-[#EEF3EE] tabular-nums print:text-black">
                      {result.roughageRecommendation.dailyAmountPerAnimalLabel}
                      {result.roughageRecommendation.dailyAmountHerdLabel
                        ? ` (${result.roughageRecommendation.dailyAmountHerdLabel})`
                        : ''}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#C7D3CA] print:text-gray-700">
                  <span className="font-semibold text-[#EEF3EE] print:text-black">
                    Recommended roughage:{' '}
                  </span>
                  {result.roughageRecommendation.forageExamples}. {result.roughageRecommendation.notes}
                </p>
              </div>
            )}

            {result.acidosisWarning && (
              <div className="mt-3 p-3.5 rounded-xl bg-[#2B2113] border border-[#6E4D1F] text-xs sm:text-sm text-[#F5C57A] flex items-start gap-2.5 print:bg-amber-50 print:border-amber-300 print:text-black">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Acidosis &amp; Rumen Safety: </span>
                  <span>{result.acidosisWarning}</span>
                </div>
              </div>
            )}

            {result.recommendedPelletSize && (
              <div className="mt-4 p-3.5 rounded-xl bg-[#173322] border border-[#2C5A3E] flex items-center justify-between gap-3 print:bg-gray-100 print:border-gray-300">
                <div>
                  <div className="text-xs font-semibold text-[#8CE0AC] print:text-gray-700">
                    Recommended Pellet Size
                  </div>
                  <div className="text-sm sm:text-base font-bold text-[#EEF3EE] mt-0.5 print:text-black">
                    {result.recommendedPelletSize}
                  </div>
                </div>
                {cultureSystemLabel && (
                  <div className="text-right text-xs font-medium text-[#A4B5A8] print:text-gray-700">
                    {cultureSystemLabel}
                  </div>
                )}
              </div>
            )}

            {result.excludedUnsuitableNames && result.excludedUnsuitableNames.length > 0 && (
              <div className="mt-4 p-3 rounded-xl bg-[#2B2113] border border-[#5C4421] text-xs text-[#F5C57A] print:bg-gray-100 print:border-gray-300 print:text-black">
                Note: {result.excludedUnsuitableNames.join(', ')} excluded because not suitable for {template?.name}.
              </div>
            )}

            <div
              className={`mt-5 pt-5 border-t border-[#223026] print:border-gray-200 grid gap-3 ${
                result.estimatedDailyKg != null ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2'
              }`}
            >
                <div className="p-3.5 sm:p-4 rounded-xl bg-[#101712] border border-[#26342A] print:bg-gray-50 print:border-gray-200">
                  <div className="text-xs text-[#A4B5A8] print:text-gray-600">Batch Weight</div>
                  <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#68D391] tabular-nums print:text-black">
                    {result.batchKg} kg
                  </div>
                  <div className="text-[11px] text-[#7D8F82] mt-0.5 tabular-nums print:text-gray-600">
                    {(displayedResult?.ingredients ?? []).length} items total
                  </div>
                </div>
                {result.estimatedDailyKg != null && (
                  <div className="p-3.5 sm:p-4 rounded-xl bg-[#101712] border border-[#26342A] print:bg-gray-50 print:border-gray-200">
                    <div className="text-xs text-[#A4B5A8] print:text-gray-600">
                      {submission.animal === 'goat'
                        ? 'Est. Daily Concentrate'
                        : 'Est. Daily Feed'}
                    </div>
                    <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#EEF3EE] tabular-nums print:text-black">
                      ~{result.estimatedDailyKg} kg/day
                    </div>
                    {result.estimatedPerAnimalLabel && (
                      <div className="text-[11px] text-[#7D8F82] mt-0.5 tabular-nums print:text-gray-600">
                        {result.estimatedPerAnimalLabel}
                      </div>
                    )}
                  </div>
                )}
                {result.estimatedDaysLast != null ? (
                  <div className="p-3.5 sm:p-4 rounded-xl bg-[#101712] border border-[#26342A] print:bg-gray-50 print:border-gray-200">
                    <div className="text-xs text-[#A4B5A8] print:text-gray-600">Batch Duration</div>
                    <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#EEF3EE] tabular-nums print:text-black">
                      ~{result.estimatedDaysLast} days
                    </div>
                    <div className="text-[11px] text-[#7D8F82] mt-0.5 print:text-gray-600">
                      At entered animal count
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 sm:p-4 rounded-xl bg-[#101712] border border-[#26342A] print:bg-gray-50 print:border-gray-200">
                    <div className="text-xs text-[#A4B5A8] print:text-gray-600">Mix Basis</div>
                    <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#EEF3EE] tabular-nums print:text-black">
                      100.0%
                    </div>
                    <div className="text-[11px] text-[#7D8F82] mt-0.5 print:text-gray-600">
                      Balanced dry mix
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Ingredient Inclusion Table */}
            <section className="bg-[#151E18] border border-[#26342A] rounded-2xl overflow-hidden print-break-inside-avoid print:bg-white print:border-gray-300 print:text-black">
              <div className="px-5 py-4 border-b border-[#223026] print:border-gray-200 flex items-baseline justify-between gap-4">
                <h2 className="text-lg font-bold text-[#EEF3EE] print:text-black">
                  Ingredient Mix (kg)
                </h2>
                <span className="text-xs text-[#A4B5A8] tabular-nums print:text-gray-600">
                  {(displayedResult?.ingredients ?? []).length} items · {result.batchKg} kg total
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#101712] border-b border-[#223026] text-xs font-semibold text-[#A4B5A8] print:bg-gray-100 print:border-gray-200 print:text-gray-700">
                      <th className="py-3 px-4 sm:px-5">Ingredient</th>
                      <th className="py-3 px-3 text-right">% Mix</th>
                      <th className="py-3 px-4 sm:px-5 text-right">Weight (kg)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#223026] print:divide-gray-200 text-sm">
                    {(displayedResult?.ingredients ?? []).map((row) => (
                      <tr key={row.ingredientId}>
                        <td className="py-3 px-4 sm:px-5">
                          <div className="font-semibold text-[#EEF3EE] print:text-black">
                            {row.name}
                          </div>
                          <div className="text-xs text-[#7D8F82] print:text-gray-600">
                            {row.category}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-medium text-[#D6E2D8] tabular-nums print:text-black">
                          {row.inclusionPct.toFixed(2)}%
                        </td>
                        <td className="py-3 px-4 sm:px-5 text-right font-mono font-bold text-[#68D391] tabular-nums print:text-black">
                          {row.weightKg.toFixed(row.ingredientId < 0 ? 3 : 2)} kg
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#173322] border-t border-[#2C5A3E] text-sm font-bold text-[#EEF3EE] print:bg-gray-100 print:border-gray-300 print:text-black">
                      <td className="py-3 px-4 sm:px-5">Total Batch</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">100.00%</td>
                      <td className="py-3 px-4 sm:px-5 text-right font-mono tabular-nums">
                        {result.batchKg.toFixed(2)} kg
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* Recommended Supplements */}
            <SupplementsCard
              snapshot={supplementsComputed?.snapshot ?? null}
              allSupplements={supplements}
              loading={supplementsLoading}
              error={supplementsError}
              batchKg={result.batchKg}
              animalCount={animalCount}
              profile={profile}
              onToggleInclude={(next) => {
                setIncludeSupplements(next);
                setSavedSuccess(false);
              }}
              onChangeDoseMg={(suppId, doseMg) => {
                setCustomSupplementDoses((prev) => ({
                  ...prev,
                  [suppId]: doseMg,
                }));
                setSavedSuccess(false);
              }}
              onChangeHeadDays={(days) => {
                setHeadDays(days);
                setSavedSuccess(false);
              }}
              onRetryLoad={onRetryLoadSupplements}
              onOpenAdminEditor={(supp) =>
                setAdminModalState({
                  initialTab: 'supplement',
                  supplement: supp,
                })
              }
            />

            {/* Health Program (vet-guided, collapsed by default) */}
            <HealthProgramCard
              animal={submission.animal}
              purpose={submission.answers.purpose ?? result.purpose}
              stage={submission.answers.stage ?? result.stage}
              answers={submission.answers}
              medicines={applicableVetMedicines}
              layingBirdBlocked={layingBirdBlocked}
              loading={vetMedicinesLoading}
              error={vetMedicinesError}
              animalCount={animalCount}
              confirmedByVet={healthProgramConfirmedByVet}
              profile={profile}
              onToggleConfirmedByVet={(next) => {
                setHealthProgramConfirmedByVet(next);
                setSavedSuccess(false);
              }}
              onEditVetMedicine={(med) =>
                setAdminModalState({
                  initialTab: 'vet',
                  vetMedicine: med,
                })
              }
            />

            {/* Market Price & Cost of Production */}
            <MarketCostCard
              costSummary={marketCost}
              loading={marketLoading}
              error={marketError}
              customPricesByIngredientId={customPricesByIngredientId}
              onChangeCustomPrice={handleChangeCustomPrice}
              onRetryLoadPrices={onRetryLoadPrices}
              onOpenMarketPrices={onOpenMarketPrices}
            />

            {/* Local Ingredient Swaps (Nigerian / Sub-Saharan African Feedstuffs) */}
            {ingredients.length > 0 && result.ingredients && (
              <div className="no-print">
                <SubstitutionCalculatorCard
                  ingredients={ingredients}
                  animal={submission.animal}
                  stage={submission.answers.stage ?? result.stage}
                  batchKg={result.batchKg}
                  currentLines={result.ingredients}
                  currentNutrientAnalysis={result.nutrientAnalysis}
                  hasAppliedSwaps={hasAppliedSwaps}
                  onApplySwap={handleApplySwap}
                  onResetOriginal={handleResetOriginal}
                />
              </div>
            )}

          {/* Nutrient Analysis vs Requirement */}
          <section className="bg-[#151E18] border border-[#26342A] rounded-2xl overflow-hidden print-break-inside-avoid print:bg-white print:border-gray-300 print:text-black">
            <div className="px-5 py-4 border-b border-[#223026] print:border-gray-200 flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-[#EEF3EE] print:text-black">
                  Nutrient Analysis vs Requirement
                </h2>
                {result.requirementVerified === false && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#2B2113] border border-[#6E4D1F] text-[#F5C57A] print:bg-amber-100 print:text-black">
                    Adapted NRC target — monitor body condition
                  </span>
                )}
              </div>
              <span className="text-xs text-[#A4B5A8] print:text-gray-600">Per kg feed</span>
            </div>

            <div className="divide-y divide-[#223026] print:divide-gray-200">
              {(result.nutrientAnalysis ?? []).map((item) => {
                const isMet = item.status === 'met';
                return (
                  <div
                    key={item.key}
                    className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#EEF3EE] print:text-black">
                        {item.label}
                      </div>
                      <div className="text-xs text-[#A4B5A8] tabular-nums print:text-gray-600">
                        Target: {formatTargetRange(item.min, item.max, item.unit)}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono font-bold text-[#EEF3EE] tabular-nums print:text-black">
                        {item.actual} {item.unit}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold min-w-[54px] justify-end ${
                          isMet
                            ? 'text-[#68D391] print:text-emerald-800'
                            : 'text-[#F4A194] print:text-red-700'
                        }`}
                      >
                        {isMet ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>Met</span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{item.status === 'low' ? 'Low' : 'High'}</span>
                          </>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Mixing & Feeding Notes */}
          <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 space-y-4 print-break-inside-avoid print:bg-white print:border-gray-300 print:text-black">
            <h2 className="text-lg font-bold text-[#EEF3EE] print:text-black">
              Mixing & Feeding Notes
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <h3 className="text-sm font-bold text-[#EEF3EE] mb-2 print:text-black">
                  Mixing Guide
                </h3>
                <ul className="space-y-1.5 text-sm text-[#A4B5A8] list-disc pl-4 print:text-gray-700">
                  {(result.mixingNotes ?? []).map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#EEF3EE] mb-2 print:text-black">
                  Feeding Guide
                </h3>
                <ul className="space-y-1.5 text-sm text-[#A4B5A8] list-disc pl-4 print:text-gray-700">
                  {(result.feedingNotes ?? []).map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                  {result.requirementNotes && <li>{result.requirementNotes}</li>}
                </ul>
              </div>
            </div>
          </section>

          {/* Save & Action Controls */}
          <section className="no-print bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <label
                htmlFor="result-formula-title"
                className="block text-sm font-semibold text-[#D6E2D8] mb-2"
              >
                Formula Name
              </label>
              <input
                id="result-formula-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setSavedSuccess(false);
                }}
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#314336] bg-[#101712] text-base text-[#EEF3EE] placeholder:text-[#687A6D] focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
              />
            </div>

            {saveError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-[#2E1815] border border-[#663129] text-sm text-[#F4A194]"
              >
                {saveError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {savedSuccess ? (
                <div className="min-h-[48px] px-4 rounded-xl bg-[#173322] border border-[#2C5A3E] flex items-center justify-center gap-2 text-sm font-semibold text-[#8CE0AC]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Saved to My Formulas</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleSaveClick}
                  disabled={saving}
                  className="min-h-[48px] px-5 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  {profile ? (
                    <BookmarkCheck className="w-4 h-4" />
                  ) : (
                    <Lock className="w-4 h-4" />
                  )}
                  <span>
                    {saving ? 'Saving...' : profile ? 'Save Formula' : 'Save (Sign In)'}
                  </span>
                </button>
              )}

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-5 rounded-xl border border-[#2C5A3E] bg-[#173322] hover:bg-[#1E442D] text-[#8CE0AC] font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                <span>Share via WhatsApp</span>
              </a>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  displayedResult &&
                  downloadFormulaPdf({
                    title,
                    animalName: template?.name ?? submission.animal,
                    purposeLabel,
                    stageLabel,
                    result: displayedResult,
                    marketCost,
                    supplementsProgram: supplementsComputed?.snapshot ?? null,
                    vetMedicines: applicableVetMedicines,
                    healthProgramConfirmedByVet,
                  })
                }
                className="min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-[#EEF3EE] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <FileDown className="w-4 h-4" />
                <span>Download PDF</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-[#EEF3EE] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>Print</span>
              </button>

              <button
                type="button"
                onClick={handleCopySummary}
                className="min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-[#EEF3EE] text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
              >
                {copiedSummary ? (
                  <Check className="w-4 h-4 text-[#68D391]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedSummary ? 'Copied' : 'Copy Text'}</span>
              </button>

              <button
                type="button"
                onClick={onMakeAnother}
                className="min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] hover:bg-[#1B261F] text-[#EEF3EE] text-xs sm:text-sm font-semibold flex items-center justify-center whitespace-nowrap transition-colors"
              >
                Make Another
              </button>
            </div>
          </section>
        </>
      ) : null}

      {adminModalState && onReloadSupplementsCatalog && (
        <AdminSupplementsModal
          initialTab={adminModalState.initialTab}
          editingSupplement={adminModalState.supplement ?? null}
          editingVetMedicine={adminModalState.vetMedicine ?? null}
          defaultAnimal={submission.animal}
          onClose={() => setAdminModalState(null)}
          onSaved={onReloadSupplementsCatalog}
        />
      )}
    </div>
  );
}
