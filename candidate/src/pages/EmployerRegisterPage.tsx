import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Eye, EyeOff, FileText, Pencil } from 'lucide-react';
import { formatINR } from '@essprout/utils';
import { candidateApi, setSession } from '../lib/api';
import { openRazorpayCheckout } from '../lib/razorpay';

const isLocalHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
const EMPLOYER_PORTAL_URL =
  import.meta.env.VITE_EMPLOYER_URL ||
  (isLocalHost ? 'http://localhost:3001' : 'https://essprout-employer.vercel.app');

const COMPANY_TYPES = [
  'Private Limited',
  'Public Limited',
  'Partnership',
  'LLP',
  'Proprietorship',
  'Startup',
  'Other',
];

const INDUSTRIES = [
  'IT & Software',
  'Healthcare',
  'Banking & Finance',
  'Education',
  'Manufacturing',
  'Retail & E-commerce',
  'Construction',
  'Telecommunications',
  'Hospitality',
  'Other',
];

const COMPANY_SIZES = ['1-10', '11-50', '51-200', '201-500', '500+'];

const STEPS = [
  { num: 1, label: 'Company Info' },
  { num: 2, label: 'Owner Info' },
  { num: 3, label: 'Address' },
  { num: 4, label: 'Business & Docs' },
  { num: 5, label: 'Review' },
];

