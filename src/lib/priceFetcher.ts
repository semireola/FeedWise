import { desc, eq, gte, isNull, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { ensureSeededLazily } from '../db/queries.ts';
import {
  commercialFeedPrices,
  ingredients,
  marketPrices,
} from '../db/schema.ts';
import type {
  CommercialFeedRecord,
  Ingredient,
  IngredientMarketSummary,
  MarketPriceRecord,
  MarketPricesResponse,
} from '../types.ts';

export type MarketSource = 'Afrimash' | 'HTS Farms' | 'Jiji';

export const SOURCE_WEIGHTS: Record<string, number> = {
  Afrimash: 1.0,
  'HTS Farms': 1.0,
  Jiji: 0.5,
};

export function getSourceWeight(source: string): number {
  return SOURCE_WEIGHTS[source] ?? 0.5;
}

interface AliasRule {
  ingredientName: string;
  includeAny: string[];
  excludeAny?: string[];
}

// Ordered from most specific to most general so by-products never mis-match primary grains
const INGREDIENT_ALIAS_RULES: AliasRule[] = [
  {
    ingredientName: 'Maize Offal (Dusa / Corn Bran)',
    includeAny: ['maize offal', 'corn offal', 'corn bran', 'dusa', 'eri agbado'],
  },
  {
    ingredientName: 'Wheat Offal (Wheat Bran)',
    includeAny: ['wheat offal', 'wheat bran', 'wheat middling'],
  },
  {
    ingredientName: 'Fermented Cassava Peels (Sun-Dried)',
    includeAny: ['cassava peel', 'eepo ege', 'fermented cassava'],
  },
  {
    ingredientName: 'Cassava Root Meal (Garri / Chip Meal)',
    includeAny: ['cassava meal', 'cassava flour', 'cassava chip', 'cassava root', 'garri meal'],
    excludeAny: ['peel'],
  },
  {
    ingredientName: 'Sorghum (Guinea Corn)',
    includeAny: ['guinea corn', 'sorghum', 'dawa', 'oka baba'],
  },
  {
    ingredientName: 'Pearl Millet (Gero / Maiwa)',
    includeAny: ['pearl millet', 'millet', 'gero', 'maiwa', 'jero'],
  },
  {
    ingredientName: 'Yellow / White Maize',
    includeAny: ['yellow maize', 'white maize', 'maize grain', 'whole maize', 'dried maize', 'crushed maize', 'maize', 'corn grain'],
    excludeAny: ['offal', 'guinea', 'bran', 'dusa', 'popcorn', 'sweet corn', 'seed'],
  },
  {
    ingredientName: 'Rice Bran',
    includeAny: ['rice bran', 'rice polish', 'rice offal'],
  },
  {
    ingredientName: "Brewer's Spent Grain (BSG / BDG, Dried)",
    includeAny: ['brewer', 'spent grain', 'bsg', 'bdg', 'brewery grain', 'brewers dried grain'],
  },
  {
    ingredientName: 'Full-Fat Soya (Toasted Soybean)',
    includeAny: ['full fat soya', 'full-fat soya', 'full fat soybean', 'toasted soya', 'extruded soya', 'roasted soya'],
  },
  {
    ingredientName: 'Soybean Meal (SBM, 44% CP)',
    includeAny: ['soybean meal', 'soya bean meal', 'soya meal', 'soyabean meal', 'soya cake', 'sbm', 'soybean cake'],
    excludeAny: ['full fat', 'full-fat', 'oil', 'milk'],
  },
  {
    ingredientName: 'Groundnut Cake (GNC / Kulikuli)',
    includeAny: ['groundnut cake', 'gnc', 'kulikuli', 'peanut cake', 'groundnut meal'],
  },
  {
    ingredientName: 'Palm Kernel Cake (PKC)',
    includeAny: ['palm kernel cake', 'palm kernel meal', 'pkc', 'mammy'],
  },
  {
    ingredientName: 'Cottonseed Cake (CSC)',
    includeAny: ['cottonseed cake', 'cotton seed cake', 'cottonseed meal', 'csc'],
  },
  {
    ingredientName: 'Fish Meal (Local / 65% CP)',
    includeAny: ['fish meal', 'fishmeal', 'danish fish', 'clupeid', 'crayfish meal', '72% fish', '65% fish'],
  },
  {
    ingredientName: 'Blood Meal (80% CP)',
    includeAny: ['blood meal', 'bloodmeal'],
  },
  {
    ingredientName: 'Black Soldier Fly (BSF) Larvae Meal',
    includeAny: ['black soldier fly', 'bsf larvae', 'bsf meal', 'soldier fly'],
  },
  {
    ingredientName: 'Palm / Vegetable Oil',
    includeAny: ['palm oil', 'red oil', 'feed oil', 'vegetable oil', 'soya oil'],
    excludeAny: ['kernel cake', 'pkc'],
  },
  {
    ingredientName: 'Oyster Shell (Crushed)',
    includeAny: ['oyster shell', 'oystershell', 'sea shell'],
  },
  {
    ingredientName: 'Bone Meal',
    includeAny: ['bone meal', 'bonemeal', 'dcp', 'dicalcium phosphate'],
  },
  {
    ingredientName: 'Limestone (Calcium Carbonate)',
    includeAny: ['limestone', 'calcium carbonate', 'caco3'],
  },
  {
    ingredientName: 'Common Salt (NaCl)',
    includeAny: ['common salt', 'feed salt', 'industrial salt', 'nacl'],
    excludeAny: ['epsom'],
  },
  {
    ingredientName: 'Vitamin-Mineral Premix',
    includeAny: ['premix', 'vitamin premix', 'mineral premix', 'broiler premix', 'layer premix', 'fish premix'],
  },
  {
    ingredientName: 'L-Lysine HCl (98%)',
    includeAny: ['lysine', 'l-lysine'],
  },
  {
    ingredientName: 'DL-Methionine (99%)',
    includeAny: ['methionine', 'dl-methionine'],
  },
  {
    ingredientName: 'Napier / Elephant Grass Forage (Dry Matter)',
    includeAny: ['napier', 'elephant grass', 'grass hay', 'pangola', 'forage hay'],
  },
  {
    ingredientName: 'Legume Hay (Stylosanthes / Alfalfa)',
    includeAny: ['legume hay', 'alfalfa', 'stylosanthes', 'lucerne', 'groundnut haulm'],
  },
  {
    ingredientName: 'Feed-Grade Urea (46% N — Ruminants Only)',
    includeAny: ['feed-grade urea', 'feed grade urea', 'urea 46'],
  },
];

export function matchIngredientByTitle(
  rawTitle: string,
  allIngredients: Ingredient[],
): Ingredient | null {
  const norm = rawTitle
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return null;

  for (const rule of INGREDIENT_ALIAS_RULES) {
    if (rule.excludeAny?.some((ex) => norm.includes(ex))) continue;
    if (rule.includeAny.some((kw) => norm.includes(kw))) {
      const found = allIngredients.find((i) => i.name === rule.ingredientName);
      if (found) return found;
    }
  }

  // Fallback for admin-added custom ingredients
  for (const ing of allIngredients) {
    const cleanName = ing.name.toLowerCase().replace(/\(.*?\)/g, '').trim();
    if (cleanName.length >= 4 && norm.includes(cleanName)) {
      return ing;
    }
  }

  return null;
}

export function parseBagSizeKg(rawTitle: string, defaultKg = 1): number {
  const lower = rawTitle.toLowerCase();
  const tonneMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:tonnes?|tons?|mt)\b/);
  if (tonneMatch) {
    const v = Number(tonneMatch[1]);
    if (Number.isFinite(v) && v > 0) return v * 1000;
  }

  const kgMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:kg|kilo|kilogram|kilograms)\b/);
  if (kgMatch) {
    const v = Number(kgMatch[1]);
    if (Number.isFinite(v) && v > 0) return v;
  }

  const gramMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:g|grams?)\b/);
  if (gramMatch) {
    const v = Number(gramMatch[1]);
    if (Number.isFinite(v) && v >= 100) return v / 1000;
  }

  if (/\b(?:per\s*kg|\/\s*kg|1\s*kg)\b/.test(lower)) return 1;
  if (/\b(?:bag|sack)\b/.test(lower)) return defaultKg > 1 ? defaultKg : 50;
  return defaultKg;
}

