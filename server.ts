import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { requireAuth, requireAdmin, type AuthRequest } from './src/middleware/auth.ts';
import {
  createIngredient,
  createSavedFormula,
  createSupplement,
  createVetMedicine,
  deleteSavedFormulaForUser,
  deleteSupplement,
  deleteVetMedicine,
  listIngredients,
  listNutrientRequirements,
  listSavedFormulasForUser,
  listSupplements,
  listVetMedicines,
  updateProfileDetails,
  updateSupplement,
  updateVetMedicine,
} from './src/db/queries.ts';
import { ensureSeedData } from './src/db/seed.ts';
import { formulateFeed } from './src/lib/formulate.ts';
import {
  fetchAndStoreMarketPrices,
  getLatestMarketPricesSummary,
  startMarketPriceScheduler,
} from './src/lib/priceFetcher.ts';
import { checkBannedGrowthPromoter } from './src/lib/supplements.ts';
import type { AnimalId } from './src/config/animalTemplates.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '1mb' }));

// Health check (no eager DB probe)
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Balanced linear programming feed formulation endpoint (auth required)
app.post('/api/formulate', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const animal = typeof body.animal === 'string' ? body.animal.trim() : '';
    const purpose = typeof body.purpose === 'string' ? body.purpose.trim() : '';
    const stage = typeof body.stage === 'string' ? body.stage.trim() : '';
    const batchKg = Number(body.batchKg);

    if (!animal || !purpose || !stage || !Number.isFinite(batchKg) || batchKg <= 0) {
      res.status(400).json({
        error: 'Animal, purpose, stage, and a positive batch weight (kg) are required.',
      });
      return;
    }

    const availableIngredients = Array.isArray(body.availableIngredients)
      ? body.availableIngredients
          .filter(
            (item: unknown): item is { id: number } =>
              typeof item === 'object' &&
              item !== null &&
              Number.isInteger(Number((item as { id?: unknown }).id)),
          )
          .map((item: { id: number }) => ({
            id: Number(item.id),
          }))
      : undefined;

    const answers =
      body.answers && typeof body.answers === 'object'
        ? Object.fromEntries(
            Object.entries(body.answers as Record<string, unknown>).map(([k, v]) => [
              k,
              String(v ?? ''),
            ]),
          )
        : undefined;

    const [allIngredients, matchingRequirements] = await Promise.all([
      listIngredients(),
      listNutrientRequirements({ animal, purpose, stage }),
    ]);

    const requirement = matchingRequirements[0];
    if (!requirement) {
      res.status(404).json({
        error: `No nutrient requirement specification found for ${animal} (${purpose} / ${stage}).`,
      });
      return;
    }

    const result = formulateFeed({
      animal: animal as AnimalId,
      purpose,
      stage,
      batchKg,
      allIngredients,
      requirement,
      availableIngredients,
      answers,
    });

    res.json(result);
  } catch (error: unknown) {
    console.error('Formulation failed:', error);
    const message = error instanceof Error ? error.message : 'Feed formulation failed.';
    res.status(500).json({ error: message });
  }
});

// Seeded feed ingredients (auth required)
app.get('/api/ingredients', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const items = await listIngredients();
    res.json({ ingredients: items });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load ingredients';
    res.status(500).json({ error: message });
  }
});

