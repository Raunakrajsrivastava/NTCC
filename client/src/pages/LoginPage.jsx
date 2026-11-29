import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, LogIn, AlertCircle, Eye, EyeOff } from 'lucide-react';
import Card, { CardHeader, CardTitle, CardDescription, CardContent } from '../components/common/Card';
import Button from '../components/common/Button';
import { useAuth } from '../hooks/useAuth.js';

const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated } = useAuth();

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Redirect destination after login
  const from = location.state?.from?.pathname || '/dashboard';

  // If already authenticated, redirect straight to dashboard
  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.email.trim() || !formData.password) {
      setError('Please provide both email and password.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      await login(formData.email.trim(), formData.password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full shadow-2xl border-slate-800 bg-slate-900/90 backdrop-blur-xl">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl font-bold text-slate-100">Welcome Back</CardTitle>
        <CardDescription className="text-xs text-slate-400 mt-1">
          Sign in to your Architecture Advisor account
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <p className="text-xs text-rose-300 font-medium">{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email Field */}
          <div className="flex flex-col space-y-1.5 w-full">
            <label htmlFor="login-email" className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>Email Address <span className="text-rose-400">*</span></span>
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-3 text-slate-400 pointer-events-none">
                <Mail className="w-4 h-4" />
              </div>
              <input
                id="login-email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="name@company.com"
                disabled={isLoading}
                required
                autoComplete="email"
                className="w-full bg-slate-950/80 text-slate-100 text-sm rounded-lg border border-slate-800 focus:border-[#35D0BA] focus:ring-2 focus:ring-[#35D0BA]/20 pl-9 pr-3 py-2 transition-all placeholder:text-slate-500 disabled:opacity-50"
              />
            </div>
          </div>

          {/* Password Field */}
          <div className="flex flex-col space-y-1.5 w-full">
            <label htmlFor="login-password" className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>Password <span className="text-rose-400">*</span></span>
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-3 text-slate-400 pointer-events-none">
                <Lock className="w-4 h-4" />
              </div>
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={handleChange}
                placeholder="••••••••"
                disabled={isLoading}
                required
                autoComplete="current-password"
                className="w-full bg-slate-950/80 text-slate-100 text-sm rounded-lg border border-slate-800 focus:border-[#35D0BA] focus:ring-2 focus:ring-[#35D0BA]/20 pl-9 pr-10 py-2 transition-all placeholder:text-slate-500 disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 text-slate-400 hover:text-slate-200 focus:outline-none transition-colors"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Sign In Submit Button */}
          <Button
            type="submit"
            variant="primary"
            icon={LogIn}
            className="w-full mt-2"
            isLoading={isLoading}
            disabled={isLoading}
            id="login-submit"
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </Button>
        </form>

        {/* Register Navigation Link */}
        <div className="pt-2 text-center text-xs text-slate-400 border-t border-slate-800/80">
          Don't have an account?{' '}
          <Link to="/register" className="text-[#35D0BA] hover:text-[#36BFC7] font-semibold transition-colors">
            Register here
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};

export default LoginPage;