export default function EmployerRegisterPage() {
  const [searchParams] = useSearchParams();
  const selectedPlanCode =
    searchParams.get('plan') || localStorage.getItem('essprout_selected_plan') || '';

  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [stage, setStage] = useState<'form' | 'otp' | 'payment' | 'done'>('form');
  const [formStep, setFormStep] = useState(1);

  // Step 1: Company Info
  const [companyName, setCompanyName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [companyType, setCompanyType] = useState('Private Limited');
  const [industry, setIndustry] = useState('IT & Software');
  const [website, setWebsite] = useState('');
  const [officialCompanyEmail, setOfficialCompanyEmail] = useState('');
  const [companyContactNumber, setCompanyContactNumber] = useState('');
  const [yearOfEstablishment, setYearOfEstablishment] = useState('');
  const [companySize, setCompanySize] = useState('11-50');
  const [description, setDescription] = useState('');

  // Step 2: Owner Info
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [ownerDesignation, setOwnerDesignation] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Step 3: Address Info
  const [doorBuilding, setDoorBuilding] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [country, setCountry] = useState('India');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [pinCode, setPinCode] = useState('');

  // Step 4: Additional Business Info & Docs
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [aboutCompany, setAboutCompany] = useState('');
  const [regCertName, setRegCertName] = useState('');
  const [gstCertName, setGstCertName] = useState('');
  const [otherDocName, setOtherDocName] = useState('');

  // Step 5: Review
  const [accuracyConfirmed, setAccuracyConfirmed] = useState(false);

  // OTP / Payment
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

  function validateStep(step: number): boolean {
    setError(null);
    if (step === 1) {
      if (!companyName.trim()) {
        setError('Company Name is required.');
        return false;
      }
      if (!officialCompanyEmail.trim()) {
        setError('Official Company Email is required.');
        return false;
      }
      if (!companyContactNumber.trim()) {
        setError('Company Contact Number is required.');
        return false;
      }
    }
    if (step === 2) {
      if (!fullName.trim() || !email.trim()) {
        setError('Owner Name and Email Address are required.');
        return false;
      }
      if (!/^[6-9]\d{9}$/.test(phone)) {
        setError('Owner mobile number must be 10 digits starting with 6, 7, 8, or 9.');
        return false;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return false;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return false;
      }
    }
    if (step === 3) {
      if (!streetAddress.trim() || !stateName.trim() || !city.trim() || !pinCode.trim()) {
        setError('Street Address, State, City, and Pincode are required.');
        return false;
      }
    }
    return true;
  }

  function handleNext() {
    if (validateStep(formStep)) {
      setFormStep((prev) => Math.min(5, prev + 1));
    }
  }

  async function handleSubmitRegistration() {
    if (!accuracyConfirmed) {
      setError('Please confirm that the provided company information is accurate.');
      return;
    }
    setError(null);
    setInfo(null);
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
        registrationNumber,
        gstNumber,
        companyType,
        industry,
        website,
        officialCompanyEmail,
        companyContactNumber,
        yearOfEstablishment,
        companySize,
        description,
        ownerDesignation,
        doorBuilding,
        streetAddress,
        country,
        state: stateName,
        district,
        city,
        pinCode,
        linkedinUrl,
        aboutCompany,
        fullRegistration: true,
        termsAccepted: true,
        privacyAccepted: true,
      });
      if (data?.success) {
        const devOtpHint = data?.data?.devOtp ? ` (Dev OTP: ${data.data.devOtp})` : '';
        setInfo((data.message || 'Employer account created. Verify your 6-digit OTP.') + devOtpHint);
        setStage('otp');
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
            if (loginRes?.data?.accessToken) setSession(loginRes.data);
          } catch {
            // Pending approval blocks login
          }
          setInfo('OTP verified! Please complete your plan payment to submit for Super Admin review.');
          setStage('payment');
        } else {
          setInfo('OTP verified! Your registration has been submitted for Super Admin review.');
          setStage('done');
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
        purpose: 'company_subscription',
        planId: selectedPlan?._id,
        planCode: selectedPlanCode,
        planName: selectedPlan?.name,
        billingCycle: 'monthly',
        validityDays: selectedPlan?.validityDays ?? 30,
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
            setStage('done');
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

  const inputCls =
    'mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm focus:border-[#079B55] focus:outline-none';

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F8F6] px-4 py-10 text-[#151515]">
      <div className="w-full max-w-3xl rounded-3xl border border-[#E2E6E3] bg-white p-8 shadow-[0_20px_60px_rgba(21,21,21,0.08)]">
        <div className="flex items-center justify-between">
          <Link to="/plans/employer" className="text-xs font-semibold text-[#079B55] hover:underline">
            ← Back to Plans
          </Link>
          {selectedPlan && (
            <span className="rounded-full bg-[#E6F5ED] px-3 py-1 text-[11px] font-semibold text-[#056B3C]">
              Plan: {selectedPlan.name} ({formatINR(totalPayable)})
            </span>
          )}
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
              {stage === 'form'
                ? 'Company Registration'
                : stage === 'otp'
                ? 'Verify Employer OTP'
                : stage === 'payment'
                ? 'Complete Plan Payment'
                : 'Registration Submitted'}
            </h1>
          </div>
        </div>

        {stage === 'form' && (
          <div className="mt-5 flex flex-wrap gap-2">
            {STEPS.map((s) => (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num < formStep || validateStep(formStep)) setFormStep(s.num);
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  formStep === s.num
                    ? 'bg-[#079B55] text-white'
                    : formStep > s.num
                    ? 'bg-[#E6F5ED] text-[#056B3C]'
                    : 'bg-[#F7F8F6] text-[#5C6460]'
                }`}
              >
                {s.num}. {s.label}
              </button>
            ))}
          </div>
        )}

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

        {stage === 'form' && (
          <div className="mt-6 space-y-4">
            {/* Step 1: Company Info */}
            {formStep === 1 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold">Company Name *</label>
                  <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Acme Technologies Pvt. Ltd." className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Company Logo</label>
                  <div className="mt-1 flex items-center gap-2">
                    {logoUrl && (
                      <img src={logoUrl} alt="Logo" className="h-10 w-10 rounded-lg border border-[#E2E6E3] object-contain p-0.5" />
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
                      className="w-full rounded-xl border border-[#E2E6E3] px-2.5 py-2 text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-[#E6F5ED] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#056B3C]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold">Company Registration Number</label>
                  <input value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} placeholder="CIN / LLPIN" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">GST Number</label>
                  <input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} placeholder="22AAAAA0000A1Z5" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Company Type</label>
                  <select value={companyType} onChange={(e) => setCompanyType(e.target.value)} className={inputCls}>
                    {COMPANY_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold">Industry / Business Category</label>
                  <select value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputCls}>
                    {INDUSTRIES.map((ind) => (
                      <option key={ind} value={ind}>{ind}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold">Company Website</label>
                  <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://company.com" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Official Company Email *</label>
                  <input type="email" value={officialCompanyEmail} onChange={(e) => setOfficialCompanyEmail(e.target.value)} placeholder="hr@company.com" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Company Contact Number *</label>
                  <input value={companyContactNumber} onChange={(e) => setCompanyContactNumber(e.target.value)} placeholder="9876543210" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Year of Establishment</label>
                  <input type="number" value={yearOfEstablishment} onChange={(e) => setYearOfEstablishment(e.target.value)} placeholder="2020" className={inputCls} />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold">Company Size (Number of Employees)</label>
                  <select value={companySize} onChange={(e) => setCompanySize(e.target.value)} className={inputCls}>
                    {COMPANY_SIZES.map((sz) => (
                      <option key={sz} value={sz}>{sz} Employees</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold">Company Description</label>
                  <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Brief description of your company..." className={inputCls} />
                </div>
              </div>
            )}

            {/* Step 2: Owner Info */}
            {formStep === 2 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold">Owner Full Name *</label>
                  <input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Vikramaditya Rao" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Owner Email Address *</label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="owner@company.com" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Owner Mobile Number *</label>
                  <input maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="9876543210" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Designation</label>
                  <input value={ownerDesignation} onChange={(e) => setOwnerDesignation(e.target.value)} placeholder="Founder / Director" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Password *</label>
                  <div className="relative mt-1">
                    <input type={showPassword ? 'text' : 'password'} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 8 characters" className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 pr-10 text-sm focus:border-[#079B55] focus:outline-none" />
                    <button type="button" onClick={() => setShowPassword((p) => !p)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#5C6460]">
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold">Confirm Password *</label>
                  <div className="relative mt-1">
                    <input type={showConfirmPassword ? 'text' : 'password'} minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter password" className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 pr-10 text-sm focus:border-[#079B55] focus:outline-none" />
                    <button type="button" onClick={() => setShowConfirmPassword((p) => !p)} className="absolute inset-y-0 right-0 flex items-center pr-3 text-[#5C6460]">
                      {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Address Info */}
            {formStep === 3 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold">Door Number / Building Name</label>
                  <input value={doorBuilding} onChange={(e) => setDoorBuilding(e.target.value)} placeholder="No. 12, Tech Park" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Street Address *</label>
                  <input value={streetAddress} onChange={(e) => setStreetAddress(e.target.value)} placeholder="MG Road" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Country</label>
                  <input value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">State *</label>
                  <input value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="Karnataka" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">District</label>
                  <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Bengaluru Urban" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">City *</label>
                  <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Bengaluru" className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">Pincode *</label>
                  <input value={pinCode} onChange={(e) => setPinCode(e.target.value)} placeholder="560001" className={inputCls} />
                </div>
              </div>
            )}

            {/* Step 4: Business & Docs */}
            {formStep === 4 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold">LinkedIn Company Profile</label>
                  <input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://linkedin.com/company/..." className={inputCls} />
                </div>
                <div>
                  <label className="block text-xs font-semibold">About Company</label>
                  <textarea rows={3} value={aboutCompany} onChange={(e) => setAboutCompany(e.target.value)} placeholder="Company mission, culture, and achievements..." className={inputCls} />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E2E6E3] p-3">
                    <label className="block text-xs font-semibold">Registration Certificate</label>
                    <input type="file" accept=".pdf,image/*" onChange={(e) => setRegCertName(e.target.files?.[0]?.name || '')} className="mt-2 w-full text-[11px]" />
                    {regCertName && <p className="mt-1 flex items-center gap-1 text-[11px] text-[#056B3C]"><FileText className="h-3 w-3" />{regCertName}</p>}
                  </div>
                  <div className="rounded-xl border border-[#E2E6E3] p-3">
                    <label className="block text-xs font-semibold">GST Certificate</label>
                    <input type="file" accept=".pdf,image/*" onChange={(e) => setGstCertName(e.target.files?.[0]?.name || '')} className="mt-2 w-full text-[11px]" />
                    {gstCertName && <p className="mt-1 flex items-center gap-1 text-[11px] text-[#056B3C]"><FileText className="h-3 w-3" />{gstCertName}</p>}
                  </div>
                  <div className="rounded-xl border border-[#E2E6E3] p-3">
                    <label className="block text-xs font-semibold">Other Supporting Doc</label>
                    <input type="file" accept=".pdf,image/*" onChange={(e) => setOtherDocName(e.target.files?.[0]?.name || '')} className="mt-2 w-full text-[11px]" />
                    {otherDocName && <p className="mt-1 flex items-center gap-1 text-[11px] text-[#056B3C]"><FileText className="h-3 w-3" />{otherDocName}</p>}
                  </div>
                </div>
              </div>
            )}

            {/* Step 5: Review */}
            {formStep === 5 && (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[#151515]">Company Information</h3>
                    <button type="button" onClick={() => setFormStep(1)} className="inline-flex items-center gap-1 font-semibold text-[#079B55]"><Pencil className="h-3 w-3" /> Edit</button>
                  </div>
                  <p className="mt-1 text-[#5C6460]">{companyName} • {companyType} • {industry} • {companySize} Employees</p>
                  <p className="text-[#5C6460]">{officialCompanyEmail} • {companyContactNumber}</p>
                </div>
                <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[#151515]">Owner Information</h3>
                    <button type="button" onClick={() => setFormStep(2)} className="inline-flex items-center gap-1 font-semibold text-[#079B55]"><Pencil className="h-3 w-3" /> Edit</button>
                  </div>
                  <p className="mt-1 text-[#5C6460]">{fullName} ({ownerDesignation || 'Owner'}) • {email} • {phone}</p>
                </div>
                <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[#151515]">Company Address</h3>
                    <button type="button" onClick={() => setFormStep(3)} className="inline-flex items-center gap-1 font-semibold text-[#079B55]"><Pencil className="h-3 w-3" /> Edit</button>
                  </div>
                  <p className="mt-1 text-[#5C6460]">{[doorBuilding, streetAddress, city, district, stateName, country, pinCode].filter(Boolean).join(', ')}</p>
                </div>
                <div className="rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-[#151515]">Business &amp; Documents</h3>
                    <button type="button" onClick={() => setFormStep(4)} className="inline-flex items-center gap-1 font-semibold text-[#079B55]"><Pencil className="h-3 w-3" /> Edit</button>
                  </div>
                  <p className="mt-1 text-[#5C6460]">LinkedIn: {linkedinUrl || '—'} • Docs: {[regCertName, gstCertName, otherDocName].filter(Boolean).join(', ') || 'None uploaded'}</p>
                </div>
                <label className="flex cursor-pointer items-center gap-2 pt-2 text-xs text-[#151515]">
                  <input type="checkbox" checked={accuracyConfirmed} onChange={(e) => setAccuracyConfirmed(e.target.checked)} className="h-4 w-4 accent-[#079B55]" />
                  <span>I confirm that the provided company information is accurate.</span>
                </label>
              </div>
            )}

            <div className="flex items-center justify-between pt-3">
              {formStep > 1 ? (
                <button type="button" onClick={() => setFormStep((p) => p - 1)} className="rounded-xl border border-[#E2E6E3] px-5 py-2.5 text-xs font-semibold">
                  Previous
                </button>
              ) : (
                <span />
              )}
              {formStep < 5 ? (
                <button type="button" onClick={handleNext} className="rounded-xl bg-[#079B55] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#056B3C]">
                  Save &amp; Next
                </button>
              ) : (
                <button type="button" disabled={loading} onClick={handleSubmitRegistration} className="rounded-xl bg-[#079B55] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50">
                  {loading ? 'Submitting...' : 'Submit Registration'}
                </button>
              )}
            </div>
          </div>
        )}

        {stage === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <p className="text-xs text-[#5C6460]">
              Enter the 6-digit verification OTP sent to <strong>{email}</strong>.
            </p>
            <input type="text" required maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value)} placeholder="123456" className="w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2.5 text-sm tracking-widest focus:border-[#079B55] focus:outline-none" />
            <button type="submit" disabled={loading} className="w-full rounded-xl bg-[#079B55] py-3 text-sm font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50">
              {loading ? 'Verifying...' : 'Verify OTP'}
            </button>
          </form>
        )}

        {stage === 'payment' && selectedPlan && (
          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-5 text-sm">
              <div className="flex justify-between py-1"><span>Selected Plan</span><strong>{selectedPlan.name}</strong></div>
              <div className="flex justify-between py-1"><span>Plan Amount</span><span>{formatINR(basePrice)}</span></div>
              <div className="flex justify-between py-1"><span>GST Amount</span><span>{formatINR(gstAmount)}</span></div>
              <div className="mt-2 flex justify-between border-t border-[#E2E6E3] pt-2 text-base font-bold">
                <span>Total Payable</span><span>{formatINR(totalPayable)}</span>
              </div>
            </div>
            <button type="button" disabled={loading} onClick={handlePlanPayment} className="w-full rounded-xl bg-[#079B55] py-3 text-sm font-semibold text-white hover:bg-[#056B3C] disabled:opacity-50">
              {loading ? 'Processing Payment...' : `Pay ${formatINR(totalPayable)} via Razorpay`}
            </button>
          </div>
        )}

        {stage === 'done' && (
          <div className="mt-6 space-y-4 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-[#079B55]" />
            <p className="text-sm leading-relaxed text-[#5C6460]">
              Your company registration has been successfully submitted.{' '}
              {paymentId ? 'Your payment is confirmed, and ' : ''}
              your registration is currently under Super Admin review. You will receive an update once your registration is approved.
            </p>
            {paymentId && (
              <p className="text-xs font-semibold text-[#151515]">Payment ID: {paymentId}</p>
            )}
            <a href={EMPLOYER_PORTAL_URL} className="inline-flex w-full items-center justify-center rounded-xl bg-[#079B55] py-3 text-sm font-semibold text-white hover:bg-[#056B3C]">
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
