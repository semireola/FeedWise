import { db } from './index.ts';
import {
  supplements,
  vetMedicines,
  type SupplementAppliesToRule,
} from './schema.ts';

interface SeedSupplementItem {
  name: string;
  category: string;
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

export const SEED_SUPPLEMENTS: SeedSupplementItem[] = [
  // Poultry (Chicken, Turkey, Ducks)
  {
    name: 'Poultry Probiotic (Bacillus / Lactobacillus)',
    category: 'probiotic',
    benefit: 'Supports helpful gut bacteria, lowers watery droppings, and improves nutrient uptake.',
    doseBasis: 'per_kg_feed',
    minDose: 50,
    maxDose: 100,
    appliesTo: [{ animal: 'chicken' }, { animal: 'turkey' }, { animal: 'ducks' }],
    notes: '50–100 mg per kg feed (50–100 g/tonne). Safe from day-old through finish/lay.',
    source: 'Published Poultry Gut Health & Probiotic Feeding Standards',
    verified: true,
    pricePerKg: 14500,
  },
  {
    name: 'Poultry Prebiotic (MOS / Beta-Glucan)',
    category: 'prebiotic',
    benefit: 'Feeds beneficial gut flora and helps block harmful Salmonella and E. coli attachment.',
    doseBasis: 'per_kg_feed',
    minDose: 250,
    maxDose: 500,
    appliesTo: [{ animal: 'chicken' }, { animal: 'turkey' }, { animal: 'ducks' }],
    notes: '250–500 mg per kg feed (250–500 g/tonne).',
    source: 'Published Poultry Mannan-Oligosaccharide (MOS) Guidelines',
    verified: true,
    pricePerKg: 11200,
  },
  {
    name: 'Poultry Multi-Enzyme (NSP / Xylanase-Amylase)',
    category: 'enzyme',
    benefit: 'Breaks down tough grain fibre in wheat offal and maize so birds digest more energy.',
    doseBasis: 'per_kg_feed',
    minDose: 150,
    maxDose: 250,
    appliesTo: [{ animal: 'chicken' }, { animal: 'turkey' }, { animal: 'ducks' }],
    notes: 'Typical published inclusion is about 200 mg per kg feed (200 g/tonne).',
    source: 'Published Avian Exogenous Enzyme Usage Guidelines',
    verified: true,
    pricePerKg: 13800,
  },
  {
    name: 'Poultry Phytase Enzyme',
    category: 'enzyme',
    benefit: 'Unlocks plant phosphorus trapped in maize, SBM, and GNC for stronger bones and eggshells.',
    doseBasis: 'per_kg_feed',
    minDose: 100,
    maxDose: 150,
    appliesTo: [{ animal: 'chicken' }, { animal: 'turkey' }, { animal: 'ducks' }],
    notes: 'Typical published inclusion is about 125 mg per kg feed (125 g/tonne).',
    source: 'Published Poultry Phytase Supplementation Reference',
    verified: true,
    pricePerKg: 16000,
  },
  {
    name: 'Mycotoxin Binder (Poultry HSCAS / Bentonite)',
    category: 'toxin_binder',
    benefit: 'Traps mould toxins (aflatoxins) commonly found in stored Nigerian maize and groundnut cake.',
    doseBasis: 'per_kg_feed',
    minDose: 800,
    maxDose: 1200,
    appliesTo: [{ animal: 'chicken' }, { animal: 'turkey' }, { animal: 'ducks' }],
    notes: 'Typical inclusion is about 1,000 mg per kg feed (1 kg/tonne) when storing grains in humid conditions.',
    source: 'Published Tropical Poultry Mycotoxin Mitigation Guidelines',
    verified: true,
    pricePerKg: 4200,
  },
  {
    name: 'Feed Antioxidant (Dry Feed Stabilizer)',
    category: 'antioxidant',
    benefit: 'Protects oils and fish meal fats from going rancid in hot weather and preserves vitamins.',
    doseBasis: 'per_kg_feed',
    minDose: 80,
    maxDose: 120,
    appliesTo: [
      { animal: 'chicken', requiresFatOrFishMeal: true },
      { animal: 'turkey', requiresFatOrFishMeal: true },
      { animal: 'ducks', requiresFatOrFishMeal: true },
    ],
    notes: 'Typical inclusion is about 100 mg per kg feed, only when added fat/oil or fish meal is in the formula.',
    source: 'Published Poultry Feed Mill Antioxidant Reference',
    verified: true,
    pricePerKg: 9500,
  },
  {
    name: 'Essential Oil / Phytogenic Blend (Oregano & Thymol)',
    category: 'essential_oil',
    benefit: 'Natural plant extracts that support digestion, appetite, and gut resilience without antibiotics.',
    doseBasis: 'per_kg_feed',
    minDose: 80,
    maxDose: 120,
    appliesTo: [{ animal: 'chicken' }, { animal: 'turkey' }, { animal: 'ducks' }],
    notes: 'Typical inclusion is about 100 mg per kg feed (100 g/tonne).',
    source: 'Published Phytogenic Feed Additive Reference',
    verified: true,
    pricePerKg: 18500,
  },
  {
    name: 'Poultry Vitamin-Mineral Premix (Product Label)',
    category: 'vitamin_mineral_premix',
    benefit: 'Supplies essential trace minerals and vitamins A, D3, E, K, and B-complex for immunity and egg production.',
    doseBasis: 'per_kg_feed',
    minDose: null,
    maxDose: null,
    appliesTo: [{ animal: 'chicken' }, { animal: 'turkey' }, { animal: 'ducks' }],
    notes: 'Follow product label (commonly 0.25–0.5% of the diet, or 2.5–5 g/kg feed).',
    source: 'Commercial Premix Manufacturer Specification',
    verified: false,
    pricePerKg: 5200,
  },

  // Catfish
  {
    name: 'Aquaculture Probiotic (Catfish)',
    category: 'probiotic',
    benefit: 'Improves feed digestion in earthen ponds and tanks while lowering organic waste load.',
    doseBasis: 'per_kg_feed',
    minDose: 500,
    maxDose: 1500,
    appliesTo: [{ animal: 'catfish' }],
    notes: '500–1,500 mg per kg feed (0.5–1.5 g/kg). Coat pellets after extrusion if using heat-sensitive strains.',
    source: 'Published African Catfish Aquaculture Nutrition Guidelines',
    verified: true,
    pricePerKg: 15000,
  },
  {
    name: 'Stabilized Vitamin C (Coated Ascorbic Acid)',
    category: 'vitamin_c',
    benefit: 'Prevents spinal deformities, boosts stress resistance during sorting, and speeds wound healing.',
    doseBasis: 'per_kg_feed',
    minDose: 50,
    maxDose: 100,
    appliesTo: [{ animal: 'catfish' }],
    notes: '50–100 mg per kg feed (50–100 g/tonne). Use heat-stabilized phosphorylated Vitamin C.',
    source: 'NRC Warmwater Fish Nutrient Requirements',
    verified: true,
    pricePerKg: 22000,
  },
  {
    name: 'Catfish Vitamin-Mineral Premix (Product Label)',
    category: 'vitamin_mineral_premix',
    benefit: 'Supplies water-stable vitamins and trace minerals required for fast fry and grow-out survival.',
    doseBasis: 'per_kg_feed',
    minDose: null,
    maxDose: null,
    appliesTo: [{ animal: 'catfish' }],
    notes: 'Follow product label (inclusion varies by premix brand concentration).',
    source: 'Aquaculture Premix Product Label Standard',
    verified: false,
    pricePerKg: 6800,
  },

  // Cow (Ruminants)
  {
    name: 'Rumen Buffer (Sodium Bicarbonate + Magnesium Oxide)',
    category: 'rumen_buffer',
    benefit: 'Prevents rumen acidosis on high-concentrate diets and supports steady milk fat and feed intake.',
    doseBasis: 'per_kg_feed',
    minDose: 8000,
    maxDose: 12000,
    appliesTo: [
      { animal: 'cow', purposes: ['dairy'], stages: ['lactating_cow'], highConcentrateOnly: true },
      { animal: 'cow', purposes: ['beef'], stages: ['finisher'], highConcentrateOnly: true },
    ],
    notes: 'Mix 2–3 parts sodium bicarbonate to 1 part magnesium oxide at 0.8–1.2% of diet dry matter (only lactating cows and beef finishers on high-concentrate diets).',
    source: 'NRC Dairy & Beef Cattle Rumen Buffering Guidelines',
    verified: true,
    pricePerKg: 1850,
  },
  {
    name: 'Yeast Culture (Ruminant Live Yeast)',
    category: 'yeast_culture',
    benefit: 'Stabilizes rumen pH, boosts fibre digestion from grass/hay, and improves milk or beef gain.',
    doseBasis: 'per_head_per_day',
    minDose: 10000,
    maxDose: 120000,
    appliesTo: [{ animal: 'cow' }],
    notes: '10–120 g per head per day (follow specific product concentration).',
    source: 'Published Ruminant Direct-Fed Microbial Reference',
    verified: true,
    pricePerKg: 9200,
  },
  {
    name: 'Free-Choice Cattle Mineral Lick Block',
    category: 'vitamin_mineral_premix',
    benefit: 'Supplies salt, calcium, phosphorus, and trace minerals continuously in the kraal or pen.',
    doseBasis: 'per_head_per_day',
    minDose: null,
    maxDose: null,
    appliesTo: [{ animal: 'cow' }],
    notes: 'Offer free-choice mineral salt lick block with clean water. Follow manufacturer label.',
    source: 'Manufacturer Product Label',
    verified: false,
    pricePerKg: 1400,
  },

  // Pigs & Rabbits (dose = null, "Follow manufacturer label.", verified = false)
  {
    name: 'Swine & Rabbit Probiotic',
    category: 'probiotic',
    benefit: 'Supports healthy gut flora during weaning and reduces post-weaning scours.',
    doseBasis: 'per_kg_feed',
    minDose: null,
    maxDose: null,
    appliesTo: [{ animal: 'pigs' }, { animal: 'rabbit' }],
    notes: 'Follow manufacturer label.',
    source: 'Manufacturer Product Label',
    verified: false,
    pricePerKg: 14000,
  },
  {
    name: 'Swine & Rabbit Multi-Enzyme',
    category: 'enzyme',
    benefit: 'Helps break down fibrous bran, PKC, and offal for better weight gain and cleaner pens.',
    doseBasis: 'per_kg_feed',
    minDose: null,
    maxDose: null,
    appliesTo: [{ animal: 'pigs' }, { animal: 'rabbit' }],
    notes: 'Follow manufacturer label.',
    source: 'Manufacturer Product Label',
    verified: false,
    pricePerKg: 13500,
  },
  {
    name: 'Swine & Rabbit Toxin Binder',
    category: 'toxin_binder',
    benefit: 'Binds mould toxins in stored maize, palm kernel cake, and groundnut cake.',
    doseBasis: 'per_kg_feed',
    minDose: null,
    maxDose: null,
    appliesTo: [{ animal: 'pigs' }, { animal: 'rabbit' }],
    notes: 'Follow manufacturer label.',
    source: 'Manufacturer Product Label',
    verified: false,
    pricePerKg: 4200,
  },
  {
    name: 'Swine & Rabbit Organic Acid',
    category: 'organic_acid',
    benefit: 'Lowers stomach pH in young stock to support protein digestion and limit harmful bacteria.',
    doseBasis: 'per_kg_feed',
    minDose: null,
    maxDose: null,
    appliesTo: [{ animal: 'pigs' }, { animal: 'rabbit' }],
    notes: 'Follow manufacturer label.',
    source: 'Manufacturer Product Label',
    verified: false,
    pricePerKg: 6500,
  },
  {
    name: 'Swine & Rabbit Vitamin-Mineral Premix',
    category: 'vitamin_mineral_premix',
    benefit: 'Provides essential vitamins and trace minerals for bone strength, litter size, and growth.',
    doseBasis: 'per_kg_feed',
    minDose: null,
    maxDose: null,
    appliesTo: [{ animal: 'pigs' }, { animal: 'rabbit' }],
    notes: 'Follow manufacturer label.',
    source: 'Manufacturer Product Label',
    verified: false,
    pricePerKg: 4900,
  },
];

interface SeedVetMedicineItem {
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

export const SEED_VET_MEDICINES: SeedVetMedicineItem[] = [
  // Cattle (verified = true)
  {
    name: 'Ivermectin (Cattle Dewormer)',
    drugClass: 'dewormer',
    animal: 'cow',
    route: 'Injectable (subcutaneous) or Oral',
    minMgPerKgBw: 0.2,
    maxMgPerKgBw: 0.2,
    frequency: 'Every 3–6 months or per veterinary herd schedule',
    withdrawalDaysMeat: 35,
    withdrawalDaysMilkOrEggs: 28,
    warnings: '0.2 mg/kg BW reference. Check label before using in lactating dairy cows producing milk for human consumption.',
    source: 'Merck Veterinary Manual / Bovine Parasitology Reference',
    verified: true,
  },
  {
    name: 'Albendazole (Cattle Dewormer)',
    drugClass: 'dewormer',
    animal: 'cow',
    route: 'Oral drench / bolus',
    minMgPerKgBw: 10,
    maxMgPerKgBw: 10,
    frequency: 'Start and end of rainy season per vet plan',
    withdrawalDaysMeat: 14,
    withdrawalDaysMilkOrEggs: 3,
    warnings: '10 mg/kg BW oral reference. Avoid during the first 45 days of pregnancy.',
    source: 'Merck Veterinary Manual / Bovine Parasitology Reference',
    verified: true,
  },
  {
    name: 'Fenbendazole (Cattle Dewormer)',
    drugClass: 'dewormer',
    animal: 'cow',
    route: 'Oral drench / suspension',
    minMgPerKgBw: 5,
    maxMgPerKgBw: 5,
    frequency: 'Every 3–6 months based on veterinary fecal check',
    withdrawalDaysMeat: 8,
    withdrawalDaysMilkOrEggs: 0,
    warnings: '5 mg/kg BW oral reference. Generally safe in pregnant cows when dosed accurately.',
    source: 'Merck Veterinary Manual / Bovine Parasitology Reference',
    verified: true,
  },
  {
    name: 'Levamisole (Cattle Dewormer)',
    drugClass: 'dewormer',
    animal: 'cow',
    route: 'Oral drench',
    minMgPerKgBw: 7.5,
    maxMgPerKgBw: 7.5,
    frequency: 'Per veterinary guidance',
    withdrawalDaysMeat: 7,
    withdrawalDaysMilkOrEggs: 3,
    warnings: '7.5 mg/kg BW oral reference. Do not exceed dose — narrow safety margin in dehydrated or stressed cattle.',
    source: 'Merck Veterinary Manual / Bovine Parasitology Reference',
    verified: true,
  },

  // Pigs (verified = true for mg/kg BW rows; withdrawal values included)
  {
    name: 'Levamisole (Pigs Dewormer)',
    drugClass: 'dewormer',
    animal: 'pigs',
    route: 'Drinking water',
    minMgPerKgBw: 8,
    maxMgPerKgBw: 8,
    frequency: 'Single medicated water dose; repeat only on vet advice',
    withdrawalDaysMeat: 3,
    withdrawalDaysMilkOrEggs: null,
    warnings: '8 mg/kg BW in drinking water. Meat withdrawal: 3 days before slaughter.',
    source: 'Standard Swine Parasitology Guidelines',
    verified: true,
  },
  {
    name: 'Ivermectin (Pigs — In-Feed Reference)',
    drugClass: 'dewormer',
    animal: 'pigs',
    route: 'In-feed (veterinary prescription course)',
    minMgPerKgBw: 0.1,
    maxMgPerKgBw: 0.1,
    frequency: '7-day veterinary course or per vet instruction',
    withdrawalDaysMeat: 5,
    withdrawalDaysMilkOrEggs: null,
    warnings: 'In-feed ivermectin meat withdrawal: 5 days (injectable products carry longer withdrawal—always confirm label).',
    source: 'Standard Swine Parasitology & Withdrawal Reference',
    verified: true,
  },
  {
    name: 'Fenbendazole (Pigs Dewormer)',
    drugClass: 'dewormer',
    animal: 'pigs',
    route: 'Oral / in-feed',
    minMgPerKgBw: 5,
    maxMgPerKgBw: 5,
    frequency: 'Single or 3-day divided veterinary course',
    withdrawalDaysMeat: 0,
    withdrawalDaysMilkOrEggs: null,
    warnings: 'Fenbendazole meat withdrawal: 0 days at standard oral 5 mg/kg BW reference.',
    source: 'Standard Swine Parasitology & Withdrawal Reference',
    verified: true,
  },
  {
    name: 'Piperazine (Pigs Roundworm Reference)',
    drugClass: 'dewormer',
    animal: 'pigs',
    route: 'Drinking water / oral (follow product label)',
    minMgPerKgBw: null,
    maxMgPerKgBw: null,
    frequency: 'Follow product label and veterinary advice',
    withdrawalDaysMeat: 21,
    withdrawalDaysMilkOrEggs: null,
    warnings: 'Piperazine meat withdrawal: 21 days before slaughter. Check exact salt concentration on bottle.',
    source: 'Standard Swine Parasitology & Withdrawal Reference',
    verified: false,
  },

  // Poultry (Chicken non-laying stages only — NEVER laying birds)
  {
    name: 'Piperazine (Poultry Roundworms)',
    drugClass: 'dewormer',
    animal: 'chicken',
    route: 'Drinking water (follow product label)',
    minMgPerKgBw: null,
    maxMgPerKgBw: null,
    frequency: 'Follow product label under veterinary guidance',
    withdrawalDaysMeat: 14,
    withdrawalDaysMilkOrEggs: null,
    warnings: 'NOT for birds laying eggs for human consumption. Follow exact manufacturer label dose and meat withdrawal period.',
    source: 'Poultry Deworming Label Reference',
    verified: false,
  },

  // Consult a Veterinarian (Rabbits, Ducks, Turkey, Catfish)
  {
    name: 'Consult a Veterinarian (Rabbits)',
    drugClass: 'vet_consultation',
    animal: 'rabbit',
    route: 'Consult a veterinarian',
    minMgPerKgBw: null,
    maxMgPerKgBw: null,
    frequency: 'Only upon veterinary examination',
    withdrawalDaysMeat: null,
    withdrawalDaysMilkOrEggs: null,
    warnings: 'Consult a veterinarian. Rabbits have sensitive cecal digestion; never give unprescribed oral medicines.',
    source: 'Veterinary Clinical Practice Guideline',
    verified: false,
  },
  {
    name: 'Consult a Veterinarian (Ducks)',
    drugClass: 'vet_consultation',
    animal: 'ducks',
    route: 'Consult a veterinarian',
    minMgPerKgBw: null,
    maxMgPerKgBw: null,
    frequency: 'Only upon veterinary examination',
    withdrawalDaysMeat: null,
    withdrawalDaysMilkOrEggs: null,
    warnings: 'Consult a veterinarian. Waterfowl drink heavily and must never receive unprescribed medicated water or piperazine when laying.',
    source: 'Veterinary Clinical Practice Guideline',
    verified: false,
  },
  {
    name: 'Consult a Veterinarian (Turkeys)',
    drugClass: 'vet_consultation',
    animal: 'turkey',
    route: 'Consult a veterinarian',
    minMgPerKgBw: null,
    maxMgPerKgBw: null,
    frequency: 'Only upon veterinary examination',
    withdrawalDaysMeat: null,
    withdrawalDaysMilkOrEggs: null,
    warnings: 'Consult a veterinarian before administering dewormers or coccidiostats to turkeys.',
    source: 'Veterinary Clinical Practice Guideline',
    verified: false,
  },
  {
    name: 'Consult a Veterinarian (Catfish)',
    drugClass: 'vet_consultation',
    animal: 'catfish',
    route: 'Consult a veterinarian / aquaculture specialist',
    minMgPerKgBw: null,
    maxMgPerKgBw: null,
    frequency: 'Only upon fish health & water quality testing',
    withdrawalDaysMeat: null,
    withdrawalDaysMilkOrEggs: null,
    warnings: 'Consult a veterinarian before adding any treatment to pond water or catfish feed.',
    source: 'Aquaculture Veterinary Practice Guideline',
    verified: false,
  },
];

export async function ensureSupplementsAndVetSeeded(): Promise<{
  supplementsCount: number;
  vetMedicinesCount: number;
}> {
  for (const item of SEED_SUPPLEMENTS) {
    await db
      .insert(supplements)
      .values(item)
      .onConflictDoUpdate({
        target: supplements.name,
        set: {
          category: item.category,
          benefit: item.benefit,
          doseBasis: item.doseBasis,
          minDose: item.minDose,
          maxDose: item.maxDose,
          appliesTo: item.appliesTo,
          notes: item.notes,
          source: item.source,
          verified: item.verified,
          pricePerKg: item.pricePerKg,
        },
      });
  }

  for (const med of SEED_VET_MEDICINES) {
    await db
      .insert(vetMedicines)
      .values(med)
      .onConflictDoUpdate({
        target: vetMedicines.name,
        set: {
          drugClass: med.drugClass,
          animal: med.animal,
          route: med.route,
          minMgPerKgBw: med.minMgPerKgBw,
          maxMgPerKgBw: med.maxMgPerKgBw,
          frequency: med.frequency,
          withdrawalDaysMeat: med.withdrawalDaysMeat,
          withdrawalDaysMilkOrEggs: med.withdrawalDaysMilkOrEggs,
          warnings: med.warnings,
          source: med.source,
          verified: med.verified,
        },
      });
  }

  const allSupp = await db.select({ id: supplements.id }).from(supplements);
  const allVet = await db.select({ id: vetMedicines.id }).from(vetMedicines);
  return {
    supplementsCount: allSupp.length,
    vetMedicinesCount: allVet.length,
  };
}
