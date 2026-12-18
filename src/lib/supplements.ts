import type {
  CalculatedSupplementLine,
  FormulatedIngredientLine,
  MarketPricesResponse,
  Supplement,
  SupplementsProgramSnapshot,
  VetMedicine,
} from '../types.ts';

export const BANNED_GROWTH_PROMOTER_MESSAGE =
  'Antibiotics are banned as growth promoters in Nigeria (NAFDAC). They may only be used to treat diagnosed disease under a veterinarian.';

const BANNED_SUBSTANCE_PATTERNS: RegExp[] = [
  /\bantibiotic(s)?\b/i,
  /\bagp(s)?\b/i,
  /\bgrowth[\s-]*promoter(s)?\b/i,
  /\bcolistin\b/i,
  /\boxytetracycline\b/i,
  /\btetracycline\b/i,
  /\bchlortetracycline\b/i,
  /\bdoxycycline\b/i,
  /\btylosin\b/i,
  /\bpenicillin\b/i,
  /\bamoxicillin\b/i,
  /\bampicillin\b/i,
  /\benrofloxacin\b/i,
  /\bciprofloxacin\b/i,
  /\bgentamicin\b/i,
  /\bneomycin\b/i,
  /\bstreptomycin\b/i,
  /\berythromycin\b/i,
  /\bbacitracin\b/i,
  /\bvirginiamycin\b/i,
  /\bflavomycin\b/i,
  /\bavilamycin\b/i,
  /\bsulfonamide\b/i,
  /\bsulpha/i,
  /\bsulfadimidine\b/i,
  /\bfurazolidone\b/i,
  /\bchloramphenicol\b/i,
  /\bhormone(s)?\b/i,
  /\bsteroid(s)?\b/i,
  /\btestosterone\b/i,
  /\bestrogen\b/i,
  /\boestrogen\b/i,
  /\btrenbolone\b/i,
  /\bzeranol\b/i,
  /\bmelengestrol\b/i,
  /\bdexamethasone\b/i,
  /\bprednisolone\b/i,
  /\banabolic\b/i,
  /\bbeta[\s-]*agonist(s)?\b/i,
  /\bractopamine\b/i,
  /\bclenbuterol\b/i,
  /\bzilpaterol\b/i,
  /\bsalbutamol\b/i,
];

export function checkBannedGrowthPromoter(inputText: string): string | null {
  const trimmed = inputText.trim();
  if (!trimmed) return null;
  for (const pattern of BANNED_SUBSTANCE_PATTERNS) {
    if (pattern.test(trimmed)) {
      return BANNED_GROWTH_PROMOTER_MESSAGE;
    }
  }
  return null;
}

export function isEggLayingBird(animal: string, purpose: string, stage: string): boolean {
  if (animal === 'chicken' && purpose === 'egg' && (stage === 'layer' || stage === 'pre_lay')) {
    return true;
  }
  if (animal === 'ducks' && purpose === 'egg') {
    return true;
  }
  if (animal === 'turkey' && purpose === 'breeding' && stage === 'breeder') {
    return true;
  }
  return false;
}

export function formulaHasFatOrFishMeal(lines: FormulatedIngredientLine[]): boolean {
  return lines.some(
    (line) =>
      line.weightKg > 0 &&
      /fish\s*meal|palm\s*\/?\s*vegetable\s*oil|vegetable\s*oil|palm\s*oil|\bfat\b|full-?fat\s*soya|bsf|black\s*soldier\s*fly/i.test(
        line.name,
      ),
  );
}

export function formulaIsHighConcentrateCow(
  lines: FormulatedIngredientLine[],
  animal: string,
  purpose: string,
  stage: string,
  feedingSystem?: string,
): boolean {
  if (animal === 'cow') {
    const targetStage =
      (purpose === 'dairy' && stage === 'lactating_cow') ||
      (purpose === 'beef' && stage === 'finisher');
    if (!targetStage) return false;
    const totalPct = lines.reduce((s, l) => s + l.inclusionPct, 0) || 100;
    const foragePct = lines
      .filter((l) => l.category.toLowerCase().includes('forage'))
      .reduce((s, l) => s + l.inclusionPct, 0);
    const concentrateShare = (totalPct - foragePct) / totalPct;
    return concentrateShare >= 0.5;
  }

  if (animal === 'goat') {
    // Only lactating does and finishing goats on high-concentrate diets
    const targetStage = stage === 'lactating_doe' || stage === 'finisher';
    if (!targetStage) return false;
    if (feedingSystem === 'free_grazing') return false;
    const totalPct = lines.reduce((s, l) => s + l.inclusionPct, 0) || 100;
    const foragePct = lines
      .filter((l) => l.category.toLowerCase().includes('forage'))
      .reduce((s, l) => s + l.inclusionPct, 0);
    const concentrateShare = (totalPct - foragePct) / totalPct;
    return concentrateShare >= 0.5;
  }

  return false;
}

