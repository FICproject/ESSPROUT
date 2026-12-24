import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Building2, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { formatINR } from '@essprout/utils';
import { candidateApi, setSession } from '../lib/api';
import { openRazorpayCheckout } from '../lib/razorpay';

const EMPLOYER_PORTAL_URL = import.meta.env.VITE_EMPLOYER_URL || 'http://localhost:3001';

export default function EmployerRegisterPage() {
  const [searchParams] = useSearchParams();
  const selectedPlanCode =
    searchParams.get('plan') || localStorage.getItem('essprout_selected_plan') || '';

  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [step, setStep] = useState<'register' | 'otp' | 'payment' | 'done'>('register');
  const [companyName, setCompanyName] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [paymentId, setPaymentId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedPlanCode) return;
    candidateApi
      .get('/payments/plans?audience=employer')
      .then((res) => {
        const list: any[] = res.data?.data ?? [];
        const match = list.find((p) => p.code === selectedPlanCode) || null;
        setSelectedPlan(match);
      })
      .catch(() => null);
  }, [selectedPlanCode]);

  const basePrice = Number(selectedPlan?.basePriceINR ?? selectedPlan?.priceMonthlyINR ?? 0);
  const gstAmount = selectedPlan?.gstApplicable
    ? Number(
        selectedPlan?.gstAmountINR ??
          Math.round((basePrice * Number(selectedPlan?.gstPercent ?? 18)) / 100)
      )
    : 0;
  const totalPayable = Number(selectedPlan?.totalPriceINR ?? basePrice + gstAmount);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Phone number must be 10 digits starting with 6, 7, 8, or 9.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const { data } = await candidateApi.post('/auth/register', {
        fullName,
        email,
        phone,
        password,
        role: 'company_owner',
        companyName,
        logoUrl: logoUrl || undefined,
        termsAccepted: true,
        privacyAccepted: true,
      });
      if (data?.success) {
        const devOtpHint = data?.data?.devOtp ? ` (Dev OTP: ${data.data.devOtp})` : '';
        setInfo((data.message || 'Employer account created. Verify your 6-digit OTP.') + devOtpHint);
        setStep('otp');
      } else {
        setError(data?.message || 'Registration failed.');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to register employer account. Please verify your details.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { data } = await candidateApi.post('/auth/otp/verify', { email, otp });
      if (data?.success) {
        if (selectedPlan && totalPayable > 0) {
          try {
            const { data: loginRes } = await candidateApi.post('/auth/login', { email, password });
            if (loginRes?.data?.accessToken) {
              setSession(loginRes.data);
            }
          } catch {
            // Pending approval blocks login; payment order can still be attempted
          }
          setInfo('OTP verified! Please complete your plan payment to submit for Admin approval.');
          setStep('payment');
        } else {
          setInfo('Account verified! Your registration is pending Super Admin approval.');
          setStep('done');
        }
      } else {
        setError(data?.message || 'Invalid OTP.');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'OTP verification failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handlePlanPayment() {
    setError(null);
    setLoading(true);
    try {
      const { data: cfgRes } = await candidateApi.get('/payments/razorpay/config');
      const keyId = cfgRes?.data?.keyId;
      if (!cfgRes?.data?.configured || !keyId) {
        setError('Razorpay is not configured yet in backend/.env.');
        setLoading(false);
        return;
      }

      const { data: orderRes } = await candidateApi.post('/payments/razorpay/order', {
        amountINR: totalPayable,
        receipt: `emp_reg_${Date.now()}`.slice(0, 40),
        notes: { planCode: selectedPlanCode, companyName, email },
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
        amountPaise: rzpOrder.amount || Math.round(totalPayable * 100),
        description: `${selectedPlan?.name || 'Employer Plan'} (${selectedPlan?.validityDays ?? 30} Days)`,
        prefill: { name: fullName, email, contact: phone },
        onSuccess: async (resp) => {
          try {
            await candidateApi.post('/payments/verify', {
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            setPaymentId(resp.razorpay_payment_id);
            setInfo('Payment successful! Registration submitted for Super Admin approval.');
            setStep('done');
          } catch {
            setError(
              `Payment received (${resp.razorpay_payment_id}), but verification failed. Please contact support.`
            );
          } finally {
            setLoading(false);
          }
        },
        onDismiss: () => {
          setError('Payment cancelled. You can retry without registering again.');
          setLoading(false);
        },
      });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data
          ?.message ||
        (err as { message?: string })?.message ||
        'Could not initiate payment.';
      setError(msg);
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] px-4 py-10 text-[#151515]">
      <div className="w-full max-w-lg rounded-3xl border border-[#E2E6E3] bg-white p-8 shadow-[0_20px_60px_rgba(21,21,21,0.08)]">
        <div className="flex items-center justify-between">
          <Link to="/plans/employer" className="text-xs font-semibold text-[#079B55] hover:underline">
            ← Back
          </Link>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <img
            src="/essprout-logo.jpg"
            alt="ESSPROUT"
            className="h-11 w-11 shrink-0 rounded-xl bg-white object-contain"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#079B55]">
              ESSPROUT for Employers
            </p>
            <h1 className="font-serif text-2xl font-bold text-[#151515]">
              {step === 'register'
                ? 'Register Your Company'
                : step === 'otp'
                ? 'Verify Employer OTP'
                : 'Registration Complete'}
            </h1>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {error}
          </div>
        )}
        {info && (
          <div className="mt-4 rounded-xl border border-[#079B55]/30 bg-[#E6F5ED] px-3.5 py-2.5 text-xs text-[#056B3C]">
            {info}
          </div>
        )}

        {step === 'register' && (
          <form onSubmit={handleRegister} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Company Name</label>
                <input
                  type="text"
                  required
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme Technologies Pvt. Ltd."
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm focus:border-[#079B55] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">
                  Contact Person Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Vikramaditya Rao"
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm focus:border-[#079B55] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Business Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hiring@company.com"
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm focus:border-[#079B55] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Phone Number</label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  pattern="[6-9][0-9]{9}"
                  title="Enter a valid 10-digit mobile number starting with 6-9"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="9876543210"
                  className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm focus:border-[#079B55] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#151515]">
                Company Logo (optional)
              </label>
              <div className="mt-1 flex items-center gap-3">
                {logoUrl && (
                  <img
                    src={logoUrl}
                    alt="Company logo preview"
                    className="h-10 w-10 shrink-0 rounded-lg border border-[#E2E6E3] object-contain p-0.5"
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setLogoUrl(String(reader.result || ''));
                    reader.readAsDataURL(file);
                  }}
                  className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-[#E6F5ED] file:px-3 file:py-1 file:text-xs file:font-semibold file:text-[#056B3C]"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-[#151515]">Password</label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Min 8 characters"
                    className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 pr-10 text-sm focus:border-[#079B55] focus:outline-none"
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
                <label className="block text-xs font-semibold text-[#151515]">
                  Confirm Password
                </label>
                <div className="relative mt-1">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 pr-10 text-sm focus:border-[#079B55] focus:outline-none"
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
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#079B55] py-3 text-sm font-semibold text-white transition hover:bg-[#056B3C] disabled:opacity-50"
            >
              {loading ? 'Registering Company...' : 'Register as Employer'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <p className="text-xs text-[#5C6460]">
              Enter the 6-digit verification OTP sent to <strong>{email}</strong>.
            </p>
            <input
              type="text"
              required
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="123456"
              className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm tracking-widest focus:border-[#079B55] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#079B55] py-3 text-sm font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50"
            >
              {loading ? 'Verifying...' : 'Verify OTP'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-6 space-y-4 text-center">
            <p className="text-sm text-[#5C6460]">
              Your company <strong>{companyName}</strong> has been registered. Sign in at the
              Employer Portal to complete verification and start hiring.
            </p>
            <a
              href={EMPLOYER_PORTAL_URL}
              className="inline-flex w-full items-center justify-center rounded-xl bg-[#079B55] py-3 text-sm font-semibold text-white hover:bg-[#056B3C]"
            >
              Go to Employer Login
            </a>
          </div>
        )}

        <p className="mt-5 text-center text-xs text-[#5C6460]">
          Already registered as an employer?{' '}
          <a href={EMPLOYER_PORTAL_URL} className="font-semibold text-[#079B55] hover:underline">
            Log in to Employer Portal
          </a>
        </p>
      </div>
    </div>
  );
}
