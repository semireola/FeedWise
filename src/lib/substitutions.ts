import type { AnimalId } from '../config/animalTemplates.ts';
import type {
  FormulatedIngredientLine,
  Ingredient,
  NutrientAnalysisLine,
  NutrientRequirement,
} from '../types.ts';
import { getSpeciesIngredientCap } from './formulate.ts';

export type SubstitutionRole = 'protein' | 'energy' | 'fibre' | 'calcium';

export interface SubstitutionStepItem {
  ingredientId: number;
  name: string;
  role: 'removed' | 'primary_substitute' | 'secondary_booster' | 'batch_balancer';
  deltaKg: number; // negative for removed/trimmed, positive for added
  rationale: string;
}

export interface NutrientComparisonRow {
  key: string;
  label: string;
  unit: string;
  before: number;
  after: number;
  diff: number;
}

export interface SubstitutionPlan {
  feasible: boolean;
  animal: AnimalId;
  stage: string;
  batchKg: number;
  sourceIngredient: Ingredient;
  targetIngredient: Ingredient;
  replaceKg: number;
  primaryRole: SubstitutionRole;
  rawEquivalentKg: number;
  wasCapped: boolean;
  capReason?: string;
  safetyWarnings: string[];
  mathSummary: string;
  steps: SubstitutionStepItem[];
  updatedLines?: FormulatedIngredientLine[];
  updatedNutrientAnalysis?: NutrientAnalysisLine[];
  nutrientImpact?: NutrientComparisonRow[];
  errorMessage?: string;
}

function getPrimaryRole(ing: Ingredient): SubstitutionRole {
  if (ing.category === 'Minerals' && ing.calcium >= 15) return 'calcium';
  if (ing.category === 'Protein' || ing.crudeProtein >= 20) return 'protein';
  if (ing.category === 'Energy' || (ing.energy >= 2400 && ing.fibre < 9)) return 'energy';
  return 'fibre';
}

function isIngredientSuitable(ing: Ingredient, animal: AnimalId, stage: string): boolean {
  if (!ing.suitableFor.includes(animal)) return false;
  if (
    ing.name.toLowerCase().includes('urea') &&
    ((animal === 'cow' && stage === 'calf') ||
      (animal === 'goat' && (stage === 'kid' || stage === 'weaner')))
  ) {
    return false;
  }
  return true;
}

export function getSuggestedSubstitutes(
  source: Ingredient,
  allIngredients: Ingredient[],
  animal: AnimalId,
  stage: string,
): Ingredient[] {
  const role = getPrimaryRole(source);
  return allIngredients
    .filter((ing) => {
      if (ing.id === source.id) return false;
      if (!isIngredientSuitable(ing, animal, stage)) return false;
      const cap = getSpeciesIngredientCap(ing, animal, stage).maxPct;
      if (cap <= 0) return false;
      if (ing.category === 'Additives' && ing.crudeProtein < 20) return false;
      return true;
    })
    .sort((a, b) => {
      const aRole = getPrimaryRole(a);
      const bRole = getPrimaryRole(b);
      const aMatch = aRole === role ? 0 : 1;
      const bMatch = bRole === role ? 0 : 1;
      if (aMatch !== bMatch) return aMatch - bMatch;
      // Within protein, prefer common plant/insect/animal meals matching closer CP
      if (role === 'protein') {
        return (
          Math.abs(a.crudeProtein - source.crudeProtein) -
          Math.abs(b.crudeProtein - source.crudeProtein)
        );
      }
      if (role === 'energy') {
        return Math.abs(a.energy - source.energy) - Math.abs(b.energy - source.energy);
      }
      if (role === 'calcium') {
        return Math.abs(a.calcium - source.calcium) - Math.abs(b.calcium - source.calcium);
      }
      return Math.abs(a.fibre - source.fibre) - Math.abs(b.fibre - source.fibre);
    });
}

