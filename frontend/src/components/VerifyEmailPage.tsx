import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, CheckCircle, AlertCircle, Sparkles } from 'lucide-react';
import { auth } from '../services/api';
import { PrismApiError } from '../services/api';

export const VerifyEmailPage: React.FC = () => {
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    if (!token) {
      setStatus('error');
      setMessage('Invalid verification link. Please check your email for the correct link.');
      return;
    }
    auth.verifyEmail(token)
      .then(result => {
        setStatus('success');
        setMessage(result.message || 'Email verified successfully.');
      })
      .catch(err => {
        setStatus('error');
        setMessage(err instanceof PrismApiError ? err.message : 'Unable to verify email.');
      });
  }, []);

  return (
    <div className="min-h-screen bg-[#09090b] flex items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="h-12 w-12 brand-gradient rounded-xl flex items-center justify-center glow-indigo mx-auto mb-3">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-xl font-bold text-white tracking-[0.2em] uppercase">PRISM</h1>
        </div>

        <div className="glass-panel p-8 rounded-2xl text-center">
          {status === 'loading' && (
            <div className="py-8">
              <Loader2 className="h-8 w-8 text-primary animate-spin mx-auto mb-4" />
              <p className="text-xs text-zinc-400 font-mono">Verifying your email address...</p>
            </div>
          )}

          {status === 'success' && (
            <div className="py-6">
              <CheckCircle className="h-10 w-10 text-emerald-400 mx-auto mb-4" />
              <p className="text-sm text-emerald-300 font-medium mb-2">{message}</p>
              <Link to="/login" className="inline-block text-[11px] text-primary hover:text-primary/80 font-mono transition-colors mt-2">
                Sign in to PRISM
              </Link>
            </div>
          )}

          {status === 'error' && (
            <div className="py-6">
              <AlertCircle className="h-10 w-10 text-red-400 mx-auto mb-4" />
              <p className="text-xs text-red-300 font-medium mb-4">{message}</p>
              <Link to="/login" className="inline-block text-[11px] text-primary hover:text-primary/80 font-mono transition-colors">
                Return to sign in
              </Link>
            </div>
          )}
        </div>

        <p className="text-[9px] text-zinc-700 text-center mt-6 font-mono">PRISM v1.0.0</p>
      </div>
    </div>
  );
};

export default VerifyEmailPage;
