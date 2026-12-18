import { useState, type FormEvent } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { type Profile } from '../types.ts';
import { PWAInstallSettingsCard } from './PWAInstallButton.tsx';

interface SettingsViewProps {
  profile: Profile | null;
  onUpdateProfile: (data: { displayName: string; farmName: string }) => Promise<void>;
  onOpenAuth: () => void;
}

export function SettingsView({
  profile,
  onUpdateProfile,
  onOpenAuth,
}: SettingsViewProps) {
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [farmName, setFarmName] = useState(profile?.farmName ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      await onUpdateProfile({ displayName, farmName });
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-6 sm:px-6 pb-24 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#EEF3EE] tracking-tight">
          Settings
        </h1>
        <p className="mt-1 text-sm sm:text-base text-[#A4B5A8]">
          Manage your farmer details and account preferences.
        </p>
      </div>

      {/* Farmer Profile */}
      <section className="bg-[#151E18] border border-[#26342A] rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="text-lg font-bold text-[#EEF3EE]">Farm Profile</h2>
        {!profile ? (
          <div className="space-y-3">
            <p className="text-sm text-[#A4B5A8]">
              Sign in to save your farm name and keep your feed formulas synced across devices.
            </p>
            <button
              type="button"
              onClick={onOpenAuth}
              className="min-h-[48px] px-5 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white text-sm font-semibold transition-colors"
            >
              Sign In or Create Account
            </button>
          </div>
        ) : (
          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label
                htmlFor="settings-display-name"
                className="block text-sm font-semibold text-[#D6E2D8] mb-1.5"
              >
                Your Name
              </label>
              <input
                id="settings-display-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Chukwuemeka Obi"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#314336] bg-[#101712] text-base text-[#EEF3EE] placeholder:text-[#687A6D] focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
              />
            </div>

            <div>
              <label
                htmlFor="settings-farm-name"
                className="block text-sm font-semibold text-[#D6E2D8] mb-1.5"
              >
                Farm Name (Optional)
              </label>
              <input
                id="settings-farm-name"
                type="text"
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                placeholder="e.g. Green Valley Piggery"
                className="w-full min-h-[48px] px-4 rounded-xl border border-[#314336] bg-[#101712] text-base text-[#EEF3EE] placeholder:text-[#687A6D] focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
              />
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-[#2E1815] border border-[#663129] text-sm text-[#F4A194]">
                {error}
              </div>
            )}

            {saved && (
              <div className="p-3 rounded-xl bg-[#173322] border border-[#2C5A3E] text-sm text-[#8CE0AC] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Profile updated.</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] px-6 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] text-white text-sm font-semibold disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        )}
      </section>

      <PWAInstallSettingsCard />
    </div>
  );
}