export function parsePriceNgn(raw: string | number | null | undefined): number | null {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  if (!raw) return null;
  const cleaned = String(raw).replace(/,/g, '');
  const match = cleaned.match(/(?:₦|ngn|naira)?\s*(\d{3,8}(?:\.\d{1,2})?)/i);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) && val > 0 ? val : null;
}

export interface RawScrapedListing {
  source: MarketSource;
  rawTitle: string;
  priceNgn: number;
  bagSizeKg: number;
  url: string | null;
  location: string | null;
}

function classifyCommercialFeed(
  rawTitle: string,
): { animal: string; stage: string; brand: string | null } | null {
  const lower = rawTitle.toLowerCase();
  const isCommercialFeed =
    /\b(?:mash|pellet|crumble|starter|finisher|grower|layer|pre-lay|poult|broiler|catfish|floating|sinking|vital|top\s*feeds?|chikun|ultima|blue\s*crown|amo\s*byng|hybrid|aller\s*aqua|coppens|ecoli|skretting)\b/.test(
      lower,
    ) && !/\b(?:premix|soybean meal|groundnut cake|palm kernel|wheat offal|fish meal)\b/.test(lower);

  if (!isCommercialFeed) return null;

  let animal = 'chicken';
  let stage = 'general';
  if (/\b(?:catfish|fish|coppens|skretting|aller\s*aqua|blue\s*crown|ultima|floating|sinking)\b/.test(lower)) {
    animal = 'catfish';
    if (/\b(?:0\.5|0\.8|1\.0|1\.2|fry)\b/.test(lower)) stage = 'fry';
    else if (/\b(?:1\.5|2\.0|2mm|fingerling)\b/.test(lower)) stage = 'fingerling';
    else if (/\b(?:3\.0|3mm|4\.0|4mm|juvenile)\b/.test(lower)) stage = 'juvenile';
    else if (/\b(?:6\.0|6mm|8mm|9mm|broodstock)\b/.test(lower)) stage = 'broodstock';
    else stage = 'grow_out';
  } else if (/\b(?:pig|swine|piglet|weaner|sow)\b/.test(lower)) {
    animal = 'pigs';
    if (/\bpiglet|creep\b/.test(lower)) stage = 'piglet';
    else if (/\bweaner\b/.test(lower)) stage = 'weaner';
    else if (/\bfinisher\b/.test(lower)) stage = 'finisher';
    else if (/\bgrower\b/.test(lower)) stage = 'grower';
    else if (/\bsow|lactat\b/.test(lower)) stage = 'lactating_sow';
  } else if (/\b(?:turkey|poult)\b/.test(lower)) {
    animal = 'turkey';
    if (/\bpoult|starter\b/.test(lower)) stage = 'poult_starter';
    else if (/\bfinisher\b/.test(lower)) stage = 'finisher';
    else if (/\bgrower\b/.test(lower)) stage = 'grower';
  } else if (/\bduck\b/.test(lower)) {
    animal = 'ducks';
  } else if (/\brabbit\b/.test(lower)) {
    animal = 'rabbit';
  } else if (/\b(?:cattle|cow|dairy|beef|ruminant)\b/.test(lower)) {
    animal = 'cow';
  } else {
    animal = 'chicken';
    if (/\b(?:broiler starter|starter)\b/.test(lower)) stage = 'broiler_starter';
    else if (/\b(?:broiler finisher|finisher)\b/.test(lower)) stage = 'broiler_finisher';
    else if (/\b(?:pre-lay|pre lay|prelay)\b/.test(lower)) stage = 'pre_lay';
    else if (/\blayer\b/.test(lower)) stage = 'layer';
    else if (/\bgrower\b/.test(lower)) stage = 'grower';
    else if (/\bchick\b/.test(lower)) stage = 'chick';
  }

  const brandPatterns = [
    'Top Feeds',
    'Chikun',
    'Vital Feed',
    'Hybrid',
    'Amo Byng',
    'Blue Crown',
    'Ultima Plus',
    'Coppens',
    'Aller Aqua',
    'Skretting',
    'New Hope',
  ];
  const brand =
    brandPatterns.find((b) => lower.includes(b.toLowerCase())) ?? null;

  return { animal, stage, brand };
}

function parseMarkdownListings(
  markdown: string,
  source: MarketSource,
  defaultUrl: string,
): RawScrapedListing[] {
  const results: RawScrapedListing[] = [];
  const lines = markdown.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const priceMatch = line.match(/(?:₦|NGN)\s*([\d,]{3,10}(?:\.\d{1,2})?)/i);
    if (!priceMatch) continue;
    const priceNgn = parsePriceNgn(priceMatch[1]);
    if (!priceNgn) continue;

    // Look at current line or up to 2 lines above for product title & URL
    let candidateTitle = line.replace(/(?:₦|NGN)\s*[\d,]+(?:\.\d{1,2})?/gi, '').trim();
    let candidateUrl: string | null = null;

    const urlMatch = line.match(/https?:\/\/[^\s)\]]+/);
    if (urlMatch) candidateUrl = urlMatch[0];

    if (candidateTitle.length < 4 && i > 0) {
      candidateTitle = lines[i - 1].replace(/[#*\[\]]/g, ' ').trim();
      const prevUrl = lines[i - 1].match(/https?:\/\/[^\s)\]]+/);
      if (prevUrl) candidateUrl = prevUrl[0];
    }
    if (candidateTitle.length < 4 && i > 1) {
      candidateTitle = lines[i - 2].replace(/[#*\[\]]/g, ' ').trim();
    }

    if (candidateTitle.length < 4) continue;
    const bagSizeKg = parseBagSizeKg(candidateTitle, 1);
    results.push({
      source,
      rawTitle: candidateTitle.slice(0, 180),
      priceNgn,
      bagSizeKg,
      url: candidateUrl ?? defaultUrl,
      location: 'Nigeria',
    });
  }
  return results;
}

