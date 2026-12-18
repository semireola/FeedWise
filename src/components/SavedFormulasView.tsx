import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CopyPlus,
  ExternalLink,
  Lock,
  Trash2,
} from 'lucide-react';
import { getAnimalTemplate, type AnimalId } from '../config/animalTemplates.ts';
import {
  type Profile,
  type SavedFormula,
} from '../types.ts';
import { formatNaira } from '../lib/marketCost.ts';
import { AnimalIcon } from './AnimalIcons.tsx';

interface SavedFormulasViewProps {
  profile: Profile | null;
  formulas: SavedFormula[];
  loading: boolean;
  error: string | null;
  onOpenAuth: () => void;
  onReopenFormula: (formula: SavedFormula) => void;
  onDuplicateFormula: (formula: SavedFormula) => Promise<void>;
  onDeleteFormula: (id: number) => Promise<void>;
  onGoToAnimals: () => void;
}

export function SavedFormulasView({
  profile,
  formulas,
  loading,
  error,
  onOpenAuth,
  onReopenFormula,
  onDuplicateFormula,
  onDeleteFormula,
  onGoToAnimals,
}: SavedFormulasViewProps) {
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [duplicatingId, setDuplicatingId] = useState<number | null>(null);

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 sm:px-6 text-center">
        <div className="bg-[#151E18] border border-[#26342A] rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#173322] border border-[#2C5A3E] text-[#68D391] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#EEF3EE]">
            Sign in to open My Formulas
          </h1>
          <p className="text-sm sm:text-base text-[#A4B5A8] leading-relaxed">
            Sign in with Google or email to save, reopen, duplicate, and manage your livestock formulas.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white font-semibold text-sm transition-colors"
          >
            Sign In or Create Account
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 pb-24 space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#EEF3EE] tracking-tight">
            My Formulas
          </h1>
          <p className="mt-1 text-sm text-[#A4B5A8]">
            Signed in as {profile.displayName || profile.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToAnimals}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
        >
          Make Formula
        </button>
      </div>

      {loading ? (
        <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-8 text-center text-sm text-[#A4B5A8]">
          Loading your saved formulas...
        </div>
      ) : error ? (
        <div className="p-4 rounded-2xl bg-[#2E1815] border border-[#663129] text-sm text-[#F4A194]">
          {error}
        </div>
      ) : formulas.length === 0 ? (
        <div className="bg-[#151E18] border border-[#26342A] rounded-2xl p-8 text-center space-y-4">
          <p className="text-base font-semibold text-[#EEF3EE]">No saved formulas yet</p>
          <p className="text-sm text-[#A4B5A8]">
            Tap an animal on the home screen, choose your stage and batch weight in kg, and save your feed formula here.
          </p>
          <button
            type="button"
            onClick={onGoToAnimals}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#173322] border border-[#2C5A3E] text-[#8CE0AC] font-semibold text-sm hover:bg-[#1E442D] transition-colors"
          >
            Start Formulating
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {formulas.map((formula) => {
            const template = getAnimalTemplate(formula.animal);
            const isExpanded = expandedId === formula.id;
            const ingredientsList = formula.resultJson?.ingredients ?? [];
            const dailyKg = formula.resultJson?.estimatedDailyKg;

            return (
              <article
                key={formula.id}
                className="bg-[#151E18] border border-[#26342A] rounded-2xl overflow-hidden"
              >
                <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : formula.id)}
                    className="flex items-center gap-3.5 min-w-0 flex-1 text-left min-h-[48px]"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#1F2C24] flex items-center justify-center shrink-0">
                      <AnimalIcon
                        animal={(template?.id ?? 'pigs') as AnimalId}
                        className="w-9 h-9"
                      />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-[#EEF3EE] truncate">
                        {formula.title}
                      </h2>
                      <p className="text-xs text-[#A4B5A8] mt-0.5 tabular-nums">
                        {template?.name ?? formula.animal} · {formula.batchKg} kg
                        {formula.cost > 0 ? ` · ${formatNaira(formula.cost)}` : ''}
                        {dailyKg != null ? ` · ~${dailyKg} kg/day` : ''} ·{' '}
                        {new Date(formula.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : formula.id)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A4B5A8] hover:bg-[#223026] hover:text-[#EEF3EE] transition-colors shrink-0"
                    aria-label={isExpanded ? 'Hide formula details' : 'View formula details'}
                  >
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5" />
                    ) : (
                      <ChevronDown className="w-5 h-5" />
                    )}
                  </button>
                </div>

                {/* Quick Action Bar */}
                <div className="px-4 pb-4 sm:px-5 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onReopenFormula(formula)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#173322] border border-[#2C5A3E] hover:bg-[#1E442D] text-[#8CE0AC] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Reopen</span>
                  </button>

                  <button
                    type="button"
                    disabled={duplicatingId === formula.id}
                    onClick={async () => {
                      setDuplicatingId(formula.id);
                      try {
                        await onDuplicateFormula(formula);
                      } finally {
                        setDuplicatingId(null);
                      }
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#314336] bg-[#1B261F] hover:bg-[#223026] text-[#EEF3EE] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 transition-colors"
                  >
                    <CopyPlus className="w-3.5 h-3.5" />
                    <span>{duplicatingId === formula.id ? 'Copying...' : 'Duplicate'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={deletingId === formula.id}
                    onClick={async () => {
                      setDeletingId(formula.id);
                      try {
                        await onDeleteFormula(formula.id);
                      } finally {
                        setDeletingId(null);
                      }
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl border border-[#663129] bg-[#2E1815] hover:bg-[#3B1F1B] text-[#F4A194] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 ml-auto transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>

                {isExpanded && (
                  <div className="px-4 pb-5 sm:px-5 pt-4 border-t border-[#223026] space-y-4 bg-[#101712]">
                    {ingredientsList.length > 0 ? (
                      <div>
                        <p className="text-xs font-semibold text-[#A4B5A8] mb-2">
                          Ingredient Breakdown ({formula.batchKg} kg)
                        </p>
                        <div className="divide-y divide-[#223026] bg-[#151E18] border border-[#26342A] rounded-xl px-3">
                          {ingredientsList.map((line) => (
                            <div
                              key={line.ingredientId}
                              className="py-2 flex items-center justify-between gap-3 text-xs sm:text-sm"
                            >
                              <span className="font-medium text-[#EEF3EE]">{line.name}</span>
                              <span className="font-mono text-[#A4B5A8] tabular-nums">
                                {line.inclusionPct.toFixed(1)}% ·{' '}
                                <strong className="text-[#68D391]">
                                  {line.weightKg.toFixed(2)} kg
                                </strong>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-[#A4B5A8]">
                        Saved plan ({formula.purpose} · {formula.stage}). Tap Reopen to calculate the balanced kg mix.
                      </p>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
