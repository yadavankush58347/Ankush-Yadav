import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, getOptionalAppCheckToken } from './firebase';
import {
  AGENCY_PROFILE,
  ChatbotConfig,
  DEFAULT_CHATBOT_CONFIG,
  DEFAULT_FAQS,
} from './agencyKnowledge';
import { LeadInput, validateLeadInput } from './validation';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export type LeadStatus = 'new' | 'contacted' | 'qualified' | 'converted' | 'archived';

export interface StoredLead {
  id: string;
  name: string;
  businessName: string;
  phone: string;
  service: string;
  city: string;
  requirements: string;
  source: 'chatbot' | 'website_form';
  status: LeadStatus;
  consentGiven: boolean;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface StoredFaqItem {
  id: string;
  question: string;
  answer: string;
  category: 'Meta Ads' | 'Social Media' | 'Instagram' | 'Lead Generation' | 'Strategy' | 'General';
  active: boolean;
  updatedAt?: Timestamp | null;
  updatedBy: string;
}

export interface StoredChatLog {
  id: string;
  sessionId: string;
  userMessage: string;
  assistantReply: string;
  languageHint: 'en' | 'hi' | 'hinglish' | 'auto';
  detectedService?: string;
  sentiment?: 'positive' | 'neutral' | 'negative';
  createdAt?: Timestamp | null;
}

function generateDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function checkIsAuthorizedAdmin(user: {
  uid: string;
  email: string | null;
  emailVerified: boolean;
} | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (
    user.email &&
    AGENCY_PROFILE.adminEmails.includes(
      user.email.toLowerCase() as (typeof AGENCY_PROFILE.adminEmails)[number]
    )
  ) {
    return true;
  }
  const path = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function loadPublicChatbotConfig(): Promise<ChatbotConfig> {
  const path = 'settings/chatbot';
  try {
    const snap = await getDoc(doc(db, 'settings', 'chatbot'));
    if (!snap.exists()) {
      return DEFAULT_CHATBOT_CONFIG;
    }
    const data = snap.data() as Partial<ChatbotConfig>;
    return {
      enabled: typeof data.enabled === 'boolean' ? data.enabled : DEFAULT_CHATBOT_CONFIG.enabled,
      botName:
        typeof data.botName === 'string' && data.botName.trim()
          ? data.botName
          : DEFAULT_CHATBOT_CONFIG.botName,
      subtitle:
        typeof data.subtitle === 'string' && data.subtitle.trim()
          ? data.subtitle
          : DEFAULT_CHATBOT_CONFIG.subtitle,
      welcomeMessage:
        typeof data.welcomeMessage === 'string' && data.welcomeMessage.trim()
          ? data.welcomeMessage
          : DEFAULT_CHATBOT_CONFIG.welcomeMessage,
      suggestedQuestions:
        Array.isArray(data.suggestedQuestions) && data.suggestedQuestions.length > 0
          ? data.suggestedQuestions.filter((q): q is string => typeof q === 'string').slice(0, 6)
          : DEFAULT_CHATBOT_CONFIG.suggestedQuestions,
    };
  } catch (error) {
    console.warn('Using default chatbot config:', error);
    return DEFAULT_CHATBOT_CONFIG;
  }
}

export async function loadPublicFaqs(): Promise<StoredFaqItem[]> {
  const path = 'faqs';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) {
      return DEFAULT_FAQS.map((f) => ({ ...f, updatedBy: 'system' }));
    }
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<StoredFaqItem, 'id'>),
    }));
  } catch (error) {
    console.warn('Using default verified FAQs:', error);
    return DEFAULT_FAQS.map((f) => ({ ...f, updatedBy: 'system' }));
  }
}

