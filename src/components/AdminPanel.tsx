import React, { useEffect, useMemo, useState } from 'react';
import {
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Download,
  Loader2,
  LogOut,
  MessageSquareText,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import {
  AGENCY_PROFILE,
  ChatbotConfig,
  DEFAULT_CHATBOT_CONFIG,
} from '../lib/agencyKnowledge';
import { computeAdminAnalytics } from '../lib/analytics';
import { auth, googleProvider, isAppCheckEnabled } from '../lib/firebase';
import {
  checkIsAuthorizedAdmin,
  deleteChatLogRecord,
  deleteFaqItem,
  deleteLeadRecord,
  fetchAdminChatLogs,
  fetchAdminLeads,
  fetchAllAdminFaqs,
  LeadStatus,
  saveChatbotConfig,
  seedDefaultConfigAndFaqs,
  StoredChatLog,
  StoredFaqItem,
  StoredLead,
  updateLeadStatus,
  upsertFaqItem,
} from '../lib/firestoreService';
import { leadsToCsv } from '../lib/validation';

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  chatbotConfig: ChatbotConfig;
  onConfigUpdated: () => Promise<void>;
  onBackToSite: () => void;
}

type AdminTab = 'analytics' | 'leads' | 'settings' | 'faqs' | 'conversations';

const LEAD_STATUSES: LeadStatus[] = ['new', 'contacted', 'qualified', 'converted', 'archived'];
const FAQ_CATEGORIES: StoredFaqItem['category'][] = [
  'Meta Ads',
  'Social Media',
  'Instagram',
  'Lead Generation',
  'Strategy',
  'General',
];

