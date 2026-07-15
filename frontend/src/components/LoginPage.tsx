import React, { useState, useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import { auth, PrismApiError } from '../services/api';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Loader2, Eye, EyeOff, Check, X, AlertTriangle, Shield, BrainCircuit, Activity,
  ArrowRight, Sparkles, Network, Database, Zap, TrendingDown, Clock,
  DollarSign, Users, Lock, KeyRound, Server,
} from 'lucide-react';

const PRISM_VALUE_PROPS = [
  { icon: Activity, label: 'Anomaly Detection', value: 'Real-time', color: 'from-violet-500/20 to-indigo-500/20 border-violet-800/30', iconColor: 'text-violet-400' },
  { icon: TrendingDown, label: 'MTTR Reduction', value: '89%', color: 'from-indigo-500/20 to-blue-500/20 border-indigo-800/30', iconColor: 'text-indigo-400' },
  { icon: DollarSign, label: 'Cost Savings', value: '$450/incident', color: 'from-emerald-500/20 to-teal-500/20 border-emerald-800/30', iconColor: 'text-emerald-400' },
  { icon: Clock, label: 'Resolution Time', value: '< 4 min', color: 'from-amber-500/20 to-orange-500/20 border-amber-800/30', iconColor: 'text-amber-400' },
];

const DATAHUB_BADGES = [
  { icon: Database, label: 'Metadata Graph' },
  { icon: Network, label: 'Lineage' },
  { icon: Shield, label: 'Governance' },
  { icon: BrainCircuit, label: 'ML Metadata' },
];

const strengthColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-lime-500', 'bg-emerald-500', 'bg-emerald-400'];
const strengthLabels = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];