export function filterApplicableSupplements(
  allSupplements: Supplement[],
  ctx: {
    animal: string;
    purpose: string;
    stage: string;
    feedingSystem?: string;
    formulaLines: FormulatedIngredientLine[];
  },
): Supplement[] {
  const hasFatOrFish = formulaHasFatOrFishMeal(ctx.formulaLines);
  const isHighConcRuminant = formulaIsHighConcentrateCow(
    ctx.formulaLines,
    ctx.animal,
    ctx.purpose,
    ctx.stage,
    ctx.feedingSystem,
  );

  return allSupplements.filter((supp) => {
    if (checkBannedGrowthPromoter(`${supp.name} ${supp.benefit}`)) {
      return false;
    }
    return (supp.appliesTo ?? []).some((rule) => {
      if (rule.animal !== ctx.animal) return false;
      if (rule.purposes && rule.purposes.length > 0 && !rule.purposes.includes(ctx.purpose)) {
        return false;
      }
      if (rule.stages && rule.stages.length > 0 && !rule.stages.includes(ctx.stage)) {
        return false;
      }
      if (rule.requiresFatOrFishMeal && !hasFatOrFish) {
        return false;
      }
      if (rule.highConcentrateOnly && !isHighConcRuminant) {
        return false;
      }
      return true;
    });
  });
}

