import mongoose, { Schema, type Document } from 'mongoose';

export interface ISiteContent extends Document {
  key: string;
  heroBadge?: string;
  heroSubtitle?: string;
  heroHeadlines?: Array<{
    line1Prefix: string;
    line1Highlight: string;
    line2Prefix: string;
    line2Highlight: string;
  }>;
  topCompaniesTitle?: string;
  topCompaniesBadge?: string;
  topCompanies?: Array<{ name: string; logo: string }>;
  featuredJobsTitle?: string;
  featuredJobsBadge?: string;
  featuredJobsItems?: Array<{ title: string; company: string; location: string; badge?: string }>;
  nextOpportunityTitle?: string;
  nextOpportunitySubtitle?: string;
  plansTitle?: string;
  plansBadge?: string;
  plansCards?: Array<{
    badge: string;
    title: string;
    description: string;
    buttonText: string;
    buttonLink: string;
  }>;
  howItWorksTitle?: string;
  howItWorksBadge?: string;
  howItWorksSteps?: Array<{ number: string; title: string; description: string }>;
  categoriesTitle?: string;
  categoriesBadge?: string;
  categoriesItems?: Array<{ name: string; count?: string }>;
  whyChooseTitle?: string;
  whyChooseBadge?: string;
  whyChooseItems?: Array<{ title: string; description: string }>;
  premiumPageTitle?: string;
  premiumPageSubtitle?: string;
  aboutTitle?: string;
  aboutDescription?: string;
  aboutMission?: string;
  aboutVision?: string;
  updatedAt: Date;
}

const SiteContentSchema = new Schema<ISiteContent>(
  {
    key: { type: String, required: true, unique: true, default: 'landing' },
    heroBadge: { type: String },
    heroSubtitle: { type: String },
    heroHeadlines: [
      {
        line1Prefix: { type: String },
        line1Highlight: { type: String },
        line2Prefix: { type: String },
        line2Highlight: { type: String },
      },
    ],
    topCompaniesTitle: { type: String },
    topCompaniesBadge: { type: String },
    topCompanies: [{ name: { type: String }, logo: { type: String } }],
    featuredJobsTitle: { type: String },
    featuredJobsBadge: { type: String },
    featuredJobsItems: [
      {
        title: { type: String },
        company: { type: String },
        location: { type: String },
        badge: { type: String },
      },
    ],
    nextOpportunityTitle: { type: String },
    nextOpportunitySubtitle: { type: String },
    plansTitle: { type: String },
    plansBadge: { type: String },
    plansCards: [
      {
        badge: { type: String },
        title: { type: String },
        description: { type: String },
        buttonText: { type: String },
        buttonLink: { type: String },
      },
    ],
    howItWorksTitle: { type: String },
    howItWorksBadge: { type: String },
    howItWorksSteps: [
      {
        number: { type: String },
        title: { type: String },
        description: { type: String },
      },
    ],
    categoriesTitle: { type: String },
    categoriesBadge: { type: String },
    categoriesItems: [
      {
        name: { type: String },
        count: { type: String },
      },
    ],
    whyChooseTitle: { type: String },
    whyChooseBadge: { type: String },
    whyChooseItems: [
      {
        title: { type: String },
        description: { type: String },
      },
    ],
    premiumPageTitle: { type: String },
    premiumPageSubtitle: { type: String },
    aboutTitle: { type: String },
    aboutDescription: { type: String },
    aboutMission: { type: String },
    aboutVision: { type: String },
  },
  { timestamps: true }
);

export const SiteContentModel = mongoose.model<ISiteContent>('SiteContent', SiteContentSchema);