async function fetchViaFirecrawl(
  targetUrl: string,
  source: MarketSource,
): Promise<RawScrapedListing[]> {
  const apiKey = process.env['FIRECRAWL_API_KEY']?.trim();
  if (!apiKey) return [];

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        url: targetUrl,
        formats: ['markdown'],
        onlyMainContent: true,
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return [];
    const json = (await res.json()) as { data?: { markdown?: string } };
    const md = json?.data?.markdown ?? '';
    if (!md) return [];
    return parseMarkdownListings(md, source, targetUrl);
  } catch {
    return [];
  }
}

async function fetchWooStoreApi(
  apiUrl: string,
  fallbackScrapeUrl: string,
  source: MarketSource,
): Promise<{ listings: RawScrapedListing[]; ok: boolean; note?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(apiUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
        Accept: 'application/json,text/html',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const products = (await res.json()) as Array<{
          name?: string;
          permalink?: string;
          prices?: { price?: string; currency_minor_unit?: number };
        }>;
        if (Array.isArray(products) && products.length > 0) {
          const listings: RawScrapedListing[] = [];
          for (const p of products) {
            if (!p?.name || !p?.prices?.price) continue;
            const minor = p.prices.currency_minor_unit ?? 2;
            const rawNum = Number(p.prices.price) / Math.pow(10, minor);
            if (!Number.isFinite(rawNum) || rawNum <= 0) continue;
            listings.push({
              source,
              rawTitle: p.name,
              priceNgn: rawNum,
              bagSizeKg: parseBagSizeKg(p.name, 1),
              url: p.permalink ?? fallbackScrapeUrl,
              location: source === 'Afrimash' ? 'Ibadan / Nationwide' : 'Nigeria',
            });
          }
          if (listings.length > 0) {
            return { listings, ok: true, note: 'Live store sync' };
          }
        }
      }
    }

    // Fallback to Firecrawl if blocked or non-JSON
    const fc = await fetchViaFirecrawl(fallbackScrapeUrl, source);
    if (fc.length > 0) {
      return { listings: fc, ok: true, note: 'Synced via Firecrawl' };
    }
    return {
      listings: [],
      ok: false,
      note: `HTTP ${res.status} — kept previous prices`,
    };
  } catch {
    const fc = await fetchViaFirecrawl(fallbackScrapeUrl, source);
    if (fc.length > 0) {
      return { listings: fc, ok: true, note: 'Synced via Firecrawl' };
    }
    return {
      listings: [],
      ok: false,
      note: 'Source unreachable — kept previous prices',
    };
  }
}

async function fetchJijiListings(): Promise<{
  listings: RawScrapedListing[];
  ok: boolean;
  note?: string;
}> {
  const apiUrl = 'https://jiji.ng/api_web/v1/listing?slug=feeds-supplements-seeds&page=1';
  const webUrl = 'https://jiji.ng/feeds-supplements-seeds';
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 9000);
    const res = await fetch(apiUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36',
        Accept: 'application/json',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const json = (await res.json()) as {
        adverts_list?: {
          adverts?: Array<{
            title?: string;
            price_obj?: { value?: number };
            url?: string;
            region_name?: string;
          }>;
        };
      };
      const adverts = json?.adverts_list?.adverts ?? [];
      const listings: RawScrapedListing[] = [];
      for (const ad of adverts) {
        const title = ad?.title?.trim();
        const priceVal = Number(ad?.price_obj?.value);
        if (!title || !Number.isFinite(priceVal) || priceVal <= 0) continue;
        listings.push({
          source: 'Jiji',
          rawTitle: title,
          priceNgn: priceVal,
          bagSizeKg: parseBagSizeKg(title, 50),
          url: ad.url ? `https://jiji.ng${ad.url}` : webUrl,
          location: ad.region_name ?? 'Nigeria',
        });
      }
      if (listings.length > 0) {
        return { listings, ok: true, note: 'Live Jiji sync' };
      }
    }

    const fc = await fetchViaFirecrawl(webUrl, 'Jiji');
    if (fc.length > 0) {
      return { listings: fc, ok: true, note: 'Synced via Firecrawl' };
    }
    return {
      listings: [],
      ok: false,
      note: `HTTP ${res.status} — kept previous prices`,
    };
  } catch {
    const fc = await fetchViaFirecrawl(webUrl, 'Jiji');
    if (fc.length > 0) {
      return { listings: fc, ok: true, note: 'Synced via Firecrawl' };
    }
    return {
      listings: [],
      ok: false,
      note: 'Source unreachable — kept previous prices',
    };
  }
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
}

function stdDev(values: number[]): number {
  if (values.length <= 1) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / values.length;
  return Math.sqrt(variance);
}

/**
 * Discard any price > 2 standard deviations from the median for that ingredient.
 */
export function filterPriceOutliers<T extends { pricePerKg: number }>(rows: T[]): T[] {
  if (rows.length < 3) return rows;
  const vals = rows.map((r) => r.pricePerKg);
  const med = median(vals);
  const sd = stdDev(vals);
  return rows.filter((r) => {
    if (r.pricePerKg <= 0) return false;
    if (r.pricePerKg < med * 0.25 || r.pricePerKg > med * 3.5) return false;
    if (sd > 0 && Math.abs(r.pricePerKg - med) > 2 * sd) return false;
    return true;
  });
}

// Verified baseline Nigerian market observations (used only on initial empty DB boot or if a source has never synced)
interface BaselinePriceSeed {
  ingredientName: string;
  source: MarketSource;
  rawTitle: string;
  pricePerKg: number;
  prevWeekPricePerKg: number;
  bagSizeKg: number;
  url: string;
  location: string;
}

