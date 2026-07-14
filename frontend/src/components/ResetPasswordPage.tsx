import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Eye, EyeOff, CheckCircle, AlertTriangle, Sparkles } from 'lucide-react';
import { auth } from '../services/api';
import { PrismApiError } from '../services/api';

export const ResetPasswordPage: React.FC = () => {
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const t = params.get('token');
    if (t) setToken(t);
    else setError('Missing reset token. Please use the link from your email.');
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) { setError('Invalid reset link.'); return; }
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (password !== confirmPassword) { setError('Passwords do not match.'); return; }
    setLoading(true);
    setError('');
    try {
      const result = await auth.resetPassword(token, password) as { message: string };
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof PrismApiError ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="h-12 w-12 brand-gradient rounded-xl flex items-center justify-center glow-indigo mx-auto mb-3">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-white tracking-[0.2em] uppercase">PRISM</h1>
        </div>

        <div className="glass-panel p-8 rounded-2xl">
          <div className="mb-6">
            <h2 className="text-sm font-semibold text-zinc-200">Set new password</h2>
            <p className="text-[10px] text-zinc-500 font-mono mt-0.5">Choose a strong password you haven't used before</p>
          </div>

          {success ? (
            <div className="text-center">
              <CheckCircle className="h-10 w-10 text-emerald-400 mx-auto mb-3" />
              <p className="text-xs text-emerald-300 font-medium mb-2">{success}</p>
              <Link
                to="/login"
                className="inline-block text-[11px] text-primary hover:text-primary/80 font-mono transition-colors"
              >
                Sign in with your new password
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-4">
                <label htmlFor="new-password" className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono block mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    required
                    autoComplete="new-password"
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-3 pr-10 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="mb-5">
                <label htmlFor="confirm-password" className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono block mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  required
                  autoComplete="new-password"
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-3 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary transition-colors"
                />
              </div>

              {error && (
                <div className="bg-red-950/40 border border-red-800/40 text-red-400 text-[11px] px-3.5 py-2.5 rounded-xl flex items-start space-x-2 mb-4" role="alert">
                  <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || !token}
                className="w-full bg-primary hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-xs py-3.5 rounded-xl transition-all flex items-center justify-center space-x-2"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{loading ? 'Resetting...' : 'Reset Password'}</span>
              </button>
            </form>
          )}
        </div>

        <p className="text-[9px] text-zinc-700 text-center mt-6 font-mono">PRISM v1.0.0</p>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
