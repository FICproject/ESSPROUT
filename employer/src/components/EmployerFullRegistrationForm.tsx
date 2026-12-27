import React, { useState } from 'react';
import { CheckCircle2, Eye, EyeOff, FileText, Pencil } from 'lucide-react';
import { employerApi } from '../lib/api';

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
  const [companyType, setCompanyType] = useState('Private Limited');
  const [industry, setIndustry] = useState('IT & Software');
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
  const [gstCertName, setGstCertName] = useState('');
  const [otherDocName, setOtherDocName] = useState('');

  // Step 5
  const [accuracyConfirmed, setAccuracyConfirmed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const inputCls =
    'mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-xs text-[#151515] focus:border-[#2C4364] focus:outline-none';

  const validate = (s: number) => {
    setError('');
    if (s === 1) {
      if (!companyName.trim() || !officialCompanyEmail.trim() || !companyContactNumber.trim()) {
        setError('Company Name, Official Email, and Contact Number are required.');
        return false;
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
    }
    return true;
  };

  const handleSubmit = async () => {
    if (!accuracyConfirmed) {
      setError('Please confirm that the provided company information is accurate.');
      return;
    }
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
        setDone(true);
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

  if (done) {
    return (
      <div className="mt-5 space-y-3 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[#079B55]" />
        <p className="text-xs leading-relaxed text-[#5C6460]">
          Your company registration has been successfully submitted and is currently under Super Admin review.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-5 space-y-4">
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
        <div className="grid gap-3 sm:grid-cols-2">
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
            <label className="text-[11px] font-semibold">Reg. Number (CIN/LLPIN)</label>
            <input value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">GST Number</label>
            <input value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Company Type</label>
            <select value={companyType} onChange={(e) => setCompanyType(e.target.value)} className={inputCls}>
              {COMPANY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold">Industry</label>
            <select value={industry} onChange={(e) => setIndustry(e.target.value)} className={inputCls}>
              {INDUSTRIES.map((i) => <option key={i} value={i}>{i}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold">Official Email *</label>
            <input type="email" value={officialCompanyEmail} onChange={(e) => setOfficialCompanyEmail(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Contact Number *</label>
            <input value={companyContactNumber} onChange={(e) => setCompanyContactNumber(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Website</label>
            <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Year Established</label>
            <input type="number" value={yearOfEstablishment} onChange={(e) => setYearOfEstablishment(e.target.value)} placeholder="2020" className={inputCls} />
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
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold">Owner Full Name *</label>
            <input value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Owner Email *</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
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
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="text-[11px] font-semibold">Door No. / Building</label>
            <input value={doorBuilding} onChange={(e) => setDoorBuilding(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Street Address *</label>
            <input value={streetAddress} onChange={(e) => setStreetAddress(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Country</label>
            <input value={country} onChange={(e) => setCountry(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">State *</label>
            <input value={stateName} onChange={(e) => setStateName(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">District</label>
            <input value={district} onChange={(e) => setDistrict(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">City *</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className="text-[11px] font-semibold">Pincode *</label>
            <input value={pinCode} onChange={(e) => setPinCode(e.target.value)} className={inputCls} />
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
          <div className="grid gap-2 sm:grid-cols-3 text-[11px]">
            <div className="rounded-xl border border-[#E2E6E3] p-2">
              <label className="font-semibold">Reg. Certificate</label>
              <input type="file" accept=".pdf,image/*" onChange={(e) => setRegCertName(e.target.files?.[0]?.name || '')} className="mt-1 w-full text-[10px]" />
              {regCertName && <p className="mt-1 flex items-center gap-1 text-[#056B3C]"><FileText className="h-3 w-3" />{regCertName}</p>}
            </div>
            <div className="rounded-xl border border-[#E2E6E3] p-2">
              <label className="font-semibold">GST Certificate</label>
              <input type="file" accept=".pdf,image/*" onChange={(e) => setGstCertName(e.target.files?.[0]?.name || '')} className="mt-1 w-full text-[10px]" />
              {gstCertName && <p className="mt-1 flex items-center gap-1 text-[#056B3C]"><FileText className="h-3 w-3" />{gstCertName}</p>}
            </div>
            <div className="rounded-xl border border-[#E2E6E3] p-2">
              <label className="font-semibold">Other Document</label>
              <input type="file" accept=".pdf,image/*" onChange={(e) => setOtherDocName(e.target.files?.[0]?.name || '')} className="mt-1 w-full text-[10px]" />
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
          <button type="button" onClick={() => { if (validate(step)) setStep((s) => s + 1); }} className="rounded-xl bg-[#2C4364] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1F3048]">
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
