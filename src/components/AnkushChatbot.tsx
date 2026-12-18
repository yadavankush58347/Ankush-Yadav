import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  MessageSquare,
  Minus,
  RotateCcw,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AGENCY_PROFILE,
  AGENCY_SERVICES,
  ChatbotConfig,
} from '../lib/agencyKnowledge';
import { getOptionalAppCheckToken } from '../lib/firebase';
import {
  logChatTurnToFirestore,
  StoredFaqItem,
  submitLeadToFirestore,
} from '../lib/firestoreService';
import { validateChatMessage, validateLeadInput } from '../lib/validation';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestLeadCapture?: boolean;
  error?: boolean;
  retryPrompt?: string;
}

interface AnkushChatbotProps {
  config: ChatbotConfig;
  faqs: StoredFaqItem[];
  isOpen: boolean;
  isMinimized: boolean;
  externalPrompt: string | null;
  onConsumeExternalPrompt: () => void;
  onOpen: () => void;
  onClose: () => void;
  onToggleMinimize: () => void;
}

function createSessionId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14);
  return `sess_${Date.now()}_${rand}`;
}

export const AnkushChatbot: React.FC<AnkushChatbotProps> = ({
  config,
  faqs,
  isOpen,
  isMinimized,
  externalPrompt,
  onConsumeExternalPrompt,
  onOpen,
  onClose,
  onToggleMinimize,
}) => {
  const [sessionId, setSessionId] = useState<string>(() => createSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: config.welcomeMessage,
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  // In-chat Lead Capture Form State
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadBusiness, setLeadBusiness] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadService, setLeadService] = useState<string>(AGENCY_SERVICES[0].name);
  const [leadCity, setLeadCity] = useState('');
  const [leadRequirements, setLeadRequirements] = useState('');
  const [leadConsent, setLeadConsent] = useState(false);
  const [leadErrors, setLeadErrors] = useState<Record<string, string>>({});
  const [leadSubmitError, setLeadSubmitError] = useState('');
  const [leadSubmitting, setLeadSubmitting] = useState(false);
  const [leadSaved, setLeadSaved] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [{ id: 'welcome', role: 'assistant', content: config.welcomeMessage }];
      }
      return prev;
    });
  }, [config.welcomeMessage]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping, showLeadForm, isOpen, isMinimized]);

  const sendMessage = async (rawText: string) => {
    const check = validateChatMessage(rawText);
    if (!check.valid || isTyping) return;

    const userText = check.sanitized;
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: userText,
    };

    const historySnapshot = messages
      .filter((m) => !m.error && m.id !== 'welcome')
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      const appCheckToken = await getOptionalAppCheckToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (appCheckToken) {
        headers['X-Firebase-AppCheck'] = appCheckToken;
      }

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          message: userText,
          sessionId,
          history: historySnapshot,
          faqs: faqs
            .filter((f) => f.active)
            .map((f) => ({
              question: f.question,
              answer: f.answer,
              category: f.category,
              active: f.active,
            })),
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        detectedLanguage?: 'en' | 'hi' | 'hinglish';
        detectedService?: string;
        sentiment?: 'positive' | 'neutral' | 'negative';
        suggestLeadCapture?: boolean;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        throw new Error(
          data.error || 'Could not reach ANKUSH AI. Please try again or contact us on WhatsApp.'
        );
      }

      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        suggestLeadCapture: Boolean(data.suggestLeadCapture),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      void logChatTurnToFirestore({
        sessionId,
        userMessage: userText,
        assistantReply: data.reply,
        languageHint: data.detectedLanguage || 'auto',
        detectedService: data.detectedService || 'General',
        sentiment: data.sentiment || 'neutral',
      });
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : 'Temporary connection issue. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          content: errMsg,
          error: true,
          retryPrompt: userText,
        },
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  useEffect(() => {
    if (externalPrompt && isOpen && !isMinimized) {
      const promptToRun = externalPrompt;
      onConsumeExternalPrompt();
      void sendMessage(promptToRun);
    }
  }, [externalPrompt, isOpen, isMinimized]);

  const handleClearChat = () => {
    setSessionId(createSessionId());
    setMessages([{ id: 'welcome', role: 'assistant', content: config.welcomeMessage }]);
    setShowLeadForm(false);
    setLeadSaved(false);
    setLeadSubmitError('');
  };

  const handleSubmitChatLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadSubmitError('');

    const check = validateLeadInput({
      name: leadName,
      businessName: leadBusiness,
      phone: leadPhone,
      service: leadService,
      city: leadCity,
      requirements: leadRequirements,
      consentGiven: leadConsent,
      source: 'chatbot',
    });

    if (!check.valid) {
      setLeadErrors(check.errors as Record<string, string>);
      return;
    }

    setLeadErrors({});
    setLeadSubmitting(true);

    try {
      await submitLeadToFirestore({
        name: leadName,
        businessName: leadBusiness,
        phone: leadPhone,
        service: leadService,
        city: leadCity,
        requirements: leadRequirements,
        consentGiven: leadConsent,
        source: 'chatbot',
      });
      setLeadSaved(true);
      setLeadName('');
      setLeadBusiness('');
      setLeadPhone('');
      setLeadCity('');
      setLeadRequirements('');
      setLeadConsent(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `lead_ok_${Date.now()}`,
          role: 'assistant',
          content:
            'Dhanyawad! Your requirements have been saved securely. Ankush Yadav or our team will contact you shortly. For immediate discussion, you can also tap WhatsApp above.',
        },
      ]);
    } catch (err) {
      setLeadSubmitError(
        err instanceof Error ? err.message : 'Unable to save lead right now.'
      );
    } finally {
      setLeadSubmitting(false);
    }
  };

  if (!config.enabled) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex flex-col items-end">
      {/* Chat Window */}
      {isOpen && (
        <section
          aria-label={`${config.botName} Assistant`}
          className={`mb-3 w-[calc(100vw-2rem)] sm:w-[400px] rounded-2xl border border-slate-700/80 bg-[#0B1220] shadow-2xl overflow-hidden transition-all duration-200 ease-out origin-bottom-right flex flex-col ${
            isMinimized ? 'h-16' : 'h-[min(82dvh,590px)]'
          }`}
        >
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#0F172A] to-[#13223F] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold text-white truncate">
                {config.botName}
              </h2>
              <p className="text-xs text-blue-300 truncate">{config.subtitle}</p>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleClearChat}
                aria-label="Clear chat history"
                title="Clear chat"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleMinimize}
                aria-label={isMinimized ? 'Restore chatbot' : 'Minimize chatbot'}
                title={isMinimized ? 'Restore' : 'Minimize'}
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close chatbot"
                title="Close"
                className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {!isMinimized && (
            <>
              {/* Quick Actions Bar */}
              <div className="px-3.5 py-2 bg-[#070B14] border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
                <a
                  href={AGENCY_PROFILE.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-600/30 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  WhatsApp Ankush
                  <ExternalLink className="w-3 h-3" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    setShowLeadForm((prev) => !prev);
                    setLeadSaved(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-300 hover:bg-blue-600/30 text-xs font-medium transition-colors whitespace-nowrap"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  {showLeadForm ? 'Back to Chat' : 'Request Callback'}
                </button>
              </div>

              {/* Body: Either Lead Form or Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[#070B14]">
                {showLeadForm ? (
                  <div className="p-4 rounded-xl border border-slate-800 bg-[#0F172A] space-y-3">
                    <div className="space-y-1">
                      <h3 className="font-display text-sm font-semibold text-white">
                        Share Your Requirements
                      </h3>
                      <p className="text-xs text-slate-400">
                        Ankush Yadav will review your details and reach out shortly.
                      </p>
                    </div>

                    {leadSaved ? (
                      <div className="py-5 text-center space-y-3">
                        <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
                        <p className="text-xs text-slate-200 leading-relaxed">
                          Your callback request is saved. You can continue chatting or close this
                          panel.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowLeadForm(false);
                            setLeadSaved(false);
                          }}
                          className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg"
                        >
                          Return to Chat
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitChatLead} noValidate className="space-y-3">
                        <div>
                          <label htmlFor="chat-lead-name" className="block text-xs text-slate-300 mb-1">
                            Customer Name *
                          </label>
                          <input
                            id="chat-lead-name"
                            type="text"
                            value={leadName}
                            onChange={(e) => setLeadName(e.target.value)}
                            placeholder="Your full name"
                            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white focus:outline-none focus:border-blue-500"
                          />
                          {leadErrors.name && (
                            <p className="mt-1 text-[11px] text-rose-400">{leadErrors.name}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="chat-lead-business" className="block text-xs text-slate-300 mb-1">
                            Business Name *
                          </label>
                          <input
                            id="chat-lead-business"
                            type="text"
                            value={leadBusiness}
                            onChange={(e) => setLeadBusiness(e.target.value)}
                            placeholder="Your business or brand"
                            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white focus:outline-none focus:border-blue-500"
                          />
                          {leadErrors.businessName && (
                            <p className="mt-1 text-[11px] text-rose-400">
                              {leadErrors.businessName}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label htmlFor="chat-lead-phone" className="block text-xs text-slate-300 mb-1">
                              Mobile Number *
                            </label>
                            <input
                              id="chat-lead-phone"
                              type="tel"
                              value={leadPhone}
                              onChange={(e) => setLeadPhone(e.target.value)}
                              placeholder="10-digit mobile"
                              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-blue-500"
                            />
                            {leadErrors.phone && (
                              <p className="mt-1 text-[11px] text-rose-400">{leadErrors.phone}</p>
                            )}
                          </div>

                          <div>
                            <label htmlFor="chat-lead-city" className="block text-xs text-slate-300 mb-1">
                              City *
                            </label>
                            <input
                              id="chat-lead-city"
                              type="text"
                              value={leadCity}
                              onChange={(e) => setLeadCity(e.target.value)}
                              placeholder="e.g. Patna"
                              className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white focus:outline-none focus:border-blue-500"
                            />
                            {leadErrors.city && (
                              <p className="mt-1 text-[11px] text-rose-400">{leadErrors.city}</p>
                            )}
                          </div>
                        </div>

                        <div>
                          <label htmlFor="chat-lead-service" className="block text-xs text-slate-300 mb-1">
                            Required Service *
                          </label>
                          <select
                            id="chat-lead-service"
                            value={leadService}
                            onChange={(e) => setLeadService(e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white focus:outline-none focus:border-blue-500"
                          >
                            {AGENCY_SERVICES.map((s) => (
                              <option key={s.id} value={s.name}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label htmlFor="chat-lead-req" className="block text-xs text-slate-300 mb-1">
                            Requirements *
                          </label>
                          <textarea
                            id="chat-lead-req"
                            rows={2}
                            value={leadRequirements}
                            onChange={(e) => setLeadRequirements(e.target.value)}
                            placeholder="What goals or services are you looking for?"
                            className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white focus:outline-none focus:border-blue-500 resize-none"
                          />
                          {leadErrors.requirements && (
                            <p className="mt-1 text-[11px] text-rose-400">
                              {leadErrors.requirements}
                            </p>
                          )}
                        </div>

                        <div>
                          <label className="flex items-start gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={leadConsent}
                              onChange={(e) => setLeadConsent(e.target.checked)}
                              className="mt-0.5 w-3.5 h-3.5 rounded border-slate-600 bg-[#070B14] text-blue-600"
                            />
                            <span className="text-[11px] text-slate-300 leading-snug">
                              I agree to share my personal contact details with Ankush Digital
                              Marketing for consultation follow-up.
                            </span>
                          </label>
                          {leadErrors.consentGiven && (
                            <p className="mt-1 text-[11px] text-rose-400">
                              {leadErrors.consentGiven}
                            </p>
                          )}
                        </div>

                        {leadSubmitError && (
                          <p role="alert" className="text-[11px] text-rose-300 bg-rose-950/40 p-2 rounded border border-rose-500/40">
                            {leadSubmitError}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={leadSubmitting}
                          className="w-full inline-flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                          {leadSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                          {leadSubmitting ? 'Saving...' : 'Submit Callback Request'}
                        </button>
                      </form>
                    )}
                  </div>
                ) : (
                  <>
                    {messages.map((msg) => (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          msg.role === 'user' ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div
                          className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                            msg.role === 'user'
                              ? 'bg-blue-600 text-white'
                              : msg.error
                              ? 'bg-rose-950/50 border border-rose-500/40 text-rose-200'
                              : 'bg-[#0F172A] border border-slate-800 text-slate-100'
                          }`}
                        >
                          {msg.content}
                        </div>

                        {msg.error && msg.retryPrompt && (
                          <button
                            type="button"
                            onClick={() => void sendMessage(msg.retryPrompt!)}
                            className="mt-1.5 text-[11px] font-medium text-blue-400 hover:text-blue-300"
                          >
                            Retry message
                          </button>
                        )}

                        {msg.suggestLeadCapture && (
                          <button
                            type="button"
                            onClick={() => setShowLeadForm(true)}
                            className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-medium transition-colors"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Share Details for Callback
                          </button>
                        )}
                      </div>
                    ))}

                    {messages.length <= 1 && config.suggestedQuestions.length > 0 && (
                      <div className="pt-2 space-y-2">
                        <p className="text-[11px] font-medium text-slate-400">
                          Suggested questions
                        </p>
                        <div className="flex flex-col gap-1.5">
                          {config.suggestedQuestions.map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => void sendMessage(q)}
                              className="text-left px-3 py-2 rounded-lg border border-slate-800 bg-[#0F172A]/80 hover:border-blue-500/60 hover:bg-[#0F172A] text-xs text-slate-200 transition-colors"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {isTyping && (
                      <div
                        aria-live="polite"
                        className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#0F172A] border border-slate-800 text-xs text-slate-400"
                      >
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
                        <span>{config.botName} is typing...</span>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </>
                )}
              </div>

              {/* Message Composer */}
              {!showLeadForm && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void sendMessage(input);
                  }}
                  className="p-3 border-t border-slate-800 bg-[#0B1220] flex items-center gap-2 shrink-0"
                >
                  <label htmlFor="ankush-chat-input" className="sr-only">
                    Ask a question in English, Hindi, or Hinglish
                  </label>
                  <input
                    id="ankush-chat-input"
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask in English, Hindi, or Hinglish..."
                    maxLength={600}
                    disabled={isTyping}
                    className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={isTyping || !input.trim()}
                    aria-label="Send chat message"
                    className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white transition-colors shrink-0"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              )}
            </>
          )}
        </section>
      )}

      {/* Floating Launcher Button */}
      <button
        type="button"
        onClick={() => {
          if (!isOpen) onOpen();
          else if (isMinimized) onToggleMinimize();
          else onClose();
        }}
        aria-label={isOpen ? `Toggle ${config.botName}` : `Open ${config.botName} Assistant`}
        className={`${
          isOpen && !isMinimized ? 'hidden sm:inline-flex' : 'inline-flex'
        } items-center gap-2.5 px-4 py-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white shadow-xl border border-blue-400/30 transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400`}
      >
        <MessageSquare className="w-5 h-5" />
        <span className="font-display text-xs sm:text-sm font-semibold whitespace-nowrap">
          {config.botName}
        </span>
      </button>
    </div>
  );
};