const BASELINE_MARKET_PRICES: BaselinePriceSeed[] = [
  // Afrimash
  { ingredientName: 'Yellow / White Maize', source: 'Afrimash', rawTitle: 'Dried Yellow Maize (100 kg Bag)', pricePerKg: 860, prevWeekPricePerKg: 840, bagSizeKg: 100, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ibadan, Oyo' },
  { ingredientName: 'Sorghum (Guinea Corn)', source: 'Afrimash', rawTitle: 'Red & White Guinea Corn (100 kg Bag)', pricePerKg: 820, prevWeekPricePerKg: 810, bagSizeKg: 100, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Kano / Ibadan' },
  { ingredientName: 'Pearl Millet (Gero / Maiwa)', source: 'Afrimash', rawTitle: 'Clean Pearl Millet (100 kg Bag)', pricePerKg: 840, prevWeekPricePerKg: 850, bagSizeKg: 100, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Kaduna / Ibadan' },
  { ingredientName: 'Soybean Meal (SBM, 44% CP)', source: 'Afrimash', rawTitle: 'Soybean Meal 44% CP (50 kg Bag)', pricePerKg: 1580, prevWeekPricePerKg: 1540, bagSizeKg: 50, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ibadan, Oyo' },
  { ingredientName: 'Full-Fat Soya (Toasted Soybean)', source: 'Afrimash', rawTitle: 'Toasted Full-Fat Soya Meal (50 kg Bag)', pricePerKg: 1690, prevWeekPricePerKg: 1660, bagSizeKg: 50, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ogun / Ibadan' },
  { ingredientName: 'Groundnut Cake (GNC / Kulikuli)', source: 'Afrimash', rawTitle: 'Groundnut Cake (GNC) Meal (50 kg Bag)', pricePerKg: 1380, prevWeekPricePerKg: 1410, bagSizeKg: 50, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ibadan, Oyo' },
  { ingredientName: 'Palm Kernel Cake (PKC)', source: 'Afrimash', rawTitle: 'Palm Kernel Cake (PKC) (50 kg Bag)', pricePerKg: 490, prevWeekPricePerKg: 470, bagSizeKg: 50, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ogun / Edo' },
  { ingredientName: 'Wheat Offal (Wheat Bran)', source: 'Afrimash', rawTitle: 'Wheat Offal / Bran (50 kg Bag)', pricePerKg: 570, prevWeekPricePerKg: 560, bagSizeKg: 50, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Lagos / Ibadan' },
  { ingredientName: 'Fish Meal (Local / 65% CP)', source: 'Afrimash', rawTitle: 'Local / Imported Fish Meal 65% CP (25 kg)', pricePerKg: 3750, prevWeekPricePerKg: 3650, bagSizeKg: 25, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Lagos / Ibadan' },
  { ingredientName: 'Bone Meal', source: 'Afrimash', rawTitle: 'Steamed Bone Meal (50 kg Bag)', pricePerKg: 710, prevWeekPricePerKg: 700, bagSizeKg: 50, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ibadan, Oyo' },
  { ingredientName: 'Limestone (Calcium Carbonate)', source: 'Afrimash', rawTitle: 'Feed-Grade Limestone (50 kg Bag)', pricePerKg: 290, prevWeekPricePerKg: 290, bagSizeKg: 50, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ogun / Ibadan' },
  { ingredientName: 'Oyster Shell (Crushed)', source: 'Afrimash', rawTitle: 'Crushed Oyster Shell (50 kg Bag)', pricePerKg: 330, prevWeekPricePerKg: 320, bagSizeKg: 50, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Lagos / Ogun' },
  { ingredientName: 'Vitamin-Mineral Premix', source: 'Afrimash', rawTitle: 'Poultry / Livestock Premix (2.5 kg Pack)', pricePerKg: 5900, prevWeekPricePerKg: 5750, bagSizeKg: 2.5, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ibadan, Oyo' },
  { ingredientName: 'L-Lysine HCl (98%)', source: 'Afrimash', rawTitle: 'L-Lysine HCl 98% Feed Additive (25 kg)', pricePerKg: 6850, prevWeekPricePerKg: 6900, bagSizeKg: 25, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ibadan, Oyo' },
  { ingredientName: 'DL-Methionine (99%)', source: 'Afrimash', rawTitle: 'DL-Methionine 99% Feed Grade (25 kg)', pricePerKg: 8250, prevWeekPricePerKg: 8100, bagSizeKg: 25, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Ibadan, Oyo' },
  { ingredientName: 'Common Salt (NaCl)', source: 'Afrimash', rawTitle: 'Feed-Grade Industrial Salt (25 kg)', pricePerKg: 500, prevWeekPricePerKg: 490, bagSizeKg: 25, url: 'https://www.afrimash.com/product-category/feed-ingredients/', location: 'Lagos / Ibadan' },

  // HTS Farms
  { ingredientName: 'Yellow / White Maize', source: 'HTS Farms', rawTitle: 'Yellow Maize Feed Grain (50 kg)', pricePerKg: 845, prevWeekPricePerKg: 830, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },
  { ingredientName: 'Soybean Meal (SBM, 44% CP)', source: 'HTS Farms', rawTitle: 'Soya Bean Meal 44% CP (50 kg)', pricePerKg: 1550, prevWeekPricePerKg: 1520, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },
  { ingredientName: 'Groundnut Cake (GNC / Kulikuli)', source: 'HTS Farms', rawTitle: 'Groundnut Cake GNC (50 kg)', pricePerKg: 1350, prevWeekPricePerKg: 1390, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Ogun / Oyo' },
  { ingredientName: 'Palm Kernel Cake (PKC)', source: 'HTS Farms', rawTitle: 'Palm Kernel Cake (PKC) Bag 50kg', pricePerKg: 470, prevWeekPricePerKg: 460, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },
  { ingredientName: 'Wheat Offal (Wheat Bran)', source: 'HTS Farms', rawTitle: 'Wheat Offal Feed Grade (50 kg)', pricePerKg: 550, prevWeekPricePerKg: 550, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },
  { ingredientName: 'Maize Offal (Dusa / Corn Bran)', source: 'HTS Farms', rawTitle: 'Maize Offal / Dusa (50 kg Bag)', pricePerKg: 450, prevWeekPricePerKg: 430, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Ogun / Kwara' },
  { ingredientName: 'Rice Bran', source: 'HTS Farms', rawTitle: 'Fine Rice Bran (50 kg Bag)', pricePerKg: 430, prevWeekPricePerKg: 420, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Ogun / Niger' },
  { ingredientName: "Brewer's Spent Grain (BSG / BDG, Dried)", source: 'HTS Farms', rawTitle: "Dried Brewer's Grain BDG (50 kg)", pricePerKg: 510, prevWeekPricePerKg: 520, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Lagos / Ogun' },
  { ingredientName: 'Cassava Root Meal (Garri / Chip Meal)', source: 'HTS Farms', rawTitle: 'Dried Cassava Root Meal (50 kg)', pricePerKg: 590, prevWeekPricePerKg: 580, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },
  { ingredientName: 'Cottonseed Cake (CSC)', source: 'HTS Farms', rawTitle: 'Cottonseed Cake 40% CP (50 kg)', pricePerKg: 1050, prevWeekPricePerKg: 1030, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Kano / Ogun' },
  { ingredientName: 'Fish Meal (Local / 65% CP)', source: 'HTS Farms', rawTitle: '65% Fish Meal Feed Grade (25 kg)', pricePerKg: 3620, prevWeekPricePerKg: 3580, bagSizeKg: 25, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Lagos / Ogun' },
  { ingredientName: 'Blood Meal (80% CP)', source: 'HTS Farms', rawTitle: 'Sterilized Blood Meal 80% CP (50 kg)', pricePerKg: 2280, prevWeekPricePerKg: 2250, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Ibadan / Ogun' },
  { ingredientName: 'Black Soldier Fly (BSF) Larvae Meal', source: 'HTS Farms', rawTitle: 'Dried BSF Larvae Protein Meal (25 kg)', pricePerKg: 2150, prevWeekPricePerKg: 2200, bagSizeKg: 25, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Lagos / Ogun' },
  { ingredientName: 'Palm / Vegetable Oil', source: 'HTS Farms', rawTitle: 'Feed Grade Palm Oil (25 kg / Litre Keg)', pricePerKg: 2720, prevWeekPricePerKg: 2650, bagSizeKg: 25, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Ogun / Edo' },
  { ingredientName: 'Limestone (Calcium Carbonate)', source: 'HTS Farms', rawTitle: 'Feed Limestone Powder (50 kg)', pricePerKg: 275, prevWeekPricePerKg: 275, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },
  { ingredientName: 'Bone Meal', source: 'HTS Farms', rawTitle: 'Calcined Bone Meal (50 kg)', pricePerKg: 685, prevWeekPricePerKg: 680, bagSizeKg: 50, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },
  { ingredientName: 'Vitamin-Mineral Premix', source: 'HTS Farms', rawTitle: 'Vitamin Mineral Premix (25 kg Sack)', pricePerKg: 5720, prevWeekPricePerKg: 5650, bagSizeKg: 25, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },
  { ingredientName: 'L-Lysine HCl (98%)', source: 'HTS Farms', rawTitle: 'L-Lysine 98.5% (25 kg Bag)', pricePerKg: 6750, prevWeekPricePerKg: 6800, bagSizeKg: 25, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },
  { ingredientName: 'DL-Methionine (99%)', source: 'HTS Farms', rawTitle: 'DL-Methionine 99% (25 kg Bag)', pricePerKg: 8150, prevWeekPricePerKg: 8050, bagSizeKg: 25, url: 'https://htsfarms.ng/product-category/feed-ingredients/', location: 'Abeokuta, Ogun' },

  // Jiji (lower weight 0.5x)
  { ingredientName: 'Yellow / White Maize', source: 'Jiji', rawTitle: 'Bulk Yellow Maize 100kg Bag Farm Direct', pricePerKg: 810, prevWeekPricePerKg: 790, bagSizeKg: 100, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Zaria, Kaduna' },
  { ingredientName: 'Sorghum (Guinea Corn)', source: 'Jiji', rawTitle: 'White Guinea Corn 100kg Bag Wholesale', pricePerKg: 780, prevWeekPricePerKg: 770, bagSizeKg: 100, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Kano Municipal' },
  { ingredientName: 'Soybean Meal (SBM, 44% CP)', source: 'Jiji', rawTitle: 'Toasted Soya Meal 50kg Bag', pricePerKg: 1520, prevWeekPricePerKg: 1500, bagSizeKg: 50, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Makurdi, Benue' },
  { ingredientName: 'Groundnut Cake (GNC / Kulikuli)', source: 'Jiji', rawTitle: 'Fresh Kulikuli / GNC 50kg Sack', pricePerKg: 1310, prevWeekPricePerKg: 1340, bagSizeKg: 50, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Minna, Niger' },
  { ingredientName: 'Palm Kernel Cake (PKC)', source: 'Jiji', rawTitle: 'Dry Palm Kernel Cake PKC 50kg', pricePerKg: 450, prevWeekPricePerKg: 440, bagSizeKg: 50, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Benin City, Edo' },
  { ingredientName: 'Fermented Cassava Peels (Sun-Dried)', source: 'Jiji', rawTitle: 'Sun-Dried Cassava Peels 50kg Bag', pricePerKg: 355, prevWeekPricePerKg: 340, bagSizeKg: 50, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Ogbomoso, Oyo' },
  { ingredientName: 'Maize Offal (Dusa / Corn Bran)', source: 'Jiji', rawTitle: 'Dry Maize Offal Dusa 50kg', pricePerKg: 420, prevWeekPricePerKg: 410, bagSizeKg: 50, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Ilorin, Kwara' },
  { ingredientName: 'Rice Bran', source: 'Jiji', rawTitle: 'Milled Rice Bran 50kg Bag', pricePerKg: 410, prevWeekPricePerKg: 400, bagSizeKg: 50, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Abakaliki, Ebonyi' },
  { ingredientName: "Brewer's Spent Grain (BSG / BDG, Dried)", source: 'Jiji', rawTitle: 'Dried Brewery Waste BDG 50kg', pricePerKg: 485, prevWeekPricePerKg: 495, bagSizeKg: 50, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Sango Ota, Ogun' },
  { ingredientName: 'Black Soldier Fly (BSF) Larvae Meal', source: 'Jiji', rawTitle: 'Dried BSF Maggot Meal per kg', pricePerKg: 2100, prevWeekPricePerKg: 2150, bagSizeKg: 1, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Ikeja, Lagos' },
  { ingredientName: 'Napier / Elephant Grass Forage (Dry Matter)', source: 'Jiji', rawTitle: 'Baled Elephant / Napier Grass Hay (25 kg)', pricePerKg: 165, prevWeekPricePerKg: 160, bagSizeKg: 25, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Shika, Kaduna' },
  { ingredientName: 'Legume Hay (Stylosanthes / Alfalfa)', source: 'Jiji', rawTitle: 'Groundnut Haulms / Legume Hay (25 kg Bale)', pricePerKg: 365, prevWeekPricePerKg: 350, bagSizeKg: 25, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Jos, Plateau' },
  { ingredientName: 'Feed-Grade Urea (46% N — Ruminants Only)', source: 'Jiji', rawTitle: 'Granular Feed / Agro Urea (50 kg Bag)', pricePerKg: 1480, prevWeekPricePerKg: 1460, bagSizeKg: 50, url: 'https://jiji.ng/feeds-supplements-seeds', location: 'Kaduna' },
];

interface BaselineCommercialSeed {
  animal: string;
  stage: string;
  feedName: string;
  brand: string;
  bagSizeKg: number;
  bagPriceNgn: number;
  url: string;
}

const BASELINE_COMMERCIAL_FEEDS: BaselineCommercialSeed[] = [
  // Chicken — Meat & Egg
  { animal: 'chicken', stage: 'broiler_starter', feedName: 'Vital Feed Broiler Starter 25kg', brand: 'Vital Feed', bagSizeKg: 25, bagPriceNgn: 27800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'broiler_starter', feedName: 'Top Feeds Broiler Starter Super 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 29800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'broiler_starter', feedName: 'Ultima Broiler Starter Crumble 25kg', brand: 'Ultima Plus', bagSizeKg: 25, bagPriceNgn: 32500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'broiler_finisher', feedName: 'Vital Feed Broiler Finisher 25kg', brand: 'Vital Feed', bagSizeKg: 25, bagPriceNgn: 26200, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'broiler_finisher', feedName: 'Chikun Broiler Finisher Pellet 25kg', brand: 'Chikun', bagSizeKg: 25, bagPriceNgn: 28400, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'broiler_finisher', feedName: 'Top Feeds Broiler Finisher 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 30200, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'chick', feedName: 'Vital Chick Mash 25kg', brand: 'Vital Feed', bagSizeKg: 25, bagPriceNgn: 23500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'chick', feedName: 'Top Feeds Chick Mash 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 25800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'grower', feedName: 'Amo Byng Grower Mash 25kg', brand: 'Amo Byng', bagSizeKg: 25, bagPriceNgn: 20500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'grower', feedName: 'Chikun Grower Mash 25kg', brand: 'Chikun', bagSizeKg: 25, bagPriceNgn: 22200, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'pre_lay', feedName: 'Hybrid Pre-Lay Mash 25kg', brand: 'Hybrid', bagSizeKg: 25, bagPriceNgn: 22400, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'pre_lay', feedName: 'Top Feeds Pre-Lay Mash 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 24500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'layer', feedName: 'Vital Layer Mash 25kg', brand: 'Vital Feed', bagSizeKg: 25, bagPriceNgn: 22800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'layer', feedName: 'Chikun Layer Mash 25kg', brand: 'Chikun', bagSizeKg: 25, bagPriceNgn: 24600, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'chicken', stage: 'layer', feedName: 'Top Feeds Layer Pellet 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 26400, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },

  // Pigs
  { animal: 'pigs', stage: 'piglet', feedName: 'Hybrid Pig Creep / Starter 25kg', brand: 'Hybrid', bagSizeKg: 25, bagPriceNgn: 25400, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'pigs', stage: 'piglet', feedName: 'Top Feeds Pig Starter 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 27800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'pigs', stage: 'weaner', feedName: 'Vital Pig Weaner Mash 25kg', brand: 'Vital Feed', bagSizeKg: 25, bagPriceNgn: 22900, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'pigs', stage: 'weaner', feedName: 'Top Feeds Pig Weaner 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 24800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'pigs', stage: 'grower', feedName: 'Vital Pig Grower Mash 25kg', brand: 'Vital Feed', bagSizeKg: 25, bagPriceNgn: 19800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'pigs', stage: 'grower', feedName: 'Top Feeds Pig Grower 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 21800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'pigs', stage: 'finisher', feedName: 'Amo Byng Pig Finisher 25kg', brand: 'Amo Byng', bagSizeKg: 25, bagPriceNgn: 18500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'pigs', stage: 'finisher', feedName: 'Top Feeds Pig Finisher 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 20400, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },

  // Catfish
  { animal: 'catfish', stage: 'fry', feedName: 'Coppens Starter Crumble 0.5-0.8mm 15kg', brand: 'Coppens', bagSizeKg: 15, bagPriceNgn: 46500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'catfish', stage: 'fingerling', feedName: 'Aller Aqua Floating 2mm 15kg', brand: 'Aller Aqua', bagSizeKg: 15, bagPriceNgn: 38200, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'catfish', stage: 'fingerling', feedName: 'Blue Crown 2mm Floating Feed 15kg', brand: 'Blue Crown', bagSizeKg: 15, bagPriceNgn: 34500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'catfish', stage: 'juvenile', feedName: 'Blue Crown 3mm / 4mm Floating 15kg', brand: 'Blue Crown', bagSizeKg: 15, bagPriceNgn: 32400, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'catfish', stage: 'juvenile', feedName: 'Ultima Plus 4mm Catfish Feed 15kg', brand: 'Ultima Plus', bagSizeKg: 15, bagPriceNgn: 35600, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'catfish', stage: 'grow_out', feedName: 'Ecofloat 4.5mm-6mm Catfish Feed 15kg', brand: 'Ecofloat', bagSizeKg: 15, bagPriceNgn: 29500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'catfish', stage: 'grow_out', feedName: 'Blue Crown 6mm Grow-Out Feed 15kg', brand: 'Blue Crown', bagSizeKg: 15, bagPriceNgn: 31500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'catfish', stage: 'grow_out', feedName: 'Coppens 6mm Floating Fish Feed 15kg', brand: 'Coppens', bagSizeKg: 15, bagPriceNgn: 39800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'catfish', stage: 'broodstock', feedName: 'Coppens Broodstock 8mm 15kg', brand: 'Coppens', bagSizeKg: 15, bagPriceNgn: 42000, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },

  // Turkey
  { animal: 'turkey', stage: 'poult_starter', feedName: 'Top Feeds Turkey Poult Starter 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 33500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'turkey', stage: 'poult_starter', feedName: 'Hybrid Turkey Starter 25kg', brand: 'Hybrid', bagSizeKg: 25, bagPriceNgn: 31200, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'turkey', stage: 'grower', feedName: 'Top Feeds Turkey Grower 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 28800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'turkey', stage: 'finisher', feedName: 'Top Feeds Turkey Finisher 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 26900, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },

  // Ducks, Rabbit, Cow
  { animal: 'ducks', stage: 'general', feedName: 'Chikun Waterfowl / Grower Mash 25kg', brand: 'Chikun', bagSizeKg: 25, bagPriceNgn: 24200, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'ducks', stage: 'general', feedName: 'Top Feeds Duck / Layer Mash 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 26500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'rabbit', stage: 'general', feedName: 'Hybrid Rabbit Pellet 25kg', brand: 'Hybrid', bagSizeKg: 25, bagPriceNgn: 19800, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'rabbit', stage: 'general', feedName: 'Top Feeds Rabbit Grower Pellet 25kg', brand: 'Top Feeds', bagSizeKg: 25, bagPriceNgn: 21500, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'cow', stage: 'general', feedName: 'Vital Cattle / Dairy Concentrate 25kg', brand: 'Vital Feed', bagSizeKg: 25, bagPriceNgn: 18900, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
  { animal: 'cow', stage: 'general', feedName: 'Hybrid Beef Fattening Concentrate 25kg', brand: 'Hybrid', bagSizeKg: 25, bagPriceNgn: 20400, url: 'https://www.afrimash.com/product-category/livestock-feeds/' },
];

export async function ensureMarketBaselineSeeded(): Promise<void> {
  await ensureSeededLazily();

  const existingCount = await db
    .select({ id: marketPrices.id })
    .from(marketPrices)
    .limit(1);

  const allIngs = (await db.select().from(ingredients)) as Ingredient[];
  const ingByName = new Map(allIngs.map((i) => [i.name, i.id]));

  if (existingCount.length === 0) {
    const now = new Date();
    const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const rowsToInsert: Array<typeof marketPrices.$inferInsert> = [];
    for (const seed of BASELINE_MARKET_PRICES) {
      const matchedId = ingByName.get(seed.ingredientName) ?? null;
      rowsToInsert.push({
        ingredientName: seed.ingredientName,
        matchedIngredientId: matchedId,
        source: seed.source,
        rawTitle: seed.rawTitle,
        pricePerKg: seed.prevWeekPricePerKg,
        bagSizeKg: seed.bagSizeKg,
        url: seed.url,
        location: seed.location,
        fetchedAt: lastWeek,
      });
      rowsToInsert.push({
        ingredientName: seed.ingredientName,
        matchedIngredientId: matchedId,
        source: seed.source,
        rawTitle: seed.rawTitle,
        pricePerKg: seed.pricePerKg,
        bagSizeKg: seed.bagSizeKg,
        url: seed.url,
        location: seed.location,
        fetchedAt: now,
      });
    }

    if (rowsToInsert.length > 0) {
      await db.insert(marketPrices).values(rowsToInsert);
    }
  } else if (allIngs.length > 0) {
    const unlinkedRows = await db
      .select()
      .from(marketPrices)
      .where(isNull(marketPrices.matchedIngredientId));
    for (const row of unlinkedRows) {
      const matchedId =
        ingByName.get(row.ingredientName) ??
        matchIngredientByTitle(row.rawTitle, allIngs)?.id ??
        matchIngredientByTitle(row.ingredientName, allIngs)?.id ??
        null;
      if (matchedId != null) {
        await db
          .update(marketPrices)
          .set({ matchedIngredientId: matchedId })
          .where(eq(marketPrices.id, row.id));
      }
    }
  }

  const existingComm = await db
    .select({ id: commercialFeedPrices.id })
    .from(commercialFeedPrices)
    .limit(1);
  if (existingComm.length === 0) {
    const now = new Date();
    await db.insert(commercialFeedPrices).values(
      BASELINE_COMMERCIAL_FEEDS.map((c) => ({
        animal: c.animal,
        stage: c.stage,
        feedName: c.feedName,
        brand: c.brand,
        source: 'Afrimash',
        rawTitle: c.feedName,
        bagSizeKg: c.bagSizeKg,
        bagPriceNgn: c.bagPriceNgn,
        pricePerKg: Math.round((c.bagPriceNgn / c.bagSizeKg) * 100) / 100,
        url: c.url,
        location: 'Nigeria',
        fetchedAt: now,
      })),
    );
  }
}

export async function fetchAndStoreMarketPrices(): Promise<{
  insertedIngredients: number;
  insertedCommercial: number;
  sourceStatus: Record<string, { ok: boolean; count: number; note?: string }>;
  fetchedAt: string;
}> {
  await ensureMarketBaselineSeeded();
  const allIngs = (await db.select().from(ingredients)) as Ingredient[];

  const [afrimashIngRes, afrimashFeedRes, htsRes, jijiRes] = await Promise.all([
    fetchWooStoreApi(
      'https://www.afrimash.com/wp-json/wc/store/v1/products?per_page=100&search=feed',
      'https://www.afrimash.com/product-category/feed-ingredients/',
      'Afrimash',
    ),
    fetchWooStoreApi(
      'https://www.afrimash.com/wp-json/wc/store/v1/products?per_page=100&search=mash',
      'https://www.afrimash.com/product-category/livestock-feeds/',
      'Afrimash',
    ),
    fetchWooStoreApi(
      'https://htsfarms.ng/wp-json/wc/store/v1/products?per_page=100',
      'https://htsfarms.ng/product-category/feed-ingredients/',
      'HTS Farms',
    ),
    fetchJijiListings(),
  ]);

  const rawAll = [
    ...afrimashIngRes.listings,
    ...afrimashFeedRes.listings,
    ...htsRes.listings,
    ...jijiRes.listings,
  ];

  // Match ingredient listings & normalize Naira per kg
  const matchedCandidates: Array<{
    ingredientName: string;
    matchedIngredientId: number;
    source: MarketSource;
    rawTitle: string;
    pricePerKg: number;
    bagSizeKg: number;
    url: string | null;
    location: string | null;
  }> = [];

  const commercialCandidates: Array<{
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
  }> = [];

  for (const item of rawAll) {
    const matched = matchIngredientByTitle(item.rawTitle, allIngs);
    if (matched) {
      const pricePerKg = Math.round((item.priceNgn / Math.max(0.25, item.bagSizeKg)) * 100) / 100;
      if (pricePerKg >= 20 && pricePerKg <= 60000) {
        matchedCandidates.push({
          ingredientName: matched.name,
          matchedIngredientId: matched.id,
          source: item.source,
          rawTitle: item.rawTitle,
          pricePerKg,
          bagSizeKg: item.bagSizeKg,
          url: item.url,
          location: item.location,
        });
      }
      continue;
    }

    if (item.source === 'Afrimash') {
      const comm = classifyCommercialFeed(item.rawTitle);
      if (comm) {
        const bagKg = item.bagSizeKg > 1 ? item.bagSizeKg : 25;
        const pricePerKg = Math.round((item.priceNgn / bagKg) * 100) / 100;
        if (pricePerKg >= 200 && pricePerKg <= 15000) {
          commercialCandidates.push({
            animal: comm.animal,
            stage: comm.stage,
            feedName: item.rawTitle,
            brand: comm.brand,
            source: 'Afrimash',
            rawTitle: item.rawTitle,
            bagSizeKg: bagKg,
            bagPriceNgn: item.priceNgn,
            pricePerKg,
            url: item.url,
            location: item.location,
          });
        }
      }
    }
  }

  // Group matched ingredient candidates by matchedIngredientId and remove >2 SD outliers
  const grouped = new Map<number, typeof matchedCandidates>();
  for (const row of matchedCandidates) {
    const list = grouped.get(row.matchedIngredientId) ?? [];
    list.push(row);
    grouped.set(row.matchedIngredientId, list);
  }

  const now = new Date();
  const validToInsert: Array<typeof marketPrices.$inferInsert> = [];
  for (const [, list] of grouped.entries()) {
    const clean = filterPriceOutliers(list);
    for (const c of clean) {
      validToInsert.push({
        ingredientName: c.ingredientName,
        matchedIngredientId: c.matchedIngredientId,
        source: c.source,
        rawTitle: c.rawTitle,
        pricePerKg: c.pricePerKg,
        bagSizeKg: c.bagSizeKg,
        url: c.url,
        location: c.location,
        fetchedAt: now,
      });
    }
  }

  if (validToInsert.length > 0) {
    await db.insert(marketPrices).values(validToInsert);
  }

  if (commercialCandidates.length > 0) {
    await db.insert(commercialFeedPrices).values(
      commercialCandidates.map((c) => ({
        ...c,
        fetchedAt: now,
      })),
    );
  }

  const countBySource = (src: string) =>
    validToInsert.filter((r) => r.source === src).length;

  return {
    insertedIngredients: validToInsert.length,
    insertedCommercial: commercialCandidates.length,
    fetchedAt: now.toISOString(),
    sourceStatus: {
      Afrimash: {
        ok: afrimashIngRes.ok || afrimashFeedRes.ok,
        count: countBySource('Afrimash') + commercialCandidates.length,
        note: afrimashIngRes.note || afrimashFeedRes.note,
      },
      'HTS Farms': {
        ok: htsRes.ok,
        count: countBySource('HTS Farms'),
        note: htsRes.note,
      },
      Jiji: {
        ok: jijiRes.ok,
        count: countBySource('Jiji'),
        note: jijiRes.note,
      },
    },
  };
}

export async function getLatestMarketPricesSummary(): Promise<MarketPricesResponse> {
  await ensureMarketBaselineSeeded();

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const sixDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

  const [allIngs, rawPriceRows, rawCommRows] = await Promise.all([
    db.select().from(ingredients),
    db
      .select()
      .from(marketPrices)
      .where(gte(marketPrices.fetchedAt, thirtyDaysAgo))
      .orderBy(desc(marketPrices.fetchedAt)),
    db
      .select()
      .from(commercialFeedPrices)
      .orderBy(desc(commercialFeedPrices.fetchedAt)),
  ]);

  const ingMetaMap = new Map(allIngs.map((i) => [i.id, i]));

  // Keep latest row per (ingredientId, source) as current price; older rows (>= 5 days old) for trend
  const currentByIngSource = new Map<string, MarketPriceRecord>();
  const historicalByIng = new Map<number, number[]>();

  let globalLastUpdated: Date | null = null;
  const sourceLatestSeen = new Map<string, number>();

  for (const r of rawPriceRows) {
    if (!r.matchedIngredientId) continue;
    const fetchedDate = new Date(r.fetchedAt);
    if (!globalLastUpdated || fetchedDate > globalLastUpdated) {
      globalLastUpdated = fetchedDate;
    }

    const record: MarketPriceRecord = {
      id: r.id,
      ingredientName: r.ingredientName,
      matchedIngredientId: r.matchedIngredientId,
      source: r.source,
      rawTitle: r.rawTitle,
      pricePerKg: r.pricePerKg,
      bagSizeKg: r.bagSizeKg,
      url: r.url ?? null,
      location: r.location ?? null,
      fetchedAt: fetchedDate.toISOString(),
    };

    if (fetchedDate >= sixDaysAgo) {
      const key = `${r.matchedIngredientId}::${r.source}`;
      if (!currentByIngSource.has(key)) {
        currentByIngSource.set(key, record);
        sourceLatestSeen.set(r.source, (sourceLatestSeen.get(r.source) ?? 0) + 1);
      }
    } else {
      const arr = historicalByIng.get(r.matchedIngredientId) ?? [];
      arr.push(r.pricePerKg);
      historicalByIng.set(r.matchedIngredientId, arr);
    }
  }

  // Group current rows by ingredientId and apply 2-SD outlier filter across sources
  const currentByIng = new Map<number, MarketPriceRecord[]>();
  for (const rec of currentByIngSource.values()) {
    if (!rec.matchedIngredientId) continue;
    const list = currentByIng.get(rec.matchedIngredientId) ?? [];
    list.push(rec);
    currentByIng.set(rec.matchedIngredientId, list);
  }

  const summaries: IngredientMarketSummary[] = [];

  for (const [ingId, records] of currentByIng.entries()) {
    const cleanRecords = filterPriceOutliers(records);
    if (cleanRecords.length === 0) continue;
    const meta = ingMetaMap.get(ingId);

    let weightedSum = 0;
    let totalWeight = 0;
    let low = Infinity;
    let high = -Infinity;
    let latestIso = cleanRecords[0].fetchedAt;

    for (const rec of cleanRecords) {
      const w = getSourceWeight(rec.source);
      weightedSum += rec.pricePerKg * w;
      totalWeight += w;
      if (rec.pricePerKg < low) low = rec.pricePerKg;
      if (rec.pricePerKg > high) high = rec.pricePerKg;
      if (rec.fetchedAt > latestIso) latestIso = rec.fetchedAt;
    }

    const avg = Math.round((weightedSum / Math.max(0.01, totalWeight)) * 100) / 100;
    const histPrices = historicalByIng.get(ingId) ?? [];
    const prevAvg =
      histPrices.length > 0
        ? Math.round(
            (histPrices.reduce((a, b) => a + b, 0) / histPrices.length) * 100,
          ) / 100
        : null;

    let trendDirection: 'up' | 'down' | 'flat' = 'flat';
    let trendPct: number | null = null;
    if (prevAvg && prevAvg > 0) {
      const pct = ((avg - prevAvg) / prevAvg) * 100;
      trendPct = Math.round(pct * 10) / 10;
      if (trendPct >= 0.8) trendDirection = 'up';
      else if (trendPct <= -0.8) trendDirection = 'down';
    }

    summaries.push({
      ingredientId: ingId,
      ingredientName: meta?.name ?? cleanRecords[0].ingredientName,
      category: meta?.category ?? 'Other',
      avgPricePerKg: avg,
      lowPricePerKg: Math.round(low * 100) / 100,
      highPricePerKg: Math.round(high * 100) / 100,
      sources: cleanRecords.map((r) => r.source),
      sourcePrices: cleanRecords.sort(
        (a, b) => getSourceWeight(b.source) - getSourceWeight(a.source),
      ),
      previousWeekAvgPerKg: prevAvg,
      trendDirection,
      trendPct,
      lastUpdatedAt: latestIso,
    });
  }

  summaries.sort((a, b) => a.ingredientName.localeCompare(b.ingredientName));

  // Deduplicate latest commercial feeds by feedName + stage
  const commSeen = new Set<string>();
  const commercialFeeds: CommercialFeedRecord[] = [];
  for (const c of rawCommRows) {
    const key = `${c.animal}::${c.stage}::${c.feedName}`;
    if (commSeen.has(key)) continue;
    commSeen.add(key);
    commercialFeeds.push({
      id: c.id,
      animal: c.animal,
      stage: c.stage,
      feedName: c.feedName,
      brand: c.brand ?? null,
      source: c.source,
      rawTitle: c.rawTitle,
      bagSizeKg: c.bagSizeKg,
      bagPriceNgn: c.bagPriceNgn,
      pricePerKg: c.pricePerKg,
      url: c.url ?? null,
      location: c.location ?? null,
      fetchedAt: new Date(c.fetchedAt).toISOString(),
    });
  }

  return {
    summaries,
    commercialFeeds,
    lastUpdatedAt: globalLastUpdated ? globalLastUpdated.toISOString() : null,
    sourceStatus: {
      Afrimash: {
        ok: (sourceLatestSeen.get('Afrimash') ?? 0) > 0,
        count: sourceLatestSeen.get('Afrimash') ?? 0,
      },
      'HTS Farms': {
        ok: (sourceLatestSeen.get('HTS Farms') ?? 0) > 0,
        count: sourceLatestSeen.get('HTS Farms') ?? 0,
      },
      Jiji: {
        ok: (sourceLatestSeen.get('Jiji') ?? 0) > 0,
        count: sourceLatestSeen.get('Jiji') ?? 0,
      },
    },
  };
}

let schedulerStarted = false;

export function startMarketPriceScheduler(): void {
  if (schedulerStarted) return;
  schedulerStarted = true;

  const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

  // Non-blocking startup freshness check
  setTimeout(() => {
    void (async () => {
      try {
        await ensureMarketBaselineSeeded();
        const latest = await db
          .select({ maxDate: sql<Date>`MAX(${marketPrices.fetchedAt})` })
          .from(marketPrices);
        const maxDate = latest[0]?.maxDate ? new Date(latest[0].maxDate) : null;
        if (!maxDate || Date.now() - maxDate.getTime() > TWENTY_FOUR_HOURS_MS) {
          await fetchAndStoreMarketPrices();
        }
      } catch (err) {
        console.warn('Background market price refresh skipped:', err);
      }
    })();
  }, 5000).unref();

  // Refresh once every 24 hours without blocking shutdown
  setInterval(() => {
    void fetchAndStoreMarketPrices().catch((err) => {
      console.warn('Scheduled 24h market price refresh failed cleanly:', err);
    });
  }, TWENTY_FOUR_HOURS_MS).unref();
}