// Admin-write: Create a new feed ingredient
app.post('/api/ingredients', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    if (
      typeof body.name !== 'string' ||
      !body.name.trim() ||
      typeof body.category !== 'string' ||
      !body.category.trim() ||
      !Array.isArray(body.suitableFor)
    ) {
      res.status(400).json({ error: 'Name, category, and suitable animals are required.' });
      return;
    }

    const toNum = (val: unknown, fallback = 0) => {
      const n = Number(val);
      return Number.isFinite(n) && n >= 0 ? n : fallback;
    };

    const created = await createIngredient({
      name: body.name.trim(),
      category: body.category.trim(),
      crudeProtein: toNum(body.crudeProtein),
      energy: toNum(body.energy),
      fibre: toNum(body.fibre),
      fat: toNum(body.fat),
      calcium: toNum(body.calcium),
      phosphorus: toNum(body.phosphorus),
      lysine: toNum(body.lysine),
      methionine: toNum(body.methionine),
      defaultPricePerKg: toNum(body.defaultPricePerKg),
      suitableFor: body.suitableFor.filter((v: unknown): v is string => typeof v === 'string'),
      minInclusionPct: toNum(body.minInclusionPct, 0),
      maxInclusionPct: toNum(body.maxInclusionPct, 100),
      notes: typeof body.notes === 'string' ? body.notes.trim() : null,
    });

    res.status(201).json({ ingredient: created });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save ingredient';
    res.status(500).json({ error: message });
  }
});

// Admin-only manual re-seed
app.post('/api/admin/seed', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const counts = await ensureSeedData();
    res.json({ ok: true, ...counts });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Seed failed';
    res.status(500).json({ error: message });
  }
});

// Nutrient requirements per animal, purpose, and stage (auth required)
app.get('/api/requirements', requireAuth, async (req: AuthRequest, res) => {
  try {
    const animal = typeof req.query.animal === 'string' ? req.query.animal : undefined;
    const purpose = typeof req.query.purpose === 'string' ? req.query.purpose : undefined;
    const stage = typeof req.query.stage === 'string' ? req.query.stage : undefined;
    const requirements = await listNutrientRequirements({ animal, purpose, stage });
    res.json({ requirements });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load nutrient requirements';
    res.status(500).json({ error: message });
  }
});

// Authenticated farmer profile
app.get('/api/profile', requireAuth, (req: AuthRequest, res) => {
  res.json({ profile: req.profile });
});

app.patch('/api/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const displayName =
      typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : undefined;
    const farmName =
      typeof req.body?.farmName === 'string' ? req.body.farmName.trim() : undefined;
    const updated = await updateProfileDetails(req.profile!.id, { displayName, farmName });
    res.json({ profile: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update profile';
    res.status(500).json({ error: message });
  }
});

// Authenticated user-scoped saved formulas (owner-only)
app.get('/api/formulas', requireAuth, async (req: AuthRequest, res) => {
  try {
    const formulas = await listSavedFormulasForUser(req.profile!.id);
    res.json({ formulas });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load saved formulas';
    res.status(500).json({ error: message });
  }
});

app.post('/api/formulas', requireAuth, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const animal = typeof body.animal === 'string' ? body.animal.trim() : '';
    const purpose = typeof body.purpose === 'string' ? body.purpose.trim() : '';
    const stage = typeof body.stage === 'string' ? body.stage.trim() : '';
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    const batchKg = Number(body.batchKg);
    const cost = Number(body.cost ?? 0);

    if (!animal || !purpose || !stage || !title || !Number.isFinite(batchKg) || batchKg <= 0) {
      res.status(400).json({
        error: 'Animal, purpose, stage, title, and a positive batch size (kg) are required.',
      });
      return;
    }

    if (!body.resultJson || typeof body.resultJson !== 'object') {
      res.status(400).json({ error: 'Formula details are required.' });
      return;
    }

    const formula = await createSavedFormula({
      userId: req.profile!.id,
      title,
      animal,
      purpose,
      stage,
      batchKg,
      resultJson: body.resultJson,
      cost: Number.isFinite(cost) && cost >= 0 ? cost : 0,
    });

    res.status(201).json({ formula });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to save formula';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/formulas/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid formula ID.' });
      return;
    }

    const deleted = await deleteSavedFormulaForUser(id, req.profile!.id);
    if (!deleted) {
      res.status(404).json({ error: 'Formula not found.' });
      return;
    }
    res.json({ ok: true, id: deleted.id });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete formula';
    res.status(500).json({ error: message });
  }
});

