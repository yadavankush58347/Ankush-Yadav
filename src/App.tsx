import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { ServicesSection } from './components/ServicesSection';
import { ProofAndFounderSection } from './components/ProofAndFounderSection';
import { LeadContactSection } from './components/LeadContactSection';
import { Footer } from './components/Footer';
import { AnkushChatbot } from './components/AnkushChatbot';
import { AdminPanel } from './components/AdminPanel';
import { auth } from './lib/firebase';
import {
  ChatbotConfig,
  DEFAULT_CHATBOT_CONFIG,
  DEFAULT_FAQS,
} from './lib/agencyKnowledge';
import {
  loadPublicChatbotConfig,
  loadPublicFaqs,
  StoredFaqItem,
} from './lib/firestoreService';

export default function App() {
  const [currentView, setCurrentView] = useState<'public' | 'admin'>(() =>
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
      ? 'admin'
      : 'public'
  );

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [chatbotConfig, setChatbotConfig] = useState<ChatbotConfig>(DEFAULT_CHATBOT_CONFIG);
  const [faqs, setFaqs] = useState<StoredFaqItem[]>(
    DEFAULT_FAQS.map((f) => ({ ...f, updatedBy: 'system' }))
  );

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMinimized, setChatMinimized] = useState(false);
  const [externalPrompt, setExternalPrompt] = useState<string | null>(null);
  const [preselectedService, setPreselectedService] = useState<string | undefined>(undefined);

  const refreshPublicChatbotData = useCallback(async () => {
    const [cfg, loadedFaqs] = await Promise.all([
      loadPublicChatbotConfig(),
      loadPublicFaqs(),
    ]);
    setChatbotConfig(cfg);
    setFaqs(loadedFaqs);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    void refreshPublicChatbotData();
  }, [refreshPublicChatbotData]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentView(
        window.location.pathname.startsWith('/admin') ? 'admin' : 'public'
      );
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleNavigateView = (view: 'public' | 'admin', sectionId?: string) => {
    setCurrentView(view);
    const targetPath = view === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    if (view === 'public' && sectionId) {
      setTimeout(() => {
        if (sectionId === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 40);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleOpenChatWithPrompt = (prompt?: string) => {
    setChatOpen(true);
    setChatMinimized(false);
    if (prompt) {
      setExternalPrompt(prompt);
    }
  };

  const handleSelectServiceForLead = (serviceName: string) => {
    setPreselectedService(serviceName);
    handleNavigateView('public', 'contact');
  };

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#070B14] text-slate-100">
        <Navbar currentView={currentView} onNavigateView={handleNavigateView} />

        <main className="flex-1">
          {currentView === 'admin' ? (
            <AdminPanel
              user={user}
              authReady={authReady}
              chatbotConfig={chatbotConfig}
              onConfigUpdated={refreshPublicChatbotData}
              onBackToSite={() => handleNavigateView('public', 'top')}
            />
          ) : (
            <>
              <HeroSection
                onOpenChat={handleOpenChatWithPrompt}
                onScrollToContact={() => handleNavigateView('public', 'contact')}
              />
              <ServicesSection
                onSelectServiceForLead={handleSelectServiceForLead}
                onAskAiAboutService={(prompt) => handleOpenChatWithPrompt(prompt)}
              />
              <ProofAndFounderSection />
              <LeadContactSection preselectedService={preselectedService} />
            </>
          )}
        </main>

        <Footer onNavigateAdmin={() => handleNavigateView('admin')} />

        {currentView === 'public' && (
          <AnkushChatbot
            config={chatbotConfig}
            faqs={faqs}
            isOpen={chatOpen}
            isMinimized={chatMinimized}
            externalPrompt={externalPrompt}
            onConsumeExternalPrompt={() => setExternalPrompt(null)}
            onOpen={() => {
              setChatOpen(true);
              setChatMinimized(false);
            }}
            onClose={() => setChatOpen(false)}
            onToggleMinimize={() => setChatMinimized((prev) => !prev)}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
