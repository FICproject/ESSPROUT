import React, { useEffect, useState } from 'react';
import { Save, Loader2, Plus, Trash2 } from 'lucide-react';
import { adminApi } from '../lib/api';

interface HeroHeadlinePair {
  line1Prefix: string;
  line1Highlight: string;
  line2Prefix: string;
  line2Highlight: string;
}

interface TopCompanyItem {
  name: string;
  logo: string;
}

interface PlanCardItem {
  badge: string;
  title: string;
  description: string;
  buttonText: string;
  buttonLink: string;
}

interface StepItem {
  number: string;
  title: string;
  description: string;
}

interface BenefitItem {
  title: string;
  description: string;
}

interface SiteContentForm {
  heroBadge: string;
  heroSubtitle: string;
  heroHeadlines: HeroHeadlinePair[];
  topCompaniesBadge: string;
  topCompaniesTitle: string;
  topCompanies: TopCompanyItem[];
  featuredJobsBadge: string;
  featuredJobsTitle: string;
  nextOpportunityTitle: string;
  nextOpportunitySubtitle: string;
  plansBadge: string;
  plansTitle: string;
  plansCards: PlanCardItem[];
  howItWorksBadge: string;
  howItWorksTitle: string;
  howItWorksSteps: StepItem[];
  categoriesBadge: string;
  categoriesTitle: string;
  whyChooseBadge: string;
  whyChooseTitle: string;
  whyChooseItems: BenefitItem[];
  premiumPageTitle: string;
  premiumPageSubtitle: string;
  aboutTitle: string;
  aboutDescription: string;
  aboutMission: string;
  aboutVision: string;
}

const DEFAULT_CONTENT: SiteContentForm = {
  heroBadge: 'India-First Recruitment & Career Ecosystem',
  heroSubtitle:
    'A platform where you can discover verified opportunities, track applications, and grow your career without any hassle.',
  heroHeadlines: [
    {
      line1Prefix: 'Find Your ',
      line1Highlight: 'Dream Job.',
      line2Prefix: 'Build Your ',
      line2Highlight: 'Future.',
    },
    {
      line1Prefix: 'Discover New ',
      line1Highlight: 'Opportunities.',
      line2Prefix: 'Grow Your ',
      line2Highlight: 'Career.',
    },
    {
      line1Prefix: 'Turn Your Skills Into ',
      line1Highlight: 'Success.',
      line2Prefix: 'Your Future ',
      line2Highlight: 'Starts Here.',
    },
  ],
  topCompaniesBadge: 'TRUSTED EMPLOYERS',
  topCompaniesTitle: 'Top Hiring Companies',
  topCompanies: [
    { name: 'Google', logo: 'https://www.google.com/s2/favicons?domain=google.com&sz=64' },
    { name: 'Microsoft', logo: 'https://www.google.com/s2/favicons?domain=microsoft.com&sz=64' },
    { name: 'Amazon', logo: 'https://www.google.com/s2/favicons?domain=amazon.com&sz=64' },
    { name: 'TCS', logo: 'https://www.google.com/s2/favicons?domain=tcs.com&sz=64' },
  ],
  featuredJobsBadge: 'HOT & FEATURED',
  featuredJobsTitle: 'Featured & Hot Jobs',
  nextOpportunityTitle: 'Find Your Next Opportunity',
  nextOpportunitySubtitle: 'Explore verified openings across India tailored to your skills.',
  plansBadge: 'PLANS & PRICING',
  plansTitle: 'Premium Plans & Subscriptions',
  plansCards: [
    {
      badge: '3-Month Free Trial',
      title: 'Candidate Premium',
      description:
        'Priority profile visibility, advanced job alerts, and career insights. Job applications always remain free.',
      buttonText: 'View Plans →',
      buttonLink: '/subscriptions',
    },
    {
      badge: 'OFFER',
      title: 'Monthly Subscriptions',
      description:
        'Start with a 3-month complimentary trial upon registration. Upgrade anytime to unlock priority visibility and career services.',
      buttonText: 'Get Started →',
      buttonLink: '/register',
    },
  ],
  howItWorksBadge: 'SIMPLE PROCESS',
  howItWorksTitle: 'How It Works',
  howItWorksSteps: [
    { number: '01', title: 'Create Your Profile', description: 'Sign up free and upload your resume in minutes.' },
    { number: '02', title: 'Discover Verified Jobs', description: 'Filter by city, salary, and work mode across top employers.' },
    { number: '03', title: 'Apply & Get Hired', description: 'Track your application and interview status in real time.' },
  ],
  categoriesBadge: 'CATEGORIES',
  categoriesTitle: 'Browse Job Categories',
  whyChooseBadge: 'PLATFORM BENEFITS',
  whyChooseTitle: 'Why Choose ESSPROUT?',
  whyChooseItems: [
    { title: '100% Free Applications', description: 'Applying to verified jobs is always free for candidates.' },
    { title: 'Verified Employers', description: 'Every company and job posting is reviewed before going live.' },
    { title: 'Direct & Managed Hiring', description: 'Connect directly with HRs or get guided placement support.' },
  ],
  premiumPageTitle: 'Candidate Premium & Career Services',
  premiumPageSubtitle:
    'Job registration, search, and applications on ESSPROUT are always 100% free. These optional services help accelerate your preparation and profile visibility.',
  aboutTitle: 'Excellent Skilled Set of Young Branch of Staffing Industry',
  aboutDescription:
    'Essprout is an Excellent Skilled Set of Young Branch of Staffing Industry, growing faster with the experience of veteran players and advanced information technology.',
  aboutMission:
    'Identifying customer needs & giving satisfied services through advanced technology driven Services & Solutions with a team of Excellence Skilled Resources.',
  aboutVision:
    "Understanding the customer's needs & satisfying customers through advanced technology driven Services & Solutions with a team of Excellence Skilled Resources.",
};

