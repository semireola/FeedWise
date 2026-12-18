import type {
  FormulatedIngredientLine,
  FormulationDeficit,
  FormulationResponse,
  Ingredient,
  NutrientAnalysisLine,
  NutrientRequirement,
} from '../types.ts';
import type { AnimalId } from '../config/animalTemplates.ts';

interface LpConstraint {
  coeffs: number[];
  sense: '<=' | '>=' | '=';
  rhs: number;
}

interface SimplexResult {
  feasible: boolean;
  x: number[];
  objective: number;
}

const EPS = 1e-8;

function solveTwoPhaseSimplex(
  numVars: number,
  costCoeffs: number[],
  rawConstraints: LpConstraint[],
): SimplexResult {
  if (numVars <= 0) {
    return { feasible: false, x: [], objective: Infinity };
  }

  // Normalize RHS >= 0 and scale each constraint row for numerical stability
  const constraints: LpConstraint[] = rawConstraints.map((c) => {
    let coeffs = [...c.coeffs];
    let sense = c.sense;
    let rhs = c.rhs;
    if (rhs < -EPS) {
      coeffs = coeffs.map((v) => -v);
      rhs = -rhs;
      if (sense === '<=') sense = '>=';
      else if (sense === '>=') sense = '<=';
    } else if (rhs < 0) {
      rhs = 0;
    }
    const maxAbs = Math.max(1, Math.abs(rhs), ...coeffs.map((v) => Math.abs(v)));
    return {
      coeffs: coeffs.map((v) => v / maxAbs),
      sense,
      rhs: rhs / maxAbs,
    };
  });

  const m = constraints.length;
  let numSlack = 0;
  let numArtificial = 0;

  const slackCol: number[] = new Array(m).fill(-1);
  const surplusCol: number[] = new Array(m).fill(-1);
  const artCol: number[] = new Array(m).fill(-1);

  for (let i = 0; i < m; i++) {
    const s = constraints[i].sense;
    if (s === '<=') {
      slackCol[i] = numVars + numSlack++;
    } else if (s === '>=') {
      surplusCol[i] = numVars + numSlack++;
    }
  }

  const artStart = numVars + numSlack;
  for (let i = 0; i < m; i++) {
    const s = constraints[i].sense;
    if (s === '>=' || s === '=') {
      artCol[i] = artStart + numArtificial++;
    }
  }

  const totalCols = numVars + numSlack + numArtificial;
  const rhsCol = totalCols;

  // Build tableau: m constraint rows + 1 objective row
  const tableau: number[][] = Array.from({ length: m + 1 }, () =>
    new Array(totalCols + 1).fill(0),
  );
  const basis: number[] = new Array(m).fill(-1);

  for (let i = 0; i < m; i++) {
    const c = constraints[i];
    for (let j = 0; j < numVars; j++) {
      tableau[i][j] = c.coeffs[j];
    }
    if (slackCol[i] !== -1) {
      tableau[i][slackCol[i]] = 1;
      basis[i] = slackCol[i];
    }
    if (surplusCol[i] !== -1) {
      tableau[i][surplusCol[i]] = -1;
    }
    if (artCol[i] !== -1) {
      tableau[i][artCol[i]] = 1;
      basis[i] = artCol[i];
    }
    tableau[i][rhsCol] = c.rhs;
  }

  const pivot = (pRow: number, pCol: number) => {
    const pivVal = tableau[pRow][pCol];
    if (Math.abs(pivVal) < 1e-12) return;
    for (let col = 0; col <= totalCols; col++) {
      tableau[pRow][col] /= pivVal;
    }
    for (let row = 0; row <= m; row++) {
      if (row === pRow) continue;
      const factor = tableau[row][pCol];
      if (Math.abs(factor) < 1e-12) continue;
      for (let col = 0; col <= totalCols; col++) {
        tableau[row][col] -= factor * tableau[pRow][col];
      }
      tableau[row][pCol] = 0;
    }
    basis[pRow] = pCol;
  };

  const runSimplex = (activeCols: number) => {
    const maxIters = 2500;
    for (let iter = 0; iter < maxIters; iter++) {
      // Bland's rule / Dantzig hybrid: pick most negative reduced cost, or first negative on small values
      let enterCol = -1;
      let minReduced = -1e-7;
      for (let col = 0; col < activeCols; col++) {
        if (tableau[m][col] < minReduced) {
          minReduced = tableau[m][col];
          enterCol = col;
        }
      }
      if (enterCol === -1) break;

      let leaveRow = -1;
      let minRatio = Infinity;
      for (let row = 0; row < m; row++) {
        const coeff = tableau[row][enterCol];
        if (coeff > 1e-9) {
          const ratio = Math.max(0, tableau[row][rhsCol]) / coeff;
          if (
            ratio < minRatio - 1e-10 ||
            (Math.abs(ratio - minRatio) <= 1e-10 &&
              leaveRow !== -1 &&
              basis[row] < basis[leaveRow])
          ) {
            minRatio = ratio;
            leaveRow = row;
          }
        }
      }

      if (leaveRow === -1) {
        // Unbounded (should never happen with sum x_i = 1 and x_i >= 0)
        break;
      }
      pivot(leaveRow, enterCol);
    }
  };

  // Phase 1: Minimize sum of artificial variables
  if (numArtificial > 0) {
    for (let col = artStart; col < totalCols; col++) {
      tableau[m][col] = 1;
    }
    // Eliminate basic artificial variables from objective row
    for (let row = 0; row < m; row++) {
      if (basis[row] >= artStart) {
        for (let col = 0; col <= totalCols; col++) {
          tableau[m][col] -= tableau[row][col];
        }
      }
    }

    runSimplex(totalCols);

    const phase1Obj = -tableau[m][rhsCol];
    if (phase1Obj > 1e-5) {
      return { feasible: false, x: new Array(numVars).fill(0), objective: Infinity };
    }

    // Pivot out any remaining zero-valued artificial basic variables
    for (let row = 0; row < m; row++) {
      if (basis[row] >= artStart) {
        let replacement = -1;
        for (let col = 0; col < artStart; col++) {
          if (Math.abs(tableau[row][col]) > 1e-8) {
            replacement = col;
            break;
          }
        }
        if (replacement !== -1) {
          pivot(row, replacement);
        }
      }
    }
  }

  // Phase 2: Minimize actual cost objective
  tableau[m].fill(0);
  for (let j = 0; j < numVars; j++) {
    tableau[m][j] = costCoeffs[j];
  }
  for (let row = 0; row < m; row++) {
    const bCol = basis[row];
    if (bCol >= 0 && bCol < artStart) {
      const cB = tableau[m][bCol];
      if (Math.abs(cB) > 1e-12) {
        for (let col = 0; col < artStart; col++) {
          tableau[m][col] -= cB * tableau[row][col];
        }
        tableau[m][rhsCol] -= cB * tableau[row][rhsCol];
      }
    }
  }

  runSimplex(artStart);

  const x = new Array(numVars).fill(0);
  for (let row = 0; row < m; row++) {
    if (basis[row] >= 0 && basis[row] < numVars) {
      x[basis[row]] = Math.max(0, tableau[row][rhsCol]);
    }
  }

  const objective = costCoeffs.reduce((acc, c, idx) => acc + c * x[idx], 0);
  return { feasible: true, x, objective };
}

interface NutrientSpec {
  key: keyof NutrientRequirement;
  minKey: keyof NutrientRequirement;
  maxKey: keyof NutrientRequirement;
  ingKey: keyof Ingredient;
  label: string;
  unit: string;
  suggestionLow: string;
  suggestionHigh: string;
}

