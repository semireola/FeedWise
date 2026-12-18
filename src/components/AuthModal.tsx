import { useState, type FormEvent } from 'react';
import { X, Mail, Lock, User } from 'lucide-react';
import {
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase.ts';

interface AuthModalProps {
  open: boolean;
  reason?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

function getFriendlyAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: string }).code)
      : '';
  if (code.includes('popup-closed-by-user')) return 'Sign-in window was closed.';
  if (code.includes('operation-not-allowed')) {
    return 'Email/password sign-in is not enabled yet in Firebase Console. Use Google Sign-In above, or enable Email/Password in Firebase Auth.';
  }
  if (code.includes('invalid-credential') || code.includes('wrong-password')) {
    return 'Incorrect email or password. Please check and try again.';
  }
  if (code.includes('email-already-in-use')) {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code.includes('weak-password')) {
    return 'Please choose a password with at least 6 characters.';
  }
  if (code.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  return err instanceof Error ? err.message : 'Sign-in failed. Please try again.';
}

export function AuthModal({ open, reason, onClose, onSuccess }: AuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleGoogle = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'signup') {
        await registerWithEmail(email.trim(), password, name.trim() || undefined);
      } else {
        await signInWithEmail(email.trim(), password);
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(getFriendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full sm:max-w-md bg-[#151E18] rounded-t-3xl sm:rounded-3xl border border-[#26342A] shadow-2xl p-6 max-h-[92vh] overflow-y-auto">
        <div className="w-10 h-1.5 bg-[#314336] rounded-full mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="auth-modal-title" className="text-xl font-bold text-[#EEF3EE]">
              {mode === 'signin' ? 'Sign in to FeedWise' : 'Create a farmer account'}
            </h2>
            <p className="text-sm text-[#A4B5A8] mt-1">
              {reason || 'Save your livestock feed plans and open them on any phone.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#A4B5A8] hover:bg-[#223026] hover:text-[#EEF3EE] transition-colors"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleGoogle}
          disabled={loading}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#2E8B57] hover:bg-[#369F65] active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-3 transition-all disabled:opacity-60"
        >
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="currentColor"
              d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.24-.93 2.29-1.98 3v2.49h3.2c1.87-1.72 2.95-4.26 2.95-7.25 0-.62-.06-1.22-.17-1.8z"
              opacity="0.9"
            />
            <path
              fill="currentColor"
              d="M12.18 21c2.68 0 4.93-.89 6.57-2.41l-3.2-2.49c-.89.6-2.02.95-3.37.95-2.59 0-4.79-1.75-5.58-4.1H3.29v2.57A9.92 9.92 0 0012.18 21z"
            />
            <path
              fill="currentColor"
              d="M6.6 12.95a5.96 5.96 0 010-3.9V6.48H3.29a9.92 9.92 0 000 8.94l3.31-2.47z"
              opacity="0.8"
            />
            <path
              fill="currentColor"
              d="M12.18 5.95c1.46 0 2.77.5 3.8 1.49l2.85-2.85C17.1 2.99 14.85 2 12.18 2A9.92 9.92 0 003.29 6.48L6.6 9.05c.79-2.35 2.99-3.1 5.58-3.1z"
              opacity="0.95"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 my-5">
          <div className="h-px flex-1 bg-[#26342A]" />
          <span className="text-xs font-medium text-[#7D8F82]">or with email</span>
          <div className="h-px flex-1 bg-[#26342A]" />
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 bg-[#101712] border border-[#26342A] rounded-xl mb-4">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
              mode === 'signin'
                ? 'bg-[#223026] text-[#EEF3EE] shadow-sm'
                : 'text-[#A4B5A8] hover:text-[#EEF3EE]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
            }}
            className={`min-h-[40px] rounded-lg text-sm font-medium transition-colors ${
              mode === 'signup'
                ? 'bg-[#223026] text-[#EEF3EE] shadow-sm'
                : 'text-[#A4B5A8] hover:text-[#EEF3EE]'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleEmailSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label htmlFor="auth-name" className="block text-sm font-medium text-[#D6E2D8] mb-1">
                Your name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#7D8F82] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amina Bello"
                  className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE] placeholder:text-[#687A6D] text-base focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
                />
              </div>
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-sm font-medium text-[#D6E2D8] mb-1">
              Email address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#7D8F82] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="farmer@example.com"
                className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE] placeholder:text-[#687A6D] text-base focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-sm font-medium text-[#D6E2D8] mb-1">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#7D8F82] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full min-h-[48px] pl-10 pr-4 rounded-xl border border-[#314336] bg-[#101712] text-[#EEF3EE] placeholder:text-[#687A6D] text-base focus:outline-none focus:ring-2 focus:ring-[#3BA968]"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#2E1815] border border-[#663129] text-sm text-[#F4A194]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-[#2C5A3E] bg-[#173322] hover:bg-[#1E442D] text-[#8CE0AC] font-semibold text-sm transition-colors disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : mode === 'signin'
                ? 'Sign In with Email'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
