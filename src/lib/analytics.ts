export interface AnalyticsLeadInput {
  id: string;
  service: string;
  status: 'new' | 'contacted' | 'qualified' | 'converted' | 'archived';
  source: 'chatbot' | 'website_form';
  createdAtMs?: number;
}

export interface AnalyticsChatLogInput {
  id: string;
  sessionId: string;
  userMessage: string;
  detectedService?: string;
  sentiment?: 'positive' | 'neutral' | 'negative';
  languageHint?: string;
  createdAtMs?: number;
}

export interface ServiceBreakdownItem {
  service: string;
  chatQuestions: number;
  leadRequests: number;
  totalInteractions: number;
}

export interface SentimentDayBucket {
  date: string;
  positive: number;
  neutral: number;
  negative: number;
  total: number;
  positiveSharePct: number;
}

export interface FunnelStatusBucket {
  status: 'new' | 'contacted' | 'qualified' | 'converted' | 'archived';
  label: string;
  count: number;
  pct: number;
}

export interface AdminAnalyticsSummary {
  totalChatSessions: number;
  totalChatMessages: number;
  totalLeads: number;
  chatbotLeads: number;
  websiteLeads: number;
  convertedLeads: number;
  qualifiedOrConvertedLeads: number;
  leadConversionRatePct: number;
  chatToLeadRatePct: number;
  positiveSentimentPct: number;
  sentimentTotals: {
    positive: number;
    neutral: number;
    negative: number;
  };
  topServices: ServiceBreakdownItem[];
  sentimentOverTime: SentimentDayBucket[];
  leadFunnel: FunnelStatusBucket[];
}

export function inferServiceFromText(text: string): string {
  const lower = text.toLowerCase();
  if (lower.includes('meta ad') || lower.includes('pixel') || lower.includes('roas')) {
    return 'Meta Ads Management';
  }
  if (lower.includes('facebook') || lower.includes('fb ad') || lower.includes('ig ad')) {
    return 'Facebook & Instagram Ads';
  }
  if (lower.includes('profile setup') || lower.includes('bio') || lower.includes('highlight')) {
    return 'Instagram Profile Setup';
  }
  if (lower.includes('post design') || lower.includes('creative') || lower.includes('banner') || lower.includes('carousel')) {
    return 'Social Media Post Design';
  }
  if (lower.includes('lead') || lower.includes('inquiry') || lower.includes('enquiry') || lower.includes('chahiye')) {
    return 'Lead Generation';
  }
  if (lower.includes('strategy') || lower.includes('plan') || lower.includes('roadmap')) {
    return 'Digital Marketing Strategy';
  }
  if (lower.includes('social media') || lower.includes('instagram') || lower.includes('reels')) {
    return 'Social Media Marketing';
  }
  if (lower.includes('grow') || lower.includes('business')) {
    return 'Business Growth Services';
  }
  return 'General';
}

export function inferSentimentFromText(text: string): 'positive' | 'neutral' | 'negative' {
  const lower = text.toLowerCase();
  if (
    /\b(bad|worst|waste|scam|fake|issue|problem|not working|expensive|disappointed|spam)\b/.test(
      lower
    )
  ) {
    return 'negative';
  }
  if (
    /\b(great|good|thanks|thank you|awesome|interested|help|grow|best|nice|shukriya|dhanyawad|namaste)\b/.test(
      lower
    )
  ) {
    return 'positive';
  }
  return 'neutral';
}

function formatDateKey(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) {
    return new Date().toISOString().slice(0, 10);
  }
  return new Date(ms).toISOString().slice(0, 10);
}

