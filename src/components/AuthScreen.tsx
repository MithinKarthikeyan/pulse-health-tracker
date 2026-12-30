import React, { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import { usePulse } from '../context/PulseContext';
import { friendlyAuthError } from '../lib/utils';

type AuthMode = 'signin' | 'signup' | 'reset';

export const AuthScreen: React.FC = () => {
  const { signInEmail, signUpEmail, resetPassword, resendVerification, checkVerified, logout, unverifiedEmail, authError } = usePulse();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signInEmail(email, password);
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('Use a password of at least 8 characters.');
        await signUpEmail(email, password);
      } else {
        await resetPassword(email);
        setNotice('Password reset link sent! Check your email inbox (and spam folder).');
      }
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const displayError = error || authError;

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-5 py-10 pt-safe pb-safe">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-16 h-16 rounded-full orb-3d float-3d ring-4 ring-white/75 dark:ring-green-400/20 flex items-center justify-center mb-4">
            <Activity className="w-8 h-8 text-slate-950 stroke-[2.5]" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Pulse
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Private personal health & fitness tracker
          </p>
        </div>

        {unverifiedEmail ? (
          <div className="glass-card rounded-[28px] p-6 space-y-4 text-center">
            <div className="w-12 h-12 mx-auto rounded-full bg-green-500/15 text-green-500 flex items-center justify-center">
              <Mail className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Verify your email</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              We sent a link to <b className="text-slate-800 dark:text-slate-200">{unverifiedEmail}</b>. Tap it, then come back and press the button below. Check spam too.
            </p>
            {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
            {notice && <p className="text-xs font-medium text-green-500">{notice}</p>}
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setError(null); setNotice(null); setBusy(true);
                try {
                  const ok = await checkVerified();
                  if (!ok) setError('Not verified yet. Open the link in your email first.');
                } catch (err) { setError(friendlyAuthError(err)); } finally { setBusy(false); }
              }}
              className="w-full py-3.5 rounded-2xl accent-btn text-slate-950 font-semibold text-sm disabled:opacity-60 active:scale-[0.99] transition"
            >
              I've verified my email
            </button>
            <div className="flex justify-center gap-4 text-xs font-semibold">
              <button
                type="button"
                onClick={async () => {
                  setError(null); setNotice(null);
                  try { await resendVerification(); setNotice('Verification email sent again.'); }
                  catch (err) { setError(friendlyAuthError(err)); }
                }}
                className="text-green-600 dark:text-green-400 hover:underline min-h-[40px]"
              >
                Resend email
              </button>
              <button type="button" onClick={() => logout()} className="text-slate-500 hover:underline min-h-[40px]">
                Use another account
              </button>
            </div>
          </div>
        ) : (
        <div className="glass-card rounded-[28px] p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {mode === 'signin' ? 'Welcome back' : mode === 'signup' ? 'Create your account' : 'Reset Password'}
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[0.625rem] font-bold">
              <ShieldCheck className="w-3 h-3" />
              Private
            </span>
          </div>

          {mode === 'reset' && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Enter your registered email and we’ll send a reset link.
            </p>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="pulse-auth-email"
                className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="pulse-auth-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <label
                  htmlFor="pulse-auth-password"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="pulse-auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Your password"
                    className="w-full pl-10 pr-11 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {displayError && (
              <div
                role="alert"
                className="text-xs font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-3.5 py-2.5"
              >
                {displayError}
              </div>
            )}

            {notice && (
              <div className="flex items-start gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-2xl px-3.5 py-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3.5 rounded-2xl accent-btn active:scale-[0.99] disabled:opacity-60 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 shadow-sm transition"
            >
              {busy
                ? 'Please wait...'
                : mode === 'signin'
                ? 'Sign In'
                : mode === 'signup'
                ? 'Create Account'
                : 'Send Reset Link'}
              {!busy && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-3 text-center">
            {mode !== 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setMode(mode === 'signin' ? 'signup' : 'signin');
                  setError(null);
                  setNotice(null);
                }}
                className="block w-full min-h-[40px] px-4 py-2 rounded-xl text-sm font-semibold text-green-600 dark:text-green-400 hover:underline transition"
              >
                {mode === 'signin' ? 'New here? Create an account' : 'Already have an account? Sign in'}
              </button>
            )}
            {mode === 'signin' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setError(null);
                  setNotice(null);
                }}
                className="inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:text-green-600 dark:text-slate-400 dark:hover:text-green-400 transition"
              >
                Forgot your password?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                  setNotice(null);
                }}
                className="inline-flex items-center justify-center gap-1 min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium text-green-600 dark:text-green-400 hover:underline transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Sign In
              </button>
            )}
          </div>
        </div>

        )}

        <p className="text-[0.6875rem] text-center text-slate-500 dark:text-slate-400 mt-5 px-2">
          Your data is private to your account. We email you a link to verify your address.
        </p>

        <details className="mt-3 glass-card rounded-2xl px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300">
          <summary className="cursor-pointer font-semibold text-green-600 dark:text-green-400 select-none text-center">
            Privacy &amp; how your data is stored
          </summary>
          <p className="mt-2 text-[0.6875rem] leading-relaxed text-slate-500 dark:text-slate-400">
            Every health log is stored in Google Cloud Firestore isolated to your verified account ID. Nothing is shared, sold, or sent to third-party AI. You can export all data (CSV/JSON) or permanently delete your account anytime in Settings.
          </p>
        </details>
      </div>
    </div>
  );
};
