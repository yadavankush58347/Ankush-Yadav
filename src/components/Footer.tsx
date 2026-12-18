import React from 'react';
import { AGENCY_PROFILE } from '../lib/agencyKnowledge';

interface FooterProps {
  onNavigateAdmin: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigateAdmin }) => {
  return (
    <footer className="border-t border-slate-800/80 bg-[#070B14] py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-1">
          <p className="font-display text-sm font-bold text-white">
            {AGENCY_PROFILE.businessName}
          </p>
          <p className="text-xs text-slate-400">
            Founder: {AGENCY_PROFILE.founder} · +91 {AGENCY_PROFILE.phoneDisplay} ·{' '}
            {AGENCY_PROFILE.email}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs text-slate-400">
          <a
            href={AGENCY_PROFILE.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-white transition-colors"
          >
            WhatsApp
          </a>
          <a href={`mailto:${AGENCY_PROFILE.email}`} className="hover:text-white transition-colors">
            Email
          </a>
          <button
            type="button"
            onClick={onNavigateAdmin}
            className="hover:text-white transition-colors"
          >
            Admin Portal
          </button>
        </div>
      </div>
    </footer>
  );
};