export function computeAdminAnalytics(
  leads: AnalyticsLeadInput[],
  chatLogs: AnalyticsChatLogInput[]
): AdminAnalyticsSummary {
  const sessionSet = new Set<string>();
  const serviceMap = new Map<string, { chatQuestions: number; leadRequests: number }>();
  const sentimentTotals = { positive: 0, neutral: 0, negative: 0 };
  const dayMap = new Map<string, { positive: number; neutral: number; negative: number }>();

  for (const log of chatLogs) {
    if (log.sessionId) {
      sessionSet.add(log.sessionId);
    }

    const serviceName =
      log.detectedService && log.detectedService.trim()
        ? log.detectedService.trim()
        : inferServiceFromText(log.userMessage || '');
    const entry = serviceMap.get(serviceName) || { chatQuestions: 0, leadRequests: 0 };
    entry.chatQuestions += 1;
    serviceMap.set(serviceName, entry);

    const sentiment =
      log.sentiment === 'positive' || log.sentiment === 'neutral' || log.sentiment === 'negative'
        ? log.sentiment
        : inferSentimentFromText(log.userMessage || '');
    sentimentTotals[sentiment] += 1;

    const dateKey = formatDateKey(log.createdAtMs);
    const dayEntry = dayMap.get(dateKey) || { positive: 0, neutral: 0, negative: 0 };
    dayEntry[sentiment] += 1;
    dayMap.set(dateKey, dayEntry);
  }

  const statusCounts: Record<AnalyticsLeadInput['status'], number> = {
    new: 0,
    contacted: 0,
    qualified: 0,
    converted: 0,
    archived: 0,
  };

  let chatbotLeads = 0;
  let websiteLeads = 0;

  for (const lead of leads) {
    statusCounts[lead.status] = (statusCounts[lead.status] || 0) + 1;
    if (lead.source === 'chatbot') chatbotLeads += 1;
    else websiteLeads += 1;

    const serviceName = lead.service?.trim() || 'General';
    const entry = serviceMap.get(serviceName) || { chatQuestions: 0, leadRequests: 0 };
    entry.leadRequests += 1;
    serviceMap.set(serviceName, entry);
  }

  const totalChatSessions = sessionSet.size;
  const totalChatMessages = chatLogs.length;
  const totalLeads = leads.length;
  const convertedLeads = statusCounts.converted;
  const qualifiedOrConvertedLeads = statusCounts.qualified + statusCounts.converted;

  const leadConversionRatePct =
    totalLeads > 0 ? Math.round((convertedLeads / totalLeads) * 1000) / 10 : 0;
  const chatToLeadRatePct =
    totalChatSessions > 0 ? Math.round((chatbotLeads / totalChatSessions) * 1000) / 10 : 0;

  const totalSentimentCount =
    sentimentTotals.positive + sentimentTotals.neutral + sentimentTotals.negative;
  const positiveSentimentPct =
    totalSentimentCount > 0
      ? Math.round((sentimentTotals.positive / totalSentimentCount) * 1000) / 10
      : 0;

  const topServices: ServiceBreakdownItem[] = Array.from(serviceMap.entries())
    .map(([service, counts]) => ({
      service,
      chatQuestions: counts.chatQuestions,
      leadRequests: counts.leadRequests,
      totalInteractions: counts.chatQuestions + counts.leadRequests,
    }))
    .sort((a, b) => b.totalInteractions - a.totalInteractions || a.service.localeCompare(b.service))
    .slice(0, 8);

  const sentimentOverTime: SentimentDayBucket[] = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([date, counts]) => {
      const total = counts.positive + counts.neutral + counts.negative;
      return {
        date,
        positive: counts.positive,
        neutral: counts.neutral,
        negative: counts.negative,
        total,
        positiveSharePct: total > 0 ? Math.round((counts.positive / total) * 100) : 0,
      };
    });

  const funnelOrder: Array<{ status: AnalyticsLeadInput['status']; label: string }> = [
    { status: 'new', label: 'New' },
    { status: 'contacted', label: 'Contacted' },
    { status: 'qualified', label: 'Qualified' },
    { status: 'converted', label: 'Converted' },
    { status: 'archived', label: 'Archived' },
  ];

  const leadFunnel: FunnelStatusBucket[] = funnelOrder.map((item) => ({
    status: item.status,
    label: item.label,
    count: statusCounts[item.status],
    pct: totalLeads > 0 ? Math.round((statusCounts[item.status] / totalLeads) * 100) : 0,
  }));

  return {
    totalChatSessions,
    totalChatMessages,
    totalLeads,
    chatbotLeads,
    websiteLeads,
    convertedLeads,
    qualifiedOrConvertedLeads,
    leadConversionRatePct,
    chatToLeadRatePct,
    positiveSentimentPct,
    sentimentTotals,
    topServices,
    sentimentOverTime,
    leadFunnel,
  };
}
