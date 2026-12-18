import { useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { ANIMAL_TEMPLATES } from '../config/animalTemplates.ts';
import { authFetch } from '../lib/firebase.ts';
import { checkBannedGrowthPromoter } from '../lib/supplements.ts';
import type { Supplement, VetMedicine } from '../types.ts';

interface AdminSupplementsModalProps {
  initialTab: 'supplement' | 'vet';
  editingSupplement?: Supplement | null;
  editingVetMedicine?: VetMedicine | null;
  defaultAnimal: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

const SUPPLEMENT_CATEGORIES = [
  'probiotic',
  'prebiotic',
  'enzyme',
  'toxin_binder',
  'organic_acid',
  'antioxidant',
  'vitamin_mineral_premix',
  'vitamin_c',
  'rumen_buffer',
  'yeast_culture',
  'essential_oil',
];

export function AdminSupplementsModal({
  initialTab,
  editingSupplement,
  editingVetMedicine,
  defaultAnimal,
  onClose,
  onSaved,
}: AdminSupplementsModalProps) {
  const [mode, setMode] = useState<'supplement' | 'vet'>(initialTab);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Supplement fields
  const [suppName, setSuppName] = useState(editingSupplement?.name ?? '');
  const [suppCategory, setSuppCategory] = useState(
    editingSupplement?.category ?? 'probiotic',
  );
  const [suppBenefit, setSuppBenefit] = useState(editingSupplement?.benefit ?? '');
  const [suppDoseBasis, setSuppDoseBasis] = useState<'per_kg_feed' | 'per_head_per_day'>(
    editingSupplement?.doseBasis ?? 'per_kg_feed',
  );
  const [suppMinDose, setSuppMinDose] = useState(
    editingSupplement?.minDose != null ? String(editingSupplement.minDose) : '',
  );
  const [suppMaxDose, setSuppMaxDose] = useState(
    editingSupplement?.maxDose != null ? String(editingSupplement.maxDose) : '',
  );
  const [suppAnimals, setSuppAnimals] = useState<string[]>(
    editingSupplement?.appliesTo?.map((r) => r.animal) ?? [defaultAnimal],
  );
  const [suppNotes, setSuppNotes] = useState(editingSupplement?.notes ?? '');
  const [suppSource, setSuppSource] = useState(
    editingSupplement?.source ?? 'Admin Reference',
  );
  const [suppPricePerKg, setSuppPricePerKg] = useState(
    editingSupplement ? String(editingSupplement.pricePerKg) : '5000',
  );
  const [suppVerified, setSuppVerified] = useState(
    editingSupplement?.verified ?? false,
  );

  // Vet Medicine fields
  const [vetName, setVetName] = useState(editingVetMedicine?.name ?? '');
  const [vetClass, setVetClass] = useState(editingVetMedicine?.drugClass ?? 'dewormer');
  const [vetAnimal, setVetAnimal] = useState(editingVetMedicine?.animal ?? defaultAnimal);
  const [vetRoute, setVetRoute] = useState(editingVetMedicine?.route ?? 'Oral');
  const [vetMinBw, setVetMinBw] = useState(
    editingVetMedicine?.minMgPerKgBw != null
      ? String(editingVetMedicine.minMgPerKgBw)
      : '',
  );
  const [vetMaxBw, setVetMaxBw] = useState(
    editingVetMedicine?.maxMgPerKgBw != null
      ? String(editingVetMedicine.maxMgPerKgBw)
      : '',
  );
  const [vetFreq, setVetFreq] = useState(
    editingVetMedicine?.frequency ?? 'Per veterinary schedule',
  );
  const [vetMeatWd, setVetMeatWd] = useState(
    editingVetMedicine?.withdrawalDaysMeat != null
      ? String(editingVetMedicine.withdrawalDaysMeat)
      : '',
  );
  const [vetMilkWd, setVetMilkWd] = useState(
    editingVetMedicine?.withdrawalDaysMilkOrEggs != null
      ? String(editingVetMedicine.withdrawalDaysMilkOrEggs)
      : '',
  );
  const [vetWarnings, setVetWarnings] = useState(editingVetMedicine?.warnings ?? '');
  const [vetSource, setVetSource] = useState(
    editingVetMedicine?.source ?? 'Veterinary Reference',
  );
  const [vetVerified, setVetVerified] = useState(
    editingVetMedicine?.verified ?? true,
  );

  const toggleAnimal = (id: string) => {
    setSuppAnimals((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'supplement') {
      const banned = checkBannedGrowthPromoter(
        `${suppName} ${suppCategory} ${suppBenefit} ${suppNotes}`,
      );
      if (banned) {
        setError(banned);
        return;
      }
      if (!suppName.trim() || !suppBenefit.trim() || suppAnimals.length === 0) {
        setError('Name, benefit, and at least one animal are required.');
        return;
      }

      setSaving(true);
      try {
        const payload = {
          name: suppName.trim(),
          category: suppCategory,
          benefit: suppBenefit.trim(),
          doseBasis: suppDoseBasis,
          minDose: suppMinDose.trim() ? Number(suppMinDose) : null,
          maxDose: suppMaxDose.trim() ? Number(suppMaxDose) : null,
          appliesTo: Array.from(new Set(suppAnimals)).map((animal) => ({ animal })),
          notes: suppNotes.trim() || null,
          source: suppSource.trim() || 'Admin Entry',
          pricePerKg: Number(suppPricePerKg) || 0,
          verified:
            suppMinDose.trim() && suppMaxDose.trim() ? suppVerified : false,
        };
        const url = editingSupplement
          ? `/api/supplements/${editingSupplement.id}`
          : '/api/supplements';
        const res = await authFetch(url, {
          method: editingSupplement ? 'PATCH' : 'POST',
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || 'Could not save supplement.');
        }
        await onSaved();
        onClose();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to save.');
      } finally {
        setSaving(false);
      }
      return;
    }

    const bannedVet = checkBannedGrowthPromoter(
      `${vetName} ${vetClass} ${vetWarnings}`,
    );
    if (bannedVet) {
      setError(bannedVet);
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: vetName.trim(),
        drugClass: vetClass.trim(),
        animal: vetAnimal,
        route: vetRoute.trim(),
        minMgPerKgBw: vetMinBw.trim() ? Number(vetMinBw) : null,
        maxMgPerKgBw: vetMaxBw.trim() ? Number(vetMaxBw) : null,
        frequency: vetFreq.trim(),
        withdrawalDaysMeat: vetMeatWd.trim() ? Number(vetMeatWd) : null,
        withdrawalDaysMilkOrEggs: vetMilkWd.trim() ? Number(vetMilkWd) : null,
        warnings: vetWarnings.trim() || null,
        source: vetSource.trim() || 'Veterinary Reference',
        verified: vetMinBw.trim() && vetMaxBw.trim() ? vetVerified : false,
      };
      const url = editingVetMedicine
        ? `/api/vet-medicines/${editingVetMedicine.id}`
        : '/api/vet-medicines';
      const res = await authFetch(url, {
        method: editingVetMedicine ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not save vet medicine.');
      }
      await onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-[#151E18] border border-[#26342A] rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-[#EEF3EE]">
            {editingSupplement
              ? 'Edit Supplement'
              : editingVetMedicine
                ? 'Edit Vet Reference'
                : 'Add Supplement / Vet Reference (Admin)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl text-[#A4B5A8] hover:bg-[#223026] flex items-center justify-center"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!editingSupplement && !editingVetMedicine && (
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#101712] border border-[#26342A]">
            <button
              type="button"
              onClick={() => setMode('supplement')}
              className={`min-h-[38px] rounded-lg text-xs font-semibold ${
                mode === 'supplement' ? 'bg-[#2E8B57] text-white' : 'text-[#A4B5A8]'
              }`}
            >
              Feed Supplement
            </button>
            <button
              type="button"
              onClick={() => setMode('vet')}
              className={`min-h-[38px] rounded-lg text-xs font-semibold ${
                mode === 'vet' ? 'bg-[#2E8B57] text-white' : 'text-[#A4B5A8]'
              }`}
            >
              Vet Reference
            </button>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-[#2E1815] border border-[#663129] text-xs sm:text-sm text-[#F4A194] flex items-start gap-2"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-3.5 text-sm">
          {mode === 'supplement' ? (
            <>
              <div>
                <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                  Supplement Name
                </label>
                <input
                  type="text"
                  value={suppName}
                  onChange={(e) => setSuppName(e.target.value)}
                  required
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Category
                  </label>
                  <select
                    value={suppCategory}
                    onChange={(e) => setSuppCategory(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                  >
                    {SUPPLEMENT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Dose Basis
                  </label>
                  <select
                    value={suppDoseBasis}
                    onChange={(e) =>
                      setSuppDoseBasis(
                        e.target.value as 'per_kg_feed' | 'per_head_per_day',
                      )
                    }
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                  >
                    <option value="per_kg_feed">mg / kg feed</option>
                    <option value="per_head_per_day">mg / head / day</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                  Plain-Language Benefit
                </label>
                <textarea
                  rows={2}
                  value={suppBenefit}
                  onChange={(e) => setSuppBenefit(e.target.value)}
                  required
                  className="w-full p-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                />
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Min Dose (mg)
                  </label>
                  <input
                    type="number"
                    value={suppMinDose}
                    onChange={(e) => setSuppMinDose(e.target.value)}
                    placeholder="Blank = label"
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#314336] bg-[#101712] font-mono text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Max Dose (mg)
                  </label>
                  <input
                    type="number"
                    value={suppMaxDose}
                    onChange={(e) => setSuppMaxDose(e.target.value)}
                    placeholder="Blank = label"
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#314336] bg-[#101712] font-mono text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Price (₦/kg)
                  </label>
                  <input
                    type="number"
                    value={suppPricePerKg}
                    onChange={(e) => setSuppPricePerKg(e.target.value)}
                    className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#314336] bg-[#101712] font-mono text-[#EEF3EE]"
                  />
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#D6E2D8] mb-1.5">
                  Applies To Animals
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ANIMAL_TEMPLATES.map((a) => {
                    const active = suppAnimals.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => toggleAnimal(a.id)}
                        className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold border ${
                          active
                            ? 'bg-[#2E8B57] border-[#2E8B57] text-white'
                            : 'bg-[#101712] border-[#314336] text-[#A4B5A8]'
                        }`}
                      >
                        {a.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Source Reference
                  </label>
                  <input
                    type="text"
                    value={suppSource}
                    onChange={(e) => setSuppSource(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#D6E2D8] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={suppVerified}
                      onChange={(e) => setSuppVerified(e.target.checked)}
                      className="w-4 h-4 accent-[#2E8B57]"
                    />
                    <span>Verified published dose</span>
                  </label>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={suppNotes}
                  onChange={(e) => setSuppNotes(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                />
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Medicine Name
                  </label>
                  <input
                    type="text"
                    value={vetName}
                    onChange={(e) => setVetName(e.target.value)}
                    required
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Animal
                  </label>
                  <select
                    value={vetAnimal}
                    onChange={(e) => setVetAnimal(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                  >
                    {ANIMAL_TEMPLATES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Drug Class
                  </label>
                  <input
                    type="text"
                    value={vetClass}
                    onChange={(e) => setVetClass(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                    Route
                  </label>
                  <input
                    type="text"
                    value={vetRoute}
                    onChange={(e) => setVetRoute(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#D6E2D8] mb-1">
                    Min mg/kg
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={vetMinBw}
                    onChange={(e) => setVetMinBw(e.target.value)}
                    className="w-full min-h-[40px] px-2 rounded-xl border border-[#314336] bg-[#101712] font-mono text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#D6E2D8] mb-1">
                    Max mg/kg
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={vetMaxBw}
                    onChange={(e) => setVetMaxBw(e.target.value)}
                    className="w-full min-h-[40px] px-2 rounded-xl border border-[#314336] bg-[#101712] font-mono text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#D6E2D8] mb-1">
                    Meat WD (d)
                  </label>
                  <input
                    type="number"
                    value={vetMeatWd}
                    onChange={(e) => setVetMeatWd(e.target.value)}
                    className="w-full min-h-[40px] px-2 rounded-xl border border-[#314336] bg-[#101712] font-mono text-[#EEF3EE]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#D6E2D8] mb-1">
                    Milk/Egg (d)
                  </label>
                  <input
                    type="number"
                    value={vetMilkWd}
                    onChange={(e) => setVetMilkWd(e.target.value)}
                    className="w-full min-h-[40px] px-2 rounded-xl border border-[#314336] bg-[#101712] font-mono text-[#EEF3EE]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                  Frequency
                </label>
                <input
                  type="text"
                  value={vetFreq}
                  onChange={(e) => setVetFreq(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#D6E2D8] mb-1">
                  Warnings &amp; Source
                </label>
                <textarea
                  rows={2}
                  value={vetWarnings}
                  onChange={(e) => setVetWarnings(e.target.value)}
                  className="w-full p-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  value={vetSource}
                  onChange={(e) => setVetSource(e.target.value)}
                  placeholder="Reference source"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE]"
                />
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#D6E2D8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={vetVerified}
                    onChange={(e) => setVetVerified(e.target.checked)}
                    className="w-4 h-4 accent-[#2E8B57]"
                  />
                  <span>Verified vet dose</span>
                </label>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-[#314336] bg-[#1B261F] text-[#EEF3EE] font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-5 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white font-semibold disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
