import { useMemo, useState, type FormEvent } from 'react';
import { ArrowRightLeft, Plus, RefreshCw, Search, Wheat, X } from 'lucide-react';
import { ANIMAL_TEMPLATES } from '../config/animalTemplates.ts';
import { type Ingredient, type Profile } from '../types.ts';
import { SubstitutionCalculatorCard } from './SubstitutionCalculatorCard.tsx';

interface IngredientsViewProps {
  ingredients: Ingredient[];
  loading: boolean;
  error: string | null;
  profile: Profile | null;
  onIngredientCreated: (ingredient: Ingredient) => void;
  onCreateIngredient: (payload: Record<string, unknown>) => Promise<Ingredient>;
  onRetryLoad: () => void;
}

const CATEGORIES = [
  'All',
  'Energy',
  'Protein',
  'Fibre / By-product',
  'Minerals',
  'Additives',
  'Forage & Roughage',
];

export function IngredientsView({
  ingredients,
  loading,
  error,
  profile,
  onIngredientCreated,
  onCreateIngredient,
  onRetryLoad,
}: IngredientsViewProps) {
  const [viewMode, setViewMode] = useState<'library' | 'swap'>('library');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [animalFilter, setAnimalFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  // Admin add-ingredient form state
  const [name, setName] = useState('');
  const [newCategory, setNewCategory] = useState('Energy');
  const [crudeProtein, setCrudeProtein] = useState('10');
  const [energy, setEnergy] = useState('2800');
  const [fibre, setFibre] = useState('4');
  const [fat, setFat] = useState('3');
  const [calcium, setCalcium] = useState('0.2');
  const [phosphorus, setPhosphorus] = useState('0.3');
  const [lysine, setLysine] = useState('0.4');
  const [methionine, setMethionine] = useState('0.2');
  const [suitableFor, setSuitableFor] = useState<string[]>(['pigs', 'chicken']);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredients.filter((item) => {
      if (category !== 'All' && item.category !== category) return false;
      if (animalFilter !== 'all' && !item.suitableFor.includes(animalFilter)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        (item.notes ?? '').toLowerCase().includes(q)
      );
    });
  }, [ingredients, search, category, animalFilter]);

  const isAdmin = profile?.role === 'admin';

  const handleToggleAnimal = (id: string) => {
    setSuitableFor((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (suitableFor.length === 0) {
      setSubmitError('Select at least one animal.');
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      const created = await onCreateIngredient({
        name,
        category: newCategory,
        crudeProtein: Number(crudeProtein),
        energy: Number(energy),
        fibre: Number(fibre),
        fat: Number(fat),
        calcium: Number(calcium),
        phosphorus: Number(phosphorus),
        lysine: Number(lysine),
        methionine: Number(methionine),
        defaultPricePerKg: 0,
        suitableFor,
        minInclusionPct: 0,
        maxInclusionPct: 100,
        notes,
      });
      onIngredientCreated(created);
      setShowAddModal(false);
      setName('');
      setNotes('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to add ingredient.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 sm:px-6 pb-24 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EEF3EE] tracking-tight">
            Feed Ingredients & Swaps
          </h1>
          <p className="mt-1 text-sm sm:text-base text-[#A4B5A8]">
            Nigerian & Sub-Saharan African feedstuff profiles, safety limits, and local substitutions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 rounded-xl bg-[#151E18] border border-[#26342A]">
            <button
              type="button"
              onClick={() => setViewMode('library')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                viewMode === 'library'
                  ? 'bg-[#223026] text-[#EEF3EE]'
                  : 'text-[#8FA394] hover:text-[#EEF3EE]'
              }`}
            >
              <Wheat className="w-3.5 h-3.5" />
              <span>Feedstuffs</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('swap')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                viewMode === 'swap'
                  ? 'bg-[#223026] text-[#EEF3EE]'
                  : 'text-[#8FA394] hover:text-[#EEF3EE]'
              }`}
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Swap Calculator</span>
            </button>
          </div>

          {isAdmin && viewMode === 'library' && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Ingredient</span>
            </button>
          )}
        </div>
      </div>

      {viewMode === 'swap' ? (
        loading ? (
          <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-8 text-center text-sm text-[#A4B5A8]">
            Loading feed ingredients...
          </div>
        ) : (
          <SubstitutionCalculatorCard ingredients={ingredients} />
        )
      ) : (
        <>
          {/* Search & Filters */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#7D8F82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search maize, guinea corn, kulikuli, dusa, bsf, cassava..."
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#314336] bg-[#151E18] text-base text-[#EEF3EE] placeholder:text-[#687A6D] focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
                />
              </div>
              <select
                aria-label="Filter by animal"
                value={animalFilter}
                onChange={(e) => setAnimalFilter(e.target.value)}
                className="min-h-[48px] px-4 rounded-xl border border-[#314336] bg-[#151E18] text-sm font-medium text-[#EEF3EE] focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
              >
                <option value="all">All Animals</option>
                {ANIMAL_TEMPLATES.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-[#2E8B57] text-white'
                        : 'bg-[#151E18] border border-[#26342A] text-[#A4B5A8] hover:text-[#EEF3EE]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {loading ? (
            <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-8 text-center text-sm text-[#A4B5A8]">
              Loading feed ingredients...
            </div>
          ) : error ? (
            <div className="p-5 rounded-2xl bg-[#2E1815] border border-[#663129] space-y-3">
              <p className="text-sm text-[#F4A194]">{error}</p>
              <button
                type="button"
                onClick={onRetryLoad}
                className="min-h-[44px] px-4 rounded-xl bg-[#A83420] hover:bg-[#BE3E28] text-white text-sm font-semibold inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Retry</span>
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-8 text-center text-sm text-[#A4B5A8]">
              No ingredients match your filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((item) => (
                <article
                  key={item.id}
                  className="bg-[#151E18] border border-[#26342A] rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div>
                      <p className="text-xs font-medium text-[#8FA394]">
                        {item.category} · Max {item.maxInclusionPct}% mix
                      </p>
                      <h2 className="text-base font-bold text-[#EEF3EE] mt-0.5">
                        {item.name}
                      </h2>
                    </div>

                    {item.notes && (
                      <p className="mt-2 text-sm text-[#A4B5A8] leading-snug">{item.notes}</p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#223026] grid grid-cols-4 gap-2 text-xs">
                    <div>
                      <span className="block text-[#7D8F82]">Protein</span>
                      <span className="font-mono font-semibold text-[#68D391] tabular-nums">
                        {item.crudeProtein}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#7D8F82]">Energy</span>
                      <span className="font-mono font-semibold text-[#EEF3EE] tabular-nums">
                        {item.energy}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#7D8F82]">Fibre</span>
                      <span className="font-mono font-semibold text-[#EEF3EE] tabular-nums">
                        {item.fibre}%
                      </span>
                    </div>
                    <div>
                      <span className="block text-[#7D8F82]">Ca / P</span>
                      <span className="font-mono font-semibold text-[#EEF3EE] tabular-nums">
                        {item.calcium}/{item.phosphorus}%
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* Admin Add Ingredient Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full sm:max-w-lg bg-[#151E18] rounded-t-3xl sm:rounded-3xl border border-[#26342A] p-6 max-h-[90vh] overflow-y-auto text-[#EEF3EE]">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h2 className="text-lg font-bold text-[#EEF3EE]">Add Feed Ingredient</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A4B5A8] hover:bg-[#223026]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Ingredient Name
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Sorghum Grain"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-sm text-[#EEF3EE]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-sm text-[#EEF3EE]"
                  >
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Crude Protein (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={crudeProtein}
                    onChange={(e) => setCrudeProtein(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Energy (kcal/kg)
                  </label>
                  <input
                    type="number"
                    step="10"
                    min="0"
                    value={energy}
                    onChange={(e) => setEnergy(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Fibre (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={fibre}
                    onChange={(e) => setFibre(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Fat (%)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={fat}
                    onChange={(e) => setFat(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Calcium (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={calcium}
                    onChange={(e) => setCalcium(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Phosphorus (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={phosphorus}
                    onChange={(e) => setPhosphorus(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Lysine (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={lysine}
                    onChange={(e) => setLysine(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Methionine (%)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={methionine}
                    onChange={(e) => setMethionine(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] font-mono text-sm text-[#EEF3EE]"
                  />
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-[#D6E2D8] mb-2">
                  Suitable For
                </span>
                <div className="flex flex-wrap gap-2">
                  {ANIMAL_TEMPLATES.map((a) => {
                    const checked = suitableFor.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => handleToggleAnimal(a.id)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                          checked
                            ? 'bg-[#173322] border-[#3BA968] text-[#8CE0AC]'
                            : 'bg-[#101712] border-[#314336] text-[#A4B5A8]'
                        }`}
                      >
                        {a.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                  Farmer Notes
                </label>
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional feeding tips..."
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-sm text-[#EEF3EE]"
                />
              </div>

              {submitError && (
                <div className="p-3 rounded-xl bg-[#2E1815] border border-[#663129] text-sm text-[#F4A194]">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[48px] rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white font-semibold text-sm disabled:opacity-60"
              >
                {submitting ? 'Saving...' : 'Save Ingredient'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
