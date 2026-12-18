import { and, asc, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  ingredients,
  nutrientRequirements,
  profiles,
  savedFormulas,
  supplements,
  vetMedicines,
  type SavedFormulaResultJson,
  type SupplementAppliesToRule,
} from './schema.ts';
import { ensureSeedData } from './seed.ts';
import { ensureSupplementsAndVetSeeded } from './seedSupplements.ts';

const INITIAL_ADMIN_EMAIL = (
  process.env['ADMIN_EMAIL'] || 'semireolaoluwa123@gmail.com'
).toLowerCase();

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.toLowerCase() === INITIAL_ADMIN_EMAIL;
}

let seedOncePromise: Promise<void> | null = null;

export async function ensureSeededLazily(): Promise<void> {
  if (!seedOncePromise) {
    seedOncePromise = (async () => {
      const existing = await db
        .select({ id: ingredients.id })
        .from(ingredients)
        .where(eq(ingredients.name, 'Palm / Vegetable Oil'))
        .limit(1);
      const existingTurkey = await db
        .select({ id: nutrientRequirements.id })
        .from(nutrientRequirements)
        .where(
          and(
            eq(nutrientRequirements.animal, 'turkey'),
            eq(nutrientRequirements.purpose, 'meat'),
            eq(nutrientRequirements.stage, 'poult_starter'),
          ),
        )
        .limit(1);
      const existingChicken = await db
        .select({ id: nutrientRequirements.id })
        .from(nutrientRequirements)
        .where(
          and(
            eq(nutrientRequirements.animal, 'chicken'),
            eq(nutrientRequirements.purpose, 'egg'),
            eq(nutrientRequirements.stage, 'layer'),
          ),
        )
        .limit(1);
      const existingDucks = await db
        .select({ id: nutrientRequirements.id })
        .from(nutrientRequirements)
        .where(
          and(
            eq(nutrientRequirements.animal, 'ducks'),
            eq(nutrientRequirements.purpose, 'egg'),
            eq(nutrientRequirements.stage, 'layer_breeder'),
          ),
        )
        .limit(1);
      const existingCow = await db
        .select({ id: nutrientRequirements.id })
        .from(nutrientRequirements)
        .where(
          and(
            eq(nutrientRequirements.animal, 'cow'),
            eq(nutrientRequirements.purpose, 'dairy'),
            eq(nutrientRequirements.stage, 'lactating_cow'),
          ),
        )
        .limit(1);
      const existingRabbit = await db
        .select({ id: nutrientRequirements.id })
        .from(nutrientRequirements)
        .where(
          and(
            eq(nutrientRequirements.animal, 'rabbit'),
            eq(nutrientRequirements.purpose, 'breeding'),
            eq(nutrientRequirements.stage, 'buck'),
          ),
        )
        .limit(1);
      const existingCatfish = await db
        .select({ id: nutrientRequirements.id })
        .from(nutrientRequirements)
        .where(
          and(
            eq(nutrientRequirements.animal, 'catfish'),
            eq(nutrientRequirements.purpose, 'grow_out'),
            eq(nutrientRequirements.stage, 'fingerling'),
          ),
        )
        .limit(1);
      const existingGoat = await db
        .select({ id: nutrientRequirements.id })
        .from(nutrientRequirements)
        .where(
          and(
            eq(nutrientRequirements.animal, 'goat'),
            eq(nutrientRequirements.purpose, 'dairy'),
            eq(nutrientRequirements.stage, 'lactating_doe'),
          ),
        )
        .limit(1);
      if (
        existing.length === 0 ||
        existingTurkey.length === 0 ||
        existingChicken.length === 0 ||
        existingDucks.length === 0 ||
        existingCow.length === 0 ||
        existingRabbit.length === 0 ||
        existingCatfish.length === 0 ||
        existingGoat.length === 0
      ) {
        await ensureSeedData();
      }
    })().catch((err) => {
      seedOncePromise = null;
      throw err;
    });
  }
  return seedOncePromise;
}

export async function getOrCreateProfile(
  uid: string,
  email: string,
  displayName?: string | null,
) {
  try {
    const role = isAdminEmail(email) ? 'admin' : 'farmer';
    const result = await db
      .insert(profiles)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        role,
      })
      .onConflictDoUpdate({
        target: profiles.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database profile upsert failed:', error);
    throw new Error('Could not load your farmer profile.', { cause: error });
  }
}

export async function updateProfileDetails(
  profileId: number,
  data: { displayName?: string | null; farmName?: string | null },
) {
  try {
    const result = await db
      .update(profiles)
      .set({
        ...(data.displayName !== undefined ? { displayName: data.displayName } : {}),
        ...(data.farmName !== undefined ? { farmName: data.farmName } : {}),
      })
      .where(eq(profiles.id, profileId))
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database profile update failed:', error);
    throw new Error('Could not update profile.', { cause: error });
  }
}

export async function listIngredients() {
  try {
    await ensureSeededLazily();
    return await db.select().from(ingredients).orderBy(asc(ingredients.category), asc(ingredients.name));
  } catch (error) {
    console.error('Database listIngredients failed:', error);
    throw new Error('Could not load feed ingredients.', { cause: error });
  }
}

export async function createIngredient(input: {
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
  notes?: string | null;
}) {
  try {
    const result = await db.insert(ingredients).values(input).returning();
    return result[0];
  } catch (error) {
    console.error('Database createIngredient failed:', error);
    throw new Error('Could not save ingredient.', { cause: error });
  }
}

