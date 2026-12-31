import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { candidateApi, setSession } from '../lib/api';
import { openRazorpayCheckout } from '../lib/razorpay';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedPlan =
    searchParams.get('plan') || localStorage.getItem('essprout_selected_plan') || 'candidate_free';
  const isPremium = selectedPlan === 'candidate_premium';

  const [planDetails, setPlanDetails] = useState<{
    name?: string;
    totalPriceINR?: number;
    basePriceINR?: number;
    priceMonthlyINR?: number;
    validityDays?: number;
  } | null>(null);

  const planName = planDetails?.name || (isPremium ? 'Premium Plan' : 'Free Plan');
  const planPrice = Number(
    planDetails?.totalPriceINR ??
      planDetails?.basePriceINR ??
      planDetails?.priceMonthlyINR ??
      (isPremium ? 299 : 0)
  );
  const planDays = Number(planDetails?.validityDays ?? (isPremium ? 30 : 0));

  useEffect(() => {
    candidateApi
      .get('/payments/plans?audience=candidate', { timeout: 8000 })
      .then((res) => {
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        const matched = list.find((p: { code?: string }) => p.code === selectedPlan);
        if (matched) setPlanDetails(matched);
      })
      .catch(() => {});
  }, [selectedPlan]);

  const [step, setStep] = useState<'register' | 'otp' | 'payment' | 'success'>('register');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [privacyAccepted, setPrivacyAccepted] = useState(true);
  const [communicationConsent, setCommunicationConsent] = useState(false);
  const [otp, setOtp] = useState('');
  const [paymentId, setPaymentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    const cleanedName = fullName.trim();
    if (cleanedName.length < 2 || !/^[A-Za-z][A-Za-z\s.'-]*$/.test(cleanedName)) {
      setError('Please enter a valid full name (letters and spaces only).');
      return;
    }
    const cleanedPhone = phone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(cleanedPhone)) {
      setError('Please enter a valid 10-digit Indian mobile number starting with 6–9.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const { data } = await candidateApi.post('/auth/register', {
        fullName: cleanedName,
        email: email.trim(),
        phone: cleanedPhone,
        password,
        role: 'candidate',
        termsAccepted,
        privacyAccepted,
        communicationConsent,
      });
      if (data.success) {
        const mockOtp = data?.data?.devOtp;
        setSuccess(
          mockOtp
            ? `Account registered successfully. Use the mock OTP below to verify your account. (Mock OTP: ${mockOtp})`
            : data.message || 'Account registered. Please verify your OTP.'
        );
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
        if (isPremium) {
          try {
            const { data: loginRes } = await candidateApi.post('/auth/login', { email, password });
            if (loginRes?.data?.accessToken) {
              setSession(loginRes.data);
            }
          } catch {
            // User can still retry login/payment
          }
          setSuccess(`OTP verified! Please complete your ${planName} payment (₹${planPrice}).`);
          setStep('payment');
        } else {
          setSuccess('Account activated! Redirecting to login...');
          setTimeout(() => navigate('/login'), 1000);
        }
      } else {
        setError('Invalid OTP. Please try again.');
      }
    } catch {
      setError('Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handlePremiumPayment() {
    setLoading(true);
    setError(null);
    try {
      if (email && password) {
        try {
          const { data: loginRes } = await candidateApi.post('/auth/login', { email, password });
          if (loginRes?.data?.accessToken) {
            setSession(loginRes.data);
          }
        } catch {
          // continue with existing session if present
        }
      }
      const { data: cfgRes } = await candidateApi.get('/payments/razorpay/config');
      const keyId = cfgRes?.data?.keyId;
      if (!cfgRes?.data?.configured || !keyId) {
        setError('Razorpay is not configured yet in backend/.env.');
        setLoading(false);
        return;
      }

      const { data: orderRes } = await candidateApi.post('/payments/razorpay/order', {
        amountINR: planPrice,
        purpose: selectedPlan,
        planCode: selectedPlan,
        planName,
        billingCycle: 'monthly',
        validityDays: planDays,
        receipt: `cand_prem_${Date.now()}`.slice(0, 40),
        notes: { planCode: selectedPlan, email },
      });
      const rzpOrder = orderRes?.data;
      if (!rzpOrder?.id) {
        setError('Could not create Razorpay order. Please retry.');
        setLoading(false);
        return;
      }

      await openRazorpayCheckout({
        keyId,
        orderId: rzpOrder.id,
        amountPaise: rzpOrder.amount || Math.round(planPrice * 100),
        description: `ESSPROUT ${planName}${planDays > 0 ? ` (${planDays} Days)` : ''}`,
        prefill: { name: fullName, email, contact: phone },
        onSuccess: async (resp) => {
          try {
            await candidateApi.post('/payments/verify', {
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            setPaymentId(resp.razorpay_payment_id);
            setStep('success');
            setError(null);
          } catch {
            setError(
              `Payment received (${resp.razorpay_payment_id}), but verification failed. Please contact support or retry.`
            );
          } finally {
            setLoading(false);
          }
        },
        onDismiss: () => {
          setError('Payment was cancelled. You can retry anytime without registering again.');
          setLoading(false);
        },
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message ||
        (err as { message?: string })?.message ||
        'Could not initiate payment. Please retry.';
      setError(msg);
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] px-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E6E3] bg-white p-8 shadow-sm">
        <Link to="/plans/candidate" className="text-xs font-semibold text-[#079B55] hover:underline">
          ← Back to Plans
        </Link>
        <h1 className="mt-2 font-serif text-2xl font-bold text-[#151515]">
          {step === 'register'
            ? isPremium
              ? 'Register for Premium Plan'
              : 'Create Free Candidate Account'
            : step === 'otp'
            ? 'Verify Your OTP'
            : step === 'payment'
            ? 'Complete Premium Payment'
            : 'Payment Successful!'}
        </h1>
        {step === 'register' && (
          <div className="mt-2 inline-block rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
            {planPrice <= 0
              ? `Selected Plan: ${planName} — ₹0`
              : `Selected Plan: ${planName} — ₹${planPrice}${planDays > 0 ? ` (${planDays} Days)` : ''}`}
          </div>
        )}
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
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value.replace(/[^A-Za-z\s.'-]/g, ''))}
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
                inputMode="numeric"
                required
                maxLength={10}
                pattern="[6-9][0-9]{9}"
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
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
            <div>
              <label className="block text-xs font-medium text-[#151515]">Confirm Password</label>
              <div className="relative mt-1">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#E2E6E3] px-3 py-2 pr-10 text-sm focus:border-[#079B55] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#5C6460] hover:text-[#151515]"
                >
                  {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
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
        ) : step === 'otp' ? (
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
        ) : step === 'payment' ? (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 text-xs text-[#151515]">
              <div className="flex justify-between">
                <span className="text-[#5C6460]">Plan</span>
                <span className="font-semibold">{planName}</span>
              </div>
              <div className="mt-2 flex justify-between">
                <span className="text-[#5C6460]">Amount</span>
                <span className="font-bold text-[#056B3C]">₹{planPrice}</span>
              </div>
              <div className="mt-2 flex justify-between">
                <span className="text-[#5C6460]">Validity</span>
                <span className="font-semibold">{planDays > 0 ? `${planDays} Days` : 'Lifetime'}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={handlePremiumPayment}
              disabled={loading}
              className="w-full rounded-lg bg-[#079B55] py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50"
            >
              {loading
                ? 'Opening Razorpay...'
                : error
                  ? `Retry Payment (₹${planPrice})`
                  : `Pay ₹${planPrice} with Razorpay`}
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-14 w-14 text-[#079B55]" />
            <p className="text-sm font-semibold text-[#151515]">{planName} Activated</p>
            <div className="rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] p-4 text-left text-xs text-[#151515]">
              <div className="flex justify-between">
                <span className="text-[#5C6460]">Amount Paid</span>
                <span className="font-bold">₹{planPrice}</span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-[#5C6460]">Subscription Validity</span>
                <span className="font-semibold">{planDays > 0 ? `${planDays} Days` : 'Lifetime'}</span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-[#5C6460]">Payment Status</span>
                <span className="font-semibold text-[#056B3C]">Successful</span>
              </div>
              {paymentId && (
                <div className="mt-1.5 flex justify-between">
                  <span className="text-[#5C6460]">Payment ID</span>
                  <span className="font-mono text-[11px]">{paymentId}</span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="w-full rounded-lg bg-[#079B55] py-2.5 text-sm font-semibold text-white hover:bg-[#056B3C]"
            >
              Continue to Login
            </button>
          </div>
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
