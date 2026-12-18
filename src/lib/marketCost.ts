import type {
  CommercialComparison,
  CommercialFeedRecord,
  FormulationResponse,
  Ingredient,
  MarketCostLine,
  MarketCostSummary,
  MarketPricesResponse,
  SupplementsProgramSnapshot,
} from '../types.ts';

export function formatNaira(amount: number, showDecimals = false): string {
  if (!Number.isFinite(amount)) return '₦0';
  const rounded = showDecimals ? amount : Math.round(amount);
  return `₦${rounded.toLocaleString('en-NG', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}

export function formatNairaPdf(amount: number, showDecimals = false): string {
  if (!Number.isFinite(amount)) return 'NGN 0';
  const rounded = showDecimals ? amount : Math.round(amount);
  return `NGN ${rounded.toLocaleString('en-NG', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  })}`;
}

function getAnimalCountFromAnswers(answers?: Record<string, string | number | boolean>): number | null {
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

function getStageFallbackDailyKgPerAnimal(animal: string, stage: string): number | null {
  if (animal === 'chicken') {
    if (stage === 'chick') return 0.035;
    if (stage === 'grower') return 0.075;
    if (stage === 'pre_lay') return 0.095;
    if (stage === 'layer') return 0.115;
    if (stage === 'broiler_starter') return 0.055;
    if (stage === 'broiler_finisher') return 0.145;
  }
  if (animal === 'pigs') {
    if (stage === 'piglet') return 0.35;
    if (stage === 'weaner') return 0.9;
    if (stage === 'grower') return 1.8;
    if (stage === 'finisher') return 2.6;
    if (stage === 'lactating_sow') return 5.5;
    return 2.2;
  }
  if (animal === 'turkey') {
    if (stage === 'poult_starter') return 0.08;
    if (stage === 'grower') return 0.22;
    if (stage === 'finisher') return 0.38;
    return 0.28;
  }
  if (animal === 'ducks') {
    if (stage === 'duckling') return 0.05;
    if (stage === 'grower') return 0.12;
    return 0.16;
  }
  if (animal === 'rabbit') {
    if (stage === 'kit_weaner') return 0.07;
    if (stage === 'lactating_doe') return 0.22;
    return 0.13;
  }
  if (animal === 'cow') {
    if (stage === 'calf') return 1.8;
    if (stage === 'lactating_cow') return 9.0;
    return 6.5;
  }
  if (animal === 'goat') {
    if (stage === 'kid') return 0.12;
    if (stage === 'weaner') return 0.22;
    if (stage === 'lactating_doe') return 0.85;
    if (stage === 'finisher') return 0.55;
    return 0.4;
  }
  if (animal === 'catfish') {
    if (stage === 'fry') return 0.0002;
    if (stage === 'fingerling') return 0.001;
    if (stage === 'juvenile') return 0.003;
    return 0.008;
  }
  return null;
}

export function buildCommercialComparison(params: {
  animal: string;
  stage: string;
  farmerCostPerKgAvg: number;
  commercialFeeds: CommercialFeedRecord[];
}): CommercialComparison | null {
  const { animal, stage, farmerCostPerKgAvg, commercialFeeds } = params;
  const byAnimal = commercialFeeds.filter((c) => c.animal === animal);
  if (byAnimal.length === 0) return null;

  const exact = byAnimal.filter((c) => c.stage === stage);
  const pool = exact.length > 0 ? exact : byAnimal;
  const sorted = [...pool].sort((a, b) => a.pricePerKg - b.pricePerKg);
  const cheapest = sorted[0];
  const mostExpensive = sorted[sorted.length - 1];
  const avgPerKg =
    sorted.reduce((sum, item) => sum + item.pricePerKg, 0) / sorted.length;

  return {
    animal,
    stage,
    sampleCount: sorted.length,
    cheapestPerKg: Math.round(cheapest.pricePerKg * 100) / 100,
    averagePerKg: Math.round(avgPerKg * 100) / 100,
    mostExpensivePerKg: Math.round(mostExpensive.pricePerKg * 100) / 100,
    savingsPer25KgBag: Math.round((avgPerKg - farmerCostPerKgAvg) * 25),
    cheapestFeedName: cheapest.feedName,
    mostExpensiveFeedName: mostExpensive.feedName,
    matchedStageExact: exact.length > 0,
  };
}

export function calculateMarketCost(params: {
  result: FormulationResponse;
  ingredients: Ingredient[];
  marketData: MarketPricesResponse | null;
  answers?: Record<string, string | number | boolean>;
  customPricesByIngredientId?: Record<number, number>;
  supplementsProgram?: SupplementsProgramSnapshot | null;
}): MarketCostSummary {
  const {
    result,
    ingredients,
    marketData,
    answers,
    customPricesByIngredientId = {},
    supplementsProgram,
  } = params;

  const ingById = new Map(ingredients.map((i) => [i.id, i]));
  const summaryById = new Map(
    (marketData?.summaries ?? []).map((s) => [s.ingredientId, s]),
  );

  const lines: MarketCostLine[] = (result.ingredients ?? []).map((line) => {
    const customPrice = customPricesByIngredientId[line.ingredientId];
    const hasCustom = Number.isFinite(customPrice) && customPrice > 0;
    const marketSummary = summaryById.get(line.ingredientId);
    const baseIng = ingById.get(line.ingredientId);

    const matchedSupplementLine =
      line.ingredientId < 0 && supplementsProgram
        ? supplementsProgram.lines.find((sl) => sl.supplementId === -line.ingredientId)
        : undefined;

    let avgPricePerKg: number;
    let lowPricePerKg: number;
    let highPricePerKg: number;
    let sources: string[];
    let isEstimated = false;
    let isCustomOverride = false;

    if (hasCustom) {
      avgPricePerKg = customPrice;
      lowPricePerKg = customPrice;
      highPricePerKg = customPrice;
      sources = ['Farmer'];
      isCustomOverride = true;
    } else if (matchedSupplementLine) {
      const sp = matchedSupplementLine.pricePerKg > 0 ? matchedSupplementLine.pricePerKg : 0;
      avgPricePerKg = sp;
      lowPricePerKg = sp;
      highPricePerKg = sp;
      sources = [matchedSupplementLine.verified ? 'Supplement' : 'Estimated'];
      isEstimated = !matchedSupplementLine.verified;
    } else if (marketSummary) {
      avgPricePerKg = marketSummary.avgPricePerKg;
      lowPricePerKg = marketSummary.lowPricePerKg;
      highPricePerKg = marketSummary.highPricePerKg;
      sources = marketSummary.sources;
    } else {
      const fallback = baseIng && baseIng.defaultPricePerKg > 0 ? baseIng.defaultPricePerKg : 600;
      avgPricePerKg = fallback;
      lowPricePerKg = fallback;
      highPricePerKg = fallback;
      sources = ['Estimated'];
      isEstimated = true;
    }

    return {
      ingredientId: line.ingredientId,
      ingredientName: line.name,
      weightKg: line.weightKg,
      avgPricePerKg: Math.round(avgPricePerKg * 100) / 100,
      lowPricePerKg: Math.round(lowPricePerKg * 100) / 100,
      highPricePerKg: Math.round(highPricePerKg * 100) / 100,
      avgCost: Math.round(line.weightKg * avgPricePerKg * 100) / 100,
      lowCost: Math.round(line.weightKg * lowPricePerKg * 100) / 100,
      highCost: Math.round(line.weightKg * highPricePerKg * 100) / 100,
      sources,
      isEstimated,
      isCustomOverride,
    };
  });

  const totalAvgCost = Math.round(lines.reduce((s, l) => s + l.avgCost, 0) * 100) / 100;
  const totalBestCost = Math.round(lines.reduce((s, l) => s + l.lowCost, 0) * 100) / 100;
  const totalWorstCost = Math.round(lines.reduce((s, l) => s + l.highCost, 0) * 100) / 100;

  const safeBatch = Math.max(0.01, result.batchKg);
  const costPerKgAvg = Math.round((totalAvgCost / safeBatch) * 100) / 100;
  const costPerKgBest = Math.round((totalBestCost / safeBatch) * 100) / 100;
  const costPerKgWorst = Math.round((totalWorstCost / safeBatch) * 100) / 100;

  const animalCount = getAnimalCountFromAnswers(answers);
  let dailyFeedKgPerAnimal: number | null = null;
  if (result.estimatedDailyKg != null && animalCount != null) {
    dailyFeedKgPerAnimal = result.estimatedDailyKg / animalCount;
  } else {
    dailyFeedKgPerAnimal = getStageFallbackDailyKgPerAnimal(result.animal, result.stage);
  }

  const costPerAnimalPerDayAvg =
    dailyFeedKgPerAnimal != null
      ? Math.round(dailyFeedKgPerAnimal * costPerKgAvg * 100) / 100
      : null;
  const costPerAnimalPerDayBest =
    dailyFeedKgPerAnimal != null
      ? Math.round(dailyFeedKgPerAnimal * costPerKgBest * 100) / 100
      : null;
  const costPerAnimalPerDayWorst =
    dailyFeedKgPerAnimal != null
      ? Math.round(dailyFeedKgPerAnimal * costPerKgWorst * 100) / 100
      : null;

  const commercialComparison = buildCommercialComparison({
    animal: result.animal,
    stage: result.stage,
    farmerCostPerKgAvg: costPerKgAvg,
    commercialFeeds: marketData?.commercialFeeds ?? [],
  });

  return {
    batchKg: result.batchKg,
    totalAvgCost,
    totalBestCost,
    totalWorstCost,
    costPerKgAvg,
    costPerKgBest,
    costPerKgWorst,
    costPerAnimalPerDayAvg,
    costPerAnimalPerDayBest,
    costPerAnimalPerDayWorst,
    animalCount,
    dailyFeedKgPerAnimal:
      dailyFeedKgPerAnimal != null ? Math.round(dailyFeedKgPerAnimal * 10000) / 10000 : null,
    pricesLastUpdated: marketData?.lastUpdatedAt ?? null,
    lines,
    commercialComparison,
  };
}
