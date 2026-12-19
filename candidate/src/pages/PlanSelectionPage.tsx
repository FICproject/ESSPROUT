import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ArrowLeft, Sparkles, Briefcase, Users, Layers } from 'lucide-react';
import { formatINR } from '@essprout/utils';
import { candidateApi } from '../lib/api';

interface PlanCard {
  code: string;
  name: string;
  priceINR: number;
  billingLabel: string;
  description: string;
  recommended?: boolean;
  features: string[];
  buttonLabel: string;
  icon: 'sparkles' | 'briefcase' | 'users' | 'layers';
}

const DEFAULT_CANDIDATE_PLANS: PlanCard[] = [
  {
    code: 'candidate_free',
    name: 'Free Plan',
    priceINR: 0,
    billingLabel: 'Forever free',
    description: 'Essential tools to discover jobs and apply directly to verified employers.',
    features: [
      'Create a candidate account',
      'Create and manage a basic candidate profile',
      'Browse available job vacancies',
      'Search and explore companies',
      'Apply for available jobs',
      'Track submitted job applications',
      'Receive application status updates',
    ],
    buttonLabel: 'Continue with Free Plan',
    icon: 'briefcase',
  },
  {
    code: 'candidate_premium',
    name: 'Premium Plan',
    priceINR: 299,
    billingLabel: '3 months validity',
    description: 'Accelerated recruitment assistance with guaranteed interview scheduling.',
    recommended: true,
    features: [
      'All features available in the Free Plan',
      'Access to premium recruitment assistance',
      '3 interview schedules within 3 months',
      'Interview opportunities matched to your profile',
      'Additional premium candidate support',
    ],
    buttonLabel: 'Choose Premium Plan',
    icon: 'sparkles',
  },
];

const DEFAULT_EMPLOYER_PLANS: PlanCard[] = [
  {
    code: 'employer_job_posting',
    name: 'Job Posting Plan',
    priceINR: 0,
    billingLabel: 'Configured by Admin',
    description: 'For companies that only want to publish job vacancies and manage hiring.',
    features: [
      'Employer account access',
      'Company profile & multiple branch management',
      'Create and submit job vacancies',
      'HR Manager approval workflow',
      'Publish approved job vacancies',
      'Receive, shortlist & reject candidate applications',
      'Coordinate interviews and update statuses',
    ],
    buttonLabel: 'Choose Job Posting Plan',
    icon: 'briefcase',
  },
  {
    code: 'employer_leads',
    name: 'Candidate Leads Plan',
    priceINR: 0,
    billingLabel: 'Configured by Admin',
    description: 'For companies that want direct access to curated candidate leads from Essprout Admin.',
    features: [
      'Employer account access',
      'Access to the Candidate Leads module',
      'Browse available candidate leads',
      'View profiles & resumes per purchased access',
      'Search & filter by qualification, skills, experience & location',
      'Track previously accessed leads',
    ],
    buttonLabel: 'Choose Candidate Leads Plan',
    icon: 'users',
  },
  {
    code: 'employer_combined',
    name: 'Job Posting + Candidate Leads Plan',
    priceINR: 0,
    billingLabel: 'Configured by Admin',
    description: 'Complete hiring suite combining job postings and the candidate lead database.',
    recommended: true,
    features: [
      'All features in the Job Posting Plan',
      'All features in the Candidate Leads Plan',
      'Manage job vacancies and candidate applications',
      'Access the available candidate lead database',
      'Search and filter candidate leads',
      'Manage recruitment activities from one dashboard',
    ],
    buttonLabel: 'Choose Combined Plan',
    icon: 'layers',
  },
];

function PlanIcon({ icon }: { icon: PlanCard['icon'] }) {
  if (icon === 'sparkles') return <Sparkles className="h-5 w-5" />;
  if (icon === 'users') return <Users className="h-5 w-5" />;
  if (icon === 'layers') return <Layers className="h-5 w-5" />;
  return <Briefcase className="h-5 w-5" />;
}

export default function PlanSelectionPage() {
  const { audience } = useParams<{ audience: string }>();
  const navigate = useNavigate();
  const isEmployer = audience === 'employer';
  const [plans, setPlans] = useState<PlanCard[]>(
    isEmployer ? DEFAULT_EMPLOYER_PLANS : DEFAULT_CANDIDATE_PLANS
  );

  useEffect(() => {
    const defaults = isEmployer ? DEFAULT_EMPLOYER_PLANS : DEFAULT_CANDIDATE_PLANS;
    setPlans(defaults);
    candidateApi
      .get('/payments/career-services/catalog')
      .catch(() => null);
  }, [isEmployer]);

  const handleSelectPlan = (plan: PlanCard) => {
    localStorage.setItem('essprout_selected_plan', plan.code);
    if (isEmployer) {
      navigate('/employer/register');
    } else if (plan.code === 'candidate_premium') {
      navigate('/subscriptions');
    } else {
      navigate('/');
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#151515]">
      <header className="border-b border-[#E2E6E3] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#079B55] text-sm font-bold text-white">
              E
            </span>
            <span className="text-lg font-bold tracking-tight">ESSPROUT</span>
          </Link>
          <button
            type="button"
            onClick={() => navigate('/')}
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
              ? 'Select the plan that best fits your hiring needs — publish job vacancies, access curated candidate leads, or both.'
              : 'Job search and applications are always free. Upgrade to Premium for dedicated recruitment assistance and scheduled interviews.'}
          </p>
        </div>

        <div
          className={`mt-10 grid gap-6 ${
            isEmployer ? 'md:grid-cols-3' : 'mx-auto max-w-4xl md:grid-cols-2'
          }`}
        >
          {plans.map((plan) => (
            <div
              key={plan.code}
              className={`relative flex flex-col justify-between rounded-3xl border bg-white p-7 shadow-sm transition hover:shadow-md ${
                plan.recommended ? 'border-2 border-[#079B55]' : 'border-[#E2E6E3]'
              }`}
            >
              {plan.recommended && (
                <span className="absolute -top-3 right-6 rounded-full bg-[#079B55] px-3 py-1 text-[11px] font-semibold text-white">
                  Recommended
                </span>
              )}

              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E6F5ED] text-[#079B55]">
                  <PlanIcon icon={plan.icon} />
                </div>
                <h2 className="mt-4 font-serif text-2xl font-bold text-[#151515]">{plan.name}</h2>
                <p className="mt-1.5 text-xs text-[#5C6460]">{plan.description}</p>

                <div className="mt-5 border-y border-[#E2E6E3] py-4">
                  <p className="font-sans text-3xl font-bold text-[#151515]">
                    {plan.priceINR === 0 && !isEmployer ? '₹0' : plan.priceINR > 0 ? formatINR(plan.priceINR) : 'Custom'}
                  </p>
                  <p className="mt-0.5 text-xs text-[#5C6460]">{plan.billingLabel}</p>
                </div>

                <ul className="mt-5 space-y-2.5">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs text-[#151515]">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#079B55]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => handleSelectPlan(plan)}
                className={`mt-7 w-full rounded-xl px-4 py-3 text-xs font-semibold transition ${
                  plan.recommended
                    ? 'bg-[#079B55] text-white hover:bg-[#056B3C]'
                    : 'border border-[#079B55] bg-white text-[#079B55] hover:bg-[#079B55] hover:text-white'
                }`}
              >
                {plan.buttonLabel}
              </button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
