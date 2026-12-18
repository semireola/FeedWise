import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Minus,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  getResolvedSteps,
  type AnimalTemplateConfig,
} from '../config/animalTemplates.ts';
import {
  type Ingredient,
  type SelectedIngredientChoice,
  type WizardSubmission,
} from '../types.ts';
import { AnimalIcon } from './AnimalIcons.tsx';

interface TemplateWizardProps {
  template: AnimalTemplateConfig;
  ingredients: Ingredient[];
  ingredientsLoading: boolean;
  onCancel: () => void;
  onComplete: (submission: WizardSubmission) => void;
}

const PRESET_BATCHES = [25, 50, 100];

export function TemplateWizard({
  template,
  ingredients,
  ingredientsLoading,
  onCancel,
  onComplete,
}: TemplateWizardProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [batchPreset, setBatchPreset] = useState<number | 'custom'>(50);
  const [customBatchText, setCustomBatchText] = useState('150');

  const [useCustomIngredients, setUseCustomIngredients] = useState(false);
  const [selectedMap, setSelectedMap] = useState<Record<number, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [showAllAnimalsIngredients, setShowAllAnimalsIngredients] = useState(false);

  const steps = useMemo(
    () => getResolvedSteps(template, answers),
    [template, answers],
  );
  const currentStep = steps[Math.min(stepIndex, steps.length - 1)];
  const totalSteps = steps.length;
  const progressPct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  const currentOptions = useMemo(() => {
    if (!currentStep || currentStep.type !== 'choice') return [];
    if (currentStep.getOptions) return currentStep.getOptions(answers);
    return currentStep.options ?? [];
  }, [currentStep, answers]);

  const resolvedBatchKg = useMemo(() => {
    if (batchPreset !== 'custom') return batchPreset;
    const parsed = Number(customBatchText);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }, [batchPreset, customBatchText]);

  const filteredIngredients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ingredients.filter((ing) => {
      const matchesAnimal =
        showAllAnimalsIngredients || ing.suitableFor.includes(template.id);
      if (!matchesAnimal) return false;
      if (!q) return true;
      return (
        ing.name.toLowerCase().includes(q) ||
        ing.category.toLowerCase().includes(q)
      );
    });
  }, [ingredients, searchQuery, showAllAnimalsIngredients, template.id]);

  const selectedCount = Object.keys(selectedMap).length;

  const canGoNext = useMemo(() => {
    if (!currentStep) return false;
    if (currentStep.type === 'choice') {
      if (currentStep.optional) return true;
      const chosen = answers[currentStep.id];
      return Boolean(chosen && currentOptions.some((o) => o.value === chosen));
    }
    if (currentStep.type === 'number_input') {
      const raw = answers[currentStep.id] ?? currentStep.defaultValue ?? '';
      const num = Number(raw);
      const min = currentStep.min ?? 1;
      const max = currentStep.max ?? 100000;
      return Number.isFinite(num) && num >= min && num <= max;
    }
    if (currentStep.type === 'batch_size') {
      return resolvedBatchKg >= 1 && resolvedBatchKg <= 50000;
    }
    if (currentStep.type === 'ingredients_mode') {
      return !useCustomIngredients || selectedCount > 0;
    }
    return true;
  }, [
    currentStep,
    answers,
    currentOptions,
    resolvedBatchKg,
    useCustomIngredients,
    selectedCount,
  ]);

  const handleSelectChoice = (stepId: string, value: string) => {
    setAnswers((prev) => {
      const next: Record<string, string> = { ...prev, [stepId]: value };
      if (stepId === 'purpose') {
        delete next.stage;
      }
      if (stepId === 'stage' && template.id === 'pigs') {
        // Suggest realistic default average body weight when stage changes
        const weightSuggestions: Record<string, string> = {
          piglet: '5',
          weaner: '14',
          grower: '35',
          gilt_boar_developer: '60',
          finisher: '75',
          pregnant_sow: '160',
          lactating_sow: '175',
          boar: '180',
        };
        if (weightSuggestions[value] && !prev.avg_body_weight_kg) {
          next.avg_body_weight_kg = weightSuggestions[value];
        }
      }
      if (stepId === 'stage' && template.id === 'goat') {
        const goatWeights: Record<string, string> = {
          kid: '6',
          weaner: '12',
          grower: '20',
          finisher: '32',
          growing_doe: '22',
          pregnant_doe: '35',
          lactating_doe: '38',
          breeding_buck: '45',
        };
        if (goatWeights[value] && !prev.avg_body_weight_kg) {
          next.avg_body_weight_kg = goatWeights[value];
        }
      }
      return next;
    });
  };

  const toggleIngredient = (ing: Ingredient) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      if (ing.id in next) {
        delete next[ing.id];
      } else {
        next[ing.id] = true;
      }
      return next;
    });
  };

  const handleBack = () => {
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1);
    } else {
      onCancel();
    }
  };

  const handleNext = () => {
    if (!canGoNext) return;
    // Ensure defaultValue for number_input is recorded if untouched
    if (currentStep.type === 'number_input' && !answers[currentStep.id] && currentStep.defaultValue) {
      setAnswers((prev) => ({
        ...prev,
        [currentStep.id]: currentStep.defaultValue!,
      }));
    }

    if (stepIndex < totalSteps - 1) {
      setStepIndex((i) => i + 1);
      return;
    }

    const finalAnswers = { ...answers };
    for (const s of steps) {
      if (s.type === 'number_input' && !finalAnswers[s.id] && s.defaultValue) {
        finalAnswers[s.id] = s.defaultValue;
      }
    }

    const selectedIngredients: SelectedIngredientChoice[] = useCustomIngredients
      ? Object.keys(selectedMap)
          .map((idStr) => {
            const id = Number(idStr);
            const ing = ingredients.find((item) => item.id === id);
            if (!ing) return null;
            return {
              id: ing.id,
              name: ing.name,
            };
          })
          .filter((item): item is SelectedIngredientChoice => item !== null)
      : [];

    onComplete({
      animal: template.id,
      answers: finalAnswers,
      batchKg: resolvedBatchKg,
      useCustomIngredients,
      selectedIngredients,
    });
  };

  if (!currentStep) return null;

  const numberVal =
    currentStep.type === 'number_input'
      ? answers[currentStep.id] ?? currentStep.defaultValue ?? ''
      : '';

  return (
    <div className="min-h-[calc(100vh-56px)] flex flex-col bg-[#0D130F]">
      {/* Compact Wizard Progress Header */}
      <div className="bg-[#151E18] border-b border-[#26342A] px-4 py-3 sm:px-6">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <AnimalIcon animal={template.id} className="w-8 h-8 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#EEF3EE] truncate">
                  {template.name} Feed Formula
                </p>
                <p className="text-xs text-[#A4B5A8] tabular-nums">
                  Step {stepIndex + 1} of {totalSteps}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A4B5A8] hover:bg-[#223026] hover:text-[#EEF3EE] transition-colors"
              aria-label="Exit feed planner"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div
            className="mt-3 h-1.5 w-full bg-[#223026] rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full bg-[#3BA968] rounded-full transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Step Content Area */}
      <div className="flex-1 px-4 py-6 sm:px-6 pb-28">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EEF3EE] tracking-tight text-balance">
            {currentStep.question}
          </h1>
          {currentStep.helperText && (
            <p className="mt-2 text-base text-[#A4B5A8] leading-relaxed">
              {currentStep.helperText}
            </p>
          )}

          {/* Choice Step */}
          {currentStep.type === 'choice' && (
            <div className="mt-6 space-y-3" role="radiogroup" aria-label={currentStep.question}>
              {currentOptions.map((option) => {
                const isSelected = answers[currentStep.id] === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectChoice(currentStep.id, option.value)}
                    className={`w-full text-left p-4 sm:p-5 rounded-2xl border transition-all flex items-start justify-between gap-4 min-h-[64px] active:scale-[0.99] ${
                      isSelected
                        ? 'bg-[#173322] border-[#3BA968] shadow-sm'
                        : 'bg-[#151E18] border-[#26342A] hover:border-[#3D5443] hover:bg-[#19241D]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-base font-semibold text-[#EEF3EE]">
                        {option.label}
                      </div>
                      {option.description && (
                        <p className="mt-1 text-sm text-[#A4B5A8] leading-snug">
                          {option.description}
                        </p>
                      )}
                    </div>
                    <span
                      className={`mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#2E8B57] border-[#3BA968] text-white'
                          : 'border-[#3D5443] bg-[#101712]'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}

              {currentStep.optional && (
                <div className="pt-1 flex items-center justify-between gap-3">
                  {answers[currentStep.id] ? (
                    <button
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => {
                          const next = { ...prev };
                          delete next[currentStep.id];
                          return next;
                        })
                      }
                      className="min-h-[44px] px-3 text-xs font-semibold text-[#A4B5A8] hover:text-[#EEF3EE] underline underline-offset-4"
                    >
                      Clear selection (skip this step)
                    </button>
                  ) : (
                    <span className="text-xs text-[#96A89A]">
                      Optional step — tap Continue to skip.
                    </span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Numeric Input Step */}
          {currentStep.type === 'number_input' && (
            <div className="mt-6 space-y-4">
              {currentStep.presets && currentStep.presets.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {currentStep.presets.map((preset) => {
                    const active = Number(numberVal) === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [currentStep.id]: String(preset),
                          }))
                        }
                        className={`min-h-[44px] px-4 rounded-xl border font-mono text-sm font-semibold tabular-nums transition-colors ${
                          active
                            ? 'bg-[#173322] border-[#3BA968] text-[#8CE0AC]'
                            : 'bg-[#151E18] border-[#26342A] text-[#EEF3EE] hover:border-[#3D5443]'
                        }`}
                      >
                        {preset} {currentStep.unit}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-4 sm:p-5">
                <label
                  htmlFor={`num-${currentStep.id}`}
                  className="block text-sm font-semibold text-[#EEF3EE] mb-3"
                >
                  Enter exact value ({currentStep.unit})
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const step = currentStep.step ?? 1;
                      const min = currentStep.min ?? 1;
                      const next = Math.max(min, (Number(numberVal) || min) - step);
                      setAnswers((prev) => ({
                        ...prev,
                        [currentStep.id]: String(next),
                      }));
                    }}
                    className="min-h-[48px] min-w-[48px] rounded-xl border border-[#314336] bg-[#1B261F] flex items-center justify-center text-[#EEF3EE] hover:bg-[#223026]"
                    aria-label="Decrease"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  <div className="relative flex-1">
                    <input
                      id={`num-${currentStep.id}`}
                      type="number"
                      inputMode="decimal"
                      min={currentStep.min ?? 1}
                      max={currentStep.max ?? 100000}
                      step={currentStep.step ?? 1}
                      value={numberVal}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [currentStep.id]: e.target.value,
                        }))
                      }
                      className="w-full min-h-[48px] px-4 pr-16 rounded-xl border border-[#314336] bg-[#101712] font-mono text-xl font-semibold text-[#EEF3EE] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
                    />
                    {currentStep.unit && (
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-[#A4B5A8]">
                        {currentStep.unit}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const step = currentStep.step ?? 1;
                      const max = currentStep.max ?? 100000;
                      const next = Math.min(max, (Number(numberVal) || 0) + step);
                      setAnswers((prev) => ({
                        ...prev,
                        [currentStep.id]: String(next),
                      }));
                    }}
                    className="min-h-[48px] min-w-[48px] rounded-xl border border-[#314336] bg-[#1B261F] flex items-center justify-center text-[#EEF3EE] hover:bg-[#223026]"
                    aria-label="Increase"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Shared Step: Batch Size */}
          {currentStep.type === 'batch_size' && (
            <div className="mt-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {PRESET_BATCHES.map((kg) => {
                  const active = batchPreset === kg;
                  return (
                    <button
                      key={kg}
                      type="button"
                      onClick={() => setBatchPreset(kg)}
                      className={`min-h-[84px] p-4 rounded-2xl border text-left transition-all active:scale-[0.98] ${
                        active
                          ? 'bg-[#173322] border-[#3BA968] shadow-sm'
                          : 'bg-[#151E18] border-[#26342A] hover:border-[#3D5443]'
                      }`}
                    >
                      <div className="font-mono text-2xl font-bold text-[#EEF3EE] tabular-nums">
                        {kg} kg
                      </div>
                      <div className="text-sm text-[#A4B5A8] mt-1">
                        {kg === 25
                          ? '1 standard small bag'
                          : kg === 50
                            ? '2 bags · common mix'
                            : '4 bags · bulk batch'}
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setBatchPreset('custom')}
                  className={`min-h-[84px] p-4 rounded-2xl border text-left transition-all active:scale-[0.98] ${
                    batchPreset === 'custom'
                      ? 'bg-[#173322] border-[#3BA968] shadow-sm'
                      : 'bg-[#151E18] border-[#26342A] hover:border-[#3D5443]'
                  }`}
                >
                  <div className="text-xl font-bold text-[#EEF3EE]">Custom</div>
                  <div className="text-sm text-[#A4B5A8] mt-1">
                    Enter any weight (kg)
                  </div>
                </button>
              </div>

              {batchPreset === 'custom' && (
                <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-4 sm:p-5">
                  <label
                    htmlFor="custom-batch-kg"
                    className="block text-sm font-semibold text-[#EEF3EE] mb-3"
                  >
                    Custom batch weight (kg)
                  </label>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.max(5, (Number(customBatchText) || 0) - 10);
                        setCustomBatchText(String(next));
                      }}
                      className="min-h-[48px] min-w-[48px] rounded-xl border border-[#314336] bg-[#1B261F] flex items-center justify-center text-[#EEF3EE] hover:bg-[#223026]"
                      aria-label="Decrease by 10 kg"
                    >
                      <Minus className="w-5 h-5" />
                    </button>
                    <div className="relative flex-1">
                      <input
                        id="custom-batch-kg"
                        type="number"
                        inputMode="decimal"
                        min={1}
                        max={50000}
                        step="1"
                        value={customBatchText}
                        onChange={(e) => setCustomBatchText(e.target.value)}
                        className="w-full min-h-[48px] px-4 pr-12 rounded-xl border border-[#314336] bg-[#101712] font-mono text-xl font-semibold text-[#EEF3EE] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-[#A4B5A8]">
                        kg
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = Math.min(50000, (Number(customBatchText) || 0) + 10);
                        setCustomBatchText(String(next));
                      }}
                      className="min-h-[48px] min-w-[48px] rounded-xl border border-[#314336] bg-[#1B261F] flex items-center justify-center text-[#EEF3EE] hover:bg-[#223026]"
                      aria-label="Increase by 10 kg"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                  {resolvedBatchKg <= 0 && (
                    <p className="mt-2 text-sm text-[#F4A194]">
                      Please enter at least 1 kg.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Shared Step: Optional Available Ingredients Toggle */}
          {currentStep.type === 'ingredients_mode' && (
            <div className="mt-6 space-y-4">
              <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-4 sm:p-5">
                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-base font-semibold text-[#EEF3EE]">
                      Use only the feed ingredients I have available
                    </div>
                    <p className="text-sm text-[#A4B5A8] mt-1">
                      {useCustomIngredients
                        ? 'Select only the feed ingredients you currently have in stock.'
                        : 'Off by default — FeedWise picks a balanced nutrient mix automatically.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={useCustomIngredients}
                    onClick={() => setUseCustomIngredients((v) => !v)}
                    className={`relative inline-flex h-8 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3BA968] focus-visible:ring-offset-2 focus-visible:ring-offset-[#151E18] ${
                      useCustomIngredients ? 'bg-[#2E8B57]' : 'bg-[#314336]'
                    }`}
                    aria-label="Use only the feed ingredients I have available"
                  >
                    <span
                      className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow-sm transition-transform ${
                        useCustomIngredients ? 'translate-x-6' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {useCustomIngredients && (
                <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-[#7D8F82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search maize, guinea corn, kulikuli, dusa, bsf..."
                        className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-[#314336] bg-[#101712] text-sm text-[#EEF3EE] placeholder:text-[#687A6D] focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
                      />
                    </div>
                    <div className="flex items-center gap-1 p-1 bg-[#101712] border border-[#26342A] rounded-xl self-start">
                      <button
                        type="button"
                        onClick={() => setShowAllAnimalsIngredients(false)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                          !showAllAnimalsIngredients
                            ? 'bg-[#223026] text-[#EEF3EE]'
                            : 'text-[#8FA394]'
                        }`}
                      >
                        For {template.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAllAnimalsIngredients(true)}
                        className={`min-h-[36px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                          showAllAnimalsIngredients
                            ? 'bg-[#223026] text-[#EEF3EE]'
                            : 'text-[#8FA394]'
                        }`}
                      >
                        All Ingredients
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#A4B5A8]">
                    <span className="tabular-nums">
                      {selectedCount} ingredient{selectedCount === 1 ? '' : 's'} selected
                    </span>
                    {selectedCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedMap({})}
                        className="text-[#F4A194] font-medium hover:underline min-h-[32px] px-1"
                      >
                        Clear all
                      </button>
                    )}
                  </div>

                  {ingredientsLoading ? (
                    <div className="py-8 text-center text-sm text-[#A4B5A8]">
                      Loading feed ingredients...
                    </div>
                  ) : filteredIngredients.length === 0 ? (
                    <div className="py-8 text-center text-sm text-[#A4B5A8]">
                      No ingredients match "{searchQuery}".
                    </div>
                  ) : (
                    <div className="divide-y divide-[#223026] border-t border-[#223026]">
                      {filteredIngredients.map((ing) => {
                        const isSelected = ing.id in selectedMap;
                        return (
                          <div key={ing.id} className="py-3 space-y-2.5">
                            <button
                              type="button"
                              onClick={() => toggleIngredient(ing)}
                              className="w-full min-h-[48px] flex items-center justify-between gap-3 text-left"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                                    isSelected
                                      ? 'bg-[#2E8B57] border-[#3BA968] text-white'
                                      : 'border-[#3D5443] bg-[#101712]'
                                  }`}
                                >
                                  {isSelected && <Check className="w-4 h-4 stroke-[2.8]" />}
                                </span>
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-[#EEF3EE] truncate">
                                    {ing.name}
                                  </div>
                                  <div className="text-xs text-[#A4B5A8] tabular-nums">
                                    {ing.category} · {ing.crudeProtein}% CP · {ing.energy} kcal/kg
                                  </div>
                                </div>
                              </div>
                              <span className="font-mono text-xs text-[#7D8F82] tabular-nums shrink-0">
                                Max {ing.maxInclusionPct}%
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {selectedCount === 0 && (
                    <p className="text-sm text-[#F5C57A]">
                      Pick at least one ingredient above, or turn the toggle off to let FeedWise choose automatically.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fixed Bottom Navigation Bar (Wizard Back / Next) */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-[#151E18]/95 backdrop-blur-md border-t border-[#26342A] px-4 py-3 pb-safe">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            className="min-h-[48px] px-5 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-[#EEF3EE] font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{stepIndex === 0 ? 'Animals' : 'Back'}</span>
          </button>

          <button
            type="button"
            onClick={handleNext}
            disabled={!canGoNext}
            className="flex-1 min-h-[48px] px-5 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap"
          >
            <span>
              {stepIndex === totalSteps - 1 ? 'Calculate Best Formula' : 'Continue'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