export async function listNutrientRequirements(filters?: {
  animal?: string;
  purpose?: string;
  stage?: string;
}) {
  try {
    await ensureSeededLazily();
    const conditions = [];
    if (filters?.animal) conditions.push(eq(nutrientRequirements.animal, filters.animal));
    if (filters?.purpose) conditions.push(eq(nutrientRequirements.purpose, filters.purpose));
    if (filters?.stage) conditions.push(eq(nutrientRequirements.stage, filters.stage));

    if (conditions.length > 0) {
      return await db
        .select()
        .from(nutrientRequirements)
        .where(and(...conditions));
    }

    return await db
      .select()
      .from(nutrientRequirements)
      .orderBy(
        asc(nutrientRequirements.animal),
        asc(nutrientRequirements.purpose),
        asc(nutrientRequirements.stage),
      );
  } catch (error) {
    console.error('Database listNutrientRequirements failed:', error);
    throw new Error('Could not load nutrient requirements.', { cause: error });
  }
}

export async function listSavedFormulasForUser(profileId: number) {
  try {
    return await db
      .select()
      .from(savedFormulas)
      .where(eq(savedFormulas.userId, profileId))
      .orderBy(desc(savedFormulas.createdAt));
  } catch (error) {
    console.error('Database listSavedFormulasForUser failed:', error);
    throw new Error('Could not load saved formulas.', { cause: error });
  }
}

export async function createSavedFormula(input: {
  userId: number;
  title: string;
  animal: string;
  purpose: string;
  stage: string;
  batchKg: number;
  resultJson: SavedFormulaResultJson;
  cost: number;
}) {
  try {
    const result = await db.insert(savedFormulas).values(input).returning();
    return result[0];
  } catch (error) {
    console.error('Database createSavedFormula failed:', error);
    throw new Error('Could not save feed formula.', { cause: error });
  }
}

export async function deleteSavedFormulaForUser(formulaId: number, profileId: number) {
  try {
    const deleted = await db
      .delete(savedFormulas)
      .where(and(eq(savedFormulas.id, formulaId), eq(savedFormulas.userId, profileId)))
      .returning();
    return deleted[0] ?? null;
  } catch (error) {
    console.error('Database deleteSavedFormulaForUser failed:', error);
    throw new Error('Could not delete saved formula.', { cause: error });
  }
}

let supplementsSeedPromise: Promise<void> | null = null;

export async function ensureSupplementsSeededLazily(): Promise<void> {
  if (!supplementsSeedPromise) {
    supplementsSeedPromise = (async () => {
      const existingSupp = await db
        .select({ id: supplements.id })
        .from(supplements)
        .limit(1);
      const existingVet = await db
        .select({ id: vetMedicines.id })
        .from(vetMedicines)
        .limit(1);
      const existingGoatVet = await db
        .select({ id: vetMedicines.id })
        .from(vetMedicines)
        .where(eq(vetMedicines.animal, 'goat'))
        .limit(1);
      if (existingSupp.length === 0 || existingVet.length === 0 || existingGoatVet.length === 0) {
        await ensureSupplementsAndVetSeeded();
      }
    })().catch((err) => {
      supplementsSeedPromise = null;
      throw err;
    });
  }
  return supplementsSeedPromise;
}

export async function listSupplements() {
  try {
    await ensureSupplementsSeededLazily();
    return await db
      .select()
      .from(supplements)
      .orderBy(asc(supplements.category), asc(supplements.name));
  } catch (error) {
    console.error('Database listSupplements failed:', error);
    throw new Error('Could not load supplements.', { cause: error });
  }
}

export async function createSupplement(input: {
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
}) {
  try {
    const [created] = await db.insert(supplements).values(input).returning();
    return created;
  } catch (error) {
    console.error('Database createSupplement failed:', error);
    throw new Error('Could not create supplement.', { cause: error });
  }
}

export async function updateSupplement(
  id: number,
  input: Partial<{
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
  }>,
) {
  try {
    const [updated] = await db
      .update(supplements)
      .set(input)
      .where(eq(supplements.id, id))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Database updateSupplement failed:', error);
    throw new Error('Could not update supplement.', { cause: error });
  }
}

export async function deleteSupplement(id: number) {
  try {
    const [deleted] = await db
      .delete(supplements)
      .where(eq(supplements.id, id))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Database deleteSupplement failed:', error);
    throw new Error('Could not delete supplement.', { cause: error });
  }
}

export async function listVetMedicines(animal?: string) {
  try {
    await ensureSupplementsSeededLazily();
    if (animal) {
      return await db
        .select()
        .from(vetMedicines)
        .where(eq(vetMedicines.animal, animal))
        .orderBy(asc(vetMedicines.name));
    }
    return await db
      .select()
      .from(vetMedicines)
      .orderBy(asc(vetMedicines.animal), asc(vetMedicines.name));
  } catch (error) {
    console.error('Database listVetMedicines failed:', error);
    throw new Error('Could not load vet medicines reference.', { cause: error });
  }
}

export async function createVetMedicine(input: {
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
}) {
  try {
    const [created] = await db.insert(vetMedicines).values(input).returning();
    return created;
  } catch (error) {
    console.error('Database createVetMedicine failed:', error);
    throw new Error('Could not create vet medicine record.', { cause: error });
  }
}

export async function updateVetMedicine(
  id: number,
  input: Partial<{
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
  }>,
) {
  try {
    const [updated] = await db
      .update(vetMedicines)
      .set(input)
      .where(eq(vetMedicines.id, id))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Database updateVetMedicine failed:', error);
    throw new Error('Could not update vet medicine record.', { cause: error });
  }
}

export async function deleteVetMedicine(id: number) {
  try {
    const [deleted] = await db
      .delete(vetMedicines)
      .where(eq(vetMedicines.id, id))
      .returning();
    return deleted ?? null;
  } catch (error) {
    console.error('Database deleteVetMedicine failed:', error);
    throw new Error('Could not delete vet medicine record.', { cause: error });
  }
}
