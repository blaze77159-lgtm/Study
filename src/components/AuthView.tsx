import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractFriendlyError } from '../lib/utils';
import { APP_IDENTITY, BRAND_ASSETS } from '../types';
import { FieldLabel, inputCls } from './UI';

type Mode = 'login' | 'register' | 'forgot';

export const AuthView: React.FC<{ onSuccess: () => void; onBack?: () => void }> = ({ onSuccess, onBack }) => {
  const { signInWithGoogle, signInWithEmail, registerWithEmail, resetPassword } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await signInWithGoogle();
      onSuccess();
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
        onSuccess();
      } else if (mode === 'register') {
        if (!name.trim()) {
          setError('Please enter your full name.');
          setBusy(false);
          return;
        }
        await registerWithEmail(name, email, password);
        onSuccess();
      } else {
        await resetPassword(email);
        setInfo('Password reset link sent to your email address if an account exists.');
      }
    } catch (err) {
      setError(extractFriendlyError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FC] dark:bg-[#0B1120] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-2 overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131C31] shadow-sm">
        {/* Left editorial panel */}
        <div className="relative hidden md:flex flex-col justify-between p-10 bg-gradient-to-br from-[#0F172A] via-[#172554] to-[#1D4ED8] text-white">
          <div>
            <img
              src={BRAND_ASSETS.icon}
              alt="EDU MASTER"
              referrerPolicy="no-referrer"
              className="h-12 w-12 rounded-2xl object-cover shadow-md"
            />
            <h2 className="mt-6 text-3xl font-extrabold tracking-tight leading-tight">
              Welcome to {APP_IDENTITY.name}
            </h2>
            <p className="mt-3 text-sm text-blue-100 leading-relaxed">
              Sign in to access your enrolled courses, resume lectures across devices, attempt online examinations, and track real progress.
            </p>
          </div>
          <div className="pt-8 border-t border-white/15">
            <p className="text-xs font-semibold tracking-widest text-blue-100">{APP_IDENTITY.tagline}</p>
            <p className="mt-1 text-xs text-blue-200/80">{APP_IDENTITY.developerCredit}</p>
          </div>
        </div>

        {/* Right auth form */}
        <div className="p-7 sm:p-10">
          {onBack && (
            <button
              onClick={onBack}
              className="mb-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}

          <div className="md:hidden flex items-center gap-2.5 mb-6">
            <img
              src={BRAND_ASSETS.icon}
              alt="EDU MASTER"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-xl object-cover"
            />
            <span className="font-[var(--font-display)] text-lg font-bold text-slate-900 dark:text-slate-100">
              {APP_IDENTITY.name}
            </span>
          </div>

          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {mode === 'login' ? 'Sign In' : mode === 'register' ? 'Create Account' : 'Reset Password'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            {mode === 'login'
              ? 'Continue your learning journey.'
              : mode === 'register'
              ? 'Register as a student to browse and enroll.'
              : 'Enter your registered email to receive a reset link.'}
          </p>

          {/* Google Sign-In */}
          {mode !== 'forgot' && (
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              className="mt-6 w-full flex items-center justify-center gap-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1120] px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z" />
                <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z" />
                <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
              </svg>
              Continue with Google
            </button>
          )}

          {mode !== 'forgot' && (
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span className="text-xs text-slate-400">or with email</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:text-red-300 leading-relaxed">
              {error}
            </div>
          )}
          {info && (
            <div className="mb-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 leading-relaxed">
              {info}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <FieldLabel htmlFor="auth-name" required>Full Name</FieldLabel>
                <input
                  id="auth-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  className={inputCls}
                />
              </div>
            )}

            <div>
              <FieldLabel htmlFor="auth-email" required>Email Address</FieldLabel>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={inputCls}
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="auth-password" className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password <span className="text-red-500">*</span>
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setError('');
                        setInfo('');
                      }}
                      className="text-xs font-medium text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPw ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className={`${inputCls} pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] transition-colors cursor-pointer disabled:opacity-60"
            >
              <Mail className="h-4 w-4" />
              {busy
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In with Email'
                : mode === 'register'
                ? 'Create Student Account'
                : 'Send Reset Email'}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-600 dark:text-slate-400">
            {mode === 'login' ? (
              <>
                New to {APP_IDENTITY.name}?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError('');
                    setInfo('');
                  }}
                  className="font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Create an account
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setInfo('');
                  }}
                  className="font-semibold text-[#1D4ED8] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
