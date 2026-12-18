import type { AnimalId } from './config/animalTemplates.ts';

export interface Ingredient {
  id: number;
  name: string;
  category: string;
  crudeProtein: number;
  energy: number;
  fibre: number;
  fat: number;
  calcium: number;
  phosphorus: number;
  lysine: number;
  methionine: number;
  defaultPricePerKg: number;
  suitableFor: string[];
  minInclusionPct: number;
  maxInclusionPct: number;
  notes: string | null;
}

export interface NutrientRequirement {
  id: number;
  animal: string;
  purpose: string;
  stage: string;
  crudeProteinMin: number | null;
  crudeProteinMax: number | null;
  energyMin: number | null;
  energyMax: number | null;
  fibreMin: number | null;
  fibreMax: number | null;
  fatMin: number | null;
  fatMax: number | null;
  calciumMin: number | null;
  calciumMax: number | null;
  phosphorusMin: number | null;
  phosphorusMax: number | null;
  lysineMin: number | null;
  lysineMax: number | null;
  methionineMin: number | null;
  methionineMax: number | null;
  notes: string | null;
  verified?: boolean;
}

export interface Profile {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  farmName: string | null;
  role: string;
}

export interface SelectedIngredientChoice {
  id: number;
  name: string;
  pricePerKg?: number;
}

export interface FormulatedIngredientLine {
  ingredientId: number;
  name: string;
  category: string;
  inclusionPct: number;
  weightKg: number;
}

export interface NutrientAnalysisLine {
  key: string;
  label: string;
  unit: string;
  actual: number;
  min: number | null;
  max: number | null;
  status: 'met' | 'low' | 'high';
}

export interface FormulationDeficit {
  nutrient: string;
  direction: 'low' | 'high' | 'bound';
  actual: number;
  target: string;
  unit: string;
}

export interface RoughageRecommendation {
  forageExamples: string;
  dailyAmountPerAnimalLabel: string;
  dailyAmountHerdLabel?: string;
  notes: string;
}

export interface FormulationResponse {
  feasible: boolean;
  animal: AnimalId;
  purpose: string;
  stage: string;
  batchKg: number;
  ingredientMode: 'auto' | 'custom';
  excludedUnsuitableNames?: string[];
  // When feasible
  estimatedDailyKg?: number;
  estimatedDaysLast?: number;
  estimatedPerAnimalLabel?: string;
  ingredients?: FormulatedIngredientLine[];
  nutrientAnalysis?: NutrientAnalysisLine[];
  mixingNotes?: string[];
  feedingNotes?: string[];
  requirementNotes?: string | null;
  requirementVerified?: boolean;
  recommendedPelletSize?: string;
  feedRoleLabel?: string;
  roughageRecommendation?: RoughageRecommendation;
  acidosisWarning?: string;
  caPRatio?: number;
  // When infeasible
  reason?: string;
  deficits?: FormulationDeficit[];
  suggestions?: string[];
}

export interface MarketPriceRecord {
  id: number;
  ingredientName: string;
  matchedIngredientId: number | null;
  source: string;
  rawTitle: string;
  pricePerKg: number;
  bagSizeKg: number;
  url: string | null;
  location: string | null;
  fetchedAt: string;
}

export interface IngredientMarketSummary {
  ingredientId: number;
  ingredientName: string;
  category: string;
  avgPricePerKg: number;
  lowPricePerKg: number;
  highPricePerKg: number;
  sources: string[];
  sourcePrices: MarketPriceRecord[];
  previousWeekAvgPerKg: number | null;
  trendDirection: 'up' | 'down' | 'flat';
  trendPct: number | null;
  lastUpdatedAt: string;
}

export interface CommercialFeedRecord {
  id: number;
  animal: string;
  stage: string;
  feedName: string;
  brand: string | null;
  source: string;
  rawTitle: string;
  bagSizeKg: number;
  bagPriceNgn: number;
  pricePerKg: number;
  url: string | null;
  location: string | null;
  fetchedAt: string;
}

export interface MarketPricesResponse {
  summaries: IngredientMarketSummary[];
  commercialFeeds: CommercialFeedRecord[];
  lastUpdatedAt: string | null;
  sourceStatus: Record<string, { ok: boolean; count: number; note?: string }>;
}

export interface MarketCostLine {
  ingredientId: number;
  ingredientName: string;
  weightKg: number;
  avgPricePerKg: number;
  lowPricePerKg: number;
  highPricePerKg: number;
  avgCost: number;
  lowCost: number;
  highCost: number;
  sources: string[];
  isEstimated: boolean;
  isCustomOverride: boolean;
}

