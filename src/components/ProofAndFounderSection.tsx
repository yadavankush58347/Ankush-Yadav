import React, { useState } from 'react';
import { ExternalLink, Mail, Phone } from 'lucide-react';
import { AGENCY_PROFILE } from '../lib/agencyKnowledge';

const CASE_WORKFLOWS = [
  {
    industry: 'Local Clinics & Healthcare',
    challenge: 'Low daily appointment inquiries and unoptimized social presence.',
    execution:
      'Rebuilt Instagram business profile, launched geo-targeted Meta Instant Form ads with qualifying questions, and connected direct WhatsApp follow-up.',
    outcome: 'Structured patient inquiry pipeline with clear cost-per-inquiry tracking.',
  },
  {
    industry: 'Retail & Boutique Brands',
    challenge: 'Boosted posts generating likes without real buyer DMs or store visits.',
    execution:
      'Replaced random boosts with structured Facebook & Instagram catalog and click-to-WhatsApp campaigns paired with custom carousel post designs.',
    outcome: 'Focused buyer conversations and measurable local showroom footfall.',
  },
  {
    industry: 'Coaching & Service Providers',
    challenge: 'Inconsistent lead quality from broad awareness ads.',
    execution:
      'Implemented multi-step Meta lead forms filtering city and intent, backed by a 90-day social content calendar and retargeting creatives.',
    outcome: 'Higher-intent consultation requests ready for sales calls.',
  },
];

export const ProofAndFounderSection: React.FC = () => {
  const [founderImgError, setFounderImgError] = useState(false);

  return (
    <>
      {/* Execution Frameworks / Results */}
      <section id="results" className="py-16 sm:py-20 border-b border-slate-800/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3 mb-12">
            <p className="text-xs font-medium tracking-wider text-blue-400">
              How We Deliver
            </p>
            <h2
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Built around qualified customer conversations, not vanity likes.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {CASE_WORKFLOWS.map((item, idx) => (
              <div
                key={item.industry}
                className="p-6 rounded-xl border border-slate-800 bg-[#0F172A]/70 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="font-mono text-blue-400 tabular-nums">
                      0{idx + 1}
                    </span>
                    <span>{item.industry}</span>
                  </div>
                  <h3 className="font-display text-base font-semibold text-white">
                    {item.challenge}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {item.execution}
                  </p>
                </div>
                <p className="pt-4 border-t border-slate-800/80 text-xs text-slate-400 leading-relaxed">
                  Focus: {item.outcome}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Founder & Agency Profile */}
      <section id="about" className="py-16 sm:py-20 border-b border-slate-800/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <div className="aspect-square max-w-md mx-auto rounded-xl overflow-hidden border border-slate-800 bg-[#0F172A]">
                {!founderImgError ? (
                  <img
                    src="/src/assets/images/founder_portrait_studio_1797606875188.jpg"
                    alt="Ankush Yadav, Founder of Ankush Digital Marketing"
                    referrerPolicy="no-referrer"
                    onError={() => setFounderImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 text-slate-400 text-sm">
                    {AGENCY_PROFILE.founder}
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <p className="text-xs font-medium tracking-wider text-blue-400">
                Meet the Founder
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white">
                {AGENCY_PROFILE.founder}
              </h2>
              <p className="text-base text-slate-300 leading-relaxed">
                Founder of {AGENCY_PROFILE.businessName}, Ankush Yadav works directly with business
                owners to set up high-converting Instagram profiles, design consistent social media
                creatives, and manage ROI-focused Facebook &amp; Instagram ad campaigns.
              </p>
              <p className="text-sm text-slate-400 leading-relaxed">
                No inflated promises or fake guarantees—every campaign is tailored around your
                local market, product margins, and clear communication in English, Hindi, or
                Hinglish.
              </p>

              <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <a
                  href={AGENCY_PROFILE.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-4 rounded-xl border border-slate-800 bg-[#0F172A] hover:border-blue-500/60 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-blue-400 shrink-0" />
                    <div>
                      <p className="text-xs text-slate-400">WhatsApp &amp; Direct Call</p>
                      <p className="text-sm font-mono font-medium text-white tabular-nums">
                        +91 {AGENCY_PROFILE.phoneDisplay}
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400" />
                </a>

                <a
                  href={`mailto:${AGENCY_PROFILE.email}`}
                  className="flex items-center justify-between p-4 rounded-xl border border-slate-800 bg-[#0F172A] hover:border-blue-500/60 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Mail className="w-4 h-4 text-blue-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400">Business Email</p>
                      <p className="text-sm font-medium text-white truncate">
                        {AGENCY_PROFILE.email}
                      </p>
                    </div>
                  </div>
                  <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
