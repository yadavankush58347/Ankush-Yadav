import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { AGENCY_SERVICES } from '../lib/agencyKnowledge';

interface ServicesSectionProps {
  onSelectServiceForLead: (serviceName: string) => void;
  onAskAiAboutService: (serviceName: string) => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({
  onSelectServiceForLead,
  onAskAiAboutService,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <section id="services" className="py-16 sm:py-20 border-b border-slate-800/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12">
          <div className="space-y-3 max-w-2xl">
            <p className="text-xs font-medium tracking-wider text-blue-400">
              Core Capabilities
            </p>
            <h2
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Digital marketing services engineered for measurable inquiries.
            </h2>
          </div>
          <p className="text-sm text-slate-400 max-w-md leading-relaxed">
            Every engagement starts with your offer, target city, and realistic ad economics—never
            cookie-cutter templates.
          </p>
        </div>

        {/* Asymmetric Feature Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
          <div className="lg:col-span-5 rounded-xl overflow-hidden border border-slate-800 bg-[#0F172A] min-h-[260px]">
            {!imgError ? (
              <img
                src="/src/assets/images/meta_ads_strategy_1797606875573.jpg"
                alt="Meta Ads strategy and campaign planning dashboard on tablet"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8 text-slate-400 text-sm">
                Meta Ads &amp; Campaign Analytics
              </div>
            )}
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {AGENCY_SERVICES.slice(0, 2).map((service) => (
              <div
                key={service.id}
                className="flex flex-col justify-between p-6 rounded-xl border border-slate-800 bg-[#0F172A]/80 hover:border-slate-700 transition-colors"
              >
                <div className="space-y-3">
                  <span className="font-mono text-xs text-blue-400 tabular-nums">
                    {service.code}
                  </span>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {service.name}
                  </h3>
                  <p className="text-sm text-slate-300 leading-relaxed">
                    {service.shortDesc}
                  </p>
                  <ul className="pt-2 space-y-1.5 text-xs text-slate-400">
                    {service.deliverables.map((item) => (
                      <li key={item}>· {item}</li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-800/80 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectServiceForLead(service.name)}
                    className="text-xs font-semibold text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    Request Quote
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onAskAiAboutService(`Tell me more about ${service.name} for my business`)
                    }
                    className="text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap"
                  >
                    Ask ANKUSH AI
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Remaining 6 Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {AGENCY_SERVICES.slice(2).map((service) => (
            <div
              key={service.id}
              className="flex flex-col justify-between p-6 rounded-xl border border-slate-800 bg-[#0F172A]/60 hover:border-slate-700 transition-colors"
            >
              <div className="space-y-3">
                <span className="font-mono text-xs text-blue-400 tabular-nums">
                  {service.code}
                </span>
                <h3 className="font-display text-lg font-semibold text-white">
                  {service.name}
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {service.shortDesc}
                </p>
                <ul className="pt-2 space-y-1.5 text-xs text-slate-400">
                  {service.deliverables.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-5 mt-5 border-t border-slate-800/80 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSelectServiceForLead(service.name)}
                  className="text-xs font-semibold text-blue-400 hover:text-blue-300 inline-flex items-center gap-1 whitespace-nowrap"
                >
                  Request Quote
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskAiAboutService(`How can ${service.name} help my business?`)
                  }
                  className="text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap"
                >
                  Ask ANKUSH AI
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
