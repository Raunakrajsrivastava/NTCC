import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Mail, Lock, UserPlus, AlertCircle, Eye, EyeOff } from 'lucide-react';
import Card, { CardHeader, CardTitle, CardDescription, CardContent } from '../components/common/Card';
import Button from '../components/common/Button';
import { useAuth } from '../hooks/useAuth.js';

const RegisterPage = () => {
  const navigate = useNavigate();
  const { register, isAuthenticated } = useAuth();

  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [globalError, setGlobalError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // If already authenticated, redirect straight to dashboard
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (errors[e.target.name]) {
      setErrors({ ...errors, [e.target.name]: '' });
    }
    if (globalError) setGlobalError('');
  };

  const validate = () => {
    const newErrors = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      newErrors.name = 'Name must be at least 2 characters.';
    }
    if (!/^\S+@\S+\.\S+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address.';
    }
    if (formData.password.length < 6) {
      newErrors.password = 'Password must be at least 6 characters.';
    }
    return newErrors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationErrors = validate();
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsLoading(true);
    setGlobalError('');

    try {
      await register(formData.name.trim(), formData.email.trim(), formData.password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setGlobalError(err.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Card className="w-full shadow-2xl border-slate-800 bg-slate-900/90 backdrop-blur-xl">
      <CardHeader className="text-center pb-4">
        <CardTitle className="text-xl font-bold text-slate-100">Create Account</CardTitle>
        <CardDescription className="text-xs text-slate-400 mt-1">
          Join ArchAdvisor to evaluate stacks and generate blueprints
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {globalError && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-lg flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <p className="text-xs text-rose-300 font-medium">{globalError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Full Name */}
          <div className="flex flex-col space-y-1.5 w-full">
            <label htmlFor="register-name" className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>Full Name <span className="text-rose-400">*</span></span>
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-3 text-slate-400 pointer-events-none">
                <User className="w-4 h-4" />
              </div>
              <input
                id="register-name"
                name="name"
                type="text"
                value={formData.name}
                onChange={handleChange}
                placeholder="Alex Johnson"
                disabled={isLoading}
                required
                autoComplete="name"
                className={`w-full bg-slate-950/80 text-slate-100 text-sm rounded-lg border pl-9 pr-3 py-2 transition-all placeholder:text-slate-500 disabled:opacity-50 ${
                  errors.name ? 'border-rose-500/80 focus:border-rose-500' : 'border-slate-800 focus:border-[#35D0BA] focus:ring-2 focus:ring-[#35D0BA]/20'
                }`}
              />
            </div>
            {errors.name && <p className="text-xs text-rose-400 mt-1">{errors.name}</p>}
          </div>

          {/* Email Address */}
          <div className="flex flex-col space-y-1.5 w-full">
            <label htmlFor="register-email" className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>Email Address <span className="text-rose-400">*</span></span>
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-3 text-slate-400 pointer-events-none">
                <Mail className="w-4 h-4" />
              </div>
              <input
                id="register-email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="alex@company.com"
                disabled={isLoading}
                required
                autoComplete="email"
                className={`w-full bg-slate-950/80 text-slate-100 text-sm rounded-lg border pl-9 pr-3 py-2 transition-all placeholder:text-slate-500 disabled:opacity-50 ${
                  errors.email ? 'border-rose-500/80 focus:border-rose-500' : 'border-slate-800 focus:border-[#35D0BA] focus:ring-2 focus:ring-[#35D0BA]/20'
                }`}
              />
            </div>
            {errors.email && <p className="text-xs text-rose-400 mt-1">{errors.email}</p>}
          </div>

          {/* Password */}
          <div className="flex flex-col space-y-1.5 w-full">
            <label htmlFor="register-password" className="text-xs font-medium text-slate-300 flex items-center justify-between">
              <span>Password <span className="text-rose-400">*</span></span>
            </label>
            <div className="relative flex items-center">
              <div className="absolute left-3 text-slate-400 pointer-events-none">
                <Lock className="w-4 h-4" />
              </div>
              <input
                id="register-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                value={formData.password}
                onChange={handleChange}
                placeholder="Min. 6 characters"
                disabled={isLoading}
                required
                autoComplete="new-password"
                className={`w-full bg-slate-950/80 text-slate-100 text-sm rounded-lg border pl-9 pr-10 py-2 transition-all placeholder:text-slate-500 disabled:opacity-50 ${
                  errors.password ? 'border-rose-500/80 focus:border-rose-500' : 'border-slate-800 focus:border-[#35D0BA] focus:ring-2 focus:ring-[#35D0BA]/20'
                }`}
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
            {errors.password && <p className="text-xs text-rose-400 mt-1">{errors.password}</p>}
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            variant="primary"
            icon={UserPlus}
            className="w-full mt-2"
            isLoading={isLoading}
            disabled={isLoading}
            id="register-submit"
          >
            {isLoading ? 'Creating Account...' : 'Create Account'}
          </Button>
        </form>

        {/* Login Navigation Link */}
        <div className="pt-2 text-center text-xs text-slate-400 border-t border-slate-800/80">
          Already have an account?{' '}
          <Link to="/login" className="text-[#35D0BA] hover:text-[#36BFC7] font-semibold transition-colors">
            Sign In
          </Link>
        </div>
      </CardContent>
    </Card>
  );
};

export default RegisterPage;