export async function submitLeadToFirestore(
  rawInput: LeadInput
): Promise<{ id: string }> {
  const validation = validateLeadInput(rawInput);
  if (!validation.valid) {
    const firstErr = Object.values(validation.errors)[0] || 'Invalid lead information.';
    throw new Error(firstErr);
  }

  const appCheckToken = await getOptionalAppCheckToken();
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (appCheckToken) {
    headers['X-Firebase-AppCheck'] = appCheckToken;
  }

  const preflight = await fetch('/api/leads/preflight', {
    method: 'POST',
    headers,
    body: JSON.stringify(validation.sanitized),
  });

  if (!preflight.ok) {
    const data = (await preflight.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Unable to verify lead submission.');
  }

  const leadId = generateDocId('lead');
  const path = `leads/${leadId}`;
  try {
    await setDoc(doc(db, 'leads', leadId), {
      name: validation.sanitized.name,
      businessName: validation.sanitized.businessName,
      phone: validation.sanitized.phone,
      service: validation.sanitized.service,
      city: validation.sanitized.city,
      requirements: validation.sanitized.requirements,
      source: validation.sanitized.source || 'website_form',
      status: 'new',
      consentGiven: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: leadId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function logChatTurnToFirestore(params: {
  sessionId: string;
  userMessage: string;
  assistantReply: string;
  languageHint: 'en' | 'hi' | 'hinglish' | 'auto';
  detectedService?: string;
  sentiment?: 'positive' | 'neutral' | 'negative';
}): Promise<void> {
  const logId = generateDocId('log');
  try {
    await setDoc(doc(db, 'chat_logs', logId), {
      sessionId: params.sessionId.slice(0, 80),
      userMessage: params.userMessage.slice(0, 600),
      assistantReply: params.assistantReply.slice(0, 2000),
      languageHint: params.languageHint,
      detectedService: (params.detectedService || 'General').slice(0, 100),
      sentiment: params.sentiment || 'neutral',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-blocking telemetry log failure shouldn't interrupt customer chat
    console.warn('Chat log skipped:', error);
  }
}

// ADMIN-ONLY OPERATIONS

export async function saveChatbotConfig(
  config: ChatbotConfig,
  adminIdentifier: string
): Promise<void> {
  const path = 'settings/chatbot';
  try {
    await setDoc(doc(db, 'settings', 'chatbot'), {
      enabled: Boolean(config.enabled),
      botName: config.botName.trim().slice(0, 60),
      subtitle: config.subtitle.trim().slice(0, 100),
      welcomeMessage: config.welcomeMessage.trim().slice(0, 500),
      suggestedQuestions: config.suggestedQuestions
        .map((q) => q.trim().slice(0, 120))
        .filter(Boolean)
        .slice(0, 6),
      updatedAt: serverTimestamp(),
      updatedBy: adminIdentifier.slice(0, 128),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAllAdminFaqs(): Promise<StoredFaqItem[]> {
  const path = 'faqs';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<StoredFaqItem, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertFaqItem(
  faq: Omit<StoredFaqItem, 'id' | 'updatedAt' | 'updatedBy'> & { id?: string },
  adminIdentifier: string
): Promise<string> {
  const faqId = faq.id && faq.id.trim() ? faq.id.trim() : generateDocId('faq');
  const path = `faqs/${faqId}`;
  try {
    await setDoc(doc(db, 'faqs', faqId), {
      question: faq.question.trim().slice(0, 200),
      answer: faq.answer.trim().slice(0, 1500),
      category: faq.category,
      active: Boolean(faq.active),
      updatedAt: serverTimestamp(),
      updatedBy: adminIdentifier.slice(0, 128),
    });
    return faqId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteFaqItem(faqId: string): Promise<void> {
  const path = `faqs/${faqId}`;
  try {
    await deleteDoc(doc(db, 'faqs', faqId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedDefaultConfigAndFaqs(adminIdentifier: string): Promise<void> {
  await saveChatbotConfig(DEFAULT_CHATBOT_CONFIG, adminIdentifier);
  for (const faq of DEFAULT_FAQS) {
    await upsertFaqItem(faq, adminIdentifier);
  }
}

export async function fetchAdminLeads(): Promise<StoredLead[]> {
  const path = 'leads';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<StoredLead, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateLeadStatus(
  leadId: string,
  status: LeadStatus,
  notes?: string
): Promise<void> {
  const path = `leads/${leadId}`;
  try {
    const payload: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof notes === 'string') {
      payload.notes = notes.trim().slice(0, 1000);
    }
    await updateDoc(doc(db, 'leads', leadId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLeadRecord(leadId: string): Promise<void> {
  const path = `leads/${leadId}`;
  try {
    await deleteDoc(doc(db, 'leads', leadId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminChatLogs(): Promise<StoredChatLog[]> {
  const path = 'chat_logs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<StoredChatLog, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteChatLogRecord(logId: string): Promise<void> {
  const path = `chat_logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'chat_logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