const NUTRIENT_SPECS: NutrientSpec[] = [
  {
    key: 'crudeProteinMin',
    minKey: 'crudeProteinMin',
    maxKey: 'crudeProteinMax',
    ingKey: 'crudeProtein',
    label: 'Crude Protein',
    unit: '%',
    suggestionLow:
      'Add a local high-protein meal such as Soybean Meal (SBM), Groundnut Cake (Kulikuli), Fish Meal, Full-Fat Soya, or BSF Larvae Meal.',
    suggestionHigh:
      'Add a low-protein energy source such as Yellow/White Maize, Sorghum (Guinea Corn), or Cassava Root Meal.',
  },
  {
    key: 'energyMin',
    minKey: 'energyMin',
    maxKey: 'energyMax',
    ingKey: 'energy',
    label: 'Metabolizable Energy',
    unit: 'kcal/kg',
    suggestionLow:
      'Add an energy-dense feedstuff such as Maize, Sorghum (Guinea Corn), Cassava Root Meal, Full-Fat Soya, or Palm Oil.',
    suggestionHigh:
      'Add a lower-energy filler such as Wheat Offal, Maize Offal (Dusa), or Palm Kernel Cake (PKC).',
  },
  {
    key: 'fibreMin',
    minKey: 'fibreMin',
    maxKey: 'fibreMax',
    ingKey: 'fibre',
    label: 'Crude Fibre',
    unit: '%',
    suggestionLow:
      "Add a local fibre source such as Wheat Offal, Maize Offal (Dusa), PKC, or Brewer's Spent Grain (BSG).",
    suggestionHigh:
      'Reduce high-fibre by-products (PKC, Wheat Offal, BSG, Cassava Peels) and add Maize, Sorghum, or Soybean Meal.',
  },
  {
    key: 'fatMin',
    minKey: 'fatMin',
    maxKey: 'fatMax',
    ingKey: 'fat',
    label: 'Crude Fat',
    unit: '%',
    suggestionLow:
      'Add Palm Oil, Full-Fat Soya, BSF Larvae Meal, Rice Bran, Groundnut Cake (Kulikuli), or Fish Meal.',
    suggestionHigh:
      'Reduce high-oil feeds (Palm Oil, BSF Meal, Rice Bran) and rely more on Maize, Sorghum, or Soybean Meal.',
  },
  {
    key: 'calciumMin',
    minKey: 'calciumMin',
    maxKey: 'calciumMax',
    ingKey: 'calcium',
    label: 'Calcium',
    unit: '%',
    suggestionLow:
      'Add a calcium source such as Limestone, Crushed Oyster Shell, or Bone Meal.',
    suggestionHigh: 'Reduce Limestone, Oyster Shell, or Fish Meal inclusion.',
  },
  {
    key: 'phosphorusMin',
    minKey: 'phosphorusMin',
    maxKey: 'phosphorusMax',
    ingKey: 'phosphorus',
    label: 'Phosphorus',
    unit: '%',
    suggestionLow: 'Add Bone Meal, Fish Meal, Rice Bran, or Wheat Offal.',
    suggestionHigh: 'Reduce Bone Meal or Rice Bran inclusion.',
  },
  {
    key: 'lysineMin',
    minKey: 'lysineMin',
    maxKey: 'lysineMax',
    ingKey: 'lysine',
    label: 'Lysine',
    unit: '%',
    suggestionLow:
      'Add Soybean Meal, Full-Fat Soya, Fish Meal, Blood Meal (max 3–4%), or L-Lysine HCl.',
    suggestionHigh: 'Reduce Blood Meal or synthetic L-Lysine.',
  },
  {
    key: 'methionineMin',
    minKey: 'methionineMin',
    maxKey: 'methionineMax',
    ingKey: 'methionine',
    label: 'Methionine',
    unit: '%',
    suggestionLow: 'Add Fish Meal, BSF Larvae Meal, or synthetic DL-Methionine.',
    suggestionHigh: 'Reduce synthetic DL-Methionine.',
  },
];

export interface AntiNutritionalRule {
  maxPct: number;
  reason?: string;
}

export function getSpeciesIngredientCap(
  ing: Pick<Ingredient, 'name' | 'maxInclusionPct'>,
  animal: AnimalId,
  stage: string,
): AntiNutritionalRule {
  const lowerName = ing.name.toLowerCase();
  const baseMax = Math.min(100, Math.max(0, ing.maxInclusionPct));
  const isPoultry = animal === 'chicken' || animal === 'turkey' || animal === 'ducks';

  if (lowerName.includes('blood meal')) {
    return {
      maxPct: Math.min(baseMax, 4),
      reason: 'Strict 3–4% cap on Blood Meal (max 5%) due to low palatability and isoleucine imbalance.',
    };
  }

  if (lowerName.includes('cottonseed') || lowerName.includes('csc')) {
    if (animal === 'cow') {
      return {
        maxPct: Math.min(baseMax, 25),
        reason: 'Up to 25% Cottonseed Cake allowed for adult cattle ruminants.',
      };
    }
    if (animal === 'goat') {
      if (stage === 'kid' || stage === 'weaner') {
        return {
          maxPct: Math.min(baseMax, 10),
          reason: 'Max 10% Cottonseed Cake (CSC) in young goat kids/weaners to limit gossypol risk.',
        };
      }
      return {
        maxPct: Math.min(baseMax, 20),
        reason: 'Up to 20% Cottonseed Cake allowed for mature goats.',
      };
    }
    return {
      maxPct: Math.min(baseMax, 10),
      reason: 'Max 10% Cottonseed Cake (CSC) in non-ruminants to avoid gossypol toxicity.',
    };
  }

  if (lowerName.includes('cassava peel')) {
    if (isPoultry || animal === 'catfish') {
      return {
        maxPct: Math.min(baseMax, 15),
        reason: 'Max 15% Fermented Cassava Peels in poultry/fish due to high fibre and residual cyanide risk.',
      };
    }
    return {
      maxPct: Math.min(baseMax, 30),
      reason: 'Must be fermented 3–5 days and sun-dried; max 30% in pigs, cattle, goats, and rabbits.',
    };
  }

  if (lowerName.includes('cassava')) {
    if (isPoultry) {
      return {
        maxPct: Math.min(baseMax, 25),
        reason: 'Max 25% Cassava Root Meal in poultry to prevent dusty mash, wet litter, and HCN stress.',
      };
    }
    if (animal === 'pigs') {
      return {
        maxPct: Math.min(baseMax, 40),
        reason: 'Max 40% Cassava Root Meal in pig rations when balanced with protein and methionine.',
      };
    }
    return {
      maxPct: Math.min(baseMax, 35),
    };
  }

  if (lowerName.includes('urea')) {
    if (
      (animal !== 'cow' && animal !== 'goat') ||
      (animal === 'cow' && stage === 'calf') ||
      (animal === 'goat' && (stage === 'kid' || stage === 'weaner'))
    ) {
      return {
        maxPct: 0,
        reason: 'Feed-grade urea is toxic to non-ruminants, young calves, and goat kids/weaners without a mature rumen.',
      };
    }
    if (animal === 'goat') {
      return {
        maxPct: Math.min(baseMax, 1.0),
        reason: 'Strict 1.0% max urea safety cap for mature goats.',
      };
    }
    return {
      maxPct: Math.min(baseMax, 1.5),
      reason: 'Strict 1.5% max urea safety cap for adult cattle.',
    };
  }

  return { maxPct: baseMax };
}

function getCatfishPelletSize(stage: string): string {
  switch (stage) {
    case 'fry':
      return '0.5–1.0 mm (Micro-crumble)';
    case 'fingerling':
      return '1.5–2.0 mm pellet';
    case 'juvenile':
      return '3.0–4.0 mm pellet';
    case 'grow_out':
      return '4.5–6.0 mm pellet (6–8 mm above 500 g)';
    case 'broodstock':
      return '6.0–9.0 mm broodstock pellet';
    default:
      return '2.0–4.5 mm pellet';
  }
}

