import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Pencil,
  ShieldAlert,
  Stethoscope,
} from 'lucide-react';
import { getDefaultBodyWeightKg } from '../lib/supplements.ts';
import type { Profile, VetMedicine } from '../types.ts';

interface HealthProgramCardProps {
  animal: string;
  purpose: string;
  stage: string;
  answers: Record<string, string>;
  medicines: VetMedicine[];
  layingBirdBlocked: boolean;
  loading: boolean;
  error: string | null;
  animalCount: number | null;
  confirmedByVet: boolean;
  profile: Profile | null;
  onToggleConfirmedByVet: (next: boolean) => void;
  onEditVetMedicine?: (med: VetMedicine) => void;
}

type StrengthUnit = 'mg_per_ml' | 'pct_wv' | 'mg_per_tablet';

export function HealthProgramCard({
  animal,
  answers,
  medicines,
  layingBirdBlocked,
  loading,
  error,
  animalCount,
  confirmedByVet,
  profile,
  onToggleConfirmedByVet,
  onEditVetMedicine,
}: HealthProgramCardProps) {
  // Collapsed by default as requested
  const [expanded, setExpanded] = useState(false);

  const defaultWeight = useMemo(
    () => getDefaultBodyWeightKg(animal, answers),
    [animal, answers],
  );
  const [bodyWeightKgInput, setBodyWeightKgInput] = useState<string>(
    String(defaultWeight),
  );
  const [flockCountInput, setFlockCountInput] = useState<string>(
    String(animalCount && animalCount > 0 ? animalCount : 1),
  );
  const [strengthUnit, setStrengthUnit] = useState<StrengthUnit>('mg_per_ml');
  const [strengthValueInput, setStrengthValueInput] = useState<string>('10');

  const activeBw = Math.max(0.01, Number(bodyWeightKgInput) || defaultWeight);
  const activeCount = Math.max(1, Math.round(Number(flockCountInput) || 1));
  const strengthVal = Number(strengthValueInput);
  const hasStrength = Number.isFinite(strengthVal) && strengthVal > 0;
  const isAdmin = profile?.role === 'admin';

  const hasCalculatedDoses = medicines.some((m) => m.minMgPerKgBw != null);

  return (
    <section className="bg-[#151E18] border border-[#26342A] rounded-2xl overflow-hidden print-break-inside-avoid print:bg-white print:border-gray-300 print:text-black">
      {/* Collapsed / Expandable Accordion Header */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-5 py-4 min-h-[60px] flex items-center justify-between gap-4 text-left hover:bg-[#19241D] transition-colors print:hover:bg-white"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#101712] border border-[#26342A] flex items-center justify-center shrink-0 text-[#68D391] print:bg-gray-100 print:border-gray-300 print:text-black">
            <Stethoscope className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#EEF3EE] print:text-black">
                Health Program (vet-guided)
              </h2>
              {confirmedByVet && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-[#2C5A3E] bg-[#173322] text-[#8CE0AC] text-[11px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Vet confirmed</span>
                </span>
              )}
            </div>
            <p className="text-xs text-[#A4B5A8] mt-0.5 print:text-gray-600">
              Dewormer reference, flock dosing calculator, and mandatory withdrawal periods ({medicines.length} reference {medicines.length === 1 ? 'item' : 'items'})
            </p>
          </div>
        </div>

        <span className="no-print w-9 h-9 rounded-xl border border-[#314336] bg-[#1B261F] flex items-center justify-center shrink-0 text-[#A4B5A8]">
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-[#223026] p-5 space-y-5 print:border-gray-200">
          {/* Mandatory Veterinary Disclaimer */}
          <div
            role="note"
            className="p-3.5 rounded-xl bg-[#2B2113] border border-[#5C4421] text-xs sm:text-sm text-[#F5C57A] flex items-start gap-2.5 print:bg-amber-50 print:border-amber-300 print:text-amber-900"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Doses are published reference values. Always confirm with a veterinarian and the product label. Do not give medicine to healthy animals without veterinary advice.
            </span>
          </div>

          {animal === 'goat' && (
            <div className="p-3.5 rounded-xl bg-[#2E1815] border border-[#663129] text-xs sm:text-sm text-[#F4A194] flex items-start gap-2.5 print:bg-red-50 print:border-red-300 print:text-red-900">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Goat Species &amp; Route Warning:</strong> Never give cattle or pig dewormer products to goats by the wrong route (such as pour-on or pig water packs given orally/injected). Goats often clear medicines faster than cattle or sheep—double doses (like fenbendazole at 10 mg/kg) require longer meat and milk withdrawal periods.
              </span>
            </div>
          )}

          {layingBirdBlocked && (
            <div className="p-3.5 rounded-xl bg-[#2E1815] border border-[#663129] text-xs sm:text-sm text-[#F4A194] flex items-start gap-2.5 print:bg-red-50 print:border-red-300 print:text-red-900">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Egg-Laying Bird Safety Rule:</strong> Piperazine and unapproved poultry dewormers are not recommended for birds laying eggs for human consumption. Consult a licensed veterinarian for layer-safe parasite control.
              </span>
            </div>
          )}

          {loading ? (
            <p className="text-sm text-[#A4B5A8]">Loading veterinary reference...</p>
          ) : error ? (
            <p className="text-sm text-[#F4A194]">{error}</p>
          ) : (
            <>
              {/* Flock Weight & Product Strength Converter */}
              {hasCalculatedDoses && (
                <div className="p-4 rounded-xl bg-[#101712] border border-[#26342A] space-y-3 print:bg-gray-50 print:border-gray-200">
                  <div className="text-xs font-bold text-[#D6E2D8] print:text-black">
                    Flock / Herd Dose &amp; Product Strength Converter
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label
                        htmlFor="vet-count"
                        className="block text-[11px] font-medium text-[#A4B5A8] mb-1 print:text-gray-600"
                      >
                        Number of animals
                      </label>
                      <input
                        id="vet-count"
                        type="number"
                        min={1}
                        value={flockCountInput}
                        onChange={(e) => setFlockCountInput(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#151E18] font-mono text-sm text-[#EEF3EE] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3BA968] print:bg-white print:text-black"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="vet-bw"
                        className="block text-[11px] font-medium text-[#A4B5A8] mb-1 print:text-gray-600"
                      >
                        Avg weight (kg)
                      </label>
                      <input
                        id="vet-bw"
                        type="number"
                        min={0.05}
                        step="0.5"
                        value={bodyWeightKgInput}
                        onChange={(e) => setBodyWeightKgInput(e.target.value)}
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#151E18] font-mono text-sm text-[#EEF3EE] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3BA968] print:bg-white print:text-black"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="vet-strength-unit"
                        className="block text-[11px] font-medium text-[#A4B5A8] mb-1 print:text-gray-600"
                      >
                        Product strength unit
                      </label>
                      <select
                        id="vet-strength-unit"
                        value={strengthUnit}
                        onChange={(e) => setStrengthUnit(e.target.value as StrengthUnit)}
                        className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#314336] bg-[#151E18] text-xs font-medium text-[#EEF3EE] focus:outline-none focus:ring-2 focus:ring-[#3BA968] print:bg-white print:text-black"
                      >
                        <option value="mg_per_ml">mg / ml (liquid)</option>
                        <option value="pct_wv">% w/v (solution)</option>
                        <option value="mg_per_tablet">mg / tablet (bolus)</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor="vet-strength-val"
                        className="block text-[11px] font-medium text-[#A4B5A8] mb-1 print:text-gray-600"
                      >
                        Strength value
                      </label>
                      <input
                        id="vet-strength-val"
                        type="number"
                        min={0.01}
                        step="0.5"
                        value={strengthValueInput}
                        onChange={(e) => setStrengthValueInput(e.target.value)}
                        placeholder="10"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[#314336] bg-[#151E18] font-mono text-sm text-[#EEF3EE] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#3BA968] print:bg-white print:text-black"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Vet Reference Cards */}
              <div className="space-y-3">
                {medicines.map((med) => {
                  const hasDose =
                    med.minMgPerKgBw != null && med.maxMgPerKgBw != null;
                  const refMgPerKg = hasDose
                    ? (med.minMgPerKgBw! + med.maxMgPerKgBw!) / 2
                    : null;
                  const perAnimalMg =
                    refMgPerKg != null ? refMgPerKg * activeBw : null;
                  const flockTotalMg =
                    perAnimalMg != null ? perAnimalMg * activeCount : null;

                  let convertedPerAnimal = '';
                  let convertedFlock = '';
                  if (perAnimalMg != null && flockTotalMg != null && hasStrength) {
                    if (strengthUnit === 'mg_per_ml') {
                      const mlOne = perAnimalMg / strengthVal;
                      const mlAll = flockTotalMg / strengthVal;
                      convertedPerAnimal = `${mlOne.toFixed(2)} ml / animal`;
                      convertedFlock = `${mlAll.toFixed(1)} ml total`;
                    } else if (strengthUnit === 'pct_wv') {
                      const mgPerMl = strengthVal * 10;
                      const mlOne = perAnimalMg / mgPerMl;
                      const mlAll = flockTotalMg / mgPerMl;
                      convertedPerAnimal = `${mlOne.toFixed(2)} ml / animal`;
                      convertedFlock = `${mlAll.toFixed(1)} ml total`;
                    } else {
                      const tabOne = perAnimalMg / strengthVal;
                      const tabAll = flockTotalMg / strengthVal;
                      convertedPerAnimal = `${tabOne.toFixed(2)} tablets / animal`;
                      convertedFlock = `${tabAll.toFixed(1)} tablets total`;
                    }
                  }

                  return (
                    <article
                      key={med.id}
                      className="p-4 rounded-xl bg-[#101712] border border-[#26342A] space-y-3 print:bg-white print:border-gray-300"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-bold text-[#EEF3EE] print:text-black">
                              {med.name}
                            </h3>
                            {isAdmin && onEditVetMedicine && (
                              <button
                                type="button"
                                onClick={() => onEditVetMedicine(med)}
                                className="no-print p-1 rounded-lg text-[#96A89A] hover:text-[#EEF3EE] hover:bg-[#223026]"
                                aria-label={`Edit ${med.name}`}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-[#A4B5A8] mt-0.5 print:text-gray-600">
                            {med.route} · {med.frequency}
                          </p>
                        </div>

                        {med.verified ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#2C5A3E] bg-[#173322] text-[#8CE0AC] text-[11px] font-semibold self-start print:bg-emerald-50 print:border-emerald-300 print:text-emerald-900">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#5C4421] bg-[#2B2113] text-[#F5C57A] text-[11px] font-semibold self-start print:bg-amber-50 print:border-amber-300 print:text-amber-900">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>Check product label</span>
                          </span>
                        )}
                      </div>

                      {perAnimalMg != null && flockTotalMg != null ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                          <div className="p-2.5 rounded-lg bg-[#151E18] border border-[#223026] print:bg-gray-50 print:border-gray-200">
                            <div className="text-[#96A89A] print:text-gray-600">
                              Reference Dose
                            </div>
                            <div className="font-mono font-bold text-[#EEF3EE] mt-0.5 tabular-nums print:text-black">
                              {refMgPerKg} mg/kg BW
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#151E18] border border-[#223026] print:bg-gray-50 print:border-gray-200">
                            <div className="text-[#96A89A] print:text-gray-600">
                              Per Animal ({activeBw} kg)
                            </div>
                            <div className="font-mono font-bold text-[#68D391] mt-0.5 tabular-nums print:text-black">
                              {perAnimalMg.toFixed(1)} mg
                            </div>
                            {convertedPerAnimal && (
                              <div className="text-[11px] text-[#D6E2D8] mt-0.5 tabular-nums print:text-gray-700">
                                {convertedPerAnimal}
                              </div>
                            )}
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#151E18] border border-[#223026] print:bg-gray-50 print:border-gray-200">
                            <div className="text-[#96A89A] print:text-gray-600">
                              Flock / Herd Total ({activeCount})
                            </div>
                            <div className="font-mono font-bold text-[#68D391] mt-0.5 tabular-nums print:text-black">
                              {flockTotalMg >= 1000
                                ? `${(flockTotalMg / 1000).toFixed(2)} g`
                                : `${flockTotalMg.toFixed(1)} mg`}
                            </div>
                            {convertedFlock && (
                              <div className="text-[11px] text-[#D6E2D8] mt-0.5 tabular-nums print:text-gray-700">
                                {convertedFlock}
                              </div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="p-2.5 rounded-lg bg-[#151E18] border border-[#223026] text-xs font-medium text-[#F5C57A] print:bg-gray-50 print:text-amber-800">
                          {med.route === 'Consult a veterinarian'
                            ? 'Consult a veterinarian before administering any medication.'
                            : 'Follow manufacturer product label dose and veterinarian advice.'}
                        </div>
                      )}

                      {/* Prominent Withdrawal Period Strip */}
                      {(med.withdrawalDaysMeat != null ||
                        med.withdrawalDaysMilkOrEggs != null) && (
                        <div className="p-2.5 rounded-lg bg-[#2E1815] border border-[#663129] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[#F4A194] tabular-nums print:bg-red-50 print:border-red-300 print:text-red-900">
                          <span>Withdrawal Periods:</span>
                          {med.withdrawalDaysMeat != null && (
                            <span>Meat: {med.withdrawalDaysMeat} days</span>
                          )}
                          {med.withdrawalDaysMilkOrEggs != null && (
                            <span>
                              Milk / Eggs: {med.withdrawalDaysMilkOrEggs} days
                            </span>
                          )}
                        </div>
                      )}

                      {med.warnings && (
                        <p className="text-xs text-[#A4B5A8] leading-relaxed print:text-gray-700">
                          {med.warnings}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* Confirmed by my veterinarian checkbox */}
              <div className="pt-2 border-t border-[#223026] flex items-center justify-between gap-4 print:border-gray-200">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={confirmedByVet}
                  onClick={() => onToggleConfirmedByVet(!confirmedByVet)}
                  className="min-h-[44px] inline-flex items-center gap-3 text-left group"
                >
                  <span
                    className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                      confirmedByVet
                        ? 'bg-[#2E8B57] border-[#3BA968] text-white'
                        : 'border-[#3D5443] bg-[#101712] group-hover:border-[#68D391]'
                    }`}
                  >
                    {confirmedByVet && <Check className="w-4 h-4 stroke-[2.8]" />}
                  </span>
                  <span className="text-sm font-semibold text-[#EEF3EE] print:text-black">
                    Confirmed by my veterinarian
                  </span>
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
