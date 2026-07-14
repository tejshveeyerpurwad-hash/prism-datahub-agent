import React, { useState, useCallback, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../services/AuthContext';
import { auth, PrismApiError } from '../services/api';
import { Loader2, Eye, EyeOff, Check, X, AlertTriangle, Shield, BrainCircuit, Activity, ArrowRight, Sparkles } from 'lucide-react';

interface FieldErrors {
  email?: string;
  username?: string;
  password?: string;
  fullName?: string;
}

export const LoginPage: React.FC = () => {
  const { login, register, checkPasswordStrength, error, clearError } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [orgName, setOrgName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [displayError, setDisplayError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [passwordStrength, setPasswordStrength] = useState<{ score: number; label: string; errors: string[] } | null>(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (error) {
      setDisplayError(error);
      clearError();
    }
  }, [error, clearError]);

  useEffect(() => {
    if (isRegister && password.length >= 4) {
      checkPasswordStrength(password).then(setPasswordStrength);
    } else {
      setPasswordStrength(null);
    }
  }, [password, isRegister, checkPasswordStrength]);

  const validateField = useCallback((field: string, value: string): string | undefined => {
    switch (field) {
      case 'email':
        if (!value) return 'Email is required';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address';
        return undefined;
      case 'username':
        if (!value) return 'Username is required';
        if (value.length < 3) return 'Username must be at least 3 characters';
        if (!/^[a-zA-Z0-9_-]+$/.test(value)) return 'Username can only contain letters, numbers, hyphens, and underscores';
        return undefined;
      case 'password':
        if (!value) return 'Password is required';
        if (value.length < 8) return 'Password must be at least 8 characters';
        return undefined;
      case 'fullName':
        if (value && value.length < 2) return 'Name must be at least 2 characters';
        return undefined;
      default:
        return undefined;
    }
  }, []);

  const handleFieldChange = useCallback((field: string, value: string) => {
    setFieldErrors(prev => ({ ...prev, [field]: validateField(field, value) }));
  }, [validateField]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setDisplayError('');

    const errors: FieldErrors = {
      email: validateField('email', email),
      username: isRegister ? validateField('username', username) : undefined,
      password: validateField('password', password),
      fullName: isRegister && fullName ? validateField('fullName', fullName) : undefined,
    };
    setFieldErrors(errors);

    if (Object.values(errors).some(Boolean)) return;

    setLoading(true);
    try {
      if (isRegister) {
        await register(email, username, password, fullName || undefined, orgName || undefined);
      } else {
        await login(email, password, rememberMe);
      }
    } catch (err) {
      const message = err instanceof PrismApiError ? err.message : 'Unable to connect to PRISM services.';
      setDisplayError(message);
    } finally {
      setLoading(false);
    }
  };

  const strengthColors = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-lime-500', 'bg-emerald-500', 'bg-emerald-400'];
  const strengthLabels = ['Very Weak', 'Weak', 'Fair', 'Good', 'Strong', 'Very Strong'];

  const valueCards = [
    {
      icon: Activity,
      title: 'Predict Enterprise Failures',
      description: 'AI-driven anomaly detection across your entire data stack. Catch schema drifts, pipeline failures, and data quality issues before they impact production.',
      color: 'from-violet-500/20 to-indigo-500/20 border-violet-800/40',
      iconColor: 'text-violet-400',
    },
    {
      icon: Shield,
      title: 'Autonomous Remediation',
      description: 'Self-healing pipelines with zero-trust approval gates. PRISM diagnoses, repairs, and verifies autonomously while maintaining full audit trails.',
      color: 'from-indigo-500/20 to-blue-500/20 border-indigo-800/40',
      iconColor: 'text-indigo-400',
    },
    {
      icon: BrainCircuit,
      title: 'Continuous Organizational Learning',
      description: 'Persistent enterprise memory that grows smarter with every incident. Cumulative intelligence eliminates repeat failures and accelerates resolution.',
      color: 'from-blue-500/20 to-cyan-500/20 border-blue-800/40',
      iconColor: 'text-blue-400',
    },
  ];

  return (
    <div className="min-h-screen bg-[#09090b] flex">
      {/* Left: Brand + Value Props */}
      <div className="hidden lg:flex lg:w-1/2 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/40 via-[#09090b] to-[#09090b]" />
        <div className="absolute top-20 left-20 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-20 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl" />

        <div className="relative z-10 flex flex-col justify-center px-16 py-24 max-w-xl">
          {/* Logo */}
          <div className="flex items-center space-x-4 mb-12">
            <div className="h-12 w-12 brand-gradient rounded-xl flex items-center justify-center glow-indigo">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-[0.2em] uppercase">PRISM</h1>
              <p className="text-xs text-zinc-500 font-mono mt-0.5">Autonomous Enterprise Intelligence</p>
            </div>
          </div>

          <h2 className="text-3xl font-semibold text-white leading-tight mb-4">
            Transform your data stack into a{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-blue-400">self-healing intelligence platform</span>
          </h2>

          <p className="text-sm text-zinc-400 leading-relaxed mb-12">
            PRISM integrates with DataHub to continuously monitor, predict, and autonomously resolve
            data pipeline failures, schema drifts, and compliance violations — reducing MTTR by up to 90%.
          </p>

          <div className="space-y-4">
            {valueCards.map((card, i) => {
              const Icon = card.icon;
              return (
                <div
                  key={i}
                  className={`bg-gradient-to-r ${card.color} border rounded-xl p-5 transition-all duration-200 hover:translate-x-1`}
                >
                  <div className="flex items-start space-x-4">
                    <div className={`h-10 w-10 rounded-lg bg-zinc-900/60 border border-zinc-700/50 flex items-center justify-center flex-shrink-0 ${card.iconColor}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-200 mb-1">{card.title}</h3>
                      <p className="text-xs text-zinc-500 leading-relaxed">{card.description}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Trust badges */}
          <div className="mt-12 flex items-center space-x-6 text-[10px] text-zinc-600 font-mono">
            <span>SOC 2 Ready</span>
            <span className="w-1 h-1 rounded-full bg-zinc-700" />
            <span>RBAC</span>
            <span className="w-1 h-1 rounded-full bg-zinc-700" />
            <span>Audit Logs</span>
            <span className="w-1 h-1 rounded-full bg-zinc-700" />
            <span>SSO</span>
          </div>
        </div>
      </div>

      {/* Right: Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="lg:hidden text-center mb-8">
            <div className="h-12 w-12 brand-gradient rounded-xl flex items-center justify-center glow-indigo mx-auto mb-3">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
            <h1 className="text-xl font-bold text-white tracking-[0.2em] uppercase">PRISM</h1>
            <p className="text-xs text-zinc-500 font-mono mt-0.5">Autonomous Enterprise Intelligence</p>
          </div>

          <div className="glass-panel p-8 rounded-2xl">
            {/* Tab toggle */}
            <div className="flex space-x-1 mb-8 bg-zinc-900 rounded-xl p-1" role="tablist" aria-label="Authentication method">
              <button
                role="tab"
                aria-selected={!isRegister}
                onClick={() => { setIsRegister(false); setDisplayError(''); setFieldErrors({}); setSubmitted(false); }}
                className={`flex-1 py-2.5 text-xs font-medium rounded-lg transition-all ${
                  !isRegister ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Sign In
              </button>
              <button
                role="tab"
                aria-selected={isRegister}
                onClick={() => { setIsRegister(true); setDisplayError(''); setFieldErrors({}); setSubmitted(false); }}
                className={`flex-1 py-2.5 text-xs font-medium rounded-lg transition-all ${
                  isRegister ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4" aria-label={isRegister ? 'Registration form' : 'Sign in form'}>
              {/* Email */}
              <div>
                <label htmlFor="login-email" className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono block mb-1.5">
                  Email Address
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); handleFieldChange('email', e.target.value); }}
                  placeholder="you@company.com"
                  required
                  autoComplete="email"
                  disabled={loading}
                  aria-invalid={!!fieldErrors.email}
                  aria-describedby={fieldErrors.email ? 'email-error' : undefined}
                  className={`w-full bg-zinc-950 border rounded-xl px-3.5 py-3 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary transition-colors disabled:opacity-50 ${
                    fieldErrors.email && submitted ? 'border-red-500/60' : 'border-zinc-800'
                  }`}
                />
                {fieldErrors.email && submitted && (
                  <p id="email-error" className="text-[10px] text-red-400 mt-1 font-mono flex items-center space-x-1">
                    <X className="h-3 w-3" /><span>{fieldErrors.email}</span>
                  </p>
                )}
              </div>

              {/* Username (register only) */}
              {isRegister && (
                <div>
                  <label htmlFor="login-username" className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono block mb-1.5">
                    Username
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={e => { setUsername(e.target.value); handleFieldChange('username', e.target.value); }}
                    placeholder="johndoe"
                    required
                    autoComplete="username"
                    disabled={loading}
                    aria-invalid={!!fieldErrors.username}
                    className={`w-full bg-zinc-950 border rounded-xl px-3.5 py-3 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary transition-colors disabled:opacity-50 ${
                      fieldErrors.username && submitted ? 'border-red-500/60' : 'border-zinc-800'
                    }`}
                  />
                  {fieldErrors.username && submitted && (
                    <p className="text-[10px] text-red-400 mt-1 font-mono flex items-center space-x-1">
                      <X className="h-3 w-3" /><span>{fieldErrors.username}</span>
                    </p>
                  )}
                </div>
              )}

              {/* Password */}
              <div>
                <label htmlFor="login-password" className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono block mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => { setPassword(e.target.value); handleFieldChange('password', e.target.value); }}
                    placeholder={isRegister ? 'Create a strong password' : 'Enter your password'}
                    required
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    disabled={loading}
                    aria-invalid={!!fieldErrors.password}
                    className={`w-full bg-zinc-950 border rounded-xl px-3.5 py-3 pr-10 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary transition-colors disabled:opacity-50 ${
                      fieldErrors.password && submitted ? 'border-red-500/60' : 'border-zinc-800'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 transition-colors"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && submitted && (
                  <p className="text-[10px] text-red-400 mt-1 font-mono flex items-center space-x-1">
                    <X className="h-3 w-3" /><span>{fieldErrors.password}</span>
                  </p>
                )}

                {/* Password Strength (register only) */}
                {isRegister && passwordStrength && password.length >= 4 && (
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center space-x-2">
                      <div className="flex-1 h-1.5 bg-zinc-800 rounded-full overflow-hidden flex">
                        {[0, 1, 2, 3, 4, 5].map(i => (
                          <div
                            key={i}
                            className={`flex-1 ${i < passwordStrength.score ? strengthColors[passwordStrength.score] : 'bg-zinc-800'} ${i > 0 ? 'ml-0.5' : ''} rounded-full transition-all duration-300`}
                          />
                        ))}
                      </div>
                      <span className={`text-[10px] font-mono ${
                        passwordStrength.score <= 2 ? 'text-red-400' : passwordStrength.score <= 3 ? 'text-yellow-400' : 'text-emerald-400'
                      }`}>
                        {strengthLabels[passwordStrength.score]}
                      </span>
                    </div>
                    {passwordStrength.errors.length > 0 && (
                      <div className="space-y-0.5">
                        {passwordStrength.errors.map((err, i) => (
                          <p key={i} className="text-[9px] text-zinc-500 font-mono flex items-center space-x-1">
                            <AlertTriangle className="h-2.5 w-2.5 text-zinc-600" />
                            <span>{err}</span>
                          </p>
                        ))}
                      </div>
                    )}
                    {passwordStrength.errors.length === 0 && passwordStrength.score >= 3 && (
                      <p className="text-[9px] text-emerald-500 font-mono flex items-center space-x-1">
                        <Check className="h-2.5 w-2.5" />
                        <span>Strong password</span>
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Forgot password link (login only) */}
              {!isRegister && (
                <div className="flex justify-end">
                  <Link
                    to="/forgot-password"
                    className="text-[10px] text-zinc-500 hover:text-primary transition-colors font-mono"
                  >
                    Forgot password?
                  </Link>
                </div>
              )}

              {/* Full Name (register only) */}
              {isRegister && (
                <div>
                  <label htmlFor="login-fullname" className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono block mb-1.5">
                    Full Name <span className="text-zinc-700">(optional)</span>
                  </label>
                  <input
                    id="login-fullname"
                    type="text"
                    value={fullName}
                    onChange={e => setFullName(e.target.value)}
                    placeholder="John Doe"
                    disabled={loading}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-3 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary transition-colors disabled:opacity-50"
                  />
                </div>
              )}

              {/* Organization (register only) */}
              {isRegister && (
                <div>
                  <label htmlFor="login-org" className="text-[10px] text-zinc-500 uppercase tracking-wider font-mono block mb-1.5">
                    Organization <span className="text-zinc-700">(optional)</span>
                  </label>
                  <input
                    id="login-org"
                    type="text"
                    value={orgName}
                    onChange={e => setOrgName(e.target.value)}
                    placeholder="Acme Corp"
                    disabled={loading}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-3 text-xs text-zinc-300 placeholder-zinc-600 focus:outline-none focus:border-primary transition-colors disabled:opacity-50"
                  />
                </div>
              )}

              {/* Remember Me (login only) */}
              {!isRegister && (
                <div className="flex items-center space-x-2">
                  <input
                    id="login-remember"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={e => setRememberMe(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-zinc-700 bg-zinc-900 text-primary focus:ring-primary/30 focus:ring-offset-0"
                  />
                  <label htmlFor="login-remember" className="text-[10px] text-zinc-500 font-mono cursor-pointer select-none">
                    Remember me for 30 days
                  </label>
                </div>
              )}

              {/* Error display */}
              {displayError && (
                <div className="bg-red-950/40 border border-red-800/40 text-red-400 text-[11px] px-3.5 py-2.5 rounded-xl flex items-start space-x-2" role="alert">
                  <AlertTriangle className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p>{displayError}</p>
                  </div>
                  <button onClick={() => setDisplayError('')} className="text-red-600 hover:text-red-400 transition-colors" aria-label="Dismiss error">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-primary hover:bg-primary/80 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-xs py-3.5 rounded-xl transition-all flex items-center justify-center space-x-2 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:ring-offset-2 focus:ring-offset-zinc-900"
              >
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}</span>
                {!loading && <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
              </button>

              {/* SSO (login only) */}
              {!isRegister && (
                <div className="pt-4">
                  <div className="relative mb-4">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-zinc-800" />
                    </div>
                    <div className="relative flex justify-center">
                      <span className="bg-zinc-900 px-3 text-[10px] text-zinc-600 font-mono">Enterprise SSO</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { provider: 'google', label: 'Google', icon: 'G' },
                      { provider: 'microsoft', label: 'Microsoft', icon: 'M' },
                      { provider: 'github', label: 'GitHub', icon: 'GH' },
                    ].map(sso => (
                      <button
                        key={sso.provider}
                        type="button"
                        onClick={async () => {
                          try {
                            const { auth_url } = await auth.ssoUrl(sso.provider);
                            window.location.href = auth_url;
                          } catch {
                            setDisplayError(`${sso.label} SSO is not configured. Contact your administrator.`);
                          }
                        }}
                        className="flex items-center justify-center space-x-1.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-zinc-200 text-[10px] font-mono py-2.5 rounded-xl transition-all"
                        aria-label={`Sign in with ${sso.label}`}
                      >
                        <span className="font-semibold text-xs">{sso.icon}</span>
                        <span className="hidden sm:inline">{sso.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </form>
          </div>

          <p className="text-[9px] text-zinc-700 text-center mt-6 font-mono leading-relaxed">
            PRISM Autonomous Enterprise Intelligence Operating System v1.0.0
            <br />
            <span className="text-zinc-800">SOC 2 Ready &middot; RBAC &middot; Audit Logs &middot; SSO</span>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