// Market prices & commercial feed comparisons (auth required)
app.get('/api/prices', requireAuth, async (_req: AuthRequest, res) => {
  try {
    const payload = await getLatestMarketPricesSummary();
    res.json(payload);
  } catch (error: unknown) {
    console.error('Failed to load market prices:', error);
    const message = error instanceof Error ? error.message : 'Failed to load market prices.';
    res.status(500).json({ error: message });
  }
});

// Admin-only manual price refresh across Afrimash, HTS Farms, and Jiji
app.post('/api/prices/fetch', requireAuth, requireAdmin, async (_req: AuthRequest, res) => {
  try {
    const fetchResult = await fetchAndStoreMarketPrices();
    const summary = await getLatestMarketPricesSummary();
    res.json({
      ok: true,
      fetchResult,
      ...summary,
    });
  } catch (error: unknown) {
    console.error('Manual market price fetch failed:', error);
    const message = error instanceof Error ? error.message : 'Failed to refresh market prices.';
    res.status(500).json({ error: message });
  }
});

// Supplements catalog: public read, admin write
app.get('/api/supplements', async (_req, res) => {
  try {
    const items = await listSupplements();
    res.json({ supplements: items });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to load supplements.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/supplements', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    const benefit = typeof body.benefit === 'string' ? body.benefit.trim() : '';
    const doseBasis =
      body.doseBasis === 'per_head_per_day' ? 'per_head_per_day' : 'per_kg_feed';
    const source = typeof body.source === 'string' ? body.source.trim() : 'Admin Entry';
    const notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : null;

    if (!name || !category || !benefit || !Array.isArray(body.appliesTo)) {
      res.status(400).json({
        error: 'Name, category, benefit, and target animals are required.',
      });
      return;
    }

    const bannedMsg = checkBannedGrowthPromoter(`${name} ${category} ${benefit} ${notes ?? ''}`);
    if (bannedMsg) {
      res.status(400).json({ error: bannedMsg });
      return;
    }

    const minDose =
      body.minDose != null && body.minDose !== '' && Number.isFinite(Number(body.minDose))
        ? Number(body.minDose)
        : null;
    const maxDose =
      body.maxDose != null && body.maxDose !== '' && Number.isFinite(Number(body.maxDose))
        ? Number(body.maxDose)
        : null;
    if (minDose != null && maxDose != null && minDose > maxDose) {
      res.status(400).json({ error: 'Minimum dose cannot exceed maximum dose.' });
      return;
    }

    const pricePerKg = Number(body.pricePerKg ?? 0);
    const hasPublishedDose = minDose != null && maxDose != null;
    const verified = hasPublishedDose ? Boolean(body.verified) : false;

    const created = await createSupplement({
      name,
      category,
      benefit,
      doseBasis,
      minDose,
      maxDose,
      appliesTo: body.appliesTo,
      notes,
      source,
      verified,
      pricePerKg: Number.isFinite(pricePerKg) && pricePerKg >= 0 ? pricePerKg : 0,
    });
    res.status(201).json({ supplement: created });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create supplement.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/supplements/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid supplement ID.' });
      return;
    }
    const body = req.body ?? {};
    const combinedText = `${body.name ?? ''} ${body.category ?? ''} ${body.benefit ?? ''} ${body.notes ?? ''}`;
    const bannedMsg = checkBannedGrowthPromoter(combinedText);
    if (bannedMsg) {
      res.status(400).json({ error: bannedMsg });
      return;
    }

    const patch: Record<string, unknown> = {};
    if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
    if (typeof body.category === 'string' && body.category.trim()) patch.category = body.category.trim();
    if (typeof body.benefit === 'string' && body.benefit.trim()) patch.benefit = body.benefit.trim();
    if (body.doseBasis === 'per_kg_feed' || body.doseBasis === 'per_head_per_day') {
      patch.doseBasis = body.doseBasis;
    }
    if ('minDose' in body) {
      patch.minDose =
        body.minDose != null && body.minDose !== '' && Number.isFinite(Number(body.minDose))
          ? Number(body.minDose)
          : null;
    }
    if ('maxDose' in body) {
      patch.maxDose =
        body.maxDose != null && body.maxDose !== '' && Number.isFinite(Number(body.maxDose))
          ? Number(body.maxDose)
          : null;
    }
    if (Array.isArray(body.appliesTo)) patch.appliesTo = body.appliesTo;
    if ('notes' in body) {
      patch.notes = typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : null;
    }
    if (typeof body.source === 'string' && body.source.trim()) patch.source = body.source.trim();
    if (typeof body.pricePerKg !== 'undefined' && Number.isFinite(Number(body.pricePerKg))) {
      patch.pricePerKg = Math.max(0, Number(body.pricePerKg));
    }
    if (typeof body.verified === 'boolean') {
      patch.verified = body.verified;
    }
    if (patch.minDose === null || patch.maxDose === null) {
      patch.verified = false;
    }

    const updated = await updateSupplement(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Supplement not found.' });
      return;
    }
    res.json({ supplement: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update supplement.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/supplements/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid supplement ID.' });
      return;
    }
    const deleted = await deleteSupplement(id);
    if (!deleted) {
      res.status(404).json({ error: 'Supplement not found.' });
      return;
    }
    res.json({ ok: true, id: deleted.id });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete supplement.';
    res.status(500).json({ error: message });
  }
});

