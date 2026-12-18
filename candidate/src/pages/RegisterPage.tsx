import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { candidateApi } from '../lib/api';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState<'register' | 'otp'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [privacyAccepted, setPrivacyAccepted] = useState(true);
  const [communicationConsent, setCommunicationConsent] = useState(false);
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const { data } = await candidateApi.post('/auth/register', {
        fullName,
        email,
        phone,
        password,
        role: 'candidate',
        termsAccepted,
        privacyAccepted,
        communicationConsent,
      });
      if (data.success) {
        const devOtpHint = data?.data?.devOtp ? ` (Dev OTP: ${data.data.devOtp})` : '';
        setSuccess((data.message || 'Account created. Enter the 6-digit OTP sent to you.') + devOtpHint);
        setStep('otp');
      } else {
        setError(data.message || 'Registration failed');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to register. Check your details.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { data } = await candidateApi.post('/auth/otp/verify', { email, otp });
      if (data.success) {
        setSuccess('OTP verified! Redirecting to login...');
        setTimeout(() => navigate('/login'), 1000);
      } else {
        setError(data.message || 'Invalid OTP');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'OTP verification failed';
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
          {step === 'register' ? 'Create Free Candidate Account' : 'Verify Your OTP'}
        </h1>
        <p className="mt-1 text-sm text-[#5C6460]">
          {step === 'register'
            ? 'Job search & applications are always 100% free. Includes 3-month premium trial.'
            : `Enter the 6-digit OTP sent to ${email}.`}
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
        {success && (
          <div className="mt-4 rounded-lg border border-[#079B55]/30 bg-[#E6F5ED] px-3 py-2 text-xs text-[#056B3C]">
            {success}
          </div>
        )}

        {step === 'register' ? (
          <form onSubmit={handleRegister} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#151515]">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Sharma"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#151515]">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#151515]">Indian Mobile (+91)</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm focus:border-[#079B55] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#151515]">Password (min 8 chars)</label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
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
            <div className="space-y-2 pt-1 text-xs text-[#5C6460]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  required
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                />
                I accept the Terms of Service &amp; Privacy Policy
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={communicationConsent}
                  onChange={(e) => setCommunicationConsent(e.target.checked)}
                />
                Send me job alerts via Email / SMS / WhatsApp
              </label>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#079B55] py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Register Free'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#151515]">6-Digit OTP</label>
              <input
                type="text"
                required
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="mt-1 w-full rounded-lg border border-[#E2E6E3] px-3 py-2 text-sm tracking-widest focus:border-[#079B55] focus:outline-none"
              />
            </div>
            <div className="space-y-2 pt-1 text-xs text-[#5C6460]">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  required
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                />
                I accept the Terms of Service &amp; Privacy Policy
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={communicationConsent}
                  onChange={(e) => setCommunicationConsent(e.target.checked)}
                />
                Send me job alerts via Email / SMS / WhatsApp
              </label>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-[#079B55] py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify OTP'}
            </button>
          </form>
        )}

        <p className="mt-4 text-center text-xs text-[#5C6460]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#079B55]">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