function formatTimestamp(ts?: { toDate?: () => Date } | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  try {
    return ts.toDate().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Unknown';
  }
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  user,
  authReady,
  chatbotConfig,
  onConfigUpdated,
  onBackToSite,
}) => {
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(true);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const [leads, setLeads] = useState<StoredLead[]>([]);
  const [faqs, setFaqs] = useState<StoredFaqItem[]>([]);
  const [chatLogs, setChatLogs] = useState<StoredChatLog[]>([]);

  // Lead CRM filters & inline confirm
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState<'all' | LeadStatus>('all');
  const [confirmDeleteLeadId, setConfirmDeleteLeadId] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Settings form
  const [draftConfig, setDraftConfig] = useState<ChatbotConfig>(chatbotConfig);
  const [suggestedRaw, setSuggestedRaw] = useState(
    chatbotConfig.suggestedQuestions.join('\n')
  );
  const [savingConfig, setSavingConfig] = useState(false);

  // FAQ form
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  const [faqCategory, setFaqCategory] = useState<StoredFaqItem['category']>('Meta Ads');
  const [savingFaq, setSavingFaq] = useState(false);

  useEffect(() => {
    setDraftConfig(chatbotConfig);
    setSuggestedRaw(chatbotConfig.suggestedQuestions.join('\n'));
  }, [chatbotConfig]);

  useEffect(() => {
    let mounted = true;
    async function verify() {
      if (!authReady) return;
      if (!user) {
        if (mounted) {
          setIsAdmin(false);
          setCheckingAdmin(false);
        }
        return;
      }
      setCheckingAdmin(true);
      const ok = await checkIsAuthorizedAdmin({
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
      });
      if (mounted) {
        setIsAdmin(ok);
        setCheckingAdmin(false);
      }
    }
    void verify();
    return () => {
      mounted = false;
    };
  }, [user, authReady]);

  const loadAllAdminData = async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    setDataError('');
    try {
      const [fetchedLeads, fetchedFaqs, fetchedLogs] = await Promise.all([
        fetchAdminLeads(),
        fetchAllAdminFaqs(),
        fetchAdminChatLogs(),
      ]);
      setLeads(fetchedLeads);
      setFaqs(fetchedFaqs);
      setChatLogs(fetchedLogs);
    } catch (err) {
      setDataError(
        err instanceof Error ? err.message : 'Unable to load admin records from Firestore.'
      );
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadAllAdminData();
    }
  }, [isAdmin]);

  const analytics = useMemo(() => {
    return computeAdminAnalytics(
      leads.map((l) => ({
        id: l.id,
        service: l.service,
        status: l.status,
        source: l.source,
        createdAtMs: l.createdAt?.toDate?.()?.getTime(),
      })),
      chatLogs.map((c) => ({
        id: c.id,
        sessionId: c.sessionId,
        userMessage: c.userMessage,
        detectedService: c.detectedService,
        sentiment: c.sentiment,
        languageHint: c.languageHint,
        createdAtMs: c.createdAt?.toDate?.()?.getTime(),
      }))
    );
  }, [leads, chatLogs]);

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    return leads.filter((lead) => {
      if (leadStatusFilter !== 'all' && lead.status !== leadStatusFilter) return false;
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.businessName.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.city.toLowerCase().includes(q) ||
        lead.service.toLowerCase().includes(q)
      );
    });
  }, [leads, leadSearch, leadStatusFilter]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in could not complete.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setLeads([]);
    setFaqs([]);
    setChatLogs([]);
  };

  const handleExportCsv = () => {
    const csv = leadsToCsv(
      filteredLeads.map((l) => ({
        id: l.id,
        name: l.name,
        businessName: l.businessName,
        phone: l.phone,
        service: l.service,
        city: l.city,
        requirements: l.requirements,
        source: l.source,
        status: l.status,
        createdAtText: formatTimestamp(l.createdAt),
      }))
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ankush-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleLeadStatusChange = async (leadId: string, status: LeadStatus) => {
    try {
      await updateLeadStatus(leadId, status);
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status } : l)));
      setActionMessage('Lead status updated.');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to update lead status.');
    }
  };

  const handleSaveLeadNote = async (lead: StoredLead) => {
    try {
      await updateLeadStatus(lead.id, lead.status, noteDraft);
      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, notes: noteDraft } : l))
      );
      setEditingNoteId(null);
      setActionMessage('Lead note saved.');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to save lead note.');
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    try {
      await deleteLeadRecord(leadId);
      setLeads((prev) => prev.filter((l) => l.id !== leadId));
      setConfirmDeleteLeadId(null);
      setActionMessage('Lead deleted.');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to delete lead.');
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email) return;
    setSavingConfig(true);
    setActionMessage('');
    try {
      const questions = suggestedRaw
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 6);
      await saveChatbotConfig(
        {
          ...draftConfig,
          suggestedQuestions:
            questions.length > 0 ? questions : DEFAULT_CHATBOT_CONFIG.suggestedQuestions,
        },
        user.email
      );
      await onConfigUpdated();
      setActionMessage('Chatbot settings saved to Firestore.');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to save chatbot settings.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleInitializeDefaults = async () => {
    if (!user?.email) return;
    setSavingConfig(true);
    try {
      await seedDefaultConfigAndFaqs(user.email);
      await onConfigUpdated();
      await loadAllAdminData();
      setActionMessage('Default ANKUSH AI settings and FAQs initialized in Firestore.');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Initialization failed.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.email || faqQuestion.trim().length < 3 || faqAnswer.trim().length < 5) {
      return;
    }
    setSavingFaq(true);
    try {
      await upsertFaqItem(
        {
          question: faqQuestion,
          answer: faqAnswer,
          category: faqCategory,
          active: true,
        },
        user.email
      );
      setFaqQuestion('');
      setFaqAnswer('');
      await onConfigUpdated();
      await loadAllAdminData();
      setActionMessage('FAQ saved to knowledge base.');
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to add FAQ.');
    } finally {
      setSavingFaq(false);
    }
  };

  const handleToggleFaqActive = async (faq: StoredFaqItem) => {
    if (!user?.email) return;
    try {
      await upsertFaqItem(
        {
          id: faq.id,
          question: faq.question,
          answer: faq.answer,
          category: faq.category,
          active: !faq.active,
        },
        user.email
      );
      setFaqs((prev) =>
        prev.map((f) => (f.id === faq.id ? { ...f, active: !f.active } : f))
      );
      await onConfigUpdated();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to update FAQ.');
    }
  };

  const handleDeleteFaq = async (faqId: string) => {
    try {
      await deleteFaqItem(faqId);
      setFaqs((prev) => prev.filter((f) => f.id !== faqId));
      await onConfigUpdated();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to delete FAQ.');
    }
  };

  const handleDeleteChatLog = async (logId: string) => {
    try {
      await deleteChatLogRecord(logId);
      setChatLogs((prev) => prev.filter((c) => c.id !== logId));
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to delete conversation log.');
    }
  };

  if (!authReady || checkingAdmin) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
          <span>Verifying admin session...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto my-16 px-4">
        <div className="p-8 rounded-xl border border-slate-800 bg-[#0F172A] space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-blue-400">Protected Admin Portal</p>
            <h1 className="font-display text-2xl font-bold text-white">
              Sign in to manage Ankush Digital Marketing
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Access to captured client leads, analytics, conversation logs, and ANKUSH AI settings
              is restricted to authorized administrator accounts via Firebase Authentication.
            </p>
          </div>

          {authError && (
            <div role="alert" className="p-3 rounded-lg border border-rose-500/40 bg-rose-950/40 text-xs text-rose-200">
              {authError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              Sign in with Google
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm rounded-lg transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto my-16 px-4">
        <div className="p-8 rounded-xl border border-rose-500/40 bg-[#0F172A] space-y-5">
          <div className="flex items-center gap-3 text-rose-400">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <h1 className="font-display text-xl font-bold text-white">
              Access Restricted
            </h1>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Signed in as <span className="font-medium text-white">{user.email}</span>, which is
            not authorized as an administrator for {AGENCY_PROFILE.businessName}. Firestore
            security rules block non-admin access to leads and configuration.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-sm font-medium rounded-lg"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={onBackToSite}
              className="px-4 py-2 border border-slate-700 text-slate-300 hover:text-white text-sm rounded-lg"
            >
              Return to Website
            </button>
          </div>
        </div>
      </div>
    );
  }

  const maxServiceInteractions = Math.max(
    1,
    ...analytics.topServices.map((s) => s.totalInteractions)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-800">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Verified Admin · {user.email}</span>
            <span aria-hidden="true">·</span>
            <span>App Check: {isAppCheckEnabled ? 'Active' : 'Site key pending'}</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            ANKUSH AI &amp; Leads Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void loadAllAdminData()}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0F172A] hover:bg-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-[#0F172A] hover:bg-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Public Site
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0F172A] border border-slate-800 overflow-x-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'analytics'}
          onClick={() => setActiveTab('analytics')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            activeTab === 'analytics'
              ? 'bg-blue-600 text-white'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          Analytics
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'leads'}
          onClick={() => setActiveTab('leads')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            activeTab === 'leads'
              ? 'bg-blue-600 text-white'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          Leads ({leads.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settings'}
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            activeTab === 'settings'
              ? 'bg-blue-600 text-white'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          Chatbot Settings
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'faqs'}
          onClick={() => setActiveTab('faqs')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            activeTab === 'faqs'
              ? 'bg-blue-600 text-white'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Knowledge &amp; FAQs ({faqs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'conversations'}
          onClick={() => setActiveTab('conversations')}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            activeTab === 'conversations'
              ? 'bg-blue-600 text-white'
              : 'text-slate-300 hover:text-white hover:bg-slate-800/70'
          }`}
        >
          <MessageSquareText className="w-3.5 h-3.5" />
          Conversations ({chatLogs.length})
        </button>
      </div>

      {dataError && (
        <div role="alert" className="p-3.5 rounded-lg border border-rose-500/40 bg-rose-950/40 text-xs text-rose-200">
          {dataError}
        </div>
      )}
      {actionMessage && (
        <div className="p-3.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 text-xs text-emerald-200">
          {actionMessage}
        </div>
      )}

      {/* TAB 1: ANALYTICS MODULE */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F172A]">
              <p className="text-xs text-slate-400">Total Chat Sessions</p>
              <p className="font-mono text-2xl font-bold text-white tabular-nums mt-2">
                {analytics.totalChatSessions}
              </p>
              <p className="text-xs text-slate-400 mt-1 tabular-nums">
                {analytics.totalChatMessages} logged messages
              </p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F172A]">
              <p className="text-xs text-slate-400">Lead Conversion Rate</p>
              <p className="font-mono text-2xl font-bold text-white tabular-nums mt-2">
                {analytics.leadConversionRatePct}%
              </p>
              <p className="text-xs text-slate-400 mt-1 tabular-nums">
                {analytics.convertedLeads} converted of {analytics.totalLeads} leads
              </p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F172A]">
              <p className="text-xs text-slate-400">Chat-to-Lead Capture</p>
              <p className="font-mono text-2xl font-bold text-white tabular-nums mt-2">
                {analytics.chatToLeadRatePct}%
              </p>
              <p className="text-xs text-slate-400 mt-1 tabular-nums">
                {analytics.chatbotLeads} chatbot · {analytics.websiteLeads} web form
              </p>
            </div>

            <div className="p-5 rounded-xl border border-slate-800 bg-[#0F172A]">
              <p className="text-xs text-slate-400">Positive User Sentiment</p>
              <p className="font-mono text-2xl font-bold text-white tabular-nums mt-2">
                {analytics.positiveSentimentPct}%
              </p>
              <p className="text-xs text-slate-400 mt-1 tabular-nums">
                {analytics.sentimentTotals.positive} positive · {analytics.sentimentTotals.neutral}{' '}
                neutral · {analytics.sentimentTotals.negative} negative
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Most Frequently Asked Services */}
            <div className="lg:col-span-6 p-6 rounded-xl border border-slate-800 bg-[#0F172A] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-semibold text-white">
                    Most Frequently Asked Services
                  </h2>
                  <p className="text-xs text-slate-400">
                    Combined chatbot questions and submitted lead requests
                  </p>
                </div>
              </div>

              {analytics.topServices.length === 0 ? (
                <p className="text-xs text-slate-400 py-8 text-center">
                  No service inquiry data recorded yet. Send messages in ANKUSH AI or submit a lead
                  to populate service demand.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {analytics.topServices.map((item) => {
                    const widthPct = Math.round(
                      (item.totalInteractions / maxServiceInteractions) * 100
                    );
                    return (
                      <div key={item.service} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs gap-2">
                          <span className="font-medium text-slate-200 truncate">
                            {item.service}
                          </span>
                          <span className="font-mono text-slate-400 tabular-nums shrink-0">
                            {item.totalInteractions} ({item.chatQuestions} chat ·{' '}
                            {item.leadRequests} leads)
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Lead Funnel Conversion Breakdown */}
            <div className="lg:col-span-6 p-6 rounded-xl border border-slate-800 bg-[#0F172A] space-y-4">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Lead Conversion Funnel
                </h2>
                <p className="text-xs text-slate-400">
                  Distribution of leads across CRM pipeline stages
                </p>
              </div>

              <div className="space-y-3">
                {analytics.leadFunnel.map((stage) => (
                  <div key={stage.status} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">{stage.label}</span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {stage.count} ({stage.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          stage.status === 'converted'
                            ? 'bg-emerald-500'
                            : stage.status === 'qualified'
                            ? 'bg-blue-500'
                            : stage.status === 'archived'
                            ? 'bg-slate-600'
                            : 'bg-sky-500'
                        }`}
                        style={{ width: `${stage.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* User Sentiment Over Time */}
          <div className="p-6 rounded-xl border border-slate-800 bg-[#0F172A] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  User Sentiment Over Time
                </h2>
                <p className="text-xs text-slate-400">
                  Daily breakdown of positive, neutral, and negative chat interactions
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Positive
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-500" /> Neutral
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> Negative
                </span>
              </div>
            </div>

            {analytics.sentimentOverTime.length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">
                No conversation sentiment history recorded yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 pr-4 font-medium">Date</th>
                      <th className="py-2.5 px-4 font-medium">Distribution</th>
                      <th className="py-2.5 px-3 font-medium text-right">Positive</th>
                      <th className="py-2.5 px-3 font-medium text-right">Neutral</th>
                      <th className="py-2.5 px-3 font-medium text-right">Negative</th>
                      <th className="py-2.5 pl-3 font-medium text-right">Positivity</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {analytics.sentimentOverTime.map((day) => {
                      const posW = day.total ? (day.positive / day.total) * 100 : 0;
                      const neuW = day.total ? (day.neutral / day.total) * 100 : 0;
                      const negW = day.total ? (day.negative / day.total) * 100 : 0;
                      return (
                        <tr key={day.date}>
                          <td className="py-2.5 pr-4 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                            {day.date}
                          </td>
                          <td className="py-2.5 px-4 min-w-[180px]">
                            <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden flex">
                              <div className="bg-emerald-500 h-full" style={{ width: `${posW}%` }} />
                              <div className="bg-slate-500 h-full" style={{ width: `${neuW}%` }} />
                              <div className="bg-rose-500 h-full" style={{ width: `${negW}%` }} />
                            </div>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-emerald-400 text-right tabular-nums">
                            {day.positive}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-300 text-right tabular-nums">
                            {day.neutral}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-rose-400 text-right tabular-nums">
                            {day.negative}
                          </td>
                          <td className="py-2.5 pl-3 font-mono text-white text-right tabular-nums">
                            {day.positiveSharePct}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LEADS CRM */}
      {activeTab === 'leads' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="admin-lead-search" className="sr-only">
                Search leads
              </label>
              <input
                id="admin-lead-search"
                type="text"
                value={leadSearch}
                onChange={(e) => setLeadSearch(e.target.value)}
                placeholder="Search name, phone, city, service..."
                className="w-64 px-3.5 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
              />

              <label htmlFor="admin-lead-status-filter" className="sr-only">
                Filter by lead status
              </label>
              <select
                id="admin-lead-status-filter"
                value={leadStatusFilter}
                onChange={(e) =>
                  setLeadStatusFilter(e.target.value as 'all' | LeadStatus)
                }
                className="px-3 py-2 rounded-lg bg-[#0F172A] border border-slate-700 text-xs text-white focus:outline-none focus:border-blue-500"
              >
                <option value="all">All Statuses</option>
                {LEAD_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st.charAt(0).toUpperCase() + st.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredLeads.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-xs font-semibold text-white whitespace-nowrap self-start"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV ({filteredLeads.length})
            </button>
          </div>

          {filteredLeads.length === 0 ? (
            <div className="p-10 rounded-xl border border-slate-800 bg-[#0F172A] text-center space-y-2">
              <p className="text-sm font-medium text-white">No leads match this filter</p>
              <p className="text-xs text-slate-400">
                Captured leads from the website contact form and ANKUSH AI chatbot appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="p-5 rounded-xl border border-slate-800 bg-[#0F172A] space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-white">
                        <span>{lead.name}</span>
                        <span aria-hidden="true" className="text-slate-500">·</span>
                        <span className="text-blue-400">{lead.businessName}</span>
                      </div>
                      <p className="text-xs text-slate-400 font-mono tabular-nums">
                        {lead.phone} · {lead.city} · {lead.service} · Source: {lead.source} ·{' '}
                        {formatTimestamp(lead.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor={`status-${lead.id}`} className="sr-only">
                        Lead status for {lead.name}
                      </label>
                      <select
                        id={`status-${lead.id}`}
                        value={lead.status}
                        onChange={(e) =>
                          void handleLeadStatusChange(lead.id, e.target.value as LeadStatus)
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white"
                      >
                        {LEAD_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st.charAt(0).toUpperCase() + st.slice(1)}
                          </option>
                        ))}
                      </select>

                      {confirmDeleteLeadId === lead.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleDeleteLead(lead.id)}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-medium text-white"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteLeadId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteLeadId(lead.id)}
                          aria-label={`Delete lead ${lead.name}`}
                          className="p-2 rounded-lg border border-slate-700 text-slate-300 hover:text-rose-400 hover:border-rose-500/50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-200 leading-relaxed bg-[#070B14] p-3 rounded-lg border border-slate-800/80">
                    {lead.requirements}
                  </p>

                  {editingNoteId === lead.id ? (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Add internal follow-up note..."
                        maxLength={1000}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => void handleSaveLeadNote(lead)}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-xs font-medium text-white"
                      >
                        Save Note
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Note: {lead.notes || 'None'}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNoteId(lead.id);
                          setNoteDraft(lead.notes || '');
                        }}
                        className="text-blue-400 hover:text-blue-300"
                      >
                        {lead.notes ? 'Edit Note' : 'Add Note'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CHATBOT SETTINGS */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveConfig}
            className="lg:col-span-8 p-6 rounded-xl border border-slate-800 bg-[#0F172A] space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-base font-semibold text-white">
                  Chatbot Configuration
                </h2>
                <p className="text-xs text-slate-400">
                  Changes sync live to Firestore (/settings/chatbot) for all website visitors.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-white">
                <input
                  type="checkbox"
                  checked={draftConfig.enabled}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                  className="w-4 h-4 rounded border-slate-600 bg-[#070B14] text-blue-600"
                />
                Chatbot Enabled
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cfg-bot-name" className="block text-xs text-slate-300 mb-1.5">
                  Chatbot Name
                </label>
                <input
                  id="cfg-bot-name"
                  type="text"
                  value={draftConfig.botName}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, botName: e.target.value }))
                  }
                  maxLength={60}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white"
                />
              </div>

              <div>
                <label htmlFor="cfg-subtitle" className="block text-xs text-slate-300 mb-1.5">
                  Subtitle
                </label>
                <input
                  id="cfg-subtitle"
                  type="text"
                  value={draftConfig.subtitle}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({ ...prev, subtitle: e.target.value }))
                  }
                  maxLength={100}
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cfg-welcome" className="block text-xs text-slate-300 mb-1.5">
                Welcome Message
              </label>
              <textarea
                id="cfg-welcome"
                rows={3}
                value={draftConfig.welcomeMessage}
                onChange={(e) =>
                  setDraftConfig((prev) => ({ ...prev, welcomeMessage: e.target.value }))
                }
                maxLength={500}
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white resize-none"
              />
            </div>

            <div>
              <label htmlFor="cfg-questions" className="block text-xs text-slate-300 mb-1.5">
                Suggested Questions (one per line, max 6)
              </label>
              <textarea
                id="cfg-questions"
                rows={4}
                value={suggestedRaw}
                onChange={(e) => setSuggestedRaw(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B14] border border-slate-700 text-sm text-white resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={savingConfig}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
              >
                {savingConfig && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Save Settings
              </button>
              <button
                type="button"
                onClick={() => void handleInitializeDefaults()}
                disabled={savingConfig}
                className="px-4 py-2.5 border border-slate-700 hover:bg-slate-800 text-slate-200 text-xs font-medium rounded-lg"
              >
                Initialize Default Config &amp; FAQs
              </button>
            </div>
          </form>

          <div className="lg:col-span-4 p-6 rounded-xl border border-slate-800 bg-[#0F172A] space-y-3 self-start">
            <h3 className="font-display text-sm font-semibold text-white">
              Security &amp; App Check Status
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Gemini API calls execute exclusively on the server using{' '}
              <span className="font-mono text-blue-300">gemini-4-hydrogen</span>. Client browsers
              never receive private API keys.
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              App Check status:{' '}
              <span className="text-white font-medium">
                {isAppCheckEnabled ? 'Enforced with reCAPTCHA v3' : 'Ready (set VITE_RECAPTCHA_SITE_KEY to enforce)'}
              </span>
            </p>
          </div>
        </div>
      )}

      {/* TAB 4: KNOWLEDGE & FAQS */}
      {activeTab === 'faqs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddFaq}
            className="lg:col-span-5 p-6 rounded-xl border border-slate-800 bg-[#0F172A] space-y-4 self-start"
          >
            <h2 className="font-display text-base font-semibold text-white">
              Add Verified FAQ / Knowledge Item
            </h2>
            <div>
              <label htmlFor="faq-cat" className="block text-xs text-slate-300 mb-1">
                Category
              </label>
              <select
                id="faq-cat"
                value={faqCategory}
                onChange={(e) =>
                  setFaqCategory(e.target.value as StoredFaqItem['category'])
                }
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white"
              >
                {FAQ_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="faq-q" className="block text-xs text-slate-300 mb-1">
                Question / Topic *
              </label>
              <input
                id="faq-q"
                type="text"
                value={faqQuestion}
                onChange={(e) => setFaqQuestion(e.target.value)}
                placeholder="e.g. How do Meta Lead Ads work?"
                maxLength={200}
                required
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white"
              />
            </div>
            <div>
              <label htmlFor="faq-a" className="block text-xs text-slate-300 mb-1">
                Verified Answer *
              </label>
              <textarea
                id="faq-a"
                rows={4}
                value={faqAnswer}
                onChange={(e) => setFaqAnswer(e.target.value)}
                placeholder="Provide accurate, factual guidance without invented pricing..."
                maxLength={1500}
                required
                className="w-full px-3 py-2 rounded-lg bg-[#070B14] border border-slate-700 text-xs text-white resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={savingFaq}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              {savingFaq ? 'Saving...' : 'Add to Knowledge Base'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {faqs.length === 0 ? (
              <div className="p-8 rounded-xl border border-slate-800 bg-[#0F172A] text-center space-y-3">
                <p className="text-sm text-white font-medium">No custom FAQs stored in Firestore yet</p>
                <p className="text-xs text-slate-400">
                  ANKUSH AI currently uses built-in verified agency knowledge. Initialize defaults or
                  add custom entries on the left.
                </p>
                <button
                  type="button"
                  onClick={() => void handleInitializeDefaults()}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg"
                >
                  Load Default Agency FAQs
                </button>
              </div>
            ) : (
              faqs.map((faq) => (
                <div
                  key={faq.id}
                  className="p-4 rounded-xl border border-slate-800 bg-[#0F172A] space-y-2"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] text-blue-400">
                        {faq.category} · {faq.active ? 'Active' : 'Paused'}
                      </p>
                      <h3 className="text-sm font-semibold text-white mt-0.5">
                        {faq.question}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleFaqActive(faq)}
                        className="px-2.5 py-1 rounded border border-slate-700 text-[11px] text-slate-200 hover:bg-slate-800"
                      >
                        {faq.active ? 'Pause' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteFaq(faq.id)}
                        aria-label={`Delete FAQ ${faq.question}`}
                        className="p-1.5 rounded border border-slate-700 text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{faq.answer}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: CONVERSATION LOGS */}
      {activeTab === 'conversations' && (
        <div className="space-y-3">
          {chatLogs.length === 0 ? (
            <div className="p-10 rounded-xl border border-slate-800 bg-[#0F172A] text-center space-y-2">
              <p className="text-sm font-medium text-white">No conversations logged yet</p>
              <p className="text-xs text-slate-400">
                Customer conversations with ANKUSH AI appear here with language, service intent, and
                sentiment classification.
              </p>
            </div>
          ) : (
            chatLogs.map((log) => (
              <div
                key={log.id}
                className="p-5 rounded-xl border border-slate-800 bg-[#0F172A] space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-slate-300">{log.sessionId}</span>
                    <span aria-hidden="true">·</span>
                    <span>Language: {log.languageHint}</span>
                    <span aria-hidden="true">·</span>
                    <span>Service: {log.detectedService || 'General'}</span>
                    <span aria-hidden="true">·</span>
                    <span>Sentiment: {log.sentiment || 'neutral'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatTimestamp(log.createdAt)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteChatLog(log.id)}
                    aria-label="Delete conversation log"
                    className="p-1.5 rounded border border-slate-700 text-slate-400 hover:text-rose-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800/80">
                    <p className="text-slate-400 font-medium mb-1">Visitor</p>
                    <p className="text-slate-100 leading-relaxed">{log.userMessage}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-[#070B14] border border-slate-800/80">
                    <p className="text-blue-400 font-medium mb-1">ANKUSH AI</p>
                    <p className="text-slate-200 leading-relaxed">{log.assistantReply}</p>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