export function BannersView() {
  const [form, setForm] = useState<SiteContentForm>(DEFAULT_CONTENT);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    adminApi
      .get('/site-content')
      .then((res) => {
        const d = res.data?.data;
        if (d && Object.keys(d).length > 0) {
          setForm((prev) => ({
            ...prev,
            ...d,
            heroHeadlines:
              Array.isArray(d.heroHeadlines) && d.heroHeadlines.length > 0
                ? d.heroHeadlines
                : prev.heroHeadlines,
            topCompanies:
              Array.isArray(d.topCompanies) && d.topCompanies.length > 0
                ? d.topCompanies
                : prev.topCompanies,
            plansCards:
              Array.isArray(d.plansCards) && d.plansCards.length > 0
                ? d.plansCards
                : prev.plansCards,
            howItWorksSteps:
              Array.isArray(d.howItWorksSteps) && d.howItWorksSteps.length > 0
                ? d.howItWorksSteps
                : prev.howItWorksSteps,
            whyChooseItems:
              Array.isArray(d.whyChooseItems) && d.whyChooseItems.length > 0
                ? d.whyChooseItems
                : prev.whyChooseItems,
          }));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!feedback && !error) return;
    const t = setTimeout(() => {
      setFeedback('');
      setError('');
    }, 5000);
    return () => clearTimeout(t);
  }, [feedback, error]);

  const updateField = (key: keyof SiteContentForm, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateHeadline = (idx: number, field: keyof HeroHeadlinePair, value: string) => {
    setForm((prev) => ({
      ...prev,
      heroHeadlines: prev.heroHeadlines.map((h, i) => (i === idx ? { ...h, [field]: value } : h)),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      await adminApi.put('/site-content', form);
      setFeedback('Landing page content saved! Changes are now live on the Candidate portal.');
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to save content.';
      setError(msg);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-[#5C6460]">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A6101E]" />
        Loading landing page content...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-bold text-[#151515]">
            Banners &amp; Landing Page Controls
          </h1>
          <p className="mt-1 text-sm text-[#5C6460]">
            Each section&apos;s badge, title, and items are grouped together. Changes sync live via MongoDB.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-[#A6101E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#7A0C16] disabled:opacity-60"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-[#A6101E]/30 bg-[#FBECEE] px-4 py-3 text-xs font-medium text-[#7A0C16]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* 1. Hero Section */}
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
        <h2 className="font-serif text-lg font-bold text-[#151515]">Hero Section</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-[#151515]">Top Badge Text</label>
            <input
              type="text"
              value={form.heroBadge}
              onChange={(e) => updateField('heroBadge', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm focus:border-[#A6101E] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#151515]">Hero Subtitle</label>
            <input
              type="text"
              value={form.heroSubtitle}
              onChange={(e) => updateField('heroSubtitle', e.target.value)}
              className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3.5 py-2 text-sm focus:border-[#A6101E] focus:outline-none"
            />
          </div>
        </div>
        <div className="space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#5C6460]">
            Rotating Headlines (3 slides × 2 lines)
          </p>
          {form.heroHeadlines.map((pair, idx) => (
            <div key={idx} className="grid gap-2 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-3 sm:grid-cols-4">
              <input type="text" value={pair.line1Prefix} onChange={(e) => updateHeadline(idx, 'line1Prefix', e.target.value)} placeholder="Line 1 prefix" className="rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs" />
              <input type="text" value={pair.line1Highlight} onChange={(e) => updateHeadline(idx, 'line1Highlight', e.target.value)} placeholder="Line 1 green" className="rounded-lg border border-[#A6101E]/40 bg-white px-2.5 py-1.5 text-xs text-[#A6101E]" />
              <input type="text" value={pair.line2Prefix} onChange={(e) => updateHeadline(idx, 'line2Prefix', e.target.value)} placeholder="Line 2 prefix" className="rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs" />
              <input type="text" value={pair.line2Highlight} onChange={(e) => updateHeadline(idx, 'line2Highlight', e.target.value)} placeholder="Line 2 green" className="rounded-lg border border-[#A6101E]/40 bg-white px-2.5 py-1.5 text-xs text-[#A6101E]" />
            </div>
          ))}
        </div>
      </div>

      {/* 2. Top Hiring Companies (Badge + Title + Companies List directly inside) */}
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-bold text-[#151515]">Top Hiring Companies</h2>
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                topCompanies: [...(prev.topCompanies || []), { name: '', logo: '' }],
              }))
            }
            className="inline-flex items-center gap-1 rounded-xl bg-[#FBECEE] px-3 py-1.5 text-xs font-semibold text-[#7A0C16] hover:bg-[#d1eedf]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Company
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Badge</label>
            <input type="text" value={form.topCompaniesBadge} onChange={(e) => updateField('topCompaniesBadge', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Title</label>
            <input type="text" value={form.topCompaniesTitle} onChange={(e) => updateField('topCompaniesTitle', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
        </div>
        <div className="space-y-2 border-t border-[#E2E6E3] pt-3">
          {form.topCompanies.map((company, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-2.5 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#E2E6E3] bg-white">
                {company.logo ? (
                  <img src={company.logo} alt={company.name} className="h-6 w-6 object-contain" />
                ) : (
                  <span className="text-xs font-bold text-[#A6101E]">{(company.name || 'C').charAt(0).toUpperCase()}</span>
                )}
              </div>
              <input
                type="text"
                value={company.name}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    topCompanies: prev.topCompanies.map((c, i) => (i === idx ? { ...c, name: e.target.value } : c)),
                  }))
                }
                placeholder="Company Name (e.g. TCS)"
                className="min-w-[150px] flex-1 rounded-lg border border-[#E2E6E3] bg-white px-3 py-1.5 text-xs"
              />
              <input
                type="url"
                value={company.logo}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    topCompanies: prev.topCompanies.map((c, i) => (i === idx ? { ...c, logo: e.target.value } : c)),
                  }))
                }
                placeholder="Logo URL (https://...)"
                className="min-w-[200px] flex-[2] rounded-lg border border-[#E2E6E3] bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    topCompanies: prev.topCompanies.filter((_, i) => i !== idx),
                  }))
                }
                className="rounded-lg p-1.5 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 3. Featured & Hot Jobs + Browse Job Categories */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
          <h3 className="font-serif text-base font-bold text-[#151515]">Featured &amp; Hot Jobs</h3>
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Badge</label>
            <input type="text" value={form.featuredJobsBadge} onChange={(e) => updateField('featuredJobsBadge', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Title</label>
            <input type="text" value={form.featuredJobsTitle} onChange={(e) => updateField('featuredJobsTitle', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
        </div>
        <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
          <h3 className="font-serif text-base font-bold text-[#151515]">Browse Job Categories</h3>
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Badge</label>
            <input type="text" value={form.categoriesBadge} onChange={(e) => updateField('categoriesBadge', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Title</label>
            <input type="text" value={form.categoriesTitle} onChange={(e) => updateField('categoriesTitle', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
        </div>
      </div>

      {/* 4. Premium Plans & Offers (Badge + Title + Offer Cards directly inside) */}
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-bold text-[#151515]">Premium Plans &amp; Subscriptions</h2>
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                plansCards: [
                  ...(prev.plansCards || []),
                  { badge: 'NEW OFFER', title: '', description: '', buttonText: 'View Offer →', buttonLink: '/subscriptions' },
                ],
              }))
            }
            className="inline-flex items-center gap-1 rounded-xl bg-[#FBECEE] px-3 py-1.5 text-xs font-semibold text-[#7A0C16] hover:bg-[#d1eedf]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Offer Card
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Badge</label>
            <input type="text" value={form.plansBadge} onChange={(e) => updateField('plansBadge', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Title</label>
            <input type="text" value={form.plansTitle} onChange={(e) => updateField('plansTitle', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
        </div>
        <div className="grid gap-3 border-t border-[#E2E6E3] pt-3 sm:grid-cols-2">
          {form.plansCards.map((card, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-3">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={card.badge}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      plansCards: prev.plansCards.map((c, i) => (i === idx ? { ...c, badge: e.target.value } : c)),
                    }))
                  }
                  placeholder="Badge (e.g. OFFER)"
                  className="flex-1 rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      plansCards: prev.plansCards.filter((_, i) => i !== idx),
                    }))
                  }
                  className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <input type="text" value={card.title} onChange={(e) => setForm((prev) => ({ ...prev, plansCards: prev.plansCards.map((c, i) => (i === idx ? { ...c, title: e.target.value } : c)) }))} placeholder="Offer / Plan Title" className="w-full rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs font-semibold" />
              <textarea rows={2} value={card.description} onChange={(e) => setForm((prev) => ({ ...prev, plansCards: prev.plansCards.map((c, i) => (i === idx ? { ...c, description: e.target.value } : c)) }))} placeholder="Description" className="w-full rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs" />
              <div className="grid grid-cols-2 gap-2">
                <input type="text" value={card.buttonText} onChange={(e) => setForm((prev) => ({ ...prev, plansCards: prev.plansCards.map((c, i) => (i === idx ? { ...c, buttonText: e.target.value } : c)) }))} placeholder="Button text" className="rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1 text-xs" />
                <input type="text" value={card.buttonLink} onChange={(e) => setForm((prev) => ({ ...prev, plansCards: prev.plansCards.map((c, i) => (i === idx ? { ...c, buttonLink: e.target.value } : c)) }))} placeholder="Link" className="rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1 text-xs" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. How It Works (Badge + Title + Steps directly inside) */}
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-bold text-[#151515]">How It Works</h2>
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                howItWorksSteps: [
                  ...(prev.howItWorksSteps || []),
                  {
                    number: String(prev.howItWorksSteps.length + 1).padStart(2, '0'),
                    title: '',
                    description: '',
                  },
                ],
              }))
            }
            className="inline-flex items-center gap-1 rounded-xl bg-[#FBECEE] px-3 py-1.5 text-xs font-semibold text-[#7A0C16] hover:bg-[#d1eedf]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Step
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Badge</label>
            <input type="text" value={form.howItWorksBadge} onChange={(e) => updateField('howItWorksBadge', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Title</label>
            <input type="text" value={form.howItWorksTitle} onChange={(e) => updateField('howItWorksTitle', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
        </div>
        <div className="grid gap-3 border-t border-[#E2E6E3] pt-3 sm:grid-cols-3">
          {form.howItWorksSteps.map((step, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-3">
              <div className="flex items-center justify-between">
                <input type="text" value={step.number} onChange={(e) => setForm((prev) => ({ ...prev, howItWorksSteps: prev.howItWorksSteps.map((s, i) => (i === idx ? { ...s, number: e.target.value } : s)) }))} className="w-16 rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1 text-xs font-bold text-[#A6101E]" />
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      howItWorksSteps: prev.howItWorksSteps.filter((_, i) => i !== idx),
                    }))
                  }
                  className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                  title="Remove step"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <input type="text" value={step.title} onChange={(e) => setForm((prev) => ({ ...prev, howItWorksSteps: prev.howItWorksSteps.map((s, i) => (i === idx ? { ...s, title: e.target.value } : s)) }))} placeholder="Step title" className="w-full rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs font-semibold" />
              <textarea rows={2} value={step.description} onChange={(e) => setForm((prev) => ({ ...prev, howItWorksSteps: prev.howItWorksSteps.map((s, i) => (i === idx ? { ...s, description: e.target.value } : s)) }))} placeholder="Step description" className="w-full rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs" />
            </div>
          ))}
        </div>
      </div>

      {/* 6. Why Choose ESSPROUT? (Badge + Title + Benefit Cards directly inside) */}
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-bold text-[#151515]">Why Choose ESSPROUT?</h2>
          <button
            type="button"
            onClick={() =>
              setForm((prev) => ({
                ...prev,
                whyChooseItems: [...(prev.whyChooseItems || []), { title: '', description: '' }],
              }))
            }
            className="inline-flex items-center gap-1 rounded-xl bg-[#FBECEE] px-3 py-1.5 text-xs font-semibold text-[#7A0C16] hover:bg-[#d1eedf]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Benefit
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Badge</label>
            <input type="text" value={form.whyChooseBadge} onChange={(e) => updateField('whyChooseBadge', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#5C6460]">Title</label>
            <input type="text" value={form.whyChooseTitle} onChange={(e) => updateField('whyChooseTitle', e.target.value)} className="mt-1 w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
          </div>
        </div>
        <div className="grid gap-3 border-t border-[#E2E6E3] pt-3 sm:grid-cols-3">
          {form.whyChooseItems.map((item, idx) => (
            <div key={idx} className="space-y-2 rounded-xl border border-[#E2E6E3] bg-[#F7F8F6] p-3">
              <div className="flex items-center justify-between gap-2">
                <input type="text" value={item.title} onChange={(e) => setForm((prev) => ({ ...prev, whyChooseItems: prev.whyChooseItems.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it)) }))} placeholder="Benefit title" className="flex-1 rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs font-semibold" />
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      whyChooseItems: prev.whyChooseItems.filter((_, i) => i !== idx),
                    }))
                  }
                  className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                  title="Remove benefit"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <textarea rows={2} value={item.description} onChange={(e) => setForm((prev) => ({ ...prev, whyChooseItems: prev.whyChooseItems.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it)) }))} placeholder="Benefit description" className="w-full rounded-lg border border-[#E2E6E3] bg-white px-2.5 py-1.5 text-xs" />
            </div>
          ))}
        </div>
      </div>

      {/* 7. Find Your Next Opportunity */}
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
        <h3 className="font-serif text-base font-bold text-[#151515]">Find Your Next Opportunity</h3>
        <input type="text" value={form.nextOpportunityTitle} onChange={(e) => updateField('nextOpportunityTitle', e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
        <textarea rows={2} value={form.nextOpportunitySubtitle} onChange={(e) => updateField('nextOpportunitySubtitle', e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-1.5 text-sm" />
      </div>

      {/* 8. About Us */}
      <div className="rounded-2xl border border-[#E2E6E3] bg-white p-5 space-y-3">
        <h3 className="font-serif text-lg font-bold text-[#151515]">About Us Page</h3>
        <input type="text" value={form.aboutTitle} onChange={(e) => updateField('aboutTitle', e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <textarea rows={2} value={form.aboutDescription} onChange={(e) => updateField('aboutDescription', e.target.value)} className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        <div className="grid gap-4 sm:grid-cols-2">
          <textarea rows={2} value={form.aboutMission} onChange={(e) => updateField('aboutMission', e.target.value)} placeholder="Our Mission" className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
          <textarea rows={2} value={form.aboutVision} onChange={(e) => updateField('aboutVision', e.target.value)} placeholder="Our Vision" className="w-full rounded-xl border border-[#E2E6E3] px-3 py-2 text-sm" />
        </div>
      </div>
    </form>
  );
}