function formatCultureSystemLabel(system?: string): string {
  switch (system) {
    case 'earthen_pond':
      return 'Earthen pond';
    case 'concrete_tank':
      return 'Concrete tank';
    case 'tarpaulin_pond':
      return 'Tarpaulin pond';
    case 'ras':
      return 'RAS (Recirculating system)';
    default:
      return 'Pond / tank';
  }
}

function buildMixingAndFeedingNotes(
  animal: AnimalId,
  purpose: string,
  stage: string,
  batchKg: number,
  lines: FormulatedIngredientLine[],
  answers?: Record<string, string>,
  caPRatio?: number,
): {
  mixingNotes: string[];
  feedingNotes: string[];
  recommendedPelletSize?: string;
  feedRoleLabel?: string;
  roughageRecommendation?: {
    forageExamples: string;
    dailyAmountPerAnimalLabel: string;
    dailyAmountHerdLabel?: string;
    notes: string;
  };
  acidosisWarning?: string;
  estimatedDailyKg?: number;
  estimatedDaysLast?: number;
  estimatedPerAnimalLabel?: string;
} {
  const hasMicros = lines.some(
    (l) => ['Additives', 'Minerals'].includes(l.category) && l.inclusionPct < 3,
  );
  const hasOil = lines.some((l) => l.name.toLowerCase().includes('oil'));
  const hasUrea = lines.some((l) => l.name.toLowerCase().includes('urea'));
  const hasCassava = lines.some((l) => l.name.toLowerCase().includes('cassava'));
  const hasCsc = lines.some((l) => l.name.toLowerCase().includes('cottonseed'));

  const mixingNotes: string[] = [
    `Weigh each ingredient carefully to make an exact ${batchKg} kg batch.`,
  ];

  if (hasMicros) {
    mixingNotes.push(
      'Pre-mix small items (Salt, Premix, L-Lysine, DL-Methionine, and minerals) into 3–5 kg of ground Maize or Sorghum first before blending with the full pile.',
    );
  }
  if (hasUrea) {
    mixingNotes.push(
      'CRITICAL UREA SAFETY: Crush any urea lumps completely and pre-mix thoroughly with dry grain before adding to the batch so no cattle ingest concentrated pockets.',
    );
  }
  if (hasCassava) {
    mixingNotes.push(
      'Ensure cassava chips/peels are properly fermented and sun-dried (crisp, zero moisture) before milling to eliminate hydrocyanic acid (HCN).',
    );
  }
  if (hasCsc) {
    mixingNotes.push(
      'Keep Cottonseed Cake (CSC) within safe limits (<=10% non-ruminants) due to gossypol.',
    );
  }
  if (hasOil) {
    mixingNotes.push(
      'Drizzle Palm / Vegetable Oil slowly over the dry mash while mixing so no clumps form.',
    );
  }

  if (animal === 'cow') {
    mixingNotes.push(
      'Chop grass/hay forage to 2–5 cm lengths if mixing directly into a total ration, or serve the milled concentrate separately in troughs alongside long forage.',
    );
  } else if (animal === 'goat') {
    mixingNotes.push(
      'Coarse-crack grains (do not grind to powdery flour) and mix thoroughly with protein meals and minerals so goats cannot sort fines from coarse pieces.',
    );
  } else if (animal === 'catfish') {
    mixingNotes.push(
      `Grind all ingredients to a fine flour, mix thoroughly with clean warm water (or binder/oil), and extrude/pellet to ${getCatfishPelletSize(stage)}; sun-dry or oven-dry below 10% moisture.`,
    );
  } else {
    mixingNotes.push(
      'Grind grains (Maize, Guinea Corn, or Millet) medium-fine and mix until uniform in color; store in dry, off-floor bags.',
    );
  }

  const feedingNotes: string[] = [];
  let recommendedPelletSize: string | undefined;
  let feedRoleLabel: string | undefined;
  let roughageRecommendation:
    | {
        forageExamples: string;
        dailyAmountPerAnimalLabel: string;
        dailyAmountHerdLabel?: string;
        notes: string;
      }
    | undefined;
  let acidosisWarning: string | undefined;
  let estimatedDailyKg: number | undefined;
  let estimatedDaysLast: number | undefined;
  let estimatedPerAnimalLabel: string | undefined;

  if (animal === 'pigs') {
    const count = Number(answers?.number_of_pigs);
    const avgWeight = Number(answers?.avg_body_weight_kg);

    if (stage === 'piglet') {
      feedingNotes.push(
        'Offer small fresh amounts of creep feed 3–4 times daily in a clean shallow tray from day 7 onward.',
      );
    } else if (stage === 'weaner') {
      feedingNotes.push(
        'Transition gradually over 5 days from creep feed; feed ad libitum or 3 meals/day (~4–5% of body weight).',
      );
    } else if (stage === 'lactating_sow') {
      feedingNotes.push(
        'Feed generously (2 kg base + 0.5 kg per nursing piglet daily) to sustain heavy milk production.',
      );
    } else if (stage === 'pregnant_sow') {
      feedingNotes.push(
        'Limit feed to 2.0–2.5 kg/sow/day during early-mid pregnancy to prevent excess fatness; raise slightly in the final 3 weeks.',
      );
    } else if (stage === 'boar') {
      feedingNotes.push(
        'Feed 2.2–2.8 kg/boar/day depending on body condition and mating workload.',
      );
    } else {
      feedingNotes.push(
        'Provide clean, cool drinking water at all times (pigs drink 2–3 liters per kg of dry feed eaten).',
      );
    }

    if (Number.isFinite(count) && count > 0 && Number.isFinite(avgWeight) && avgWeight > 0) {
      let dailyPct = 0.04;
      if (stage === 'piglet') dailyPct = 0.055;
      else if (stage === 'weaner') dailyPct = 0.048;
      else if (stage === 'grower' || stage === 'gilt_boar_developer') dailyPct = 0.04;
      else if (stage === 'finisher') dailyPct = 0.032;
      else if (stage === 'pregnant_sow' || stage === 'boar') dailyPct = 0.015;
      else if (stage === 'lactating_sow') dailyPct = 0.035;

      const dailyPerPigKg = Math.max(0.2, avgWeight * dailyPct);
      const herdDailyKg = dailyPerPigKg * count;
      const daysLast = batchKg / herdDailyKg;
      estimatedDailyKg = Number(herdDailyKg.toFixed(2));
      estimatedDaysLast = Number(daysLast.toFixed(1));
      estimatedPerAnimalLabel = `~${dailyPerPigKg.toFixed(2)} kg/pig/day`;
      feedingNotes.push(
        `Estimated herd intake for ${count} pigs (${avgWeight} kg avg): ~${herdDailyKg.toFixed(1)} kg/day (~${dailyPerPigKg.toFixed(2)} kg/pig/day). This ${batchKg} kg batch will last roughly ${daysLast.toFixed(1)} days.`,
      );
    }
  } else if (animal === 'chicken' || animal === 'turkey' || animal === 'ducks') {
    const birdCount = Number(answers?.number_of_birds);
    const ageWeeks = Number(answers?.age_weeks);

    if (animal === 'chicken') {
      if (stage === 'layer' || stage === 'pre_lay') {
        feedingNotes.push(
          'Contains limestone/oyster shell for eggshell strength; also keep clean grit or crushed oyster shell available in a separate dish for heavy layers.',
        );
      } else if (stage === 'broiler_starter' || stage === 'broiler_finisher') {
        feedingNotes.push(
          'Provide feed continuously in clean feeders with cool water nearby; raise feeder height to bird back level to prevent wastage.',
        );
      } else {
        feedingNotes.push(
          'Offer fresh dry mash daily and ensure clean drinking water is available at all times.',
        );
      }
    } else if (animal === 'turkey') {
      if (stage === 'poult_starter') {
        feedingNotes.push(
          'Poults need high-protein (26–28% CP) fine mash or crumbles in bright, warm feeders from day 1.',
        );
      } else {
        feedingNotes.push(
          'Keep feeders dry and provide ample drinker space as turkeys grow rapidly.',
        );
      }
    } else if (animal === 'ducks') {
      feedingNotes.push(
        'Ducks eat best when mash is lightly moistened (wet crumble) or pelleted, with deep waterers nearby so they can rinse their bills.',
      );
    }

    if (Number.isFinite(birdCount) && birdCount > 0) {
      const w = Number.isFinite(ageWeeks) && ageWeeks > 0 ? ageWeeks : 4;
      let gramsPerBirdDay = 100;
      if (animal === 'chicken') {
        if (purpose === 'meat') {
          gramsPerBirdDay = w <= 1 ? 25 : w <= 2 ? 50 : w <= 3 ? 85 : w <= 4 ? 120 : w <= 5 ? 155 : 185;
        } else {
          gramsPerBirdDay = w <= 4 ? 30 : w <= 8 ? 50 : w <= 16 ? 75 : 115;
        }
      } else if (animal === 'turkey') {
        gramsPerBirdDay = w <= 2 ? 35 : w <= 4 ? 75 : w <= 8 ? 140 : w <= 12 ? 230 : w <= 16 ? 320 : 380;
      } else if (animal === 'ducks') {
        gramsPerBirdDay = w <= 2 ? 45 : w <= 4 ? 110 : w <= 7 ? 175 : 165;
      }

      const flockDailyKg = (birdCount * gramsPerBirdDay) / 1000;
      const daysLast = batchKg / Math.max(0.1, flockDailyKg);
      estimatedDailyKg = Number(flockDailyKg.toFixed(2));
      estimatedDaysLast = Number(daysLast.toFixed(1));
      estimatedPerAnimalLabel = `~${(gramsPerBirdDay / 1000).toFixed(3)} kg (${gramsPerBirdDay} g)/bird/day`;
      feedingNotes.push(
        `Estimated flock intake for ${birdCount} birds (age ${w} wks): ~${flockDailyKg.toFixed(1)} kg/day (~${gramsPerBirdDay} g/bird/day). This ${batchKg} kg batch will last roughly ${daysLast.toFixed(1)} days.`,
      );
    }
  } else if (animal === 'cow') {
    feedRoleLabel =
      'Concentrate Supplement (always feed alongside free-choice grass, hay, or silage roughage)';
    const cattleCount = Number(answers?.number_of_cattle);
    const avgWeight = Number(answers?.avg_body_weight_kg);
    const milkYield = Number(answers?.daily_milk_yield_litres);

    if (stage === 'calf') {
      feedingNotes.push(
        'Feed as a calf starter supplement alongside clean warm milk/milk replacer and soft quality hay from week 2 onward. Never feed urea to calves.',
      );
    } else if (stage === 'lactating_cow') {
      feedingNotes.push(
        'Serve as a dairy concentrate supplement in 2 equal feeds at milking time alongside unlimited pasture, chopped Napier grass, or legume hay.',
      );
    } else if (stage === 'pregnant_dry_cow') {
      feedingNotes.push(
        'Keep concentrate supplement moderate while offering plenty of dry grass or hay so cows stay fit without over-fattening before calving.',
      );
    } else {
      feedingNotes.push(
        'Cattle are ruminants: use this mix as a concentrate supplement alongside free-choice grass, hay, or silage (minimum 50–60% of total daily dry intake from roughage).',
      );
    }

    if (hasUrea) {
      feedingNotes.push(
        'Introduce this urea-containing supplement gradually over 10–14 days so rumen microbes adapt safely, and provide fresh water continuously.',
      );
    } else {
      feedingNotes.push('Keep clean drinking water and salt/mineral licks accessible at all times.');
    }

    if (Number.isFinite(cattleCount) && cattleCount > 0 && Number.isFinite(avgWeight) && avgWeight > 0) {
      let dailyPerHeadKg = avgWeight * 0.012;
      if (stage === 'calf') {
        dailyPerHeadKg = Math.max(0.6, Math.min(2.5, avgWeight * 0.02));
      } else if (stage === 'lactating_cow') {
        const yieldLitres = Number.isFinite(milkYield) && milkYield > 0 ? milkYield : 12;
        dailyPerHeadKg = Math.max(2.5, 1.5 + yieldLitres * 0.38);
      } else if (stage === 'pregnant_dry_cow') {
        dailyPerHeadKg = Math.max(1.5, avgWeight * 0.006);
      } else if (stage === 'finisher') {
        dailyPerHeadKg = Math.max(3.0, avgWeight * 0.018);
      } else {
        dailyPerHeadKg = Math.max(2.0, avgWeight * 0.012);
      }

      const herdDailyKg = dailyPerHeadKg * cattleCount;
      const daysLast = batchKg / Math.max(0.5, herdDailyKg);
      estimatedDailyKg = Number(herdDailyKg.toFixed(2));
      estimatedDaysLast = Number(daysLast.toFixed(1));
      estimatedPerAnimalLabel = `~${dailyPerHeadKg.toFixed(1)} kg/head/day`;
      const milkText =
        stage === 'lactating_cow' && Number.isFinite(milkYield) && milkYield > 0
          ? ` yielding ${milkYield} L milk/day`
          : '';
      feedingNotes.push(
        `Estimated concentrate allowance for ${cattleCount} cattle (${avgWeight} kg avg${milkText}): ~${herdDailyKg.toFixed(1)} kg/day (~${dailyPerHeadKg.toFixed(1)} kg/head/day). This ${batchKg} kg batch lasts roughly ${daysLast.toFixed(1)} days alongside roughage.`,
      );
    }
  } else if (animal === 'goat') {
    feedRoleLabel =
      'Goat Concentrate Supplement (feed alongside daily forage/roughage — not a complete feed)';

    const goatCount = Number(answers?.number_of_goats);
    const rawBw = Number(answers?.avg_body_weight_kg);
    const avgWeight = Number.isFinite(rawBw) && rawBw > 0 ? rawBw : 25;
    const milkYield = Number(answers?.daily_milk_yield_litres);
    const feedingSystem = answers?.feeding_system || 'semi_intensive';

    // Check high-starch grain/cassava share for acidosis precaution
    const grainPct = lines
      .filter((l) =>
        /maize|sorghum|millet|cassava root/i.test(l.name),
      )
      .reduce((acc, l) => acc + l.inclusionPct, 0);

    if (grainPct >= 45) {
      acidosisWarning = `Acidosis Risk Warning (${grainPct.toFixed(1)}% grain/starch in concentrate): Too much grain or sudden ration jumps can cause dangerous rumen acidosis and bloat. Always offer hay or grass BEFORE grain, split into 2 equal meals, and step up concentrate slowly over 7–10 days.`;
    } else {
      acidosisWarning =
        'Rumen Acidosis Precaution: Never feed concentrate alone on an empty stomach. Feed adequate long-stem forage/browse daily and introduce any concentrate changes over 7–10 days.';
    }

    if (stage === 'kid') {
      feedingNotes.push(
        'Creep concentrate for kids alongside dam milk (or replacer) and clean, tender browse leaves from week 2. Never feed urea to goat kids.',
      );
    } else if (stage === 'weaner') {
      feedingNotes.push(
        'Transition weaners smoothly over 7–10 days while keeping soft hay or browse available all day. Urea is excluded for weaners.',
      );
    } else if (stage === 'lactating_doe') {
      feedingNotes.push(
        'Split dairy/nursing doe concentrate into 2 meals (morning and evening milking) alongside unlimited green forage or legume hay.',
      );
    } else if (stage === 'pregnant_doe') {
      feedingNotes.push(
        'Keep concentrate moderate in early-mid pregnancy so does stay fit without excess fat; raise slightly in the final 4 weeks before kidding.',
      );
    } else if (stage === 'breeding_buck') {
      feedingNotes.push(
        'Keep concentrate controlled and balanced (~2:1 Ca:P) with plenty of grass/browse and clean water to keep breeding bucks active and prevent urinary stones.',
      );
    } else {
      feedingNotes.push(
        'Goats are browsing ruminants: serve this mix strictly as a concentrate supplement alongside daily cut grass, browse leaves, or hay.',
      );
    }

    if (
      caPRatio != null &&
      ['growing_doe', 'pregnant_doe', 'lactating_doe', 'breeding_buck'].includes(stage)
    ) {
      feedingNotes.push(
        `Mineral Balance: Formulated Ca:P ratio is ${caPRatio.toFixed(2)}:1 (target ~2:1 for does and bucks).`,
      );
    }

    feedingNotes.push(acidosisWarning);

    if (hasUrea) {
      feedingNotes.push(
        'Introduce this urea-containing supplement gradually over 10–14 days, ensure uniform mixing with zero lumps, and supply clean water 24/7.',
      );
    } else {
      feedingNotes.push(
        'Provide clean, fresh drinking water and a free-choice small-ruminant mineral lick at all times.',
      );
    }

    // Roughage recommendation scaled by body weight (~8-12% BW fresh cut forage, or ~2.2-3.2% BW dry hay)
    const freshLow = Math.max(0.5, avgWeight * 0.08);
    const freshHigh = Math.max(0.8, avgWeight * 0.12);
    const hayLow = Math.max(0.15, avgWeight * 0.022);
    const hayHigh = Math.max(0.25, avgWeight * 0.032);
    const validCount = Number.isFinite(goatCount) && goatCount > 0;

    const systemRoughageNote =
      feedingSystem === 'intensive'
        ? 'Intensive (confined): Cut-and-carry wilted grass and browse 2–3 times daily in raised hay racks to keep feed clean off the pen floor.'
        : feedingSystem === 'free_grazing'
          ? 'Free grazing: Pasture and bush browse supply most daily roughage; offer supplemental hay or cut leaves in the pen at night.'
          : 'Semi-intensive: Combine 4–6 hours of daytime grazing/browse with fresh cut grass or hay overnight.';

    roughageRecommendation = {
      forageExamples:
        'Guinea grass (Panicum maximum), elephant / Napier grass, wilted cassava or Leucaena / Gliricidia browse leaves, or legume/grass hay',
      dailyAmountPerAnimalLabel: `${freshLow.toFixed(1)}–${freshHigh.toFixed(1)} kg fresh forage/goat/day (or ${hayLow.toFixed(2)}–${hayHigh.toFixed(2)} kg dry hay)`,
      dailyAmountHerdLabel: validCount
        ? `${(freshLow * goatCount).toFixed(1)}–${(freshHigh * goatCount).toFixed(1)} kg fresh forage/herd/day (${goatCount} goats)`
        : undefined,
      notes: systemRoughageNote,
    };

    // Concentrate allowance by stage & feeding system (Intensive highest > Semi-intensive moderate > Free grazing lowest)
    const systemKey =
      feedingSystem === 'intensive' || feedingSystem === 'free_grazing'
        ? feedingSystem
        : 'semi_intensive';

    const stageBwRates: Record<string, Record<'intensive' | 'semi_intensive' | 'free_grazing', number>> = {
      kid: { intensive: 0.022, semi_intensive: 0.015, free_grazing: 0.009 },
      weaner: { intensive: 0.024, semi_intensive: 0.016, free_grazing: 0.010 },
      grower: { intensive: 0.020, semi_intensive: 0.013, free_grazing: 0.008 },
      finisher: { intensive: 0.025, semi_intensive: 0.016, free_grazing: 0.010 },
      growing_doe: { intensive: 0.019, semi_intensive: 0.013, free_grazing: 0.008 },
      pregnant_doe: { intensive: 0.018, semi_intensive: 0.012, free_grazing: 0.007 },
      lactating_doe: { intensive: 0.018, semi_intensive: 0.012, free_grazing: 0.007 },
      breeding_buck: { intensive: 0.015, semi_intensive: 0.010, free_grazing: 0.006 },
    };

    const rateTable = stageBwRates[stage] ?? stageBwRates.grower;
    let dailyPerGoatKg = Math.max(0.08, avgWeight * rateTable[systemKey]);

    if (stage === 'lactating_doe') {
      const yieldLitres = Number.isFinite(milkYield) && milkYield > 0 ? milkYield : 1.5;
      const milkMultiplier =
        systemKey === 'intensive' ? 0.35 : systemKey === 'semi_intensive' ? 0.25 : 0.15;
      dailyPerGoatKg = Math.max(0.25, dailyPerGoatKg + yieldLitres * milkMultiplier);
    }

    if (validCount) {
      const herdDailyKg = dailyPerGoatKg * goatCount;
      const daysLast = batchKg / Math.max(0.08, herdDailyKg);
      estimatedDailyKg = Number(herdDailyKg.toFixed(2));
      estimatedDaysLast = Number(daysLast.toFixed(1));
      estimatedPerAnimalLabel = `~${dailyPerGoatKg.toFixed(2)} kg/goat/day`;
      const sysLabel =
        systemKey === 'intensive'
          ? 'Intensive'
          : systemKey === 'free_grazing'
            ? 'Free grazing'
            : 'Semi-intensive';
      const milkText =
        stage === 'lactating_doe' && Number.isFinite(milkYield) && milkYield > 0
          ? ` yielding ${milkYield} L milk/day`
          : '';
      feedingNotes.push(
        `Daily Concentrate Allowance (${sysLabel} · ${goatCount} goats @ ${avgWeight} kg avg${milkText}): ~${dailyPerGoatKg.toFixed(2)} kg/goat/day (${herdDailyKg.toFixed(2)} kg/herd/day). This ${batchKg} kg batch lasts ~${daysLast.toFixed(1)} days alongside ${roughageRecommendation.dailyAmountPerAnimalLabel}.`,
      );
    } else {
      estimatedPerAnimalLabel = `~${dailyPerGoatKg.toFixed(2)} kg/goat/day`;
    }
  } else if (animal === 'rabbit') {
    const rabbitCount = Number(answers?.number_of_rabbits);
    const avgWeight = Number(answers?.avg_body_weight_kg);

    if (stage === 'kit_weaner') {
      feedingNotes.push(
        'High crude fibre (>=14%) protects newly weaned rabbits from bloating and diarrhea; transition slowly onto new feed over 5–7 days.',
      );
    } else if (stage === 'lactating_doe') {
      feedingNotes.push(
        'Feed lactating does freely so they produce rich milk for kits without losing body condition.',
      );
    } else if (stage === 'buck' || stage === 'pregnant_doe') {
      feedingNotes.push(
        'Measure daily pellets/mash to avoid excess abdominal fat that can reduce fertility or kindle ease.',
      );
    } else {
      feedingNotes.push(
        'Serve dry mash or pellets in tip-proof crocks and supplement with clean, wilted hay or grass.',
      );
    }

    feedingNotes.push(
      'Rabbits require fresh water 24 hours a day (water intake is roughly twice their dry feed weight).',
    );

    if (Number.isFinite(rabbitCount) && rabbitCount > 0 && Number.isFinite(avgWeight) && avgWeight > 0) {
      let pctBw = 0.045;
      if (stage === 'kit_weaner') pctBw = 0.055;
      else if (stage === 'lactating_doe') pctBw = 0.065;
      else if (stage === 'buck' || stage === 'pregnant_doe') pctBw = 0.035;
      const dailyPerRabbitG = Math.max(45, avgWeight * pctBw * 1000);
      const colonyDailyKg = (dailyPerRabbitG * rabbitCount) / 1000;
      const daysLast = batchKg / Math.max(0.1, colonyDailyKg);
      estimatedDailyKg = Number(colonyDailyKg.toFixed(2));
      estimatedDaysLast = Number(daysLast.toFixed(1));
      estimatedPerAnimalLabel = `~${(dailyPerRabbitG / 1000).toFixed(3)} kg (${Math.round(dailyPerRabbitG)} g)/rabbit/day`;
      feedingNotes.push(
        `Estimated intake for ${rabbitCount} rabbits (${avgWeight} kg avg): ~${colonyDailyKg.toFixed(2)} kg/day (~${Math.round(dailyPerRabbitG)} g/rabbit/day). This ${batchKg} kg batch lasts roughly ${daysLast.toFixed(1)} days.`,
      );
    }
  } else if (animal === 'catfish') {
    recommendedPelletSize = getCatfishPelletSize(stage);
    const fishCount = Number(answers?.number_of_fish);
    const avgWeightG = Number(answers?.avg_weight_g);
    const systemLabel = formatCultureSystemLabel(answers?.culture_system);

    feedingNotes.push(
      `Recommended pellet size for ${stage.replace(/_/g, ' ')}: ${recommendedPelletSize}. Feed slowly in small broadcasts so fish consume all pellets within 10–15 minutes.`,
    );

    if (answers?.culture_system === 'ras' || answers?.culture_system === 'concrete_tank' || answers?.culture_system === 'tarpaulin_pond') {
      feedingNotes.push(
        `${systemLabel}: Rely 100% on complete balanced feed, avoid overfeeding to protect water ammonia levels, and siphon or exchange water regularly.`,
      );
    } else {
      feedingNotes.push(
        `${systemLabel}: Natural pond plankton helps supplement young fish, but maintain regular feeding schedules morning and late afternoon when dissolved oxygen is highest.`,
      );
    }

    if (Number.isFinite(fishCount) && fishCount > 0 && Number.isFinite(avgWeightG) && avgWeightG > 0) {
      const biomassKg = (fishCount * avgWeightG) / 1000;
      let ratePct = 3.0;
      if (stage === 'fry' || avgWeightG < 3) ratePct = 7.0;
      else if (stage === 'fingerling' || avgWeightG < 20) ratePct = 5.0;
      else if (stage === 'juvenile' || avgWeightG < 120) ratePct = 3.5;
      else if (stage === 'broodstock') ratePct = 2.0;
      else ratePct = 2.5;

      const dailyFeedKg = biomassKg * (ratePct / 100);
      const daysLast = batchKg / Math.max(0.05, dailyFeedKg);
      estimatedDailyKg = Number(dailyFeedKg.toFixed(2));
      estimatedDaysLast = Number(daysLast.toFixed(1));
      estimatedPerAnimalLabel = `${biomassKg.toFixed(1)} kg fish biomass (~${ratePct}%/day)`;
      feedingNotes.push(
        `Estimated feeding for ${fishCount.toLocaleString()} fish (${avgWeightG} g avg = ${biomassKg.toFixed(1)} kg biomass at ~${ratePct}%/day): ~${dailyFeedKg.toFixed(2)} kg/day. This ${batchKg} kg batch lasts roughly ${daysLast.toFixed(1)} days.`,
      );
    }
  } else {
    feedingNotes.push(
      `Serve fresh feed daily tailored to ${purpose.replace(/_/g, ' ')} (${stage.replace(/_/g, ' ')}) and keep clean water available at all times.`,
    );
  }

  return {
    mixingNotes,
    feedingNotes,
    recommendedPelletSize,
    feedRoleLabel,
    roughageRecommendation,
    acidosisWarning,
    estimatedDailyKg,
    estimatedDaysLast,
    estimatedPerAnimalLabel,
  };
}

