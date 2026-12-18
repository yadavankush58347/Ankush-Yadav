import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { AGENCY_PROFILE } from '../lib/agencyKnowledge';

interface NavbarProps {
  currentView: 'public' | 'admin';
  onNavigateView: (view: 'public' | 'admin', sectionId?: string) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentView, onNavigateView }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSectionClick = (e: React.MouseEvent, sectionId: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigateView('public', sectionId);
  };

  const handleAdminClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigateView('admin');
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070B14]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => handleSectionClick(e, 'top')}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-500 rounded"
        >
          {AGENCY_PROFILE.businessName}
        </a>

        {/* Zone 2: Concise single-line text nav links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-300"
        >
          <a
            href="#services"
            onClick={(e) => handleSectionClick(e, 'services')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Services
          </a>
          <a
            href="#results"
            onClick={(e) => handleSectionClick(e, 'results')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Case Studies
          </a>
          <a
            href="#about"
            onClick={(e) => handleSectionClick(e, 'about')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Founder
          </a>
          <a
            href="#contact"
            onClick={(e) => handleSectionClick(e, 'contact')}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0 py-1"
          >
            Contact
          </a>
          <a
            href="/admin"
            onClick={handleAdminClick}
            className={`transition-colors whitespace-nowrap shrink-0 py-1 ${
              currentView === 'admin' ? 'text-blue-400 font-semibold' : 'hover:text-white'
            }`}
          >
            Admin
          </a>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href={AGENCY_PROFILE.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
          >
            WhatsApp Ankush
          </a>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-800 text-slate-200 hover:bg-slate-800/70 transition-colors"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden border-t border-slate-800 bg-[#070B14] px-4 py-4 space-y-2"
        >
          <a
            href="#services"
            onClick={(e) => handleSectionClick(e, 'services')}
            className="block px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/60 rounded-lg"
          >
            Services
          </a>
          <a
            href="#results"
            onClick={(e) => handleSectionClick(e, 'results')}
            className="block px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/60 rounded-lg"
          >
            Case Studies
          </a>
          <a
            href="#about"
            onClick={(e) => handleSectionClick(e, 'about')}
            className="block px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/60 rounded-lg"
          >
            Founder
          </a>
          <a
            href="#contact"
            onClick={(e) => handleSectionClick(e, 'contact')}
            className="block px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-800/60 rounded-lg"
          >
            Contact
          </a>
          <a
            href="/admin"
            onClick={handleAdminClick}
            className="block px-3 py-2.5 text-sm font-medium text-blue-400 hover:bg-slate-800/60 rounded-lg"
          >
            Admin Panel
          </a>
          <a
            href={AGENCY_PROFILE.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-center mt-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg"
          >
            WhatsApp Ankush
          </a>
        </nav>
      )}
    </header>
  );
};