// Vet medicines reference: public read, admin write
app.get('/api/vet-medicines', async (req, res) => {
  try {
    const animal = typeof req.query.animal === 'string' ? req.query.animal.trim() : undefined;
    const items = await listVetMedicines(animal);
    res.json({ vetMedicines: items });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : 'Failed to load vet medicines reference.';
    res.status(500).json({ error: message });
  }
});

app.post('/api/vet-medicines', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const drugClass = typeof body.drugClass === 'string' ? body.drugClass.trim() : '';
    const animal = typeof body.animal === 'string' ? body.animal.trim() : '';
    const route = typeof body.route === 'string' ? body.route.trim() : '';
    const frequency = typeof body.frequency === 'string' ? body.frequency.trim() : '';
    const source = typeof body.source === 'string' ? body.source.trim() : 'Veterinary Reference';

    if (!name || !drugClass || !animal || !route || !frequency) {
      res.status(400).json({
        error: 'Name, drug class, animal, route, and frequency are required.',
      });
      return;
    }

    const bannedMsg = checkBannedGrowthPromoter(`${name} ${drugClass} ${body.warnings ?? ''}`);
    if (bannedMsg) {
      res.status(400).json({ error: bannedMsg });
      return;
    }

    const minMgPerKgBw =
      body.minMgPerKgBw != null && body.minMgPerKgBw !== '' && Number.isFinite(Number(body.minMgPerKgBw))
        ? Number(body.minMgPerKgBw)
        : null;
    const maxMgPerKgBw =
      body.maxMgPerKgBw != null && body.maxMgPerKgBw !== '' && Number.isFinite(Number(body.maxMgPerKgBw))
        ? Number(body.maxMgPerKgBw)
        : null;
    const withdrawalDaysMeat =
      body.withdrawalDaysMeat != null && body.withdrawalDaysMeat !== '' && Number.isFinite(Number(body.withdrawalDaysMeat))
        ? Math.max(0, Math.round(Number(body.withdrawalDaysMeat)))
        : null;
    const withdrawalDaysMilkOrEggs =
      body.withdrawalDaysMilkOrEggs != null && body.withdrawalDaysMilkOrEggs !== '' && Number.isFinite(Number(body.withdrawalDaysMilkOrEggs))
        ? Math.max(0, Math.round(Number(body.withdrawalDaysMilkOrEggs)))
        : null;

    const created = await createVetMedicine({
      name,
      drugClass,
      animal,
      route,
      minMgPerKgBw,
      maxMgPerKgBw,
      frequency,
      withdrawalDaysMeat,
      withdrawalDaysMilkOrEggs,
      warnings:
        typeof body.warnings === 'string' && body.warnings.trim() ? body.warnings.trim() : null,
      source,
      verified: minMgPerKgBw != null && maxMgPerKgBw != null ? Boolean(body.verified) : false,
    });
    res.status(201).json({ vetMedicine: created });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to create vet medicine.';
    res.status(500).json({ error: message });
  }
});