function diagnoseInfeasibility(
  candidates: Ingredient[],
  requirement: NutrientRequirement,
): { reason: string; deficits: FormulationDeficit[]; suggestions: string[] } {
  const n = candidates.length;
  const lower = candidates.map((c) => Math.max(0, c.minInclusionPct) / 100);
  const upper = candidates.map((c) => Math.min(100, c.maxInclusionPct) / 100);

  const sumLower = lower.reduce((a, b) => a + b, 0);
  const sumUpper = upper.reduce((a, b) => a + b, 0);

  if (sumUpper < 1 - 1e-5) {
    const maxPct = Math.round(sumUpper * 1000) / 10;
    return {
      reason: `Your chosen ingredients can only safely cover ${maxPct}% of a feed mix because of maximum inclusion limits (need 100%).`,
      deficits: [
        {
          nutrient: 'Total Mix Capacity',
          direction: 'bound',
          actual: maxPct,
          target: '100%',
          unit: '%',
        },
      ],
      suggestions: [
        'Add a primary energy or protein base such as Yellow Maize, Soybean Meal, or Wheat Offal so the mix can reach 100%.',
      ],
    };
  }

  if (sumLower > 1 + 1e-5) {
    return {
      reason: 'Combined minimum inclusion limits exceed 100% for the chosen ingredients.',
      deficits: [],
      suggestions: ['Remove duplicate additives or include standard bulk grains.'],
    };
  }

  // Soft-slack LP: minimize total normalized violations subject to sum(x) = 1 and l_i <= x_i <= u_i
  // Variables: y_0..y_{n-1} (shifted x_i - l_i), followed by 2 slack vars per nutrient (lowSlack, highSlack)
  const numNutrients = NUTRIENT_SPECS.length;
  const totalVars = n + numNutrients * 2;
  const cost = new Array(totalVars).fill(0);
  const constraints: LpConstraint[] = [];

  // sum(y_i) = 1 - sumLower
  const sumCoeffs = new Array(totalVars).fill(0);
  for (let j = 0; j < n; j++) sumCoeffs[j] = 1;
  constraints.push({ coeffs: sumCoeffs, sense: '=', rhs: 1 - sumLower });

  // y_i <= u_i - l_i
  for (let j = 0; j < n; j++) {
    if (upper[j] < 1 - 1e-6) {
      const coeffs = new Array(totalVars).fill(0);
      coeffs[j] = 1;
      constraints.push({ coeffs, sense: '<=', rhs: Math.max(0, upper[j] - lower[j]) });
    }
  }

  // Nutrient soft constraints
  NUTRIENT_SPECS.forEach((spec, k) => {
    const baseVal = candidates.reduce(
      (acc, ing, j) => acc + Number(ing[spec.ingKey]) * lower[j],
      0,
    );
    const minReq = requirement[spec.minKey] as number | null;
    const maxReq = requirement[spec.maxKey] as number | null;
    const scale = spec.ingKey === 'energy' ? 1000 : 1;

    if (minReq !== null) {
      const coeffs = new Array(totalVars).fill(0);
      for (let j = 0; j < n; j++) {
        coeffs[j] = Number(candidates[j][spec.ingKey]);
      }
      const lowSlackIdx = n + k * 2;
      coeffs[lowSlackIdx] = 1;
      cost[lowSlackIdx] = 100 / scale;
      constraints.push({ coeffs, sense: '>=', rhs: minReq - baseVal });
    }

    if (maxReq !== null) {
      const coeffs = new Array(totalVars).fill(0);
      for (let j = 0; j < n; j++) {
        coeffs[j] = Number(candidates[j][spec.ingKey]);
      }
      const highSlackIdx = n + k * 2 + 1;
      coeffs[highSlackIdx] = -1;
      cost[highSlackIdx] = 100 / scale;
      constraints.push({ coeffs, sense: '<=', rhs: maxReq - baseVal });
    }
  });

  const diagRes = solveTwoPhaseSimplex(totalVars, cost, constraints);
  const bestX = candidates.map((_, j) => lower[j] + (diagRes.x[j] ?? 0));

  const deficits: FormulationDeficit[] = [];
  const suggestionSet = new Set<string>();

  for (const spec of NUTRIENT_SPECS) {
    const actual = candidates.reduce(
      (acc, ing, j) => acc + Number(ing[spec.ingKey]) * bestX[j],
      0,
    );
    const minReq = requirement[spec.minKey] as number | null;
    const maxReq = requirement[spec.maxKey] as number | null;

    if (minReq !== null && actual < minReq - 1e-3) {
      deficits.push({
        nutrient: spec.label,
        direction: 'low',
        actual: Number(actual.toFixed(2)),
        target: `>= ${minReq}`,
        unit: spec.unit,
      });
      suggestionSet.add(spec.suggestionLow);
    } else if (maxReq !== null && actual > maxReq + 1e-3) {
      deficits.push({
        nutrient: spec.label,
        direction: 'high',
        actual: Number(actual.toFixed(2)),
        target: `<= ${maxReq}`,
        unit: spec.unit,
      });
      suggestionSet.add(spec.suggestionHigh);
    }
  }

  return {
    reason:
      deficits.length > 0
        ? 'These selected ingredients alone cannot meet all nutrient targets for this stage.'
        : 'The selected ingredient constraints conflict with each other for this stage.',
    deficits,
    suggestions:
      suggestionSet.size > 0
        ? Array.from(suggestionSet)
        : ['Include a broader balance of energy grains, protein meals, and mineral sources.'],
  };
}

