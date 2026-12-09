import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, QrCode, ScanLine, ShieldCheck } from 'lucide-react';

export type AuthMode = 'setup' | 'login';

interface AuthViewProps {
  adminSetupRequired: boolean;
  initialMode?: AuthMode;
  onSetupAdmin: (data: {
    full_name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onLogin: (data: { email: string; password: string }) => Promise<void>;
  onOpenPublicScanner: () => void;
}

export function AuthView({
  adminSetupRequired,
  initialMode,
  onSetupAdmin,
  onLogin,
  onOpenPublicScanner,
}: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>(() => {
    if (!adminSetupRequired) return 'login';
    return initialMode || 'setup';
  });
  const [fullName, setFullName] = useState('Super Admin');
  const [email, setEmail] = useState('admin@stivalencia.edu.ph');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!adminSetupRequired) {
      setMode('login');
    } else if (initialMode) {
      setMode(initialMode);
    }
  }, [adminSetupRequired, initialMode]);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError('');
    setPassword('');
    setConfirmPassword('');
    if (nextMode === 'login' && email === 'admin@stivalencia.edu.ph' && adminSetupRequired) {
      setEmail('');
    } else if (nextMode === 'setup' && !email.trim()) {
      setEmail('admin@stivalencia.edu.ph');
    }
  }

  async function handleSetupSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      setError('Full name and email are required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onSetupAdmin({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete admin setup.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLoginSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await onLogin({ email: email.trim(), password });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  const showSetupForm = adminSetupRequired && mode === 'setup';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
              <QrCode className="w-4 h-4" aria-hidden="true" />
            </span>
            <div>
              <div className="text-lg font-bold tracking-tight text-slate-900 leading-none">
                roommark
              </div>
              <div className="text-xs text-slate-500 mt-0.5">STI College Valencia</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenPublicScanner}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <ScanLine className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
            <span>Scan QR item</span>
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm">
          {adminSetupRequired && (
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 gap-1 p-1 mb-5 bg-slate-100 border border-slate-200 rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={showSetupForm}
                onClick={() => switchMode('setup')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  showSetupForm
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>Initial setup</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!showSetupForm}
                onClick={() => switchMode('login')}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors ${
                  !showSetupForm
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>Sign in</span>
              </button>
            </div>
          )}

          {showSetupForm ? (
            <>
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-700">
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>Initial Super Admin setup</span>
              </div>
              <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
                Create Super Admin password
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Claim the primary Super Admin account to manage rooms, items, school years, and Custodian logins.
              </p>

              <form onSubmit={handleSetupSubmit} className="mt-5 space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="setup-admin-name"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Full name
                  </label>
                  <input
                    id="setup-admin-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="setup-admin-email"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Super Admin email
                  </label>
                  <input
                    id="setup-admin-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="setup-admin-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Password (minimum 6 characters)
                  </label>
                  <div className="relative">
                    <input
                      id="setup-admin-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Choose a strong password"
                      className="w-full px-3.5 py-2 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="setup-admin-confirm"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Confirm password
                  </label>
                  <input
                    id="setup-admin-confirm"
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'Setting up Super Admin...' : 'Claim Super Admin & enter'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <Lock className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                <span>Super Admin &amp; Custodian login</span>
              </div>
              <h1 className="mt-2 text-xl font-bold tracking-tight text-slate-900">
                Sign in to RoomMark
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Sign in with your institutional email and password to manage rooms or update assigned items.
              </p>

              {adminSetupRequired && (
                <div className="mt-4 p-3 text-xs text-blue-900 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between gap-3">
                  <span>First time setting up RoomMark?</span>
                  <button
                    type="button"
                    onClick={() => switchMode('setup')}
                    className="font-semibold text-blue-700 hover:underline whitespace-nowrap"
                  >
                    Initial setup
                  </button>
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="p-3 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@stivalencia.edu.ph"
                    autoComplete="email"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      className="w-full px-3.5 py-2 pr-10 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full px-4 py-2.5 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {submitting ? 'Signing in...' : 'Sign in'}
                </button>
              </form>
            </>
          )}
        </div>

        <p className="text-center text-xs text-slate-500">
          Need to look up an asset tag without signing in?{' '}
          <button
            type="button"
            onClick={onOpenPublicScanner}
            className="font-medium text-blue-600 hover:underline"
          >
            Open QR Scanner
          </button>
        </p>
      </div>
    </div>
  );
}
