import React, { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { AGENCY_PROFILE, AGENCY_SERVICES } from '../lib/agencyKnowledge';
import { submitLeadToFirestore } from '../lib/firestoreService';
import { validateLeadInput } from '../lib/validation';

interface LeadContactSectionProps {
  preselectedService?: string;
}

export const LeadContactSection: React.FC<LeadContactSectionProps> = ({
  preselectedService,
}) => {
  const [name, setName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [service, setService] = useState(preselectedService || AGENCY_SERVICES[0].name);
  const [city, setCity] = useState('');
  const [requirements, setRequirements] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedLeadId, setSubmittedLeadId] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedService) {
      setService(preselectedService);
    }
  }, [preselectedService]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');

    const check = validateLeadInput({
      name,
      businessName,
      phone,
      service,
      city,
      requirements,
      consentGiven,
      source: 'website_form',
    });

    if (!check.valid) {
      setFieldErrors(check.errors as Record<string, string>);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await submitLeadToFirestore({
        name,
        businessName,
        phone,
        service,
        city,
        requirements,
        consentGiven,
        source: 'website_form',
      });
      setSubmittedLeadId(res.id);
      setName('');
      setBusinessName('');
      setPhone('');
      setCity('');
      setRequirements('');
      setConsentGiven(false);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Unable to submit inquiry. Please try WhatsApp.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section id="contact" className="py-16 sm:py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 space-y-6">
            <p className="text-xs font-medium tracking-wider text-blue-400">
              Start a Conversation
            </p>
            <h2
              className="font-display text-2xl sm:text-4xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              Tell us about your business goals.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Share your target city and required digital marketing service. Ankush Yadav or our
              team will review your goals and reach out with a realistic plan.
            </p>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F172A]/70 space-y-3">
              <p className="text-sm font-semibold text-white">Prefer chatting directly?</p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Message Ankush Yadav directly on WhatsApp or ask ANKUSH AI anytime using the
                assistant button at the bottom right.
              </p>
              <a
                href={AGENCY_PROFILE.whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors"
              >
                Chat on WhatsApp (+91 {AGENCY_PROFILE.phoneDisplay})
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="p-6 sm:p-8 rounded-xl border border-slate-800 bg-[#0F172A]">
              {submittedLeadId ? (
                <div className="py-8 text-center space-y-4">
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                  <h3 className="font-display text-xl font-bold text-white">
                    Inquiry Received
                  </h3>
                  <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                    Thank you for contacting {AGENCY_PROFILE.businessName}. Your details have been
                    securely saved and Ankush Yadav will connect with you shortly.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <a
                      href={AGENCY_PROFILE.whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      Message on WhatsApp
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setSubmittedLeadId(null)}
                      className="px-4 py-2.5 border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium rounded-lg transition-colors"
                    >
                      Submit Another Inquiry
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="lead-name" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Your Name *
                      </label>
                      <input
                        id="lead-name"
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Rahul Sharma"
                        maxLength={100}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      {fieldErrors.name && (
                        <p className="mt-1 text-xs text-rose-400">{fieldErrors.name}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="lead-business" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Business Name *
                      </label>
                      <input
                        id="lead-business"
                        type="text"
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g. Sharma Dental Studio"
                        maxLength={120}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      {fieldErrors.businessName && (
                        <p className="mt-1 text-xs text-rose-400">{fieldErrors.businessName}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="lead-phone" className="block text-xs font-medium text-slate-300 mb-1.5">
                        Mobile / WhatsApp Number *
                      </label>
                      <input
                        id="lead-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. 9876543210"
                        maxLength={16}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      {fieldErrors.phone && (
                        <p className="mt-1 text-xs text-rose-400">{fieldErrors.phone}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="lead-city" className="block text-xs font-medium text-slate-300 mb-1.5">
                        City *
                      </label>
                      <input
                        id="lead-city"
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Patna, Delhi, Jaipur"
                        maxLength={80}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                      />
                      {fieldErrors.city && (
                        <p className="mt-1 text-xs text-rose-400">{fieldErrors.city}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lead-service" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Required Service *
                    </label>
                    <select
                      id="lead-service"
                      value={service}
                      onChange={(e) => setService(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white focus:outline-none focus:border-blue-500"
                    >
                      {AGENCY_SERVICES.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    {fieldErrors.service && (
                      <p className="mt-1 text-xs text-rose-400">{fieldErrors.service}</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="lead-requirements" className="block text-xs font-medium text-slate-300 mb-1.5">
                      Short Description of Requirements *
                    </label>
                    <textarea
                      id="lead-requirements"
                      rows={3}
                      value={requirements}
                      onChange={(e) => setRequirements(e.target.value)}
                      placeholder="Briefly describe your product/service and what outcome you want..."
                      maxLength={1000}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
                    />
                    {fieldErrors.requirements && (
                      <p className="mt-1 text-xs text-rose-400">{fieldErrors.requirements}</p>
                    )}
                  </div>

                  <div>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={consentGiven}
                        onChange={(e) => setConsentGiven(e.target.checked)}
                        className="mt-0.5 w-4 h-4 rounded border-slate-600 bg-[#070B14] text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-xs text-slate-300 leading-relaxed">
                        I consent to {AGENCY_PROFILE.businessName} saving my contact details to
                        follow up regarding my digital marketing inquiry.
                      </span>
                    </label>
                    {fieldErrors.consentGiven && (
                      <p className="mt-1 text-xs text-rose-400">{fieldErrors.consentGiven}</p>
                    )}
                  </div>

                  {submitError && (
                    <div
                      role="alert"
                      className="p-3 rounded-lg border border-rose-500/40 bg-rose-950/40 text-xs text-rose-200"
                    >
                      {submitError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {submitting ? 'Submitting Inquiry...' : 'Submit Inquiry'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
