import React, { useState } from 'react';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { AGENCY_PROFILE } from '../lib/agencyKnowledge';

interface HeroSectionProps {
  onOpenChat: (initialPrompt?: string) => void;
  onScrollToContact: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onOpenChat,
  onScrollToContact,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <section id="top" className="relative pt-12 pb-16 sm:pt-16 sm:pb-20 border-b border-slate-800/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-6">
              <p className="text-xs font-medium tracking-wider text-blue-400">
                {AGENCY_PROFILE.businessName} · Founded by {AGENCY_PROFILE.founder}
              </p>

              <h1
                className="font-display font-bold tracking-tight text-white leading-[1.1]"
                style={{
                  fontSize: 'clamp(2.25rem, 4vw, 3.5rem)',
                  textWrap: 'balance',
                }}
              >
                Performance Meta Ads and lead systems built for real business growth.
              </h1>

              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                We help businesses attract consistent customer inquiries through targeted Facebook
                and Instagram advertising, conversion-ready Instagram profiles, and structured lead
                generation funnels.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={onScrollToContact}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
                >
                  Request Growth Strategy
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onOpenChat()}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#0F172A] hover:bg-slate-800 border border-slate-700 text-slate-100 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageSquare className="w-4 h-4 text-blue-400" />
                  Ask ANKUSH AI
                </button>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-slate-400">
              <span className="whitespace-nowrap">Meta Ads Management</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Instagram Setup</span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">WhatsApp &amp; Lead Funnels</span>
            </div>
          </div>

          {/* Right Media Column */}
          <div className="lg:col-span-6 flex">
            <div className="relative w-full min-h-[280px] sm:min-h-[360px] rounded-xl overflow-hidden border border-slate-800 bg-[#0F172A]">
              {!imgError ? (
                <img
                  src="/src/assets/images/hero_agency_studio_1797606874919.jpg"
                  alt="Ankush Digital Marketing strategy studio and campaign analytics workspace"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-[#0F172A] to-[#070B14] text-center">
                  <p className="font-display text-lg font-semibold text-white">
                    {AGENCY_PROFILE.businessName}
                  </p>
                  <p className="text-sm text-slate-400 mt-1">
                    Meta Ads · Social Media · Lead Generation
                  </p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/85 via-black/45 to-transparent">
                <p className="text-xs font-medium text-blue-300">
                  Direct Consultation · +91 {AGENCY_PROFILE.phoneDisplay}
                </p>
                <p className="text-sm text-slate-100 mt-0.5">
                  Tailored Meta &amp; Social Media campaigns managed hands-on by Ankush Yadav.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Capability Summary Strip */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-800/80 rounded-xl bg-[#0F172A]/60 divide-y sm:divide-y-0 sm:divide-x divide-slate-800/80">
          <div className="p-5">
            <p className="font-mono text-xs text-blue-400 tabular-nums">01</p>
            <p className="font-display text-sm font-semibold text-white mt-1.5">
              Meta Ads Execution
            </p>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Audience segmentation, pixel events, and ad creative testing on Facebook &amp; Instagram.
            </p>
          </div>
          <div className="p-5">
            <p className="font-mono text-xs text-blue-400 tabular-nums">02</p>
            <p className="font-display text-sm font-semibold text-white mt-1.5">
              Conversion Profiles
            </p>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Complete Instagram business setup with structured bio, highlights, and inquiry links.
            </p>
          </div>
          <div className="p-5">
            <p className="font-mono text-xs text-blue-400 tabular-nums">03</p>
            <p className="font-display text-sm font-semibold text-white mt-1.5">
              Qualified Lead Capture
            </p>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Instant lead forms and click-to-WhatsApp flows built to filter serious local buyers.
            </p>
          </div>
          <div className="p-5">
            <p className="font-mono text-xs text-blue-400 tabular-nums">04</p>
            <p className="font-display text-sm font-semibold text-white mt-1.5">
              Transparent Reporting
            </p>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Clear communication in English, Hindi, or Hinglish with zero hidden metrics.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
