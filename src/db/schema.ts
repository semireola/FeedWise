import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  farmName: text('farm_name'),
  role: text('role').notNull().default('farmer'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const ingredients = pgTable('ingredients', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  category: text('category').notNull(),
  crudeProtein: real('crude_protein').notNull(),
  energy: real('energy').notNull(),
  fibre: real('fibre').notNull(),
  fat: real('fat').notNull(),
  calcium: real('calcium').notNull(),
  phosphorus: real('phosphorus').notNull(),
  lysine: real('lysine').notNull(),
  methionine: real('methionine').notNull(),
  defaultPricePerKg: real('default_price_per_kg').notNull(),
  suitableFor: jsonb('suitable_for').$type<string[]>().notNull(),
  minInclusionPct: real('min_inclusion_pct').notNull().default(0),
  maxInclusionPct: real('max_inclusion_pct').notNull().default(100),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const nutrientRequirements = pgTable(
  'nutrient_requirements',
  {
    id: serial('id').primaryKey(),
    animal: text('animal').notNull(),
    purpose: text('purpose').notNull(),
    stage: text('stage').notNull(),
    crudeProteinMin: real('crude_protein_min'),
    crudeProteinMax: real('crude_protein_max'),
    energyMin: real('energy_min'),
    energyMax: real('energy_max'),
    fibreMin: real('fibre_min'),
    fibreMax: real('fibre_max'),
    fatMin: real('fat_min'),
    fatMax: real('fat_max'),
    calciumMin: real('calcium_min'),
    calciumMax: real('calcium_max'),
    phosphorusMin: real('phosphorus_min'),
    phosphorusMax: real('phosphorus_max'),
    lysineMin: real('lysine_min'),
    lysineMax: real('lysine_max'),
    methionineMin: real('methionine_min'),
    methionineMax: real('methionine_max'),
    notes: text('notes'),
    verified: boolean('verified').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('nutrient_requirements_animal_purpose_stage_idx').on(
      table.animal,
      table.purpose,
      table.stage,
    ),
  ],
);

export interface FormulatedIngredientLine {
  ingredientId: number;
  name: string;
  category: string;
  inclusionPct: number;
  weightKg: number;
  pricePerKg?: number;
  lineCost?: number;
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

export interface MarketCostLineSnapshot {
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

export interface CommercialComparisonSnapshot {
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

export interface MarketCostSnapshot {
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
  lines: MarketCostLineSnapshot[];
  commercialComparison: CommercialComparisonSnapshot | null;
}

export interface SavedSupplementLineSnapshot {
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

export interface SavedSupplementsSnapshot {
  includeSupplements: boolean;
  headDays: number;
  totalAddedFeedGrams: number;
  energyOffsetIngredientName: string | null;
  totalSupplementCostNgn: number;
  lines: SavedSupplementLineSnapshot[];
}

export interface SavedFormulaResultJson {
  status: 'formulated' | 'planned';
  ingredientMode: 'auto' | 'custom';
  answers: Record<string, string | number | boolean>;
  selectedIngredients?: Array<{
    id: number;
    name: string;
    pricePerKg?: number;
  }>;
  estimatedDailyKg?: number;
  estimatedDaysLast?: number;
  estimatedPerAnimalLabel?: string;
  currencyCode?: string;
  costPerKg?: number;
  totalCost?: number;
  customPricesByIngredientId?: Record<number, number>;
  marketCost?: MarketCostSnapshot | null;
  supplementsProgram?: SavedSupplementsSnapshot | null;
  healthProgramConfirmedByVet?: boolean;
  ingredients?: FormulatedIngredientLine[];
  nutrientAnalysis?: NutrientAnalysisLine[];
  mixingNotes?: string[];
  feedingNotes?: string[];
  recommendedPelletSize?: string;
  feedRoleLabel?: string;
  requirementNotes?: string | null;
  requirementVerified?: boolean;
  roughageRecommendation?: {
    forageExamples: string;
    dailyAmountPerAnimalLabel: string;
    dailyAmountHerdLabel?: string;
    notes: string;
  };
  acidosisWarning?: string;
  caPRatio?: number;
  nutrientTarget?: {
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
  } | null;
}

export const savedFormulas = pgTable('saved_formulas', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  animal: text('animal').notNull(),
  purpose: text('purpose').notNull(),
  stage: text('stage').notNull(),
  batchKg: real('batch_kg').notNull(),
  resultJson: jsonb('result_json').$type<SavedFormulaResultJson>().notNull(),
  cost: real('cost').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const marketPrices = pgTable('market_prices', {
  id: serial('id').primaryKey(),
  ingredientName: text('ingredient_name').notNull(),
  matchedIngredientId: integer('matched_ingredient_id').references(() => ingredients.id, {
    onDelete: 'set null',
  }),
  source: text('source').notNull(),
  rawTitle: text('raw_title').notNull(),
  pricePerKg: real('price_per_kg').notNull(),
  bagSizeKg: real('bag_size_kg').notNull().default(1),
  url: text('url'),
  location: text('location'),
  fetchedAt: timestamp('fetched_at').defaultNow().notNull(),
});

export const commercialFeedPrices = pgTable('commercial_feed_prices', {
  id: serial('id').primaryKey(),
  animal: text('animal').notNull(),
  stage: text('stage').notNull(),
  feedName: text('feed_name').notNull(),
  brand: text('brand'),
  source: text('source').notNull().default('Afrimash'),
  rawTitle: text('raw_title').notNull(),
  bagSizeKg: real('bag_size_kg').notNull().default(25),
  bagPriceNgn: real('bag_price_ngn').notNull(),
  pricePerKg: real('price_per_kg').notNull(),
  url: text('url'),
  location: text('location'),
  fetchedAt: timestamp('fetched_at').defaultNow().notNull(),
});

export interface SupplementAppliesToRule {
  animal: string;
  purposes?: string[];
  stages?: string[];
  requiresFatOrFishMeal?: boolean;
  highConcentrateOnly?: boolean;
}

export const supplements = pgTable('supplements', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  category: text('category').notNull(),
  benefit: text('benefit').notNull(),
  doseBasis: text('dose_basis').notNull().default('per_kg_feed'),
  minDose: real('min_dose'),
  maxDose: real('max_dose'),
  appliesTo: jsonb('applies_to').$type<SupplementAppliesToRule[]>().notNull(),
  notes: text('notes'),
  source: text('source').notNull(),
  verified: boolean('verified').notNull().default(false),
  pricePerKg: real('price_per_kg').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vetMedicines = pgTable('vet_medicines', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  drugClass: text('drug_class').notNull(),
  animal: text('animal').notNull(),
  route: text('route').notNull(),
  minMgPerKgBw: real('min_mg_per_kg_bw'),
  maxMgPerKgBw: real('max_mg_per_kg_bw'),
  frequency: text('frequency').notNull(),
  withdrawalDaysMeat: integer('withdrawal_days_meat'),
  withdrawalDaysMilkOrEggs: integer('withdrawal_days_milk_or_eggs'),
  warnings: text('warnings'),
  source: text('source').notNull(),
  verified: boolean('verified').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const profilesRelations = relations(profiles, ({ many }) => ({
  savedFormulas: many(savedFormulas),
}));

export const savedFormulasRelations = relations(savedFormulas, ({ one }) => ({
  profile: one(profiles, {
    fields: [savedFormulas.userId],
    references: [profiles.id],
  }),
}));

export const marketPricesRelations = relations(marketPrices, ({ one }) => ({
  ingredient: one(ingredients, {
    fields: [marketPrices.matchedIngredientId],
    references: [ingredients.id],
  }),
}));