export function formulateFeed(params: {
  animal: AnimalId;
  purpose: string;
  stage: string;
  batchKg: number;
  allIngredients: Ingredient[];
  requirement: NutrientRequirement;
  availableIngredients?: Array<{ id: number }>;
  answers?: Record<string, string>;
}): FormulationResponse {
  const {
    animal,
    purpose,
    stage,
    batchKg,
    allIngredients,
    requirement,
    availableIngredients,
    answers,
  } = params;

  const isCustomMode = Boolean(availableIngredients && availableIngredients.length > 0);
  const excludedUnsuitableNames: string[] = [];

  let candidates: Ingredient[] = [];

  const isBlockedForStage = (ing: Ingredient): boolean => {
    if (!ing.suitableFor.includes(animal)) return true;
    // Calves (<3 months) and goat kids/weaners do not yet have a mature rumen: block Feed-Grade Urea
    if (
      ing.name.toLowerCase().includes('urea') &&
      ((animal === 'cow' && stage === 'calf') ||
        (animal === 'goat' && (stage === 'kid' || stage === 'weaner')))
    ) {
      return true;
    }
    return false;
  };

  if (isCustomMode && availableIngredients) {
    const selectedIds = new Set<number>(availableIngredients.map((item) => item.id));

    for (const ing of allIngredients) {
      if (!selectedIds.has(ing.id)) continue;
      if (isBlockedForStage(ing)) {
        excludedUnsuitableNames.push(ing.name);
        continue;
      }
      candidates.push(ing);
    }
  } else {
    candidates = allIngredients.filter((ing) => !isBlockedForStage(ing));
  }

  if (candidates.length === 0) {
    return {
      feasible: false,
      animal,
      purpose,
      stage,
      batchKg,
      ingredientMode: isCustomMode ? 'custom' : 'auto',
      excludedUnsuitableNames,
      reason:
        excludedUnsuitableNames.length > 0
          ? `Selected ingredients (${excludedUnsuitableNames.join(', ')}) are not suitable for ${animal} (${stage.replace(/_/g, ' ')}).`
          : 'No suitable ingredients were selected.',
      deficits: [],
      suggestions: [
        'Choose suitable energy, protein, and mineral ingredients for this animal or switch to automatic selection.',
      ],
    };
  }

  // Cattle are ruminants: require a roughage/forage component in the formulation
  const minForageShare = animal === 'cow' ? (stage === 'calf' ? 0.08 : 0.15) : 0;
  const forageIndices =
    animal === 'cow'
      ? candidates
          .map((ing, idx) => (ing.category === 'Forage & Roughage' ? idx : -1))
          .filter((idx) => idx >= 0)
      : [];

  if (animal === 'cow' && forageIndices.length === 0) {
    return {
      feasible: false,
      animal,
      purpose,
      stage,
      batchKg,
      ingredientMode: isCustomMode ? 'custom' : 'auto',
      excludedUnsuitableNames,
      reason:
        'Cattle are ruminants and require a roughage/forage component in their ration, which none of your selected ingredients provide.',
      deficits: [
        {
          nutrient: 'Forage / Roughage Inclusion',
          direction: 'low',
          actual: 0,
          target: `>= ${Math.round(minForageShare * 100)}%`,
          unit: '%',
        },
      ],
      suggestions: [
        'Add Napier / Elephant Grass Forage or Legume Hay (Stylosanthes / Alfalfa) to supply essential ruminant roughage.',
      ],
    };
  }

  const n = candidates.length;
  const lower = candidates.map((c) => Math.max(0, c.minInclusionPct) / 100);
  const upper = candidates.map(
    (c) => getSpeciesIngredientCap(c, animal, stage).maxPct / 100,
  );
  const sumLower = lower.reduce((a, b) => a + b, 0);
  const sumUpper = upper.reduce((a, b) => a + b, 0);

  if (sumLower > 1 + 1e-5 || sumUpper < 1 - 1e-5 || lower.some((l, i) => l > upper[i] + 1e-5)) {
    const diag = diagnoseInfeasibility(candidates, requirement);
    return {
      feasible: false,
      animal,
      purpose,
      stage,
      batchKg,
      ingredientMode: isCustomMode ? 'custom' : 'auto',
      excludedUnsuitableNames,
      ...diag,
    };
  }

  // Build standard LP in shifted variables y_j = x_j - l_j >= 0
  const constraints: LpConstraint[] = [];

  // 1) sum(y_j) = 1 - sumLower
  constraints.push({
    coeffs: new Array(n).fill(1),
    sense: '=',
    rhs: 1 - sumLower,
  });

  // 2) y_j <= u_j - l_j
  for (let j = 0; j < n; j++) {
    if (upper[j] < 1 - 1e-6) {
      const coeffs = new Array(n).fill(0);
      coeffs[j] = 1;
      constraints.push({
        coeffs,
        sense: '<=',
        rhs: Math.max(0, upper[j] - lower[j]),
      });
    }
  }

  // 3) Species-specific roughage & ruminant safety constraints
  if (animal === 'cow' && forageIndices.length > 0) {
    const baseForage = forageIndices.reduce((acc, idx) => acc + lower[idx], 0);
    const forageCoeffs = new Array(n).fill(0);
    for (const idx of forageIndices) forageCoeffs[idx] = 1;
    constraints.push({
      coeffs: forageCoeffs,
      sense: '>=',
      rhs: minForageShare - baseForage,
    });

    // Hard ruminant urea safety cap <= 1.5%
    candidates.forEach((ing, idx) => {
      if (ing.name.toLowerCase().includes('urea')) {
        const ureaCap = Math.min(0.015, upper[idx]);
        const ureaCoeffs = new Array(n).fill(0);
        ureaCoeffs[idx] = 1;
        constraints.push({
          coeffs: ureaCoeffs,
          sense: '<=',
          rhs: Math.max(0, ureaCap - lower[idx]),
        });
      }
    });
  }

  // Goat ruminant safety constraints: urea <= 1.0%, high-starch grain/cassava cap, and ~2:1 Ca:P for does & bucks
  if (animal === 'goat') {
    candidates.forEach((ing, idx) => {
      if (ing.name.toLowerCase().includes('urea')) {
        const ureaCap = Math.min(0.01, upper[idx]);
        const ureaCoeffs = new Array(n).fill(0);
        ureaCoeffs[idx] = 1;
        constraints.push({
          coeffs: ureaCoeffs,
          sense: '<=',
          rhs: Math.max(0, ureaCap - lower[idx]),
        });
      }
    });

    // Limit high-starch cereal grains + cassava root meal to max 62% of concentrate to reduce acidosis risk
    const starchIndices = candidates
      .map((ing, idx) =>
        /maize|sorghum|millet|cassava root/i.test(ing.name) &&
        !ing.name.toLowerCase().includes('offal')
          ? idx
          : -1,
      )
      .filter((idx) => idx >= 0);

    if (starchIndices.length > 0) {
      const maxStarchShare = stage === 'breeding_buck' ? 0.5 : 0.62;
      const baseStarch = starchIndices.reduce((acc, idx) => acc + lower[idx], 0);
      const starchCoeffs = new Array(n).fill(0);
      for (const idx of starchIndices) starchCoeffs[idx] = 1;
      constraints.push({
        coeffs: starchCoeffs,
        sense: '<=',
        rhs: Math.max(0, maxStarchShare - baseStarch),
      });
    }

    // Keep Ca:P ratio ~2:1 (1.75:1 to 2.30:1) for does and bucks
    if (
      stage === 'growing_doe' ||
      stage === 'pregnant_doe' ||
      stage === 'lactating_doe' ||
      stage === 'breeding_buck'
    ) {
      const minRatio = 1.75;
      const maxRatio = 2.3;
      const baseMinDiff = candidates.reduce(
        (acc, ing, j) => acc + (ing.calcium - minRatio * ing.phosphorus) * lower[j],
        0,
      );
      const baseMaxDiff = candidates.reduce(
        (acc, ing, j) => acc + (ing.calcium - maxRatio * ing.phosphorus) * lower[j],
        0,
      );
      constraints.push({
        coeffs: candidates.map((ing) => ing.calcium - minRatio * ing.phosphorus),
        sense: '>=',
        rhs: -baseMinDiff,
      });
      constraints.push({
        coeffs: candidates.map((ing) => ing.calcium - maxRatio * ing.phosphorus),
        sense: '<=',
        rhs: -baseMaxDiff,
      });
    }
  }

  // 4) Nutrient min/max constraints (rabbits enforce strict min crude fibre in every stage)
  for (const spec of NUTRIENT_SPECS) {
    const baseVal = candidates.reduce(
      (acc, ing, j) => acc + Number(ing[spec.ingKey]) * lower[j],
      0,
    );
    let minReq = requirement[spec.minKey] as number | null;
    const maxReq = requirement[spec.maxKey] as number | null;

    if (animal === 'rabbit' && spec.ingKey === 'fibre') {
      minReq = Math.max(12, minReq ?? 12);
    }

    if (minReq !== null) {
      constraints.push({
        coeffs: candidates.map((ing) => Number(ing[spec.ingKey])),
        sense: '>=',
        rhs: minReq - baseVal,
      });
    }
    if (maxReq !== null) {
      constraints.push({
        coeffs: candidates.map((ing) => Number(ing[spec.ingKey])),
        sense: '<=',
        rhs: maxReq - baseVal,
      });
    }
  }

  // Internal preference weights favor common staple grains/forage over excessive synthetics/oils
  const objectiveCoeffs = candidates.map((c) =>
    c.defaultPricePerKg > 0 ? c.defaultPricePerKg : 1,
  );
  const lpRes = solveTwoPhaseSimplex(n, objectiveCoeffs, constraints);

  if (!lpRes.feasible) {
    const diag = diagnoseInfeasibility(candidates, requirement);
    return {
      feasible: false,
      animal,
      purpose,
      stage,
      batchKg,
      ingredientMode: isCustomMode ? 'custom' : 'auto',
      excludedUnsuitableNames,
      ...diag,
    };
  }

  // Recover x_j = l_j + y_j
  const rawX = candidates.map((_, j) => Math.max(0, lower[j] + (lpRes.x[j] ?? 0)));
  const totalX = rawX.reduce((a, b) => a + b, 0);
  const x = totalX > 0 ? rawX.map((v) => v / totalX) : rawX;

  // Build ingredient output rows (omit unused 0% ingredients)
  const lines: FormulatedIngredientLine[] = [];
  for (let j = 0; j < n; j++) {
    const pct = x[j] * 100;
    if (pct < 0.01) continue;
    const weightKg = Number(((pct / 100) * batchKg).toFixed(3));
    lines.push({
      ingredientId: candidates[j].id,
      name: candidates[j].name,
      category: candidates[j].category,
      inclusionPct: Number(pct.toFixed(2)),
      weightKg,
    });
  }

  lines.sort((a, b) => b.inclusionPct - a.inclusionPct);

  // Nutrient analysis vs requirement
  const nutrientAnalysis: NutrientAnalysisLine[] = NUTRIENT_SPECS.map((spec) => {
    const actualRaw = candidates.reduce(
      (acc, ing, j) => acc + Number(ing[spec.ingKey]) * x[j],
      0,
    );
    const decimals = spec.ingKey === 'energy' ? 0 : 2;
    const actual = Number(actualRaw.toFixed(decimals));
    const minReq = requirement[spec.minKey] as number | null;
    const maxReq = requirement[spec.maxKey] as number | null;

    let status: 'met' | 'low' | 'high' = 'met';
    if (minReq !== null && actualRaw < minReq - 1e-2) status = 'low';
    else if (maxReq !== null && actualRaw > maxReq + 1e-2) status = 'high';

    return {
      key: spec.ingKey,
      label: spec.label,
      unit: spec.unit,
      actual,
      min: minReq,
      max: maxReq,
      status,
    };
  });

  const totalCa = candidates.reduce((acc, ing, j) => acc + Number(ing.calcium) * x[j], 0);
  const totalP = candidates.reduce((acc, ing, j) => acc + Number(ing.phosphorus) * x[j], 0);
  const caPRatio = totalP > 0 ? Number((totalCa / totalP).toFixed(2)) : undefined;

  const {
    mixingNotes,
    feedingNotes,
    recommendedPelletSize,
    feedRoleLabel,
    roughageRecommendation,
    acidosisWarning,
    estimatedDailyKg,
    estimatedDaysLast,
    estimatedPerAnimalLabel,
  } = buildMixingAndFeedingNotes(animal, purpose, stage, batchKg, lines, answers, caPRatio);

  return {
    feasible: true,
    animal,
    purpose,
    stage,
    batchKg,
    ingredientMode: isCustomMode ? 'custom' : 'auto',
    excludedUnsuitableNames,
    recommendedPelletSize,
    feedRoleLabel,
    roughageRecommendation,
    acidosisWarning,
    caPRatio,
    estimatedDailyKg,
    estimatedDaysLast,
    estimatedPerAnimalLabel,
    ingredients: lines,
    nutrientAnalysis,
    mixingNotes,
    feedingNotes,
    requirementNotes: requirement.notes,
    requirementVerified: requirement.verified ?? true,
  };
}