function pickSecondaryBooster(params: {
  role: SubstitutionRole;
  allIngredients: Ingredient[];
  animal: AnimalId;
  stage: string;
  excludeIds: Set<number>;
  preferredId?: number;
  currentBatchMap: Map<number, number>;
  batchKg: number;
}): Ingredient | null {
  const {
    role,
    allIngredients,
    animal,
    stage,
    excludeIds,
    preferredId,
    currentBatchMap,
    batchKg,
  } = params;

  const eligible = allIngredients.filter((ing) => {
    if (excludeIds.has(ing.id)) return false;
    if (!isIngredientSuitable(ing, animal, stage)) return false;
    const capKg = (getSpeciesIngredientCap(ing, animal, stage).maxPct / 100) * batchKg;
    const alreadyKg = currentBatchMap.get(ing.id) ?? 0;
    return capKg - alreadyKg > 0.5;
  });

  if (preferredId) {
    const preferred = eligible.find((ing) => ing.id === preferredId);
    if (preferred) return preferred;
  }

  if (role === 'protein') {
    const priorityPatterns = [
      'groundnut cake',
      'fish meal',
      'black soldier fly',
      'soybean meal',
      'full-fat soya',
      'cottonseed',
    ];
    for (const pat of priorityPatterns) {
      const found = eligible.find((ing) => ing.name.toLowerCase().includes(pat));
      if (found) return found;
    }
    return (
      eligible
        .filter((ing) => ing.crudeProtein >= 22)
        .sort((a, b) => b.crudeProtein - a.crudeProtein)[0] ?? null
    );
  }

  if (role === 'energy') {
    const priorityPatterns = ['maize', 'sorghum', 'millet', 'full-fat soya'];
    for (const pat of priorityPatterns) {
      const found = eligible.find((ing) => ing.name.toLowerCase().includes(pat));
      if (found) return found;
    }
    return (
      eligible
        .filter((ing) => ing.energy >= 2400)
        .sort((a, b) => b.energy - a.energy)[0] ?? null
    );
  }

  if (role === 'calcium') {
    return (
      eligible.find(
        (ing) =>
          ing.calcium >= 20 &&
          (ing.name.toLowerCase().includes('limestone') ||
            ing.name.toLowerCase().includes('oyster')),
      ) ?? null
    );
  }

  return null;
}

function pickFillerToAdd(params: {
  allIngredients: Ingredient[];
  animal: AnimalId;
  stage: string;
  excludeIds: Set<number>;
  preferredFillerId?: number;
  currentBatchMap: Map<number, number>;
  batchKg: number;
  preferEnergyFiller: boolean;
}): Ingredient | null {
  const {
    allIngredients,
    animal,
    stage,
    excludeIds,
    preferredFillerId,
    currentBatchMap,
    batchKg,
    preferEnergyFiller,
  } = params;

  const eligible = allIngredients.filter((ing) => {
    if (excludeIds.has(ing.id)) return false;
    if (!isIngredientSuitable(ing, animal, stage)) return false;
    if (ing.category === 'Additives' || ing.category === 'Minerals') return false;
    const capKg = (getSpeciesIngredientCap(ing, animal, stage).maxPct / 100) * batchKg;
    const alreadyKg = currentBatchMap.get(ing.id) ?? 0;
    return capKg - alreadyKg > 0.25;
  });

  if (preferredFillerId) {
    const found = eligible.find((ing) => ing.id === preferredFillerId);
    if (found) return found;
  }

  const priorityPatterns = preferEnergyFiller
    ? ['maize offal', 'yellow / white maize', 'maize', 'sorghum', 'wheat offal', 'rice bran']
    : ['wheat offal', 'maize offal', 'yellow / white maize', 'maize', 'sorghum', 'palm kernel'];

  for (const pat of priorityPatterns) {
    const found = eligible.find((ing) => ing.name.toLowerCase().includes(pat));
    if (found) return found;
  }

  return eligible[0] ?? null;
}

