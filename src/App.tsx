import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Bookmark, Home, Info, LogOut, Settings, TrendingUp, Wheat } from 'lucide-react';
import { ABOUT_CONFIG } from './config/aboutConfig.ts';
import { ANIMAL_TEMPLATES, getAnimalTemplate, type AnimalId } from './config/animalTemplates.ts';
import { auth, authFetch, logOut } from './lib/firebase.ts';
import {
  type Ingredient,
  type MarketPricesResponse,
  type Profile,
  type SavedFormula,
  type Supplement,
  type VetMedicine,
  type WizardSubmission,
} from './types.ts';
import { AboutView } from './components/AboutView.tsx';
import { AnimalIcon } from './components/AnimalIcons.tsx';
import { AuthGateScreen } from './components/AuthGateScreen.tsx';
import { FormulaResultsView } from './components/FormulaResultsView.tsx';
import { IngredientsView } from './components/IngredientsView.tsx';
import { MarketPricesView } from './components/MarketPricesView.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { PWAInstallButton } from './components/PWAInstallButton.tsx';
import { SavedFormulasView } from './components/SavedFormulasView.tsx';
import { SettingsView } from './components/SettingsView.tsx';
import { TemplateWizard } from './components/TemplateWizard.tsx';

type TabView = 'home' | 'ingredients' | 'prices' | 'saved' | 'settings' | 'about';

