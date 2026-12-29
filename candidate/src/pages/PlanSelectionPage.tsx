import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ArrowLeft, Sparkles, Briefcase, Users, Layers } from 'lucide-react';
import { formatINR } from '@essprout/utils';
import { candidateApi } from '../lib/api';

type PlanCategory = 'job_posting' | 'candidate_access' | 'hot_vacancy' | 'combo' | 'candidate';

interface ApiPlan {
  _id?: string;
  code: string;
  name: string;
  audience: 'candidate' | 'employer';
  category?: PlanCategory;
  shortDescription?: string;
  isFeatured?: boolean;
  isPopular?: boolean;
  basePriceINR?: number;
  gstApplicable?: boolean;
  gstPercent?: number;
  gstAmountINR?: number;
  totalPriceINR?: number;
  priceMonthlyINR: number;
  priceYearlyINR?: number;
  validityDays?: number;
  credits?: {
    jobCredits?: number;
    candidateViews?: number;
    hotJobCredits?: number;
    leadCredits?: number;
  };
  features?: string[];
}

const EMPLOYER_CATEGORIES: Array<{
  key: PlanCategory;
  title: string;
  subtitle: string;
  icon: 'briefcase' | 'users' | 'sparkles' | 'layers';
}> = [
  {
    key: 'job_posting',
    title: 'Job Posting',
    subtitle: 'Publish verified job vacancies and manage hiring workflows.',
    icon: 'briefcase',
  },
  {
    key: 'candidate_access',
    title: 'Candidate Database Access',
    subtitle: 'Search curated candidates and unlock profiles & resumes.',
    icon: 'users',
  },
  {
    key: 'combo',
    title: 'Combined Packages',
    subtitle: 'Best value packages combining job postings and candidate profile views.',
    icon: 'layers',
  },
];

function CategoryIcon({ icon }: { icon: 'sparkles' | 'briefcase' | 'users' | 'layers' }) {
  if (icon === 'sparkles') return <Sparkles className="h-5 w-5" />;
  if (icon === 'users') return <Users className="h-5 w-5" />;
  if (icon === 'layers') return <Layers className="h-5 w-5" />;
  return <Briefcase className="h-5 w-5" />;
}