export function calculateIngredientSubstitution(params: {
  animal: AnimalId;
  stage: string;
  batchKg: number;
  sourceIngredient: Ingredient;
  targetIngredient: Ingredient;
  replaceKg: number;
  allIngredients: Ingredient[];
  currentLines?: FormulatedIngredientLine[];
  requirementAnalysis?: NutrientAnalysisLine[];
  requirement?: NutrientRequirement | null;
  preferredSecondaryId?: number;
  preferredFillerId?: number;
}): SubstitutionPlan {
  const {
    animal,
    stage,
    batchKg,
    sourceIngredient,
    targetIngredient,
    replaceKg,
    allIngredients,
    currentLines,
    requirementAnalysis,
    requirement,
    preferredSecondaryId,
    preferredFillerId,
  } = params;

  const safetyWarnings: string[] = [];
  const primaryRole = getPrimaryRole(sourceIngredient);

  if (sourceIngredient.id === targetIngredient.id) {
    return {
      feasible: false,
      animal,
      stage,
      batchKg,
      sourceIngredient,
      targetIngredient,
      replaceKg,
      primaryRole,
      rawEquivalentKg: replaceKg,
      wasCapped: false,
      safetyWarnings: [],
      mathSummary: 'Choose a different ingredient to replace with.',
      steps: [],
      errorMessage: 'Source and substitute ingredients must be different.',
    };
  }

  if (!isIngredientSuitable(targetIngredient, animal, stage)) {
    return {
      feasible: false,
      animal,
      stage,
      batchKg,
      sourceIngredient,
      targetIngredient,
      replaceKg,
      primaryRole,
      rawEquivalentKg: 0,
      wasCapped: true,
      safetyWarnings: [
        `${targetIngredient.name} is not safe or suitable for ${animal} (${stage.replace(/_/g, ' ')}).`,
      ],
      mathSummary: `${targetIngredient.name} cannot be used for this livestock stage.`,
      steps: [],
      errorMessage: `${targetIngredient.name} is unsuitable for ${animal} (${stage.replace(/_/g, ' ')}).`,
    };
  }

  // Build map of current batch weights (empty map if standalone calculator)
  const batchMap = new Map<number, number>();
  if (currentLines) {
    for (const line of currentLines) {
      batchMap.set(line.ingredientId, line.weightKg);
    }
  }

  const ingById = new Map<number, Ingredient>(allIngredients.map((i) => [i.id, i]));
  const safeReplaceKg = Math.min(batchKg, Math.max(0.1, Number(replaceKg.toFixed(2))));

  // 1) Compute primary nutrient contribution of the removed ingredient
  let nutrientLabel = 'Crude Protein';
  let nutrientUnit = 'kg CP';
  let sourceNutrientAmount = 0;
  let targetNutrientConcentration = 0;

  if (primaryRole === 'protein') {
    nutrientLabel = 'Crude Protein';
    nutrientUnit = 'kg CP';
    sourceNutrientAmount = (safeReplaceKg * sourceIngredient.crudeProtein) / 100;
    targetNutrientConcentration = targetIngredient.crudeProtein / 100;
  } else if (primaryRole === 'energy') {
    nutrientLabel = 'Metabolizable Energy';
    nutrientUnit = 'kcal ME';
    sourceNutrientAmount = safeReplaceKg * sourceIngredient.energy;
    targetNutrientConcentration = targetIngredient.energy;
  } else if (primaryRole === 'calcium') {
    nutrientLabel = 'Calcium';
    nutrientUnit = 'kg Ca';
    sourceNutrientAmount = (safeReplaceKg * sourceIngredient.calcium) / 100;
    targetNutrientConcentration = targetIngredient.calcium / 100;
  } else {
    nutrientLabel = 'Metabolizable Energy';
    nutrientUnit = 'kcal ME';
    sourceNutrientAmount = safeReplaceKg * Math.max(1000, sourceIngredient.energy);
    targetNutrientConcentration = Math.max(1000, targetIngredient.energy);
  }

  if (targetNutrientConcentration <= 0) {
    return {
      feasible: false,
      animal,
      stage,
      batchKg,
      sourceIngredient,
      targetIngredient,
      replaceKg: safeReplaceKg,
      primaryRole,
      rawEquivalentKg: 0,
      wasCapped: false,
      safetyWarnings: [
        `${targetIngredient.name} does not supply ${nutrientLabel} to replace ${sourceIngredient.name}.`,
      ],
      mathSummary: `${targetIngredient.name} cannot replace ${sourceIngredient.name} on a ${nutrientLabel} basis.`,
      steps: [],
      errorMessage: `${targetIngredient.name} supplies 0 ${nutrientLabel}. Pick a ${primaryRole} feedstuff instead.`,
    };
  }

  const rawEquivalentKg = sourceNutrientAmount / targetNutrientConcentration;

  // 2) Enforce biological & anti-nutritional maximum inclusion limit
  const targetCapRule = getSpeciesIngredientCap(targetIngredient, animal, stage);
  const maxBatchTargetKg = (targetCapRule.maxPct / 100) * batchKg;
  const existingTargetKg = batchMap.get(targetIngredient.id) ?? 0;
  const availableHeadroomKg = Math.max(0, maxBatchTargetKg - existingTargetKg);

  // Also ensure total added cannot exceed batchKg (or in standalone mode, leave room if needed)
  let primaryAddedKg = rawEquivalentKg;
  let wasCapped = false;
  let capReason: string | undefined;

  if (rawEquivalentKg > availableHeadroomKg + 0.01) {
    primaryAddedKg = availableHeadroomKg;
    wasCapped = true;
    capReason =
      targetCapRule.reason ??
      `Max ${targetCapRule.maxPct}% safe inclusion limit for ${targetIngredient.name} (${maxBatchTargetKg.toFixed(2)} kg per ${batchKg} kg batch).`;
    safetyWarnings.push(capReason);
  }

  primaryAddedKg = Number(primaryAddedKg.toFixed(2));
  const targetSuppliedNutrient = primaryAddedKg * targetNutrientConcentration;
  const remainingNutrientDeficit = Math.max(0, sourceNutrientAmount - targetSuppliedNutrient);

  // Also check secondary protein gap when replacing maize/grain with low-protein cassava
  const proteinBefore = (safeReplaceKg * sourceIngredient.crudeProtein) / 100;
  const proteinFromPrimary = (primaryAddedKg * targetIngredient.crudeProtein) / 100;
  const energyProteinGapKg =
    primaryRole === 'energy' && proteinBefore - proteinFromPrimary > 0.25
      ? proteinBefore - proteinFromPrimary
      : 0;

  const steps: SubstitutionStepItem[] = [
    {
      ingredientId: sourceIngredient.id,
      name: sourceIngredient.name,
      role: 'removed',
      deltaKg: -safeReplaceKg,
      rationale:
        primaryRole === 'energy'
          ? `Supplies ${Math.round(sourceNutrientAmount).toLocaleString()} kcal ME (${sourceIngredient.energy} kcal/kg) and ${proteinBefore.toFixed(2)} kg CP`
          : `Supplies ${sourceNutrientAmount.toFixed(2)} ${nutrientUnit} (${primaryRole === 'protein' ? `${sourceIngredient.crudeProtein}% CP` : `${sourceIngredient.calcium}% Ca`})`,
    },
    {
      ingredientId: targetIngredient.id,
      name: targetIngredient.name,
      role: 'primary_substitute',
      deltaKg: primaryAddedKg,
      rationale: wasCapped
        ? `Capped at ${primaryAddedKg.toFixed(2)} kg (${targetCapRule.maxPct}% max safe limit; raw match was ${rawEquivalentKg.toFixed(2)} kg)`
        : `Exact ${nutrientLabel} match (${rawEquivalentKg.toFixed(2)} kg vs ${safeReplaceKg.toFixed(2)} kg removed — not 1:1)`,
    },
  ];

  // 3) Secondary protein/energy companion if primary was capped
  let secondaryAddedKg = 0;
  const excludeIds = new Set<number>([sourceIngredient.id, targetIngredient.id]);
  let secondaryIng: Ingredient | null = null;

  if (remainingNutrientDeficit > (primaryRole === 'energy' ? 250 : 0.05)) {
    secondaryIng = pickSecondaryBooster({
      role: primaryRole,
      allIngredients,
      animal,
      stage,
      excludeIds,
      preferredId: preferredSecondaryId,
      currentBatchMap: batchMap,
      batchKg,
    });

    if (secondaryIng) {
      excludeIds.add(secondaryIng.id);
      const secConc =
        primaryRole === 'protein'
          ? secondaryIng.crudeProtein / 100
          : primaryRole === 'energy'
            ? secondaryIng.energy
            : secondaryIng.calcium / 100;

      if (secConc > 0) {
        const secRawKg = remainingNutrientDeficit / secConc;
        const secCap = getSpeciesIngredientCap(secondaryIng, animal, stage);
        const secMaxHeadroom = Math.max(
          0,
          (secCap.maxPct / 100) * batchKg - (batchMap.get(secondaryIng.id) ?? 0),
        );
        secondaryAddedKg = Number(Math.min(secRawKg, secMaxHeadroom).toFixed(2));
        if (secondaryAddedKg > 0.01) {
          steps.push({
            ingredientId: secondaryIng.id,
            name: secondaryIng.name,
            role: 'secondary_booster',
            deltaKg: secondaryAddedKg,
            rationale: `Covers remaining ${(secondaryAddedKg * secConc).toFixed(primaryRole === 'energy' ? 0 : 2)} ${nutrientUnit} safely below cap`,
          });
        }
        if (secRawKg > secMaxHeadroom + 0.05) {
          safetyWarnings.push(
            `Even with ${secondaryIng.name}, batch protein/nutrient headroom is tight; consider splitting replacement across two protein sources.`,
          );
        }
      }
    } else {
      safetyWarnings.push(
        `No secondary ${primaryRole} meal available to cover the remaining ${remainingNutrientDeficit.toFixed(2)} ${nutrientUnit}.`,
      );
    }
  }

  // Bone Meal -> Limestone/Oyster Shell warning for Phosphorus loss
  if (
    sourceIngredient.phosphorus >= 5 &&
    targetIngredient.phosphorus < 1
  ) {
    safetyWarnings.push(
      `${sourceIngredient.name} supplies ${sourceIngredient.phosphorus}% Phosphorus whereas ${targetIngredient.name} has ${targetIngredient.phosphorus}% P — ensure DCP or Fish Meal/Wheat Offal covers Phosphorus.`,
    );
  }

  // Cassava / CSC / Sorghum local warnings
  if (energyProteinGapKg > 0.25) {
    safetyWarnings.push(
      `Replacing ${sourceIngredient.name} with ${targetIngredient.name} lowers Crude Protein by ~${energyProteinGapKg.toFixed(2)} kg in this batch — pair with Soybean Meal, GNC (Kulikuli), or Fish Meal.`,
    );
  }
  if (
    targetIngredient.name.toLowerCase().includes('cassava peel') ||
    targetIngredient.name.toLowerCase().includes('cassava root')
  ) {
    safetyWarnings.push(
      'Ensure cassava is fermented/sun-dried crisp to eliminate HCN and avoid dusty mash.',
    );
  }
  if (targetIngredient.name.toLowerCase().includes('cottonseed') && animal !== 'cow') {
    safetyWarnings.push(
      'Cottonseed Cake (CSC) is strictly capped at 10% max for non-ruminants to prevent gossypol toxicity.',
    );
  }

  // 4) Constant batch weight balancer (deltaKg = removed - added)
  let netSpaceKg = Number((safeReplaceKg - (primaryAddedKg + secondaryAddedKg)).toFixed(2));

  // Build updated batch map if we have currentLines
  const updatedMap = new Map<number, number>(batchMap);
  if (currentLines) {
    const currSrc = updatedMap.get(sourceIngredient.id) ?? 0;
    const remainingSrc = Number(Math.max(0, currSrc - safeReplaceKg).toFixed(2));
    if (remainingSrc <= 0.01) updatedMap.delete(sourceIngredient.id);
    else updatedMap.set(sourceIngredient.id, remainingSrc);

    updatedMap.set(
      targetIngredient.id,
      Number(((updatedMap.get(targetIngredient.id) ?? 0) + primaryAddedKg).toFixed(2)),
    );
    if (secondaryIng && secondaryAddedKg > 0.01) {
      updatedMap.set(
        secondaryIng.id,
        Number(((updatedMap.get(secondaryIng.id) ?? 0) + secondaryAddedKg).toFixed(2)),
      );
    }
  }

  if (netSpaceKg > 0.02) {
    // Substitute + booster weighs less -> add filler (Wheat Offal, Maize Offal/Dusa, or Maize)
    const energyAfter =
      primaryAddedKg * targetIngredient.energy +
      (secondaryIng ? secondaryAddedKg * secondaryIng.energy : 0);
    const energyShortfall = sourceIngredient.energy * safeReplaceKg - energyAfter;

    const filler = pickFillerToAdd({
      allIngredients,
      animal,
      stage,
      excludeIds,
      preferredFillerId,
      currentBatchMap: updatedMap,
      batchKg,
      preferEnergyFiller: energyShortfall > 1500,
    });

    if (filler) {
      const fillerCapKg = (getSpeciesIngredientCap(filler, animal, stage).maxPct / 100) * batchKg;
      const fillerCurrent = updatedMap.get(filler.id) ?? 0;
      const canAddFiller = currentLines
        ? Math.min(netSpaceKg, Math.max(0, fillerCapKg - fillerCurrent))
        : netSpaceKg;
      const addAmt = Number(canAddFiller.toFixed(2));
      if (addAmt > 0.01) {
        if (currentLines) {
          updatedMap.set(filler.id, Number((fillerCurrent + addAmt).toFixed(2)));
        }
        steps.push({
          ingredientId: filler.id,
          name: filler.name,
          role: 'batch_balancer',
          deltaKg: addAmt,
          rationale: `Fills remaining ${addAmt.toFixed(2)} kg so total batch stays exactly ${batchKg} kg`,
        });
        netSpaceKg = Number((netSpaceKg - addAmt).toFixed(2));
      }
    }

    // If any tiny residual remains in batch mode, adjust a secondary grain/byproduct
    if (currentLines && netSpaceKg > 0.02) {
      const fallback = allIngredients.find(
        (ing) =>
          !excludeIds.has(ing.id) &&
          isIngredientSuitable(ing, animal, stage) &&
          ing.category !== 'Additives' &&
          ing.category !== 'Minerals' &&
          (getSpeciesIngredientCap(ing, animal, stage).maxPct / 100) * batchKg -
            (updatedMap.get(ing.id) ?? 0) >=
            netSpaceKg,
      );
      if (fallback) {
        updatedMap.set(
          fallback.id,
          Number(((updatedMap.get(fallback.id) ?? 0) + netSpaceKg).toFixed(2)),
        );
        steps.push({
          ingredientId: fallback.id,
          name: fallback.name,
          role: 'batch_balancer',
          deltaKg: netSpaceKg,
          rationale: `Balances remaining ${netSpaceKg.toFixed(2)} kg to keep ${batchKg} kg constant`,
        });
        netSpaceKg = 0;
      }
    }
  } else if (netSpaceKg < -0.02) {
    // Substitute + booster weighs more -> trim existing filler/base grain so total stays constant
    let toTrim = Number(Math.abs(netSpaceKg).toFixed(2));
    if (currentLines) {
      const trimCandidates = Array.from(updatedMap.entries())
        .map(([id, kg]) => ({ ing: ingById.get(id), kg }))
        .filter(
          (item): item is { ing: Ingredient; kg: number } =>
            Boolean(item.ing) &&
            item.ing!.id !== targetIngredient.id &&
            item.ing!.id !== secondaryIng?.id &&
            item.ing!.category !== 'Additives' &&
            item.ing!.category !== 'Minerals' &&
            item.kg > 0.2,
        )
        .sort((a, b) => {
          const priority = (name: string) => {
            const l = name.toLowerCase();
            if (l.includes('wheat offal') || l.includes('maize offal') || l.includes('dusa')) return 0;
            if (l.includes('pkc') || l.includes('rice bran')) return 1;
            if (l.includes('maize') || l.includes('sorghum')) return 2;
            return 3;
          };
          const diff = priority(a.ing.name) - priority(b.ing.name);
          return diff !== 0 ? diff : b.kg - a.kg;
        });

      for (const cand of trimCandidates) {
        if (toTrim <= 0.01) break;
        const cut = Number(Math.min(toTrim, Math.max(0, cand.kg - 0.1)).toFixed(2));
        if (cut <= 0.01) continue;
        const left = Number((cand.kg - cut).toFixed(2));
        if (left <= 0.01) updatedMap.delete(cand.ing.id);
        else updatedMap.set(cand.ing.id, left);
        steps.push({
          ingredientId: cand.ing.id,
          name: cand.ing.name,
          role: 'batch_balancer',
          deltaKg: -cut,
          rationale: `Reduced by ${cut.toFixed(2)} kg to offset heavier substitute and keep ${batchKg} kg constant`,
        });
        toTrim = Number((toTrim - cut).toFixed(2));
      }
    } else {
      // Standalone calculator: explain exact trim on preferred filler or base grain
      const filler = pickFillerToAdd({
        allIngredients,
        animal,
        stage,
        excludeIds,
        preferredFillerId,
        currentBatchMap: updatedMap,
        batchKg,
        preferEnergyFiller: false,
      });
      if (filler) {
        steps.push({
          ingredientId: filler.id,
          name: filler.name,
          role: 'batch_balancer',
          deltaKg: -toTrim,
          rationale: `Reduce ${filler.name} (or base grain) by ${toTrim.toFixed(2)} kg so total batch stays ${batchKg} kg`,
        });
      }
    }
  }

  // Build plain-English math summary
  const summaryParts: string[] = [];
  if (primaryRole === 'protein') {
    summaryParts.push(
      `${safeReplaceKg.toFixed(2)} kg ${sourceIngredient.name} (${sourceIngredient.crudeProtein}% CP) provides ${sourceNutrientAmount.toFixed(2)} kg protein. Matching with ${targetIngredient.name} (${targetIngredient.crudeProtein}% CP) needs ${rawEquivalentKg.toFixed(2)} kg`,
    );
  } else if (primaryRole === 'energy') {
    summaryParts.push(
      `${safeReplaceKg.toFixed(2)} kg ${sourceIngredient.name} (${sourceIngredient.energy} kcal/kg) supplies ${Math.round(sourceNutrientAmount).toLocaleString()} kcal ME. Matching with ${targetIngredient.name} (${targetIngredient.energy} kcal/kg) needs ${rawEquivalentKg.toFixed(2)} kg`,
    );
  } else {
    summaryParts.push(
      `${safeReplaceKg.toFixed(2)} kg ${sourceIngredient.name} matches ${rawEquivalentKg.toFixed(2)} kg of ${targetIngredient.name}`,
    );
  }

  if (wasCapped) {
    summaryParts[0] += `, but is capped at ${primaryAddedKg.toFixed(2)} kg (${targetCapRule.maxPct}% max safety limit)`;
  }
  if (secondaryIng && secondaryAddedKg > 0) {
    summaryParts.push(
      `+ ${secondaryAddedKg.toFixed(2)} kg ${secondaryIng.name} makes up the remaining ${nutrientLabel}`,
    );
  }
  const balancerStep = steps.find((s) => s.role === 'batch_balancer');
  if (balancerStep) {
    const verb = balancerStep.deltaKg >= 0 ? 'Add' : 'Reduce';
    summaryParts.push(
      `${verb} ${Math.abs(balancerStep.deltaKg).toFixed(2)} kg ${balancerStep.name} to keep the ${batchKg} kg batch constant`,
    );
  }
  const mathSummary = `${summaryParts.join('. ')}.`;

  // 5) Recompute full updated batch lines and nutrient analysis when operating on an actual batch
  let updatedLines: FormulatedIngredientLine[] | undefined;
  let updatedNutrientAnalysis: NutrientAnalysisLine[] | undefined;
  let nutrientImpact: NutrientComparisonRow[] | undefined;

  if (currentLines) {
    const rawTotal = Array.from(updatedMap.values()).reduce((a, b) => a + b, 0);
    const scale = rawTotal > 0 ? batchKg / rawTotal : 1;

    updatedLines = Array.from(updatedMap.entries())
      .map(([id, kg]) => {
        const ing = ingById.get(id);
        if (!ing) return null;
        const scaledKg = Number((kg * scale).toFixed(3));
        const pct = Number(((scaledKg / batchKg) * 100).toFixed(2));
        return {
          ingredientId: ing.id,
          name: ing.name,
          category: ing.category,
          inclusionPct: pct,
          weightKg: scaledKg,
        };
      })
      .filter((row): row is FormulatedIngredientLine => row !== null && row.inclusionPct >= 0.01)
      .sort((a, b) => b.inclusionPct - a.inclusionPct);

    const calcProfile = (lines: FormulatedIngredientLine[]) => {
      const totalKg = lines.reduce((s, l) => s + l.weightKg, 0) || batchKg;
      const sumWeighted = (getter: (ing: Ingredient) => number) =>
        lines.reduce((acc, l) => {
          const ing = ingById.get(l.ingredientId);
          return acc + (ing ? getter(ing) * (l.weightKg / totalKg) : 0);
        }, 0);

      return {
        crudeProtein: sumWeighted((i) => i.crudeProtein),
        energy: sumWeighted((i) => i.energy),
        fibre: sumWeighted((i) => i.fibre),
        fat: sumWeighted((i) => i.fat),
        calcium: sumWeighted((i) => i.calcium),
        phosphorus: sumWeighted((i) => i.phosphorus),
        lysine: sumWeighted((i) => i.lysine),
        methionine: sumWeighted((i) => i.methionine),
      };
    };

    const beforeProfile = calcProfile(currentLines);
    const afterProfile = calcProfile(updatedLines);

    const metrics: Array<{
      key: keyof typeof beforeProfile;
      label: string;
      unit: string;
      decimals: number;
    }> = [
      { key: 'crudeProtein', label: 'Crude Protein', unit: '%', decimals: 2 },
      { key: 'energy', label: 'Metabolizable Energy', unit: 'kcal/kg', decimals: 0 },
      { key: 'fibre', label: 'Crude Fibre', unit: '%', decimals: 2 },
      { key: 'fat', label: 'Crude Fat', unit: '%', decimals: 2 },
      { key: 'calcium', label: 'Calcium', unit: '%', decimals: 2 },
      { key: 'phosphorus', label: 'Phosphorus', unit: '%', decimals: 2 },
    ];

    nutrientImpact = metrics.map((m) => {
      const b = Number(beforeProfile[m.key].toFixed(m.decimals));
      const a = Number(afterProfile[m.key].toFixed(m.decimals));
      return {
        key: m.key,
        label: m.label,
        unit: m.unit,
        before: b,
        after: a,
        diff: Number((a - b).toFixed(m.decimals)),
      };
    });

    if (requirementAnalysis && requirementAnalysis.length > 0) {
      updatedNutrientAnalysis = requirementAnalysis.map((orig) => {
        const key = orig.key as keyof typeof afterProfile;
        const rawVal = afterProfile[key] ?? orig.actual;
        const decimals = orig.key === 'energy' ? 0 : 2;
        const actual = Number(rawVal.toFixed(decimals));
        const minReq = requirement
          ? ((requirement as unknown as Record<string, number | null>)[`${orig.key}Min`] ?? orig.min)
          : orig.min;
        const maxReq = requirement
          ? ((requirement as unknown as Record<string, number | null>)[`${orig.key}Max`] ?? orig.max)
          : orig.max;

        let status: 'met' | 'low' | 'high' = 'met';
        if (minReq !== null && rawVal < minReq - 1e-2) status = 'low';
        else if (maxReq !== null && rawVal > maxReq + 1e-2) status = 'high';

        return {
          ...orig,
          actual,
          min: minReq,
          max: maxReq,
          status,
        };
      });
    }
  }

  return {
    feasible: true,
    animal,
    stage,
    batchKg,
    sourceIngredient,
    targetIngredient,
    replaceKg: safeReplaceKg,
    primaryRole,
    rawEquivalentKg: Number(rawEquivalentKg.toFixed(2)),
    wasCapped,
    capReason,
    safetyWarnings,
    mathSummary,
    steps,
    updatedLines,
    updatedNutrientAnalysis,
    nutrientImpact,
  };
}