export const LoginPage: React.FC = () => {
  const { login, register, checkPasswordStrength, error, clearError } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [orgName, setOrgName] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [displayError, setDisplayError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [passwordStrength, setPasswordStrength] = useState<{ score: number; label: string; errors: string[] } | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const [counts, setCounts] = useState({ incidents: 0, savings: 0, mttr: 0 });

  useEffect(() => {
    if (error) { setDisplayError(error); clearError(); }
  }, [error, clearError]);

  useEffect(() => {
    if (isRegister && password.length >= 4) {
      const t = setTimeout(() => checkPasswordStrength(password).then(setPasswordStrength), 300);
      return () => clearTimeout(t);
    }
    setPasswordStrength(null);
  }, [password, isRegister, checkPasswordStrength]);

  useEffect(() => {
    const targets = { incidents: 1247, savings: 561150, mttr: 89 };
    const duration = 2000;
    const step = 50;
    const intervals: ReturnType<typeof setInterval>[] = [];

    Object.entries(targets).forEach(([key, target]) => {
      let current = 0;
      const inc = Math.ceil(target / (duration / step));
      const iv = setInterval(() => {
        current = Math.min(current + inc, target);
        setCounts(prev => ({ ...prev, [key]: current }));
        if (current >= target) clearInterval(iv);
      }, step);
      intervals.push(iv);
    });

    return () => intervals.forEach(clearInterval);
  }, []);

  const validateField = useCallback((field: string, value: string): string | undefined => {
    switch (field) {
      case 'email':
        if (!value) return 'Email is required';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address';
        return undefined;
      case 'username':
        if (!value) return 'Username is required';
        if (value.length < 3) return 'Must be at least 3 characters';
        if (!/^[a-zA-Z0-9_-]+$/.test(value)) return 'Letters, numbers, hyphens, underscores only';
        return undefined;
      case 'password':
        if (!value) return 'Password is required';
        if (value.length < 8) return 'Must be at least 8 characters';
        return undefined;
      case 'confirmPassword':
        if (!value) return 'Please confirm your password';
        if (value !== password) return 'Passwords do not match';
        return undefined;
      default:
        return undefined;
    }
  }, []);

  const handleFieldChange = useCallback((field: string, value: string) => {
    setFieldErrors(prev => ({ ...prev, [field]: validateField(field, value) || '' }));
  }, [validateField]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setDisplayError('');
    const errors: Record<string, string> = {};
    errors.email = validateField('email', email) || '';
    if (isRegister) {
      errors.username = validateField('username', username) || '';
      errors.confirmPassword = validateField('confirmPassword', confirmPassword) || '';
    }
    errors.password = validateField('password', password) || '';
    setFieldErrors(errors);
    if (Object.values(errors).some(Boolean)) return;

    setLoading(true);
    try {
      if (isRegister) await register(email, username, password, fullName || undefined, orgName || undefined);
      else await login(email, password, rememberMe);
    } catch (err) {
      setDisplayError(err instanceof PrismApiError ? err.message : 'Unable to connect to PRISM services.');
    } finally {
      setLoading(false);
    }
  };

  const renderField = (id: string, label: string, type: string, value: string, onChange: (v: string) => void, opts?: { placeholder?: string; autoComplete?: string; required?: boolean }) => {
    const hasError = submitted && fieldErrors[id];
    const isFocused = focusedField === id;
    return (
      <div className="relative">
        <label htmlFor={id} className={`absolute left-3.5 transition-all duration-200 pointer-events-none z-10 ${
          isFocused || value ? 'text-[9px] -top-2 bg-zinc-900 px-1 text-zinc-500' : 'text-xs text-zinc-500 top-3'
        }`}>{label}</label>
        {type === 'password' ? (
          <div className="relative">
            <input
              id={id} type={showPassword ? 'text' : 'password'} value={value}
              onChange={e => onChange(e.target.value)}
              onFocus={() => setFocusedField(id)} onBlur={() => setFocusedField(null)}
              placeholder={isFocused ? (opts?.placeholder || '') : ''}
              autoComplete={opts?.autoComplete} disabled={loading}
              required={opts?.required}
              aria-invalid={!!hasError}
              className={`w-full bg-zinc-900/80 border rounded-xl px-3.5 pt-5 pb-2 text-xs text-zinc-200 placeholder-zinc-600
                focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all disabled:opacity-50
                ${hasError ? 'border-red-500/50' : 'border-zinc-700/50'}`}
            />
            <button type="button" onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
              aria-label={showPassword ? 'Hide password' : 'Show password'} tabIndex={-1}>
              {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            </button>
          </div>
        ) : (
          <input id={id} type={type} value={value}
            onChange={e => onChange(e.target.value)}
            onFocus={() => setFocusedField(id)} onBlur={() => setFocusedField(null)}
            placeholder={isFocused ? (opts?.placeholder || '') : ''}
            autoComplete={opts?.autoComplete} disabled={loading} required={opts?.required}
            aria-invalid={!!hasError}
            className={`w-full bg-zinc-900/80 border rounded-xl px-3.5 pt-5 pb-2 text-xs text-zinc-200 placeholder-zinc-600
              focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all disabled:opacity-50
              ${hasError ? 'border-red-500/50' : 'border-zinc-700/50'}`}
          />
        )}
        {hasError && <p className="text-[10px] text-red-400 mt-1 font-mono flex items-center gap-1"><X className="h-3 w-3" />{fieldErrors[id]}</p>}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-background flex overflow-hidden">
      {/* Left: Premium Enterprise Story */}
      <div className="hidden lg:flex lg:w-[55%] relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/30 via-background to-background" />
        <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-indigo-500/5 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] bg-blue-500/5 rounded-full blur-[120px]" />

        <div className="relative z-10 flex flex-col justify-between px-16 py-12 w-full">
          {/* Top: Logo + Tagline */}
          <div>
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4 mb-16">
              <div className="h-11 w-11 brand-gradient rounded-xl flex items-center justify-center glow-indigo">
                <Sparkles className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white tracking-[0.2em] uppercase">PRISM</h1>
                <p className="text-[10px] text-zinc-500 font-mono">Autonomous Enterprise Intelligence</p>
              </div>
            </motion.div>

            {/* Headline */}
            <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
              className="text-4xl font-bold leading-tight mb-4">
              Turn metadata into{' '}
              <span className="brand-gradient-text">autonomous intelligence</span>
            </motion.h2>
            <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
              className="text-sm text-zinc-400 leading-relaxed max-w-lg mb-8">
              PRISM sits on top of DataHub to continuously monitor, predict, and autonomously resolve data pipeline failures, schema drifts, and compliance violations.
            </motion.p>

            {/* Live Counters */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
              className="grid grid-cols-3 gap-4 mb-10">
              {[
                { icon: Zap, label: 'Incidents Resolved', value: counts.incidents.toLocaleString(), suffix: '+' },
                { icon: DollarSign, label: 'Cost Savings', value: `$${counts.savings.toLocaleString()}`, suffix: '' },
                { icon: TrendingDown, label: 'MTTR Reduction', value: `${counts.mttr}`, suffix: '%' },
              ].map((stat, i) => (
                <div key={i} className="glass-card p-4 rounded-xl">
                  <div className="flex items-center gap-2 mb-2">
                    <stat.icon className="h-3.5 w-3.5 text-primary" />
                    <span className="text-[9px] text-zinc-500 font-mono uppercase tracking-wider">{stat.label}</span>
                  </div>
                  <motion.span className="text-2xl font-bold font-mono text-white"
                    key={stat.value}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 100 }}
                  >{stat.value}{stat.suffix}</motion.span>
                </div>
              ))}
            </motion.div>
          </div>

          {/* Bottom: DataHub Integration + Value Cards */}
          <div>
            {/* DataHub Powered Badge */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }}
              className="flex items-center gap-3 mb-6 bg-datahub-bg/50 border border-datahub-border/50 rounded-xl px-4 py-3 w-fit">
              <Database className="h-4 w-4 text-datahub-accent" />
              <span className="text-[10px] text-datahub-text font-mono">Powered by</span>
              <span className="text-xs font-semibold text-white tracking-wider">DATAHUB</span>
              <div className="flex items-center gap-2 ml-2 pl-2 border-l border-datahub-border/30">
                {DATAHUB_BADGES.map((b, i) => (
                  <span key={i} className="flex items-center gap-1 text-[9px] text-datahub-text font-mono bg-datahub-bg/30 px-2 py-0.5 rounded">
                    <b.icon className="h-2.5 w-2.5" />{b.label}
                  </span>
                ))}
              </div>
            </motion.div>

            {/* Enterprise Value Props */}
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}
              className="grid grid-cols-4 gap-3">
              {PRISM_VALUE_PROPS.map((card, i) => {
                const Icon = card.icon;
                return (
                  <div key={i} className={`bg-gradient-to-br ${card.color} border rounded-xl p-3.5`}>
                    <div className={`h-7 w-7 rounded-lg bg-zinc-900/60 border border-zinc-700/50 flex items-center justify-center mb-2 ${card.iconColor}`}>
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <p className="text-[18px] font-bold font-mono text-white mb-0.5">{card.value}</p>
                    <p className="text-[9px] text-zinc-500 font-mono uppercase tracking-wider">{card.label}</p>
                  </div>
                );
              })}
            </motion.div>

            {/* Trust bar */}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}
              className="flex items-center gap-4 mt-5 text-[10px] text-zinc-600 font-mono">
              <Lock className="h-3 w-3 text-zinc-600" /><span>SOC 2 Ready</span>
              <span className="w-1 h-1 rounded-full bg-zinc-700" />
              <Users className="h-3 w-3 text-zinc-600" /><span>RBAC</span>
              <span className="w-1 h-1 rounded-full bg-zinc-700" />
              <KeyRound className="h-3 w-3 text-zinc-600" /><span>SSO</span>
              <span className="w-1 h-1 rounded-full bg-zinc-700" />
              <Server className="h-3 w-3 text-zinc-600" /><span>Self-Hosted</span>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Right: Auth Card */}
      <div className="flex-1 flex items-center justify-center p-4 lg:p-8 min-h-screen">
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }}
          className="w-full max-w-[420px]">
          {/* Mobile Logo */}
          <div className="lg:hidden text-center mb-6">
            <div className="h-10 w-10 brand-gradient rounded-xl flex items-center justify-center glow-indigo mx-auto mb-2">
              <Sparkles className="h-5 w-5 text-white" />
            </div>
            <h1 className="text-lg font-bold text-white tracking-[0.2em] uppercase">PRISM</h1>
            <p className="text-[10px] text-zinc-500 font-mono">Autonomous Enterprise Intelligence</p>
          </div>

          <div className="glass-panel-strong p-6 sm:p-8 rounded-2xl">
            {/* Tabs */}
            <div className="flex mb-7 bg-zinc-900 rounded-xl p-1 gap-1" role="tablist" aria-label="Authentication">
              {(['Sign In', 'Create Account'] as const).map(label => {
                const active = (label === 'Sign In') === !isRegister;
                return (
                  <button key={label} role="tab" aria-selected={active}
                    onClick={() => { setIsRegister(!active); setDisplayError(''); setFieldErrors({}); setSubmitted(false); setPasswordStrength(null); setPassword(''); }}
                    className={`flex-1 py-2.5 text-xs font-medium rounded-lg transition-all duration-200 ${
                      active ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
                    }`}>{label}</button>
                );
              })}
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {renderField('login-email', 'Email Address', 'email', email, v => { setEmail(v); handleFieldChange('email', v); }, { placeholder: 'you@company.com', autoComplete: 'email', required: true })}

              <AnimatePresence mode="wait">
                {isRegister && (
                  <motion.div key="username-field" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-4 overflow-hidden">
                    {renderField('login-username', 'Username', 'text', username, v => { setUsername(v); handleFieldChange('username', v); }, { placeholder: 'johndoe', autoComplete: 'username', required: true })}
                  </motion.div>
                )}
              </AnimatePresence>

              {renderField('login-password', 'Password', 'password', password, v => { setPassword(v); handleFieldChange('password', v); if (isRegister) handleFieldChange('password', v); }, { placeholder: isRegister ? 'Create a strong password' : 'Enter your password', autoComplete: isRegister ? 'new-password' : 'current-password', required: true })}

              {/* Password Strength */}
              <AnimatePresence>
                {isRegister && passwordStrength && password.length >= 4 && (
                  <motion.div key="strength" initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden flex gap-[1px]">
                        {[0,1,2,3,4,5].map(i => (
                          <div key={i} className={`flex-1 rounded-full transition-all duration-300 ${i < passwordStrength.score ? strengthColors[passwordStrength.score] : 'bg-zinc-800'}`} />
                        ))}
                      </div>
                      <span className={`text-[10px] font-mono font-medium ${
                        passwordStrength.score <= 2 ? 'text-red-400' : passwordStrength.score <= 3 ? 'text-yellow-400' : 'text-emerald-400'
                      }`}>{strengthLabels[passwordStrength.score]}</span>
                    </div>
                    {passwordStrength.errors.length > 0 && (
                      <div className="space-y-0.5">
                        {passwordStrength.errors.map((err, i) => (
                          <p key={i} className="text-[9px] text-zinc-500 font-mono flex items-center gap-1"><AlertTriangle className="h-2.5 w-2.5 text-zinc-600" />{err}</p>
                        ))}
                      </div>
                    )}
                    {passwordStrength.errors.length === 0 && passwordStrength.score >= 3 && (
                      <p className="text-[9px] text-emerald-500 font-mono flex items-center gap-1"><Check className="h-2.5 w-2.5" />Strong password</p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Confirm Password */}
              <AnimatePresence>
                {isRegister && (
                  <motion.div key="confirm-password" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <div className="relative">
                      <label htmlFor="login-confirm-password" className={`absolute left-3.5 transition-all duration-200 pointer-events-none z-10 ${
                        focusedField === 'confirm-password' || confirmPassword ? 'text-[9px] -top-2 bg-zinc-900 px-1 text-zinc-500' : 'text-xs text-zinc-500 top-3'
                      }`}>Confirm Password</label>
                      <div className="relative">
                        <input id="login-confirm-password" type={showConfirmPassword ? 'text' : 'password'} value={confirmPassword}
                          onChange={e => { setConfirmPassword(e.target.value); handleFieldChange('confirmPassword', e.target.value); }}
                          onFocus={() => setFocusedField('confirm-password')} onBlur={() => setFocusedField(null)}
                          placeholder={focusedField === 'confirm-password' ? 'Re-enter your password' : ''}
                          autoComplete="new-password" disabled={loading} required
                          aria-invalid={!!(submitted && fieldErrors.confirmPassword)}
                          className={`w-full bg-zinc-900/80 border rounded-xl px-3.5 pt-5 pb-2 text-xs text-zinc-200 placeholder-zinc-600
                            focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all disabled:opacity-50
                            ${submitted && fieldErrors.confirmPassword ? 'border-red-500/50' : 'border-zinc-700/50'}`} />
                        <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
                          aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'} tabIndex={-1}>
                          {showConfirmPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      {submitted && fieldErrors.confirmPassword && (
                        <p className="text-[10px] text-red-400 mt-1 font-mono flex items-center gap-1"><X className="h-3 w-3" />{fieldErrors.confirmPassword}</p>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Forgot Password + Remember Me */}
              {!isRegister && (
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={rememberMe} onChange={e => setRememberMe(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-zinc-700 bg-zinc-900 text-primary focus:ring-primary/30 focus:ring-offset-0" />
                    <span className="text-[10px] text-zinc-500 font-mono">Remember me</span>
                  </label>
                  <Link to="/forgot-password" className="text-[10px] text-zinc-500 hover:text-primary transition-colors font-mono">Forgot password?</Link>
                </div>
              )}

              {/* Optional fields */}
              <AnimatePresence>
                {isRegister && (
                  <motion.div key="optional-fields" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-4 overflow-hidden">
                    <div className="relative">
                      <label htmlFor="login-fullname" className={`absolute left-3.5 transition-all duration-200 pointer-events-none z-10 text-[9px] -top-2 bg-zinc-900 px-1 text-zinc-500`}>Full Name</label>
                      <input id="login-fullname" type="text" value={fullName} onChange={e => setFullName(e.target.value)}
                        placeholder="John Doe" disabled={loading}
                        className="w-full bg-zinc-900/80 border border-zinc-700/50 rounded-xl px-3.5 pt-5 pb-2 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all disabled:opacity-50" />
                    </div>
                    <div className="relative">
                      <label htmlFor="login-org" className={`absolute left-3.5 transition-all duration-200 pointer-events-none z-10 text-[9px] -top-2 bg-zinc-900 px-1 text-zinc-500`}>Organization</label>
                      <input id="login-org" type="text" value={orgName} onChange={e => setOrgName(e.target.value)}
                        placeholder="Acme Corp" disabled={loading}
                        className="w-full bg-zinc-900/80 border border-zinc-700/50 rounded-xl px-3.5 pt-5 pb-2 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/30 transition-all disabled:opacity-50" />
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Error */}
              <AnimatePresence>
                {displayError && (
                  <motion.div initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                    className="bg-red-950/40 border border-red-800/40 text-red-400 text-[11px] px-3.5 py-2.5 rounded-xl flex items-start gap-2" role="alert">
                    <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                    <p className="flex-1">{displayError}</p>
                    <button onClick={() => setDisplayError('')} className="text-red-600 hover:text-red-400" aria-label="Dismiss"><X className="h-3 w-3" /></button>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Submit */}
              <motion.button type="submit" disabled={loading}
                whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.99 }}
                className="w-full bg-primary hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-xs py-3.5 rounded-xl transition-all flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-2 focus:ring-offset-zinc-900">
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{loading ? 'Processing...' : isRegister ? 'Create Account' : 'Sign In'}</span>
                {!loading && <ArrowRight className="h-3.5 w-3.5" />}
              </motion.button>

              {/* SSO */}
              {!isRegister && (
                <div className="pt-2">
                  <div className="relative mb-3">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-zinc-800" /></div>
                    <div className="relative flex justify-center"><span className="bg-zinc-900 px-3 text-[10px] text-zinc-600 font-mono">Enterprise SSO</span></div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { provider: 'google', label: 'Google', icon: 'G', color: 'text-red-400' },
                      { provider: 'microsoft', label: 'Microsoft', icon: 'M', color: 'text-blue-400' },
                      { provider: 'github', label: 'GitHub', icon: 'GH', color: 'text-white' },
                    ].map(sso => (
                      <button key={sso.provider} type="button"
                        onClick={async () => { try { const { auth_url } = await auth.ssoUrl(sso.provider); window.location.href = auth_url; } catch { setDisplayError(`${sso.label} SSO is not configured.`); } }}
                        className="flex items-center justify-center gap-1.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-zinc-200 text-[10px] font-mono py-2.5 rounded-xl transition-all"
                        aria-label={`Sign in with ${sso.label}`}>
                        <span className={`font-bold text-xs ${sso.color}`}>{sso.icon}</span>
                        <span className="hidden sm:inline">{sso.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </form>
          </div>

          <p className="text-[9px] text-zinc-700 text-center mt-5 font-mono leading-relaxed">
            PRISM v1.0.0 &middot; SOC 2 Ready &middot; RBAC &middot; Audit Logs &middot; SSO
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default LoginPage;