export default function App() {
  const [tab, setTab] = useState<TabView>('home');
  const [activeAnimal, setActiveAnimal] = useState<AnimalId | null>(null);
  const [submission, setSubmission] = useState<WizardSubmission | null>(null);
  const [reopenedFormula, setReopenedFormula] = useState<SavedFormula | null>(null);

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [ingredientsLoading, setIngredientsLoading] = useState(true);
  const [ingredientsError, setIngredientsError] = useState<string | null>(null);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [formulas, setFormulas] = useState<SavedFormula[]>([]);
  const [formulasLoading, setFormulasLoading] = useState(false);
  const [formulasError, setFormulasError] = useState<string | null>(null);

  const [marketData, setMarketData] = useState<MarketPricesResponse | null>(null);
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketError, setMarketError] = useState<string | null>(null);
  const [marketRefreshing, setMarketRefreshing] = useState(false);
  const [marketRefreshFeedback, setMarketRefreshFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [supplements, setSupplements] = useState<Supplement[]>([]);
  const [supplementsLoading, setSupplementsLoading] = useState(false);
  const [supplementsError, setSupplementsError] = useState<string | null>(null);
  const [vetMedicines, setVetMedicines] = useState<VetMedicine[]>([]);
  const [vetMedicinesLoading, setVetMedicinesLoading] = useState(false);
  const [vetMedicinesError, setVetMedicinesError] = useState<string | null>(null);

  const pendingSaveRef = useRef<(() => Promise<void>) | null>(null);

  const loadSupplementsAndVet = useCallback(async () => {
    setSupplementsLoading(true);
    setSupplementsError(null);
    setVetMedicinesLoading(true);
    setVetMedicinesError(null);
    try {
      const [suppRes, vetRes] = await Promise.all([
        fetch('/api/supplements'),
        fetch('/api/vet-medicines'),
      ]);
      if (suppRes.ok) {
        const sData = await suppRes.json();
        setSupplements(sData.supplements ?? []);
      } else {
        setSupplementsError('Could not load supplements catalog.');
      }
      if (vetRes.ok) {
        const vData = await vetRes.json();
        setVetMedicines(vData.vetMedicines ?? []);
      } else {
        setVetMedicinesError('Could not load vet medicines reference.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load health catalog.';
      setSupplementsError(msg);
      setVetMedicinesError(msg);
    } finally {
      setSupplementsLoading(false);
      setVetMedicinesLoading(false);
    }
  }, []);

  const loadMarketPrices = useCallback(async () => {
    setMarketLoading(true);
    setMarketError(null);
    try {
      const res = await authFetch('/api/prices');
      if (res.ok) {
        const data = (await res.json()) as MarketPricesResponse;
        setMarketData(data);
      } else {
        const errData = await res.json().catch(() => ({}));
        setMarketError(errData.error || 'Could not load Nigerian market prices.');
      }
    } catch (err) {
      setMarketError(
        err instanceof Error ? err.message : 'Could not load Nigerian market prices.',
      );
    } finally {
      setMarketLoading(false);
    }
  }, []);

  const loadIngredients = useCallback(async () => {
    setIngredientsLoading(true);
    setIngredientsError(null);
    try {
      const res = await authFetch('/api/ingredients');
      if (res.ok) {
        const data = await res.json();
        setIngredients(data.ingredients ?? []);
      } else {
        const errData = await res.json().catch(() => ({}));
        setIngredientsError(errData.error || 'Could not load feed ingredients.');
      }
    } catch (err) {
      setIngredientsError(
        err instanceof Error ? err.message : 'Could not load feed ingredients.',
      );
    } finally {
      setIngredientsLoading(false);
    }
  }, []);

  const handleRefreshMarketPrices = useCallback(async () => {
    setMarketRefreshing(true);
    setMarketRefreshFeedback(null);
    try {
      const res = await authFetch('/api/prices/fetch', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not refresh market prices.');
      }
      if (Array.isArray(data.summaries)) {
        setMarketData({
          summaries: data.summaries,
          commercialFeeds: data.commercialFeeds ?? [],
          lastUpdatedAt: data.lastUpdatedAt ?? null,
          sourceStatus: data.sourceStatus ?? {},
        });
      } else {
        await loadMarketPrices();
      }
      const insertedIng = data.fetchResult?.insertedIngredients ?? 0;
      const insertedComm = data.fetchResult?.insertedCommercial ?? 0;
      setMarketRefreshFeedback({
        type: 'success',
        message: `Refreshed market prices: ${insertedIng} ingredient quotes and ${insertedComm} commercial feed listings saved.`,
      });
    } catch (err) {
      setMarketRefreshFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Could not refresh market prices.',
      });
    } finally {
      setMarketRefreshing(false);
    }
  }, [loadMarketPrices]);

  const loadUserWorkspace = useCallback(async () => {
    setIngredientsLoading(true);
    setIngredientsError(null);
    setFormulasLoading(true);
    setFormulasError(null);
    setMarketLoading(true);
    setMarketError(null);
    setSupplementsLoading(true);
    setSupplementsError(null);
    setVetMedicinesLoading(true);
    setVetMedicinesError(null);
    try {
      const [ingRes, profRes, formRes, priceRes, suppRes, vetRes] = await Promise.all([
        authFetch('/api/ingredients'),
        authFetch('/api/profile'),
        authFetch('/api/formulas'),
        authFetch('/api/prices'),
        fetch('/api/supplements'),
        fetch('/api/vet-medicines'),
      ]);
      if (ingRes.ok) {
        const ingData = await ingRes.json();
        setIngredients(ingData.ingredients ?? []);
      } else {
        setIngredientsError('Could not load feed ingredients.');
      }
      if (profRes.ok) {
        const profData = await profRes.json();
        setProfile(profData.profile ?? null);
      }
      if (formRes.ok) {
        const formData = await formRes.json();
        setFormulas(formData.formulas ?? []);
      } else {
        setFormulasError('Could not load your saved formulas.');
      }
      if (priceRes.ok) {
        const priceData = (await priceRes.json()) as MarketPricesResponse;
        setMarketData(priceData);
      } else {
        setMarketError('Could not load Nigerian market prices.');
      }
      if (suppRes.ok) {
        const sData = await suppRes.json();
        setSupplements(sData.supplements ?? []);
      } else {
        setSupplementsError('Could not load supplements catalog.');
      }
      if (vetRes.ok) {
        const vData = await vetRes.json();
        setVetMedicines(vData.vetMedicines ?? []);
      } else {
        setVetMedicinesError('Could not load vet medicines reference.');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not load account data.';
      setIngredientsError(msg);
      setFormulasError(msg);
      setMarketError(msg);
      setSupplementsError(msg);
      setVetMedicinesError(msg);
    } finally {
      setIngredientsLoading(false);
      setFormulasLoading(false);
      setMarketLoading(false);
      setSupplementsLoading(false);
      setVetMedicinesLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setSignedIn(true);
        await loadUserWorkspace();
        if (pendingSaveRef.current) {
          const fn = pendingSaveRef.current;
          pendingSaveRef.current = null;
          try {
            await fn();
          } catch {
            // Error handled inside FormulaResultsView
          }
        }
      } else {
        setSignedIn(false);
        setProfile(null);
        setIngredients([]);
        setFormulas([]);
        setMarketData(null);
        setMarketRefreshFeedback(null);
        setSupplements([]);
        setVetMedicines([]);
        setActiveAnimal(null);
        setSubmission(null);
        setReopenedFormula(null);
        setTab('home');
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, [loadUserWorkspace]);

  const handleOpenAnimal = (animalId: AnimalId) => {
    setReopenedFormula(null);
    setSubmission(null);
    setActiveAnimal(animalId);
    setTab('home');
  };

  const handleSaveFormula = async (payload: {
    title: string;
    animal: string;
    purpose: string;
    stage: string;
    batchKg: number;
    cost: number;
    resultJson: Record<string, unknown>;
  }) => {
    const res = await authFetch('/api/formulas', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not save formula.');
    }
    if (data.formula) {
      setFormulas((prev) => [data.formula, ...prev]);
    }
  };

  const handleDuplicateFormula = async (formula: SavedFormula) => {
    await handleSaveFormula({
      title: `${formula.title} (Copy)`,
      animal: formula.animal,
      purpose: formula.purpose,
      stage: formula.stage,
      batchKg: formula.batchKg,
      cost: formula.cost,
      resultJson: formula.resultJson as unknown as Record<string, unknown>,
    });
  };

  const handleReopenFormula = (formula: SavedFormula) => {
    const rawAnswers = formula.resultJson?.answers ?? {};
    const stringAnswers: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawAnswers)) {
      stringAnswers[k] = String(v ?? '');
    }
    if (!stringAnswers.purpose) stringAnswers.purpose = formula.purpose;
    if (!stringAnswers.stage) stringAnswers.stage = formula.stage;

    const selectedIngredients = formula.resultJson?.selectedIngredients ?? [];
    setReopenedFormula(formula);
    setActiveAnimal(formula.animal as AnimalId);
    setSubmission({
      animal: formula.animal as AnimalId,
      answers: stringAnswers,
      batchKg: formula.batchKg,
      useCustomIngredients: formula.resultJson?.ingredientMode === 'custom',
      selectedIngredients,
    });
    setTab('home');
  };

  const handleDeleteFormula = async (id: number) => {
    const res = await authFetch(`/api/formulas/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.error || 'Could not delete formula.');
    }
    setFormulas((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCreateIngredient = async (payload: Record<string, unknown>) => {
    const res = await authFetch('/api/ingredients', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not save ingredient.');
    }
    return data.ingredient as Ingredient;
  };

  const handleUpdateProfile = async (data: {
    displayName: string;
    farmName: string;
  }) => {
    const res = await authFetch('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.error || 'Could not update profile.');
    }
    if (body.profile) {
      setProfile(body.profile);
    }
  };

  const resetToHome = (nextTab: TabView = 'home') => {
    setReopenedFormula(null);
    setActiveAnimal(null);
    setSubmission(null);
    setTab(nextTab);
  };

  const activeTemplate = activeAnimal ? getAnimalTemplate(activeAnimal) : undefined;
  const inWizardFlow = Boolean(activeTemplate && !submission);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0D130F] text-[#EEF3EE] flex items-center justify-center px-4">
        <div className="text-center space-y-2">
          <div className="font-display text-2xl font-extrabold tracking-tight text-[#68D391]">
            FeedWise
          </div>
          <p className="text-sm text-[#A4B5A8]">Loading your workspace...</p>
        </div>
      </div>
    );
  }

  if (!signedIn) {
    return <AuthGateScreen />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#0D130F] text-[#EEF3EE]">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="no-print bg-[#151E18] border-b border-[#26342A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => resetToHome('home')}
            className="font-display text-lg font-extrabold tracking-tight text-[#EEF3EE] whitespace-nowrap shrink-0"
          >
            FeedWise
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A4B5A8]"
          >
            <button
              type="button"
              onClick={() => resetToHome('home')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                tab === 'home' && !activeAnimal
                  ? 'text-[#68D391] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-[#EEF3EE]'
              }`}
            >
              Animals
            </button>
            <button
              type="button"
              onClick={() => resetToHome('ingredients')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                tab === 'ingredients'
                  ? 'text-[#68D391] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-[#EEF3EE]'
              }`}
            >
              Ingredients
            </button>
            <button
              type="button"
              onClick={() => resetToHome('prices')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                tab === 'prices'
                  ? 'text-[#68D391] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-[#EEF3EE]'
              }`}
            >
              Market Prices
            </button>
            <button
              type="button"
              onClick={() => resetToHome('saved')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                tab === 'saved'
                  ? 'text-[#68D391] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-[#EEF3EE]'
              }`}
            >
              My Formulas
            </button>
            <button
              type="button"
              onClick={() => resetToHome('settings')}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors ${
                tab === 'settings'
                  ? 'text-[#68D391] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-[#EEF3EE]'
              }`}
            >
              Settings
            </button>
            <button
              type="button"
              onClick={() => resetToHome('about')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 transition-colors ${
                tab === 'about'
                  ? 'text-[#68D391] font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-[#EEF3EE]'
              }`}
            >
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>About</span>
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {profile ? (
              <button
                type="button"
                onClick={() => logOut()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-xs font-semibold text-[#EEF3EE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                title={profile.email}
              >
                <span className="max-w-[110px] truncate">
                  {profile.displayName || profile.email.split('@')[0]}
                </span>
                <LogOut className="w-3.5 h-3.5 text-[#A4B5A8]" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => logOut()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-xs font-semibold text-[#EEF3EE] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <span>Sign Out</span>
                <LogOut className="w-3.5 h-3.5 text-[#A4B5A8]" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {activeTemplate && !submission ? (
          <TemplateWizard
            template={activeTemplate}
            ingredients={ingredients}
            ingredientsLoading={ingredientsLoading}
            onCancel={() => resetToHome('home')}
            onComplete={(result) => {
              setReopenedFormula(null);
              setSubmission(result);
            }}
          />
        ) : submission ? (
          <FormulaResultsView
            submission={submission}
            reopenedFormula={reopenedFormula}
            ingredients={ingredients}
            marketData={marketData}
            marketLoading={marketLoading}
            marketError={marketError}
            supplements={supplements}
            supplementsLoading={supplementsLoading}
            supplementsError={supplementsError}
            vetMedicines={vetMedicines}
            vetMedicinesLoading={vetMedicinesLoading}
            vetMedicinesError={vetMedicinesError}
            onRetryLoadPrices={loadMarketPrices}
            onRetryLoadSupplements={loadSupplementsAndVet}
            onReloadSupplementsCatalog={loadSupplementsAndVet}
            onOpenMarketPrices={() => resetToHome('prices')}
            profile={profile}
            onBackToEdit={() => {
              if (reopenedFormula) {
                resetToHome('saved');
              } else {
                setSubmission(null);
              }
            }}
            onMakeAnother={() => resetToHome('home')}
            onRequireAuthForSave={(pendingFn) => {
              pendingSaveRef.current = pendingFn;
            }}
            onSaveFormula={handleSaveFormula}
          />
        ) : tab === 'ingredients' ? (
          <IngredientsView
            ingredients={ingredients}
            loading={ingredientsLoading}
            error={ingredientsError}
            profile={profile}
            onIngredientCreated={(created) =>
              setIngredients((prev) =>
                [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
              )
            }
            onCreateIngredient={handleCreateIngredient}
            onRetryLoad={loadIngredients}
          />
        ) : tab === 'prices' ? (
          <MarketPricesView
            marketData={marketData}
            loading={marketLoading}
            error={marketError}
            profile={profile}
            refreshing={marketRefreshing}
            refreshFeedback={marketRefreshFeedback}
            onRefreshPrices={handleRefreshMarketPrices}
            onRetryLoad={loadMarketPrices}
          />
        ) : tab === 'saved' ? (
          <SavedFormulasView
            profile={profile}
            formulas={formulas}
            loading={formulasLoading}
            error={formulasError}
            onOpenAuth={() => logOut()}
            onReopenFormula={handleReopenFormula}
            onDuplicateFormula={handleDuplicateFormula}
            onDeleteFormula={handleDeleteFormula}
            onGoToAnimals={() => resetToHome('home')}
          />
        ) : tab === 'settings' ? (
          <SettingsView
            profile={profile}
            onUpdateProfile={handleUpdateProfile}
            onOpenAuth={() => logOut()}
          />
        ) : tab === 'about' ? (
          <AboutView />
        ) : (
          /* Home Screen: Livestock Animal Grid */
          <div className="max-w-5xl mx-auto px-4 py-6 sm:px-6 sm:py-10 pb-24">
            <div className="max-w-2xl">
              <h1 className="text-2xl sm:text-4xl font-extrabold text-[#EEF3EE] tracking-tight text-balance">
                Build the best feed formula for your livestock
              </h1>
              <p className="mt-2.5 text-base text-[#A4B5A8] leading-relaxed">
                Tap your animal below to calculate a balanced feed formula and daily kg estimate for your exact batch weight.
              </p>
            </div>

            <div className="mt-6 sm:mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {ANIMAL_TEMPLATES.map((animal) => (
                <button
                  key={animal.id}
                  type="button"
                  onClick={() => handleOpenAnimal(animal.id)}
                  className="group text-left bg-[#151E18] border border-[#26342A] hover:border-[#3BA968] hover:bg-[#19241D] active:scale-[0.98] rounded-2xl p-4 sm:p-5 min-h-[152px] flex flex-col justify-between transition-all shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3BA968]"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#1F2C24] group-hover:bg-[#26382C] border border-[#2D3E32] flex items-center justify-center transition-colors">
                    <AnimalIcon animal={animal.id} className="w-11 h-11" />
                  </div>
                  <div className="mt-4">
                    <h2 className="text-lg font-bold text-[#EEF3EE] group-hover:text-[#68D391] transition-colors">
                      {animal.name}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#A4B5A8] mt-0.5 leading-snug">
                      {animal.shortLabel}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer
        className={`no-print border-t border-[#26342A] bg-[#0D130F] px-4 sm:px-6 pt-5 ${
          inWizardFlow ? 'pb-6' : 'pb-20 md:pb-6'
        }`}
      >
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#96A89A]">
          <span>{ABOUT_CONFIG.footerCopyright}</span>
          <button
            type="button"
            onClick={() => {
              resetToHome('about');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[36px] px-2 text-xs font-medium text-[#68D391] hover:text-[#8CE0AC] underline underline-offset-4 transition-colors"
          >
            About &amp; Contact
          </button>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar (hidden during wizard steps) */}
      {!inWizardFlow && (
        <nav
          aria-label="Mobile navigation"
          className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#151E18]/95 backdrop-blur-md border-t border-[#26342A] pb-safe"
        >
          <div className="grid grid-cols-6 h-14 items-center">
            <button
              type="button"
              onClick={() => resetToHome('home')}
              className={`min-h-[44px] px-0.5 flex flex-col items-center justify-center gap-0.5 ${
                tab === 'home' ? 'text-[#68D391]' : 'text-[#96A89A]'
              }`}
            >
              <Home className="w-5 h-5" />
              <span className="text-[10px] font-medium truncate max-w-full">Animals</span>
            </button>
            <button
              type="button"
              onClick={() => resetToHome('ingredients')}
              className={`min-h-[44px] px-0.5 flex flex-col items-center justify-center gap-0.5 ${
                tab === 'ingredients' ? 'text-[#68D391]' : 'text-[#96A89A]'
              }`}
            >
              <Wheat className="w-5 h-5" />
              <span className="text-[10px] font-medium truncate max-w-full">Ingredients</span>
            </button>
            <button
              type="button"
              onClick={() => resetToHome('prices')}
              className={`min-h-[44px] px-0.5 flex flex-col items-center justify-center gap-0.5 ${
                tab === 'prices' ? 'text-[#68D391]' : 'text-[#96A89A]'
              }`}
            >
              <TrendingUp className="w-5 h-5" />
              <span className="text-[10px] font-medium truncate max-w-full">Prices</span>
            </button>
            <button
              type="button"
              onClick={() => resetToHome('saved')}
              className={`min-h-[44px] px-0.5 flex flex-col items-center justify-center gap-0.5 ${
                tab === 'saved' ? 'text-[#68D391]' : 'text-[#96A89A]'
              }`}
            >
              <Bookmark className="w-5 h-5" />
              <span className="text-[10px] font-medium truncate max-w-full">Formulas</span>
            </button>
            <button
              type="button"
              onClick={() => resetToHome('settings')}
              className={`min-h-[44px] px-0.5 flex flex-col items-center justify-center gap-0.5 ${
                tab === 'settings' ? 'text-[#68D391]' : 'text-[#96A89A]'
              }`}
            >
              <Settings className="w-5 h-5" />
              <span className="text-[10px] font-medium truncate max-w-full">Settings</span>
            </button>
            <button
              type="button"
              onClick={() => resetToHome('about')}
              className={`min-h-[44px] px-0.5 flex flex-col items-center justify-center gap-0.5 ${
                tab === 'about' ? 'text-[#68D391]' : 'text-[#96A89A]'
              }`}
            >
              <Info className="w-5 h-5" />
              <span className="text-[10px] font-medium truncate max-w-full">About</span>
            </button>
          </div>
        </nav>
      )}
      <OfflineIndicator />
    </div>
  );
}