export interface CommercialComparison {
  animal: string;
  stage: string;
  sampleCount: number;
  cheapestPerKg: number;
  averagePerKg: number;
  mostExpensivePerKg: number;
  savingsPer25KgBag: number;
  cheapestFeedName: string;
  mostExpensiveFeedName: string;
  matchedStageExact: boolean;
}

export interface MarketCostSummary {
  batchKg: number;
  totalAvgCost: number;
  totalBestCost: number;
  totalWorstCost: number;
  costPerKgAvg: number;
  costPerKgBest: number;
  costPerKgWorst: number;
  costPerAnimalPerDayAvg: number | null;
  costPerAnimalPerDayBest: number | null;
  costPerAnimalPerDayWorst: number | null;
  animalCount: number | null;
  dailyFeedKgPerAnimal: number | null;
  pricesLastUpdated: string | null;
  lines: MarketCostLine[];
  commercialComparison: CommercialComparison | null;
}

export interface SupplementAppliesToRule {
  animal: string;
  purposes?: string[];
  stages?: string[];
  requiresFatOrFishMeal?: boolean;
  highConcentrateOnly?: boolean;
}

export type SupplementCategory =
  | 'probiotic'
  | 'prebiotic'
  | 'enzyme'
  | 'toxin_binder'
  | 'organic_acid'
  | 'antioxidant'
  | 'vitamin_mineral_premix'
  | 'vitamin_c'
  | 'rumen_buffer'
  | 'yeast_culture'
  | 'essential_oil';

export interface Supplement {
  id: number;
  name: string;
  category: SupplementCategory | string;
  benefit: string;
  doseBasis: 'per_kg_feed' | 'per_head_per_day';
  minDose: number | null;
  maxDose: number | null;
  appliesTo: SupplementAppliesToRule[];
  notes: string | null;
  source: string;
  verified: boolean;
  pricePerKg: number;
}

export interface VetMedicine {
  id: number;
  name: string;
  drugClass: string;
  animal: string;
  route: string;
  minMgPerKgBw: number | null;
  maxMgPerKgBw: number | null;
  frequency: string;
  withdrawalDaysMeat: number | null;
  withdrawalDaysMilkOrEggs: number | null;
  warnings: string | null;
  source: string;
  verified: boolean;
}

export interface CalculatedSupplementLine {
  supplementId: number;
  name: string;
  category: string;
  benefit: string;
  doseBasis: 'per_kg_feed' | 'per_head_per_day';
  doseMg: number | null;
  minDoseMg: number | null;
  maxDoseMg: number | null;
  gramsForBatch: number;
  gramsPer25KgBag: number;
  dietPct: number;
  totalGramsForDays?: number;
  days?: number;
  pricePerKg: number;
  costNgn: number;
  verified: boolean;
  notes: string | null;
  alreadyInBaseMix?: boolean;
}

export interface SupplementsProgramSnapshot {
  includeSupplements: boolean;
  headDays: number;
  totalAddedFeedGrams: number;
  energyOffsetIngredientName: string | null;
  totalSupplementCostNgn: number;
  lines: CalculatedSupplementLine[];
}

export interface SavedFormula {
  id: number;
  userId: number;
  title: string;
  animal: string;
  purpose: string;
  stage: string;
  batchKg: number;
  cost: number;
  createdAt: string;
  resultJson: {
    status: 'formulated' | 'planned';
    ingredientMode: 'auto' | 'custom';
    answers: Record<string, string | number | boolean>;
    selectedIngredients?: SelectedIngredientChoice[];
    estimatedDailyKg?: number;
    estimatedDaysLast?: number;
    estimatedPerAnimalLabel?: string;
    customPricesByIngredientId?: Record<number, number>;
    marketCost?: MarketCostSummary | null;
    supplementsProgram?: SupplementsProgramSnapshot | null;
    healthProgramConfirmedByVet?: boolean;
    ingredients?: FormulatedIngredientLine[];
    nutrientAnalysis?: NutrientAnalysisLine[];
    mixingNotes?: string[];
    feedingNotes?: string[];
    recommendedPelletSize?: string;
    feedRoleLabel?: string;
    requirementNotes?: string | null;
    requirementVerified?: boolean;
    roughageRecommendation?: RoughageRecommendation;
    acidosisWarning?: string;
    caPRatio?: number;
    nutrientTarget?: Partial<NutrientRequirement> | null;
  };
}

export interface WizardSubmission {
  animal: AnimalId;
  answers: Record<string, string>;
  batchKg: number;
  useCustomIngredients: boolean;
  selectedIngredients: SelectedIngredientChoice[];
}
