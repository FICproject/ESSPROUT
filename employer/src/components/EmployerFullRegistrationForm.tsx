import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Eye, EyeOff, FileText, Pencil } from 'lucide-react';
import { formatINR } from '@essprout/utils';
import { employerApi } from '../lib/api';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.async = true;
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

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
  { num: 1, label: 'Company' },
  { num: 2, label: 'Owner' },
  { num: 3, label: 'Address' },
  { num: 4, label: 'Docs' },
  { num: 5, label: 'Review' },
];

export function EmployerFullRegistrationForm({
  onRegistered,
}: {
  onRegistered: (email: string, message: string) => void;
}) {
  const [step, setStep] = useState(1);

  // Step 1
  const [companyName, setCompanyName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [tanNumber, setTanNumber] = useState('');
  const [workplaceType, setWorkplaceType] = useState('');
  const [mission, setMission] = useState('');
  const [vision, setVision] = useState('');
  const [benefits, setBenefits] = useState('');
  const [companyType, setCompanyType] = useState('Private Limited');
  const [otherCompanyType, setOtherCompanyType] = useState('');
  const [industry, setIndustry] = useState('IT & Software');
  const [otherIndustry, setOtherIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [officialCompanyEmail, setOfficialCompanyEmail] = useState('');
  const [companyContactNumber, setCompanyContactNumber] = useState('');
  const [yearOfEstablishment, setYearOfEstablishment] = useState('');
  const [companySize, setCompanySize] = useState('11-50');
  const [description, setDescription] = useState('');

  // Step 2
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [ownerDesignation, setOwnerDesignation] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Step 3
  const [doorBuilding, setDoorBuilding] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [country, setCountry] = useState('India');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [city, setCity] = useState('');
  const [pinCode, setPinCode] = useState('');

  // Step 4
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [aboutCompany, setAboutCompany] = useState('');
  const [regCertName, setRegCertName] = useState('');
  const [regCertData, setRegCertData] = useState('');
  const [gstCertName, setGstCertName] = useState('');
  const [gstCertData, setGstCertData] = useState('');
  const [otherDocName, setOtherDocName] = useState('');
  const [otherDocData, setOtherDocData] = useState('');

  // Step 5
  const [accuracyConfirmed, setAccuracyConfirmed] = useState(false);
  const [stage, setStage] = useState<'form' | 'plan' | 'payment' | 'done'>('form');
  const [availablePlans, setAvailablePlans] = useState<any[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('plan') || localStorage.getItem('essprout_selected_plan') || '';
    employerApi
      .get('/payments/plans?audience=employer')
      .then((res) => {
        const list: any[] = res.data?.data ?? [];
        setAvailablePlans(list);
        if (code) {
          const match = list.find((p) => p.code === code) || null;
          if (match) {
            setSelectedPlan(match);
            localStorage.setItem('essprout_selected_plan', code);
          }
        }
      })
      .catch(() => null);
  }, []);

  useEffect(() => {
    if (!error) return;
    const timer = window.setTimeout(() => setError(''), 5000);
    return () => window.clearTimeout(timer);
  }, [error]);

  const basePrice = Number(selectedPlan?.basePriceINR ?? selectedPlan?.priceMonthlyINR ?? 0);
  const gstAmount = selectedPlan?.gstApplicable
    ? Number(selectedPlan?.gstAmountINR ?? Math.round((basePrice * Number(selectedPlan?.gstPercent ?? 18)) / 100))
    : 0;
  const totalPayable = Number(selectedPlan?.totalPriceINR ?? basePrice + gstAmount);

  const inputCls =
    'mt-0.5 w-full rounded-lg border border-[#E2E6E3] px-3 py-1.5 text-xs text-[#151515] focus:border-[#2C4364] focus:outline-none';

  const validate = (s: number) => {
    setError('');
    if (s === 1) {
      if (!companyName.trim() || !officialCompanyEmail.trim() || !companyContactNumber.trim()) {
        setError('Company Name, Official Email, and Contact Number are required.');
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(officialCompanyEmail.trim())) {
        setError('Please enter a valid Official Email address (e.g. company@example.com).');
        return false;
      }
      if (!/^[6-9]\d{9}$/.test(companyContactNumber.trim())) {
        setError('Company contact number must be 10 digits starting with 6, 7, 8, or 9.');
        return false;
      }
      if (yearOfEstablishment.trim()) {
        const currentYear = new Date().getFullYear();
        const yearNum = Number(yearOfEstablishment);
        if (!/^\d{4}$/.test(yearOfEstablishment) || yearNum < 1800 || yearNum > currentYear) {
          setError(`Year Established must be between 1800 and ${currentYear}.`);
          return false;
        }
      }
    }
    if (s === 2) {
      if (!fullName.trim() || !email.trim()) {
        setError('Owner Name and Email are required.');
        return false;
      }
      if (!/^[6-9]\d{9}$/.test(phone)) {
        setError('Owner mobile must be 10 digits starting with 6, 7, 8, or 9.');
        return false;
      }
      if (password.length < 8 || password !== confirmPassword) {
        setError('Password must be at least 8 characters and match Confirm Password.');
        return false;
      }
    }
    if (s === 3) {
      if (!streetAddress.trim() || !stateName.trim() || !city.trim() || !pinCode.trim()) {
        setError('Street Address, State, City, and Pincode are required.');
        return false;
      }
      if (country === 'India' && !/^[1-8]\d{5}$/.test(pinCode.trim())) {
        setError('Please enter a valid 6-digit Indian pincode starting with 1–8.');
        return false;
      }
      if (country !== 'India' && !/^\d{6}$/.test(pinCode.trim())) {
        setError('Please enter a valid 6-digit pincode.');
        return false;
      }
    }
    return true;
  };

  const registerAccount = async (paymentMeta?: { razorpayPaymentId?: string; razorpayOrderId?: string }) => {
    setError('');
    setLoading(true);
    try {
      const { data } = await employerApi.post('/auth/register', {
        fullName,
        email,
        phone,
        password,
        role: 'company_owner',
        companyName,
        logoUrl: logoUrl || undefined,
        registrationNumber,
        gstNumber,
        panNumber: panNumber || undefined,
        tanNumber: tanNumber || undefined,
        workplaceType: workplaceType || undefined,
        mission: mission || undefined,
        vision: vision || undefined,
        benefits: benefits || undefined,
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
        verificationDocuments: [
          regCertData ? { docType: 'incorporation', fileName: regCertName, dataUrl: regCertData } : null,
          gstCertData ? { docType: 'gst', fileName: gstCertName, dataUrl: gstCertData } : null,
          otherDocData ? { docType: 'other', fileName: otherDocName, dataUrl: otherDocData } : null,
        ].filter(Boolean),
        selectedPlanCode: selectedPlan?.code,
        razorpayPaymentId: paymentMeta?.razorpayPaymentId,
        razorpayOrderId: paymentMeta?.razorpayOrderId,
        paymentStatus: paymentMeta?.razorpayPaymentId ? 'paid' : totalPayable === 0 ? 'paid' : 'pending',
        fullRegistration: true,
        termsAccepted: true,
        privacyAccepted: true,
      });
      if (data?.success) {
        setStage('done');
        const hint = data?.data?.devOtp ? ` (Dev OTP: ${data.data.devOtp})` : '';
        onRegistered(email, (data.message || 'Account created. Verify OTP.') + hint);
      } else {
        setError(data?.message || 'Registration failed.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Unable to register company.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!accuracyConfirmed) {
      setError('Please confirm that the provided company information is accurate.');
      return;
    }
    setError('');
    if (!selectedPlan) {
      setStage('plan');
      return;
    }
    if (totalPayable > 0) {
      setStage('payment');
      return;
    }
    await registerAccount();
  };

  const handlePayNow = async () => {
    setError('');
    setLoading(true);
    try {
      const { data: cfgRes } = await employerApi.get('/payments/razorpay/config');
      const keyId = cfgRes?.data?.keyId;
      if (!cfgRes?.data?.configured || !keyId) {
        setError('Razorpay is not configured yet in backend/.env.');
        setLoading(false);
        return;
      }
      const ok = await loadRazorpay();
      if (!ok || !window.Razorpay) {
        setError('Could not load Razorpay Checkout. Please retry.');
        setLoading(false);
        return;
      }
      const { data: orderRes } = await employerApi.post('/payments/razorpay/registration-order', {
        planCode: selectedPlan?.code,
        companyName,
        email,
      });
      const order = orderRes?.data;
      if (!order?.id) {
        setError('Could not create payment order. Please retry.');
        setLoading(false);
        return;
      }
      const rzp = new window.Razorpay({
        key: keyId,
        amount: order.amount || Math.round(totalPayable * 100),
        currency: 'INR',
        name: 'ESSPROUT',
        description: `${selectedPlan?.name || 'Employer Plan'} (${selectedPlan?.validityDays ?? 30} Days)`,
        order_id: order.id,
        prefill: { name: fullName, email, contact: phone },
        theme: { color: '#2C4364' },
        handler: async (resp: any) => {
          await registerAccount({
            razorpayPaymentId: resp.razorpay_payment_id,
            razorpayOrderId: resp.razorpay_order_id,
          });
        },
        modal: {
          ondismiss: () => {
            setError('Payment cancelled. Click Pay Now to retry without re-entering your details.');
            setLoading(false);
          },
        },
      });
      rzp.open();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Could not initiate payment. Please retry.');
      setLoading(false);
    }
  };

  if (stage === 'done') {
    return (
      <div className="mt-5 space-y-3 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[#079B55]" />
        <p className="text-xs leading-relaxed text-[#5C6460]">
          Your company registration has been successfully submitted and is currently under Super Admin review.
        </p>
      </div>
    );
  }

  if (stage === 'plan') {
    return (
      <div className="mt-4 space-y-3">
        <h3 className="font-serif text-lg font-bold text-[#151515]">Select a Subscription Plan</h3>
        <p className="text-xs text-[#5C6460]">
          Choose a plan to continue to payment and activate your employer registration.
        </p>
        {availablePlans.length === 0 ? (
          <p className="text-xs text-[#5C6460]">Loading available plans...</p>
        ) : (
          <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
            {availablePlans.map((plan) => {
              const pBase = Number(plan.basePriceINR ?? plan.priceMonthlyINR ?? 0);
              const pGst = plan.gstApplicable
                ? Number(plan.gstAmountINR ?? Math.round((pBase * Number(plan.gstPercent ?? 18)) / 100))
                : 0;
              const pTotal = Number(plan.totalPriceINR ?? pBase + pGst);
              const isSelected = selectedPlan?.code === plan.code;
              return (
                <button
                  key={plan.code}
                  type="button"
                  onClick={() => {
                    setSelectedPlan(plan);
                    localStorage.setItem('essprout_selected_plan', plan.code);
                    setError('');
                  }}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-[#2C4364] bg-[#EAEFF5]/50'
                      : 'border-[#E2E6E3] bg-white hover:border-[#2C4364]/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#151515]">{plan.name}</span>
                    <span className="text-sm font-bold text-[#2C4364]">{formatINR(pTotal)}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#5C6460]">
                    {plan.gstApplicable
                      ? `${formatINR(pBase)} + ${plan.gstPercent ?? 18}% GST`
                      : `${formatINR(pBase)} (No GST)`}{' '}
                    • Validity: {plan.validityDays ?? 30} Days
                  </p>
                </button>
              );
            })}
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => setStage('form')}
            className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold"
          >
            Back to Review
          </button>
          <button
            type="button"
            onClick={() => {
              if (!selectedPlan) {
                setError('Please select a subscription plan to continue.');
                return;
              }
              if (totalPayable > 0) {
                setStage('payment');
              } else {
                registerAccount();
              }
            }}
            className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]"
          >
            Continue to Payment
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'payment' && selectedPlan) {
    return (
      <div className="mt-4 space-y-3">
        <h3 className="font-serif text-lg font-bold text-[#151515]">Complete Plan Payment</h3>
        <p className="text-xs text-[#5C6460]">
          Complete your payment below to proceed to OTP verification and submit your registration for Super Admin approval.
        </p>
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}
        <div className="rounded-2xl border border-[#E2E6E3] bg-[#F7F8F6] p-4 text-xs space-y-2">
          <div className="flex justify-between">
            <span className="text-[#5C6460]">Selected Plan</span>
            <strong className="text-[#151515]">{selectedPlan.name}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5C6460]">Validity</span>
            <span className="font-medium">{selectedPlan.validityDays ?? 30} Days</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5C6460]">Plan Price</span>
            <span>{formatINR(basePrice)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#5C6460]">GST ({selectedPlan.gstApplicable ? `${selectedPlan.gstPercent ?? 18}%` : 'N/A'})</span>
            <span>{formatINR(gstAmount)}</span>
          </div>
          <div className="flex justify-between border-t border-[#E2E6E3] pt-2 text-sm font-bold text-[#2C4364]">
            <span>Final Payable</span>
            <span>{formatINR(totalPayable)}</span>
          </div>
          {Array.isArray(selectedPlan.features) && selectedPlan.features.length > 0 && (
            <ul className="border-t border-[#E2E6E3] pt-2 space-y-1">
              {selectedPlan.features.map((f: string) => (
                <li key={f} className="flex items-start gap-1.5 text-[11px] text-[#5C6460]">
                  <Check className="mt-0.5 h-3 w-3 shrink-0 text-[#079B55]" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={loading}
            onClick={() => setStage('plan')}
            className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold"
          >
            Change Plan
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handlePayNow}
            className="rounded-xl bg-[#2C4364] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#1F3048] disabled:opacity-50"
          >
            {loading ? 'Processing...' : `Pay Now ${formatINR(totalPayable)}`}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2.5">
      <div className="flex flex-wrap gap-1.5">
        {STEPS.map((s) => (
          <button
            key={s.num}
            type="button"
            onClick={() => {
              if (s.num < step || validate(step)) setStep(s.num);
            }}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              step === s.num
                ? 'bg-[#2C4364] text-white'
                : step > s.num
                ? 'bg-[#EAEFF5] text-[#1F3048]'
                : 'bg-[#F7F8F6] text-[#5C6460]'
            }`}
          >
            {s.num}. {s.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </div>
      )}

      {step === 1 && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold">Company Name *</label>
            <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Acme Technologies Pvt. Ltd." className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Company Logo</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const r = new FileReader();
                r.onload = () => setLogoUrl(String(r.result || ''));
                r.readAsDataURL(file);
              }}
              className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-2 py-1.5 text-[11px]"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Reg. Number (CIN/LLPIN) *</label>
            <input
              required
              maxLength={21}
              placeholder="CIN (21 chars) or LLPIN (7 chars)"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 21))}
              className={inputCls}
            />
            {registrationNumber.length > 0 && registrationNumber.length !== 7 && registrationNumber.length !== 21 && (
              <p className="mt-1 text-[10px] text-red-600">
                Enter a valid CIN (21 characters) or LLPIN (7 characters).
              </p>
            )}
          </div>
          <div>
            <label className="text-[11px] font-semibold">GST Number</label>
            <input
              maxLength={15}
              placeholder="e.g. 29ABCDE1234F1Z5"
              pattern="[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]"
              title="Enter a valid 15-character GSTIN (e.g. 29ABCDE1234F1Z5)"
              value={gstNumber}
              onChange={(e) => setGstNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 15))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold">PAN Number</label>
            <input
              maxLength={10}
              placeholder="10-character PAN"
              pattern="[A-Z]{5}[0-9]{4}[A-Z]"
              title="Enter a valid 10-character PAN (e.g. ABCDE1234F)"
              value={panNumber}
              onChange={(e) => setPanNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 10))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold">TAN Number</label>
            <input
              maxLength={10}
              placeholder="10-character TAN"
              value={tanNumber}
              onChange={(e) => setTanNumber(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 10))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Company Type</label>
            <select value={companyType} onChange={(e) => setCompanyType(e.target.value)} className={inputCls}>
              {COMPANY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            {companyType === 'Other' && (
              <input
                value={otherCompanyType}
                onChange={(e) => setOtherCompanyType(e.target.value)}
                placeholder="Specify Company Type"
                className={inputCls}
              />
            )}
          </div>
          <div>
            <label className="text-[11px] font-semibold">Industry</label>
            <select value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputCls}>
              {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
            {industry === 'Other' && (
              <input
                value={otherIndustry}
                onChange={(e) => setOtherIndustry(e.target.value)}
                placeholder="Specify Industry"
                className={inputCls}
              />
            )}
          </div>
          <div>
            <label className="text-[11px] font-semibold">Official Email *</label>
            <input type="email" placeholder="company@example.com" value={officialCompanyEmail} onChange={(e) => setOfficialCompanyEmail(e.target.value.toLowerCase())} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Contact Number *</label>
            <input
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={companyContactNumber}
              onChange={(e) => setCompanyContactNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Website</label>
            <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Year Established</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={yearOfEstablishment}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                const currentYear = new Date().getFullYear();
                if (digits.length === 4 && Number(digits) > currentYear) {
                  setError(`Year Established cannot be in the future (max ${currentYear}).`);
                  return;
                }
                setError('');
                setYearOfEstablishment(digits);
              }}
              placeholder="2020"
              className={inputCls}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold">Company Size</label>
            <select value={companySize} onChange={(e) => setCompanySize(e.target.value)} className={inputCls}>
              {COMPANY_SIZES.map((s) => <option key={s} value={s}>{s} Employees</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold">Company Description</label>
            <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className={inputCls} />
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold">Owner Full Name *</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value.replace(/[^a-zA-Z\s]/g, ''))}
              placeholder="Letters and spaces only"
              className={inputCls}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Owner Email *</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value.toLowerCase())} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Owner Mobile *</label>
            <input maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Designation</label>
            <input value={ownerDesignation} onChange={(e) => setOwnerDesignation(e.target.value)} placeholder="Founder / Director" className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Password *</label>
            <div className="relative mt-1">
              <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 pr-9 text-xs focus:border-[#2C4364] focus:outline-none" />
              <button type="button" onClick={() => setShowPassword((p) => !p)} className="absolute inset-y-0 right-2 flex items-center text-[#5C6460]">
                {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
          <div>
            <label className="text-[11px] font-semibold">Confirm Password *</label>
            <div className="relative mt-1">
              <input type={showConfirm ? 'text' : 'password'} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 pr-9 text-xs focus:border-[#2C4364] focus:outline-none" />
              <button type="button" onClick={() => setShowConfirm((p) => !p)} className="absolute inset-y-0 right-2 flex items-center text-[#5C6460]">
                {showConfirm ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold">Door No. / Building</label>
            <input value={doorBuilding} onChange={(e) => setDoorBuilding(e.target.value)} placeholder="e.g. No. 12, Tech Park" className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Street Address *</label>
            <input value={streetAddress} onChange={(e) => setStreetAddress(e.target.value)} placeholder="e.g. MG Road, Indiranagar" className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Country</label>
            <select value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls}>
              {[
                'India',
                'United States',
                'United Kingdom',
                'Canada',
                'Australia',
                'Singapore',
                'United Arab Emirates',
                'Germany',
                'France',
                'Japan',
                'Malaysia',
                'New Zealand',
                'Netherlands',
                'Ireland',
                'Saudi Arabia',
                'Qatar',
                'South Africa',
                'Sri Lanka',
                'Nepal',
                'Bangladesh',
              ].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold">State *</label>
            {country === 'India' ? (
              <select value={stateName} onChange={(e) => setStateName(e.target.value)} className={inputCls}>
                <option value="">Select state</option>
                {[
                  'Andhra Pradesh',
                  'Arunachal Pradesh',
                  'Assam',
                  'Bihar',
                  'Chhattisgarh',
                  'Goa',
                  'Gujarat',
                  'Haryana',
                  'Himachal Pradesh',
                  'Jharkhand',
                  'Karnataka',
                  'Kerala',
                  'Madhya Pradesh',
                  'Maharashtra',
                  'Manipur',
                  'Meghalaya',
                  'Mizoram',
                  'Nagaland',
                  'Odisha',
                  'Punjab',
                  'Rajasthan',
                  'Sikkim',
                  'Tamil Nadu',
                  'Telangana',
                  'Tripura',
                  'Uttar Pradesh',
                  'Uttarakhand',
                  'West Bengal',
                  'Andaman and Nicobar Islands',
                  'Chandigarh',
                  'Dadra and Nagar Haveli and Daman and Diu',
                  'Delhi',
                  'Jammu and Kashmir',
                  'Ladakh',
                  'Lakshadweep',
                  'Puducherry',
                ].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            ) : (
              <input value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="Enter state / province" className={inputCls} />
            )}
          </div>
          <div>
            <label className="text-[11px] font-semibold">District</label>
            <input value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="e.g. Bengaluru Urban" className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">City *</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Bengaluru" className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Pincode *</label>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit pincode"
              value={pinCode}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                setPinCode(digits);
                if (digits.length === 6) {
                  fetch(`https://api.postalpincode.in/pincode/${digits}`)
                    .then((res) => res.json())
                    .then((data) => {
                      const po = data?.[0]?.PostOffice?.[0];
                      if (po) {
                        if (po.State) setStateName(po.State);
                        if (po.District) setDistrict(po.District);
                        if (po.Block && po.Block !== 'NA') {
                          setCity(po.Block);
                        } else if (po.District) {
                          setCity(po.District);
                        }
                      }
                    })
                    .catch(() => {});
                }
              }}
              className={inputCls}
            />
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-3">
          <div>
            <label className="text-[11px] font-semibold">LinkedIn Company Profile</label>
            <input value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">About Company</label>
            <textarea rows={2} value={aboutCompany} onChange={(e) => setAboutCompany(e.target.value)} className={inputCls} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[11px] font-semibold">Workplace</label>
              <input value={workplaceType} onChange={(e) => setWorkplaceType(e.target.value)} placeholder="e.g. Hybrid, On-site, Remote" className={inputCls} />
            </div>
            <div>
              <label className="text-[11px] font-semibold">Benefits</label>
              <input value={benefits} onChange={(e) => setBenefits(e.target.value)} placeholder="e.g. Health Insurance, Flexible Hours" className={inputCls} />
            </div>
            <div>
              <label className="text-[11px] font-semibold">Mission</label>
              <textarea rows={2} value={mission} onChange={(e) => setMission(e.target.value)} placeholder="Company mission..." className={inputCls} />
            </div>
            <div>
              <label className="text-[11px] font-semibold">Vision</label>
              <textarea rows={2} value={vision} onChange={(e) => setVision(e.target.value)} placeholder="Company vision..." className={inputCls} />
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-3 text-[11px]">
            <div className="rounded-xl border border-[#E2E6E3] p-2">
              <label className="flex items-center gap-1.5 font-semibold text-[#151515]">
                <FileText className="h-3.5 w-3.5 shrink-0 text-[#2C4364]" />
                Reg. Certificate *
              </label>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setRegCertName(file.name);
                  const r = new FileReader();
                  r.onload = () => setRegCertData(String(r.result || ''));
                  r.readAsDataURL(file);
                }}
                className="mt-1 w-full text-[10px]"
              />
              {regCertName && <p className="mt-1 flex items-center gap-1 text-[#056B3C]"><FileText className="h-3 w-3" />{regCertName}</p>}
            </div>
            <div className="rounded-xl border border-[#E2E6E3] p-2">
              <label className="flex items-center gap-1.5 font-semibold text-[#151515]">
                <FileText className="h-3.5 w-3.5 shrink-0 text-[#2C4364]" />
                GST Certificate *
              </label>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setGstCertName(file.name);
                  const r = new FileReader();
                  r.onload = () => setGstCertData(String(r.result || ''));
                  r.readAsDataURL(file);
                }}
                className="mt-1 w-full text-[10px]"
              />
              {gstCertName && <p className="mt-1 flex items-center gap-1 text-[#056B3C]"><FileText className="h-3 w-3" />{gstCertName}</p>}
            </div>
            <div className="rounded-xl border border-[#E2E6E3] p-2">
              <label className="flex items-center gap-1.5 font-semibold text-[#151515]">
                <FileText className="h-3.5 w-3.5 shrink-0 text-[#2C4364]" />
                Other Document
              </label>
              <input
                type="file"
                accept=".pdf,image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setOtherDocName(file.name);
                  const r = new FileReader();
                  r.onload = () => setOtherDocData(String(r.result || ''));
                  r.readAsDataURL(file);
                }}
                className="mt-1 w-full text-[10px]"
              />
              {otherDocName && <p className="mt-1 flex items-center gap-1 text-[#056B3C]"><FileText className="h-3 w-3" />{otherDocName}</p>}
            </div>
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="space-y-2 text-xs">
          <div className="rounded-xl bg-[#F7F8F6] p-3">
            <div className="flex justify-between font-semibold"><span>Company Info</span><button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1 text-[#2C4364]"><Pencil className="h-3 w-3" />Edit</button></div>
            <p className="text-[#5C6460]">{companyName} • {companyType} • {industry} • {officialCompanyEmail}</p>
          </div>
          <div className="rounded-xl bg-[#F7F8F6] p-3">
            <div className="flex justify-between font-semibold"><span>Owner Info</span><button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1 text-[#2C4364]"><Pencil className="h-3 w-3" />Edit</button></div>
            <p className="text-[#5C6460]">{fullName} ({ownerDesignation || 'Owner'}) • {email} • {phone}</p>
          </div>
          <div className="rounded-xl bg-[#F7F8F6] p-3">
            <div className="flex justify-between font-semibold"><span>Address</span><button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-1 text-[#2C4364]"><Pencil className="h-3 w-3" />Edit</button></div>
            <p className="text-[#5C6460]">{[doorBuilding, streetAddress, city, stateName, country, pinCode].filter(Boolean).join(', ')}</p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs">
            <input type="checkbox" checked={accuracyConfirmed} onChange={(e) => setAccuracyConfirmed(e.target.checked)} className="h-4 w-4 accent-[#2C4364]" />
            <span>I confirm that the provided company information is accurate.</span>
          </label>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        {step > 1 ? (
          <button type="button" onClick={() => setStep((s) => s - 1)} className="rounded-xl border border-[#E2E6E3] px-4 py-2 text-xs font-semibold">
            Previous
          </button>
        ) : <span />}
        {step < 5 ? (
          <button
            type="button"
            disabled={step === 4 && (!regCertName || !gstCertName)}
            onClick={() => {
              if (step === 4 && (!regCertName || !gstCertName)) {
                setError('Please upload both Reg. Certificate and GST Certificate to continue.');
                return;
              }
              if (validate(step)) setStep((s) => s + 1);
            }}
            className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save &amp; Next
          </button>
        ) : (
          <button type="button" disabled={loading} onClick={handleSubmit} className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048] disabled:opacity-50">
            {loading ? 'Submitting...' : 'Submit Registration'}
          </button>
        )}
      </div>
    </div>
  );
}