export function filterApplicableVetMedicines(
  allVetMedicines: VetMedicine[],
  ctx: {
    animal: string;
    purpose: string;
    stage: string;
  },
): { medicines: VetMedicine[]; layingBirdBlocked: boolean } {
  const layingBird = isEggLayingBird(ctx.animal, ctx.purpose, ctx.stage);
  let layingBirdBlocked = false;

  const medicines = allVetMedicines.filter((med) => {
    if (med.animal !== ctx.animal) return false;
    if (checkBannedGrowthPromoter(`${med.name} ${med.drugClass}`)) {
      return false;
    }
    if (layingBird && /piperazine/i.test(med.name)) {
      layingBirdBlocked = true;
      return false;
    }
    return true;
  });

  return { medicines, layingBirdBlocked };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function resolveSupplementPricePerKg(
  supp: Supplement,
  marketData: MarketPricesResponse | null,
): number {
  if (marketData?.summaries) {
    if (supp.category === 'vitamin_mineral_premix') {
      const premixMarket = marketData.summaries.find((m) =>
        /vitamin-?mineral\s*premix/i.test(m.ingredientName),
      );
      if (premixMarket && premixMarket.avgPricePerKg > 0) {
        return premixMarket.avgPricePerKg;
      }
    }
    const exact = marketData.summaries.find(
      (m) => m.ingredientName.toLowerCase() === supp.name.toLowerCase(),
    );
    if (exact && exact.avgPricePerKg > 0) {
      return exact.avgPricePerKg;
    }
  }
  return supp.pricePerKg > 0 ? supp.pricePerKg : 0;
}

export function clampSupplementDose(
  supp: Supplement,
  requestedDoseMg?: number | null,
): number | null {
  if (supp.minDose == null || supp.maxDose == null) {
    return null;
  }
  const min = Math.min(supp.minDose, supp.maxDose);
  const max = Math.max(supp.minDose, supp.maxDose);
  const midpoint = (min + max) / 2;
  if (requestedDoseMg == null || !Number.isFinite(requestedDoseMg)) {
    return midpoint;
  }
  return Math.min(max, Math.max(min, requestedDoseMg));
}

export function buildSupplementsAndAdjustedFormula(params: {
  applicableSupplements: Supplement[];
  baseLines: FormulatedIngredientLine[];
  batchKg: number;
  includeSupplements: boolean;
  customDosesMg: Record<number, number>;
  animalCount: number | null;
  headDays: number;
  marketData: MarketPricesResponse | null;
}): {
  snapshot: SupplementsProgramSnapshot;
  adjustedIngredients: FormulatedIngredientLine[];
} {
  const {
    applicableSupplements,
    baseLines,
    batchKg,
    includeSupplements,
    customDosesMg,
    animalCount,
    headDays,
    marketData,
  } = params;

  const safeHeadCount = animalCount && animalCount > 0 ? animalCount : 1;
  const safeDays = Number.isFinite(headDays) && headDays > 0 ? Math.round(headDays) : 30;
  const baseHasPremix = baseLines.some((l) => /premix/i.test(l.name) && l.weightKg > 0);

  const lines: CalculatedSupplementLine[] = applicableSupplements.map((supp) => {
    const doseMg = clampSupplementDose(supp, customDosesMg[supp.id]);
    const pricePerKg = resolveSupplementPricePerKg(supp, marketData);
    const alreadyInBaseMix =
      supp.category === 'vitamin_mineral_premix' && baseHasPremix;

    if (supp.doseBasis === 'per_head_per_day') {
      const gramsPerDayTotal =
        doseMg != null ? round2((doseMg * safeHeadCount) / 1000) : 0;
      const totalGramsForDays =
        doseMg != null ? round2((doseMg * safeHeadCount * safeDays) / 1000) : 0;
      const costNgn = round2((totalGramsForDays / 1000) * pricePerKg);

      return {
        supplementId: supp.id,
        name: supp.name,
        category: supp.category,
        benefit: supp.benefit,
        doseBasis: 'per_head_per_day',
        doseMg,
        minDoseMg: supp.minDose,
        maxDoseMg: supp.maxDose,
        gramsForBatch: gramsPerDayTotal,
        gramsPer25KgBag: 0,
        dietPct: 0,
        totalGramsForDays,
        days: safeDays,
        pricePerKg,
        costNgn,
        verified: supp.verified,
        notes: supp.notes,
        alreadyInBaseMix: false,
      };
    }

    // per_kg_feed
    const activeDose = doseMg != null && !alreadyInBaseMix ? doseMg : 0;
    const gramsForBatch = round2((activeDose * batchKg) / 1000);
    const gramsPer25KgBag = round2((activeDose * 25) / 1000);
    const dietPct = round4(activeDose / 10000);
    const costNgn = round2((gramsForBatch / 1000) * pricePerKg);

    return {
      supplementId: supp.id,
      name: supp.name,
      category: supp.category,
      benefit: supp.benefit,
      doseBasis: 'per_kg_feed',
      doseMg,
      minDoseMg: supp.minDose,
      maxDoseMg: supp.maxDose,
      gramsForBatch,
      gramsPer25KgBag,
      dietPct,
      pricePerKg,
      costNgn,
      verified: supp.verified,
      notes: supp.notes,
      alreadyInBaseMix,
    };
  });

  if (!includeSupplements) {
    return {
      snapshot: {
        includeSupplements: false,
        headDays: safeDays,
        totalAddedFeedGrams: 0,
        energyOffsetIngredientName: null,
        totalSupplementCostNgn: 0,
        lines,
      },
      adjustedIngredients: baseLines,
    };
  }

  const perFeedLinesWithMass = lines.filter(
    (l) => l.doseBasis === 'per_kg_feed' && l.gramsForBatch > 0,
  );
  const totalAddedFeedGrams = round2(
    perFeedLinesWithMass.reduce((sum, l) => sum + l.gramsForBatch, 0),
  );
  const totalAddedFeedKg = totalAddedFeedGrams / 1000;

  // Find main energy ingredient to offset so batch stays 100%
  const energyCandidates = baseLines
    .filter((l) => l.category.toLowerCase() === 'energy')
    .sort((a, b) => b.weightKg - a.weightKg);
  const fallbackCandidates = [...baseLines]
    .filter((l) => l.category.toLowerCase() !== 'mineral')
    .sort((a, b) => b.weightKg - a.weightKg);
  const mainEnergy = energyCandidates[0] ?? fallbackCandidates[0] ?? null;

  let adjustedIngredients: FormulatedIngredientLine[] = baseLines.map((l) => ({ ...l }));
  let energyOffsetIngredientName: string | null = null;

  if (mainEnergy && totalAddedFeedKg > 0) {
    const deductKg = Math.min(mainEnergy.weightKg * 0.9, totalAddedFeedKg);
    energyOffsetIngredientName = mainEnergy.name;
    adjustedIngredients = adjustedIngredients.map((l) => {
      if (l.ingredientId !== mainEnergy.ingredientId) return l;
      const newWeight = Math.max(0, round3(l.weightKg - deductKg));
      const newPct = batchKg > 0 ? round2((newWeight / batchKg) * 100) : l.inclusionPct;
      return {
        ...l,
        weightKg: newWeight,
        inclusionPct: newPct,
      };
    });
  }

  for (const suppLine of perFeedLinesWithMass) {
    const weightKg = round3(suppLine.gramsForBatch / 1000);
    const inclusionPct = batchKg > 0 ? round2((weightKg / batchKg) * 100) : 0;
    adjustedIngredients.push({
      ingredientId: -suppLine.supplementId,
      name: suppLine.name,
      category: 'Supplement',
      weightKg,
      inclusionPct,
    });
  }

  const totalSupplementCostNgn = round2(
    lines
      .filter((l) => l.doseBasis === 'per_kg_feed' && l.gramsForBatch > 0)
      .reduce((sum, l) => sum + l.costNgn, 0),
  );

  return {
    snapshot: {
      includeSupplements: true,
      headDays: safeDays,
      totalAddedFeedGrams,
      energyOffsetIngredientName,
      totalSupplementCostNgn,
      lines,
    },
    adjustedIngredients,
  };
}

export function getAnimalCountFromWizardAnswers(
  answers?: Record<string, string | number | boolean>,
): number | null {
  if (!answers) return null;
  const raw =
    answers.number_of_pigs ??
    answers.number_of_birds ??
    answers.number_of_cattle ??
    answers.number_of_goats ??
    answers.number_of_rabbits ??
    answers.number_of_fish;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function getDefaultBodyWeightKg(
  animal: string,
  answers?: Record<string, string | number | boolean>,
): number {
  if (answers) {
    const bw = Number(answers.avg_body_weight_kg);
    if (Number.isFinite(bw) && bw > 0) return bw;
    const fishG = Number(answers.avg_weight_g);
    if (Number.isFinite(fishG) && fishG > 0) return round3(fishG / 1000);

    const ageWeeks = Number(answers.age_weeks);
    const stage = String(answers.stage ?? '');
    if (animal === 'chicken') {
      if (stage === 'broiler_starter') return ageWeeks > 0 ? Math.min(0.9, round2(0.06 + ageWeeks * 0.22)) : 0.45;
      if (stage === 'broiler_finisher') return ageWeeks > 0 ? Math.min(3.5, round2(0.5 + (ageWeeks - 2) * 0.38)) : 1.9;
      if (stage === 'chick') return 0.35;
      if (stage === 'grower') return 1.05;
      if (stage === 'pre_lay') return 1.45;
      if (stage === 'layer') return 1.75;
      return 1.5;
    }
    if (animal === 'turkey') {
      if (stage === 'poult_starter') return 1.1;
      if (stage === 'grower') return 4.2;
      if (stage === 'finisher' || stage === 'breeder') return 8.5;
      return 4.0;
    }
    if (animal === 'ducks') {
      if (stage === 'duckling') return 0.35;
      if (stage === 'grower') return 1.3;
      return 2.4;
    }
  }
  if (animal === 'cow') return 350;
  if (animal === 'goat') return 25;
  if (animal === 'pigs') return 35;
  if (animal === 'rabbit') return 2.0;
  if (animal === 'catfish') return 0.25;
  return 1.8;
}

export function formatSupplementDose(supp: {
  doseBasis: string;
  doseMg: number | null;
  minDoseMg?: number | null;
  maxDoseMg?: number | null;
}): string {
  if (supp.doseMg == null) {
    return 'Follow label';
  }
  if (supp.doseBasis === 'per_head_per_day') {
    const g = supp.doseMg / 1000;
    return `${g >= 1 ? `${round2(g)} g` : `${Math.round(supp.doseMg)} mg`}/head/day`;
  }
  return `${Math.round(supp.doseMg)} mg/kg feed`;
}