app.patch('/api/vet-medicines/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid vet medicine ID.' });
      return;
    }
    const body = req.body ?? {};
    const bannedMsg = checkBannedGrowthPromoter(
      `${body.name ?? ''} ${body.drugClass ?? ''} ${body.warnings ?? ''}`,
    );
    if (bannedMsg) {
      res.status(400).json({ error: bannedMsg });
      return;
    }

    const patch: Record<string, unknown> = {};
    if (typeof body.name === 'string' && body.name.trim()) patch.name = body.name.trim();
    if (typeof body.drugClass === 'string' && body.drugClass.trim()) patch.drugClass = body.drugClass.trim();
    if (typeof body.animal === 'string' && body.animal.trim()) patch.animal = body.animal.trim();
    if (typeof body.route === 'string' && body.route.trim()) patch.route = body.route.trim();
    if (typeof body.frequency === 'string' && body.frequency.trim()) patch.frequency = body.frequency.trim();
    if ('minMgPerKgBw' in body) {
      patch.minMgPerKgBw =
        body.minMgPerKgBw != null && body.minMgPerKgBw !== '' && Number.isFinite(Number(body.minMgPerKgBw))
          ? Number(body.minMgPerKgBw)
          : null;
    }
    if ('maxMgPerKgBw' in body) {
      patch.maxMgPerKgBw =
        body.maxMgPerKgBw != null && body.maxMgPerKgBw !== '' && Number.isFinite(Number(body.maxMgPerKgBw))
          ? Number(body.maxMgPerKgBw)
          : null;
    }
    if ('withdrawalDaysMeat' in body) {
      patch.withdrawalDaysMeat =
        body.withdrawalDaysMeat != null && body.withdrawalDaysMeat !== '' && Number.isFinite(Number(body.withdrawalDaysMeat))
          ? Math.max(0, Math.round(Number(body.withdrawalDaysMeat)))
          : null;
    }
    if ('withdrawalDaysMilkOrEggs' in body) {
      patch.withdrawalDaysMilkOrEggs =
        body.withdrawalDaysMilkOrEggs != null && body.withdrawalDaysMilkOrEggs !== '' && Number.isFinite(Number(body.withdrawalDaysMilkOrEggs))
          ? Math.max(0, Math.round(Number(body.withdrawalDaysMilkOrEggs)))
          : null;
    }
    if ('warnings' in body) {
      patch.warnings =
        typeof body.warnings === 'string' && body.warnings.trim() ? body.warnings.trim() : null;
    }
    if (typeof body.source === 'string' && body.source.trim()) patch.source = body.source.trim();
    if (typeof body.verified === 'boolean') patch.verified = body.verified;

    const updated = await updateVetMedicine(id, patch);
    if (!updated) {
      res.status(404).json({ error: 'Vet medicine record not found.' });
      return;
    }
    res.json({ vetMedicine: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to update vet medicine.';
    res.status(500).json({ error: message });
  }
});

app.delete('/api/vet-medicines/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid vet medicine ID.' });
      return;
    }
    const deleted = await deleteVetMedicine(id);
    if (!deleted) {
      res.status(404).json({ error: 'Vet medicine record not found.' });
      return;
    }
    res.json({ ok: true, id: deleted.id });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Failed to delete vet medicine.';
    res.status(500).json({ error: message });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FeedWise server running on port ${PORT}`);
    startMarketPriceScheduler();
  });
}

startServer();
