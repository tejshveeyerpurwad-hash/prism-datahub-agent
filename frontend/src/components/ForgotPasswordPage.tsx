import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, ArrowLeft, Mail, CheckCircle, AlertTriangle, Sparkles } from 'lucide-react';
import { auth } from '../services/api';
import { PrismApiError } from '../services/api';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const result = await auth.forgotPassword(email) as { message: string };
      setSuccess(result.message);
    } catch (err) {
      setError(err instanceof PrismApiError ? err.message : 'Unable to process request.');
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
          <Link to="/login" className="inline-flex items-center space-x-1.5 text-[10px] text-zinc-500 hover:text-zinc-300 font-mono mb-6 transition-colors">
            <ArrowLeft className="h-3 w-3" />
            <span>Back to sign in</span>
          </Link>

          <div className="flex items-center space-x-3 mb-6">
            <div className="h-9 w-9 rounded-lg bg-indigo-950/60 border border-indigo-800/40 flex items-center justify-center">
              <Mail className="h-4 w-4 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-zinc-200">Reset your password</h2>
              <p className="text-[10px] text-zinc-500 font-mono mt-0.5">Enter your email and we'll send you a reset link</p>
            </div>
          </div>

          {success ? (
            <div className="bg-emerald-950/40 border border-emerald-800/40 rounded-xl p-5 text-center">
              <CheckCircle className="h-8 w-8 text-emerald-400 mx-auto mb-3" />
              <p className="text-xs text-emerald-300 font-medium mb-1">Check your inbox</p>
              <p className="text-[10px] text-emerald-500/80 font-mono leading-relaxed">{success}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              <div className="mb-5">
                <label htmlFor="reset-email" className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono block mb-1.5">
                  Email Address
                </label>
                <input
                  id="reset-email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  required
                  autoComplete="email"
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
                disabled={loading}
                className="w-full bg-primary hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-xs py-3.5 rounded-xl transition-all flex items-center justify-center space-x-2"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{loading ? 'Sending...' : 'Send Reset Link'}</span>
              </button>
            </form>
          )}
        </div>

        <p className="text-[9px] text-zinc-700 text-center mt-6 font-mono">PRISM v1.0.0</p>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
