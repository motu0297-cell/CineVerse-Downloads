import { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { AppLogo } from '../BrandIcons';
import { auth, googleProvider } from '../../lib/firebase';
import {
  loginAdminWithCredentials,
  setupInitialAdmin,
  type AdminAuthStatus,
} from '../../lib/adminAuth';

interface AdminLoginProps {
  defaultLogoUrl: string;
  user: User | null;
  isAuthorizedFirebaseAdmin: boolean;
  checkingAuth: boolean;
  authStatus: AdminAuthStatus | null;
  onAdminAuthenticated: (username: string) => void;
  onRefreshAuthStatus: () => Promise<void>;
  onBackToSite: () => void;
}

export function AdminLogin({
  defaultLogoUrl,
  user,
  isAuthorizedFirebaseAdmin,
  checkingAuth,
  authStatus,
  onAdminAuthenticated,
  onRefreshAuthStatus,
  onBackToSite,
}: AdminLoginProps) {
  const isSetupMode = Boolean(authStatus?.needsSetup);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');

  const handleCredentialsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setError('Enter both your username and password.');
      return;
    }

    if (isSetupMode) {
      if (trimmedUser.length < 3) {
        setError('Username must be at least 3 characters.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = isSetupMode
        ? await setupInitialAdmin(trimmedUser, password)
        : await loginAdminWithCredentials(trimmedUser, password);
      onAdminAuthenticated(result.username);
    } catch (err) {
      const typed = err as Error & { needsSetup?: boolean };
      setError(typed.message || 'Authentication failed. Please try again.');
      if (typed.needsSetup) {
        await onRefreshAuthStatus();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setGoogleBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Google sign-in was canceled before completion.');
      } else if (code === 'auth/popup-blocked') {
        setError('Pop-up was blocked by your browser. Allow pop-ups and try again.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to complete Google sign-in.'
        );
      }
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleSignOutFirebase = async () => {
    setError('');
    await signOut(auth);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="glass-panel rounded-2xl px-6 py-4 flex items-center gap-3 text-slate-200 text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
          Verifying administrator session…
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6">
      <div className="relative z-10 w-full max-w-md">
        <button
          type="button"
          onClick={onBackToSite}
          className="btn-glass inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl text-sm font-medium mb-5 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to CineVerse Movies
        </button>

        <div className="glass-panel rounded-[26px] p-6 sm:p-8">
          <div className="flex flex-col items-center text-center mb-7">
            <div className="p-1.5 rounded-2xl bg-white/[0.04] border border-white/[0.12] mb-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
              <AppLogo
                src={defaultLogoUrl}
                alt="Official CineVerse Movies Logo"
                sizeClass="w-18 h-18 sm:w-20 sm:h-20"
                className="rounded-xl border-white/[0.08]"
              />
            </div>
            <h1 className="text-2xl sm:text-[26px] font-bold tracking-[-0.025em] text-white">
              {isSetupMode ? 'Setup Admin Account' : 'Admin Sign In'}
            </h1>
            <p className="mt-1.5 text-sm text-[#b8b1ca]">
              {isSetupMode
                ? 'Set your initial administrator credentials on the server to lock and unlock the dashboard.'
                : 'Sign in to manage Android and Windows CineVerse Movies releases.'}
            </p>
          </div>

          {user && !isAuthorizedFirebaseAdmin && (
            <div className="mb-5 rounded-xl border border-amber-500/35 bg-amber-500/12 p-4 flex flex-col gap-3">
              <div className="flex gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm min-w-0">
                  <p className="font-semibold text-amber-200">
                    Google Account Not Authorized
                  </p>
                  <p className="mt-1 text-amber-100/85 break-all">
                    {user.email} is not listed as a Firestore administrator.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleSignOutFirebase}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-white border border-white/15 bg-white/[0.08] hover:bg-white/[0.14] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out Google Account
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-500/40 bg-rose-500/12 px-4 py-3 text-xs sm:text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          {/* Server-Verified Username & Password Form */}
          <form onSubmit={handleCredentialsSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-medium text-[#cfc9de] mb-1.5"
              >
                Username
              </label>
              <input
                id="admin-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={isSetupMode ? 'Choose admin username' : 'Enter username'}
                className="input-glass w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm placeholder:text-white/30"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[#cfc9de] mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSetupMode ? 'Choose strong password (min 6 chars)' : 'Enter password'}
                  className="input-glass w-full min-h-[44px] pl-3.5 pr-11 py-2.5 rounded-xl text-sm placeholder:text-white/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="w-10 h-10 absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center rounded-lg text-[#9d97b0] hover:text-white cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {isSetupMode && (
              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-xs font-medium text-[#cfc9de] mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat password"
                  className="input-glass w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm placeholder:text-white/30"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || googleBusy}
              className="cta-glow w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isSetupMode ? 'Saving Credentials…' : 'Signing In…'}
                </>
              ) : (
                <span>{isSetupMode ? 'Save & Open Dashboard' : 'Sign In'}</span>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="my-5 flex items-center gap-3 text-xs text-[#8f89a3]">
            <span className="flex-1 h-px bg-white/[0.1]" />
            <span>or</span>
            <span className="flex-1 h-px bg-white/[0.1]" />
          </div>

          {/* Firebase Google Admin Sign-In */}
          <button
            type="button"
            disabled={googleBusy || submitting}
            onClick={handleGoogleLogin}
            className="btn-glass w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-medium disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {googleBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Connecting Google…
              </>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#ffffff"
                    d="M21.8 12.23c0-.68-.06-1.36-.18-2.02H12v3.83h5.5a4.71 4.71 0 0 1-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.46Z"
                  />
                  <path
                    fill="#e2e8f0"
                    d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.98-3.46.98-2.66 0-4.91-1.8-5.71-4.21H2.88v2.64A10 10 0 0 0 12 22Z"
                  />
                  <path
                    fill="#cbd5e1"
                    d="M6.29 13.74a6.01 6.01 0 0 1 0-3.82V7.28H2.88a10 10 0 0 0 0 9.1l3.41-2.64Z"
                  />
                  <path
                    fill="#f8fafc"
                    d="M12 5.71c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 2.66 14.76 1.66 12 1.66a10 10 0 0 0-9.12 5.62l3.41 2.64C7.09 7.51 9.34 5.71 12 5.71Z"
                  />
                </svg>
                Sign in with Google Admin
              </>
            )}
          </button>

          <div className="mt-5 flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
            <p>
              Passwords are verified strictly on the server and never stored in browser code or storage.
              {isSetupMode &&
                ' You can also set ADMIN_USERNAME and ADMIN_PASSWORD in Settings → Secrets.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
