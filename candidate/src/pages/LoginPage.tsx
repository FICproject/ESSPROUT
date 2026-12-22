import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { candidateApi, setSession } from '../lib/api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectTo = searchParams.get('redirect') || '/dashboard';
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'login') {
        const { data } = await candidateApi.post('/auth/login', { email, password });
        if (data.success && data.data) {
          if (data.data.user?.role !== 'candidate') {
            setError(
              'This portal is exclusively for Candidates. Please use the Employer/HR or Admin portal.'
            );
            return;
          }
          setSession(data.data);
          navigate(redirectTo);
        } else {
          setError(data.message || 'Login failed');
        }
      } else if (mode === 'forgot') {
        const { data } = await candidateApi.post('/auth/forgot-password', { email });
        setInfo(data.message || 'Recovery OTP sent.');
        setMode('reset');
      } else {
        const { data } = await candidateApi.post('/auth/reset-password', {
          email,
          otp,
          newPassword,
        });
        setInfo(data.message || 'Password reset! Sign in now.');
        setMode('login');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Request failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E6E3] bg-white p-8 shadow-sm">
        <Link to="/" className="text-xs font-semibold text-[#079B55] hover:underline">
          ← Back to ESSPROUT
        </Link>
        <h1 className="mt-2 font-serif text-2xl font-bold text-[#151515]">
          {mode === 'login'
            ? 'Candidate Login'
            : mode === 'forgot'
            ? 'Recover Password'
            : 'Reset Password'}
        </h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          {mode === 'login'
            ? 'Sign in to track your applications, saved jobs, and interviews.'
            : 'Enter your registered email and 6-digit recovery OTP.'}
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
        {info && (
          <div className="mt-4 rounded-lg border border-[#079B55]/30 bg-[#E6F5ED] px-3 py-2 text-xs text-[#056B3C]">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#151515]">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
            />
          </div>

          {mode === 'login' && (
            <div>
              <label className="block text-xs font-medium text-[#151515]">Password</label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 pr-10 text-sm focus:border-[#079B55] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#5C6460] hover:text-[#151515]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          )}

          {mode === 'reset' && (
            <>
              <div>
                <label className="block text-xs font-medium text-[#151515]">6-Digit OTP</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#151515]">New Password</label>
                <div className="relative mt-1">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 pr-10 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#5C6460] hover:text-[#151515]"
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-[#079B55] py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : mode === 'forgot'
              ? 'Send Recovery OTP'
              : 'Reset Password'}
          </button>
        </form>

        <div className="mt-4 flex items-center justify-between text-xs text-[#5C6460]">
          <button
            type="button"
            onClick={() => setMode(mode === 'login' ? 'forgot' : 'login')}
            className="font-semibold text-[#079B55]"
          >
            {mode === 'login' ? 'Forgot password?' : 'Back to login'}
          </button>
          <Link to="/register" className="font-semibold text-[#079B55]">
            Create free account
          </Link>
        </div>
      </div>
    </div>
  );
}