export default function PlanSelectionPage() {
  const { audience } = useParams<{ audience: string }>();
  const navigate = useNavigate();
  const isEmployer = audience === 'employer';
  const [plans, setPlans] = useState<ApiPlan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const targetAudience = isEmployer ? 'employer' : 'candidate';
    setLoading(true);
    candidateApi
      .get(`/payments/plans?audience=${targetAudience}`)
      .then((res) => {
        const fetched: ApiPlan[] = Array.isArray(res.data?.data) ? res.data.data : [];
        if (!isEmployer) {
          const hasFreePlan = fetched.some(
            (p) => Number(p.totalPriceINR ?? p.basePriceINR ?? p.priceMonthlyINR ?? 0) === 0
          );
          if (!hasFreePlan) {
            fetched.unshift({
              code: 'candidate_free',
              name: 'Free Plan',
              audience: 'candidate',
              category: 'candidate',
              shortDescription: 'Everything you need to discover and apply for verified jobs.',
              basePriceINR: 0,
              gstApplicable: false,
              gstPercent: 0,
              gstAmountINR: 0,
              totalPriceINR: 0,
              priceMonthlyINR: 0,
              validityDays: 0,
              features: [
                'Unlimited job search & browsing',
                '100% free job applications',
                'Candidate profile & resume upload',
                'Real-time application status tracking',
                'Basic job alerts & notifications',
              ],
            });
          }
        }
        setPlans(fetched);
      })
      .catch(() => setPlans([]))
      .finally(() => setLoading(false));
  }, [isEmployer]);

  const handleSelectPlan = (plan: ApiPlan) => {
    localStorage.setItem('essprout_selected_plan', plan.code);
    if (isEmployer) {
      const isLocal =
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1';
      const employerUrl =
        import.meta.env.VITE_EMPLOYER_URL ||
        (isLocal ? 'http://localhost:3001' : 'https://essprout-employer.vercel.app');
      window.location.href = `${employerUrl}/employer/dashboard?plan=${encodeURIComponent(plan.code)}`;
    } else {
      navigate(`/register?plan=${encodeURIComponent(plan.code)}`);
    }
  };

  const renderPlanCard = (plan: ApiPlan, icon: 'sparkles' | 'briefcase' | 'users' | 'layers') => {
    const basePrice = Number(plan.basePriceINR ?? plan.priceMonthlyINR ?? 0);
    const gstApplicable = Boolean(plan.gstApplicable);
    const gstPercent = Number(plan.gstPercent ?? 18);
    const gstAmount = gstApplicable ? Number(plan.gstAmountINR ?? Math.round((basePrice * gstPercent) / 100)) : 0;
    const totalPrice = Number(plan.totalPriceINR ?? basePrice + gstAmount);
    const validityDays = Number(plan.validityDays ?? 30);

    const badge =
      plan.category === 'combo'
        ? 'Save ₹299'
        : plan.code === 'emp_job_2'
        ? 'Save ₹499'
        : plan.code === 'emp_hot_2'
        ? 'Save ₹399'
        : plan.isFeatured
        ? 'Featured'
        : plan.isPopular
        ? 'Popular'
        : null;
    const perViewLabel =
      plan.code === 'emp_cand_search_999'
        ? '₹16.65 / view'
        : plan.code === 'emp_cand_views_100'
        ? '₹15 / view'
        : null;

    return (
      <div
        key={plan.code}
        className={`relative flex flex-col justify-between rounded-3xl border bg-white p-7 shadow-sm transition hover:shadow-md ${
          plan.isPopular || plan.isFeatured ? 'border-2 border-[#079B55]' : 'border-[#E2E6E3]'
        }`}
      >
        {badge && (
          <span className="absolute -top-3 right-6 rounded-full bg-[#079B55] px-3 py-1 text-[11px] font-semibold text-white">
            {badge}
          </span>
        )}

        <div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F5ED] text-[#079B55]">
            <CategoryIcon icon={icon} />
          </div>
          <h3 className="mt-4 font-serif text-2xl font-bold lining-nums tabular-nums text-[#151515]">{plan.name}</h3>
          {plan.shortDescription && (
            <p className="mt-1.5 text-xs text-[#5C6460]">{plan.shortDescription}</p>
          )}

          <div className="mt-5 border-y border-[#E2E6E3] py-4">
            <p className="font-sans text-3xl font-bold text-[#151515]">{formatINR(totalPrice)}</p>
            {totalPrice > 0 && (
              <>
                <p className="mt-1 text-xs text-[#5C6460]">
                  {gstApplicable
                    ? `${formatINR(basePrice)} + ${gstPercent}% GST (${formatINR(gstAmount)})`
                    : `${formatINR(basePrice)} (No GST)`}
                </p>
                <p className="mt-0.5 text-[11px] font-medium text-[#056B3C]">
                  Validity: {validityDays} Days
                </p>
              </>
            )}
          </div>

          {plan.credits && (
            <div className="mt-4 flex flex-wrap gap-1.5 text-[11px] font-semibold">
              {(plan.credits.jobCredits ?? 0) > 0 && (
                <span className="rounded-full bg-[#E6F5ED] px-2.5 py-0.5 text-[#056B3C]">
                  {plan.credits.jobCredits} Job Credit(s)
                </span>
              )}
              {(plan.credits.candidateViews ?? 0) > 0 && (
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-blue-700">
                  {plan.credits.candidateViews} Candidate Views
                </span>
              )}
              {(plan.credits.hotJobCredits ?? 0) > 0 && (
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-700">
                  {plan.credits.hotJobCredits} Hot Job Credit(s)
                </span>
              )}
              {(plan.credits.leadCredits ?? 0) > 0 && (
                <span className="rounded-full bg-purple-50 px-2.5 py-0.5 text-purple-700">
                  {plan.credits.leadCredits} Lead Credits
                </span>
              )}
            </div>
          )}

          {Array.isArray(plan.features) && plan.features.length > 0 && (
            <ul className="mt-4 space-y-2">
              {plan.features.map((feat) => (
                <li key={feat} className="flex items-start gap-2 text-xs text-[#151515]">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#079B55]" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <button
          type="button"
          onClick={() => handleSelectPlan(plan)}
          className="mt-7 w-full rounded-xl bg-[#079B55] px-4 py-3 text-xs font-semibold text-white transition hover:bg-[#056B3C]"
        >
          {totalPrice === 0 ? 'Continue' : 'Buy Now'}
        </button>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#151515]">
      <header className="border-b border-[#E2E6E3] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/essprout-logo.jpg"
              alt="ESSPROUT"
              className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain"
            />
            <span className="text-lg font-bold tracking-tight">ESSPROUT</span>
          </Link>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem('essprout_entry_role');
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#079B55] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-12">
        <div className="text-center">
          <span className="inline-block rounded-full bg-[#E6F5ED] px-3 py-1 text-xs font-semibold text-[#056B3C]">
            {isEmployer ? 'Employer Plans' : 'Job Seeker Plans'}
          </span>
          <h1 className="mt-3 font-serif text-4xl font-bold text-[#151515]">
            {isEmployer ? 'Choose Your Employer Plan' : 'Choose Your Job Seeker Plan'}
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-[#5C6460]">
            {isEmployer
              ? 'All pricing, GST, validity, and credit limits are dynamically managed by ESSPROUT Admin.'
              : 'Job search and applications are always free. Upgrade to Premium for dedicated recruitment assistance.'}
          </p>
        </div>

        {loading ? (
          <p className="mt-12 text-center text-sm text-[#5C6460]">Loading plans...</p>
        ) : isEmployer ? (
          <div className="mt-12 space-y-12">
            {EMPLOYER_CATEGORIES.map((cat) => {
              const catPlans = plans.filter((p) => (p.category || 'job_posting') === cat.key);
              if (catPlans.length === 0) return null;
              return (
                <section key={cat.key} className="mx-auto max-w-4xl">
                  <div className="mb-5 text-center">
                    <h2 className="font-serif text-2xl font-bold text-[#151515]">{cat.title}</h2>
                    <p className="mt-1 text-xs text-[#5C6460]">{cat.subtitle}</p>
                  </div>
                  <div className="grid gap-6 md:grid-cols-2">
                    {catPlans.map((plan) => renderPlanCard(plan, cat.icon))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="mx-auto mt-10 grid max-w-4xl gap-6 md:grid-cols-2">
            {plans.map((plan) => renderPlanCard(plan, 'sparkles'))}
          </div>
        )}
      </main>
    </div>
  );
}
