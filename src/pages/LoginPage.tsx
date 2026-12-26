import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { SwamiLogo } from '../components/SwamiLogo';
import { useStore } from '../store/useStore';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = searchParams.get('returnTo') || '';

  const user = useStore((s) => s.user);
  const login = useStore((s) => s.login);
  const register = useStore((s) => s.register);
  const showToast = useStore((s) => s.showToast);

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [forgotSent, setForgotSent] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      if (user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else {
        navigate(returnTo && returnTo.startsWith('/') ? returnTo : '/account', { replace: true });
      }
    }
  }, [user, navigate, returnTo]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    setForgotSent(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await login(email, password);
        showToast(`Welcome back, ${res.user.name}.`, 'success');
        if (res.user.role === 'admin') {
          navigate('/admin', { replace: true });
        } else {
          navigate(returnTo && returnTo.startsWith('/') ? returnTo : res.redirectTo, {
            replace: true,
          });
        }
      } else if (mode === 'register') {
        const res = await register({ name, email, phone, password });
        showToast('Account created and signed in.', 'success');
        navigate(returnTo && returnTo.startsWith('/') ? returnTo : res.redirectTo, {
          replace: true,
        });
      } else if (mode === 'forgot') {
        const { data } = await apiRequest<{ message: string }>('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        });
        setForgotSent(data.message);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function fillDemoCustomer() {
    setMode('login');
    setEmail('ananya.sharma@example.in');
    setPassword('DemoShop2026!');
    setFormError(null);
  }

  return (
    <main className="max-w-lg mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="bg-white border border-[#E4DFD3] rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="mb-5 flex items-center justify-between">
          <SwamiLogo variant="horizontal" theme="dark" showTagline size="sm" />
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 bg-[#F2EFE7] rounded-lg mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setFormError(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
              mode === 'login' ? 'bg-white text-[#12201E] shadow-xs' : 'text-[#52605D] hover:text-[#12201E]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setFormError(null);
            }}
            className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
              mode === 'register' ? 'bg-white text-[#12201E] shadow-xs' : 'text-[#52605D] hover:text-[#12201E]'
            }`}
          >
            Create Account
          </button>
        </div>

        <h1 className="font-editorial text-2xl font-semibold text-[#12201E]">
          {mode === 'login' && 'Sign in to SWAMI'}
          {mode === 'register' && 'Create your SWAMI account'}
          {mode === 'forgot' && 'Reset your password'}
        </h1>
        <p className="mt-1 text-xs text-[#52605D]">
          {mode === 'login' &&
            'Access your orders, saved addresses, and wishlist.'}
          {mode === 'register' &&
            'Save addresses, track simulated orders, and sync your cart.'}
          {mode === 'forgot' &&
            'Enter your account email to record a password reset request.'}
        </p>

        {formError && (
          <div role="alert" className="mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {formError}
          </div>
        )}

        {forgotSent && (
          <div role="status" className="mt-4 p-3 rounded-lg bg-[#F2EFE7] border border-[#C9A45D] text-xs text-[#12201E]">
            {forgotSent}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Arjun Mehta"
                className="w-full px-3 py-2 text-sm border border-[#E4DFD3] rounded-md bg-white focus:border-[#122D2B] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.in"
              className="w-full px-3 py-2 text-sm border border-[#E4DFD3] rounded-md bg-white focus:border-[#122D2B] focus:outline-none"
            />
          </div>

          {mode === 'register' && (
            <div>
              <label htmlFor="auth-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                Mobile Number (Optional)
              </label>
              <input
                id="auth-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="w-full px-3 py-2 text-sm border border-[#E4DFD3] rounded-md bg-white font-mono-num focus:border-[#122D2B] focus:outline-none"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setFormError(null);
                    }}
                    className="text-xs font-semibold text-[#122D2B] hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={mode === 'login' ? 1 : 8}
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'login' ? 'Enter your password' : 'Min 8 chars, letters + numbers'}
                  className="w-full pl-3 pr-10 py-2 text-sm border border-[#E4DFD3] rounded-md bg-white focus:border-[#122D2B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold bg-[#122D2B] text-[#F8F6EF] rounded-lg hover:bg-[#1A3E3B] disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Account'
                  : 'Request Password Reset'}
          </button>

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setFormError(null);
                setForgotSent(null);
              }}
              className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Back to Sign In
            </button>
          )}
        </form>

        {/* Demo Customer Helper */}
        {mode === 'login' && (
          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
            <div className="text-xs text-slate-500">
              <p className="font-semibold text-slate-700">Demo Shopper Account</p>
              <p>ananya.sharma@example.in</p>
            </div>
            <button
              type="button"
              onClick={fillDemoCustomer}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-md hover:bg-slate-50 text-slate-700 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Fill Demo Shopper
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
