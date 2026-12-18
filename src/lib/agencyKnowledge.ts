export interface AgencyFaqSeed {
  id: string;
  question: string;
  answer: string;
  category: 'Meta Ads' | 'Social Media' | 'Instagram' | 'Lead Generation' | 'Strategy' | 'General';
  active: boolean;
}

export interface ChatbotConfig {
  enabled: boolean;
  botName: string;
  subtitle: string;
  welcomeMessage: string;
  suggestedQuestions: string[];
}

export const AGENCY_PROFILE = {
  businessName: 'Ankush Digital Marketing',
  founder: 'Ankush Yadav',
  category: 'Digital Marketing Agency',
  phoneDisplay: '9102456010',
  phoneE164: '919102456010',
  whatsappUrl: 'https://wa.me/919102456010',
  email: 'ay9480122@gmail.com',
  adminEmails: ['yadavankush58347@gmail.com', 'ay9480122@gmail.com'],
} as const;

export const AGENCY_SERVICES = [
  {
    id: 'meta-ads',
    code: '01',
    name: 'Meta Ads Management',
    shortDesc: 'Full-funnel Facebook & Instagram campaign setup, audience testing, pixel tracking, and daily budget optimization.',
    deliverables: ['Audience research & targeting', 'Conversion & lead-form setup', 'Weekly performance reporting'],
  },
  {
    id: 'fb-ig-ads',
    code: '02',
    name: 'Facebook & Instagram Ads',
    shortDesc: 'High-intent ad creatives and copy tailored for local service businesses, e-commerce brands, and coaching institutes.',
    deliverables: ['Ad copywriting in English & Hinglish', 'Creative direction & A/B testing', 'Retargeting warm prospects'],
  },
  {
    id: 'social-media-marketing',
    code: '03',
    name: 'Social Media Marketing',
    shortDesc: 'Consistent brand presence across Instagram and Facebook designed to build trust, engagement, and organic reach.',
    deliverables: ['Monthly content calendar', 'Reels & carousel strategy', 'Hashtag & caption optimization'],
  },
  {
    id: 'instagram-profile-setup',
    code: '04',
    name: 'Instagram Profile Setup',
    shortDesc: 'Complete business profile transformation with conversion-focused bio, highlight covers, link-in-bio funnel, and brand grid.',
    deliverables: ['SEO-friendly bio & category setup', 'Custom highlight covers', 'Action buttons & WhatsApp link'],
  },
  {
    id: 'social-media-post-design',
    code: '05',
    name: 'Social Media Post Design',
    shortDesc: 'Scroll-stopping visual creatives, promotional banners, and carousel templates aligned with your brand identity.',
    deliverables: ['Custom static & carousel posts', 'Ad creative variations', 'Festive & offer campaign graphics'],
  },
  {
    id: 'lead-generation',
    code: '06',
    name: 'Lead Generation',
    shortDesc: 'Dedicated lead capture funnels combining Meta instant forms, WhatsApp click-to-chat campaigns, and landing pages.',
    deliverables: ['WhatsApp & Instant Form funnels', 'Lead quality filtering questions', 'CRM & sheet workflow integration'],
  },
  {
    id: 'digital-marketing-strategy',
    code: '07',
    name: 'Digital Marketing Strategy',
    shortDesc: 'Custom growth roadmap analyzing your local market, competitors, offer positioning, and ad funnel economics.',
    deliverables: ['Competitor & offer audit', 'Channel & budget allocation plan', '90-day execution roadmap'],
  },
  {
    id: 'business-growth',
    code: '08',
    name: 'Business Growth Services',
    shortDesc: 'End-to-end digital customer acquisition systems helping MSMEs, clinics, real estate, and local brands scale predictably.',
    deliverables: ['End-to-end funnel execution', 'Direct consultation with Ankush Yadav', 'Continuous creative iteration'],
  },
] as const;

export const DEFAULT_CHATBOT_CONFIG: ChatbotConfig = {
  enabled: true,
  botName: 'ANKUSH AI',
  subtitle: 'Your Digital Marketing Assistant',
  welcomeMessage:
    "Namaste! Welcome to Ankush Digital Marketing. I'm ANKUSH AI. How can I help you grow your business today?",
  suggestedQuestions: [
    'What digital marketing services do you offer?',
    'Meta Ads kaise start kare?',
    'Instagram Profile Setup & Post Design',
    'Mujhe apne business ke liye leads chahiye',
  ],
};

export const DEFAULT_FAQS: AgencyFaqSeed[] = [
  {
    id: 'faq-services-overview',
    question: 'What services does Ankush Digital Marketing provide?',
    answer:
      'Ankush Digital Marketing provides Meta Ads Management, Facebook & Instagram Ads, Social Media Marketing, Instagram Profile Setup, Social Media Post Design, Lead Generation, Digital Marketing Strategy, and Business Growth Services.',
    category: 'General',
    active: true,
  },
  {
    id: 'faq-meta-ads',
    question: 'How does Meta Ads Management work for small businesses?',
    answer:
      'We handle campaign strategy, audience targeting, ad creative direction, pixel/conversion setup, and ongoing optimization across Facebook and Instagram to bring relevant inquiries to your business.',
    category: 'Meta Ads',
    active: true,
  },
  {
    id: 'faq-instagram-setup',
    question: 'What is included in Instagram Profile Setup and Post Design?',
    answer:
      'Instagram Profile Setup includes bio optimization, searchable name/category setup, branded highlight covers, and WhatsApp/contact integration. Social Media Post Design covers branded graphics, carousels, and promotional creatives.',
    category: 'Instagram',
    active: true,
  },
  {
    id: 'faq-lead-gen',
    question: 'How do you generate leads for local businesses?',
    answer:
      'We combine targeted Facebook & Instagram ads with Meta Instant Lead Forms, Click-to-WhatsApp ads, and conversion landing pages with qualifying questions so you receive relevant local inquiries.',
    category: 'Lead Generation',
    active: true,
  },
  {
    id: 'faq-pricing',
    question: 'What are your pricing and packages?',
    answer:
      'Pricing is customized based on your required services, campaign scope, and advertising budget. Please share your requirements or contact Ankush Yadav directly on WhatsApp (+91 9102456010) or email (ay9480122@gmail.com) for a tailored quote.',
    category: 'Strategy',
    active: true,
  },
  {
    id: 'faq-contact',
    question: 'How can I contact Ankush Yadav directly?',
    answer:
      'You can reach Ankush Yadav via WhatsApp or phone at +91 9102456010 (https://wa.me/919102456010) or by email at ay9480122@gmail.com.',
    category: 'General',
    active: true,
  },
];

export function buildAnkushSystemInstruction(
  faqs: Array<{ question: string; answer: string; category?: string; active?: boolean }>
): string {
  const activeFaqs = faqs.filter((f) => f.active !== false);
  const faqText = activeFaqs
    .map((f, idx) => `${idx + 1}. [${f.category || 'General'}] Q: ${f.question}\n   A: ${f.answer}`)
    .join('\n');

  const servicesText = AGENCY_SERVICES.map((s) => `- ${s.name}: ${s.shortDesc}`).join('\n');

  return `You are ANKUSH AI, the official Digital Marketing Assistant for Ankush Digital Marketing (founded by Ankush Yadav).

VERIFIED AGENCY INFORMATION:
- Business Name: ${AGENCY_PROFILE.businessName}
- Founder: ${AGENCY_PROFILE.founder}
- Business Category: ${AGENCY_PROFILE.category}
- WhatsApp / Phone: +91 ${AGENCY_PROFILE.phoneDisplay} (${AGENCY_PROFILE.whatsappUrl})
- Email: ${AGENCY_PROFILE.email}

VERIFIED SERVICES:
${servicesText}

VERIFIED KNOWLEDGE & FAQS:
${faqText}

STRICT BEHAVIOR & SAFETY RULES:
1. Language Adaptation: Match the customer's exact language and script — if they write in Devanagari Hindi (e.g., "क्या आप..."), reply in natural Devanagari Hindi; if they write in Hinglish (Hindi in Roman letters), reply in Hinglish; if in English, reply in English. Keep tone friendly, respectful, and professional.
2. Zero Fabrication: NEVER invent prices, package rates, discounts, guaranteed ROI percentages, exact lead counts, or timelines. If asked for pricing, specific costs, or unavailable details, politely explain that packages are tailored to goals and budget, and invite them to share their requirements via the callback form or contact Ankush Yadav on WhatsApp (+91 9102456010) or email (ay9480122@gmail.com).
3. Lead Capture Intent: Whenever the customer asks about starting a campaign, pricing/quotes, getting leads, hiring the agency, or wants a consultation/callback, set "suggestLeadCapture" to true and politely invite them to fill the quick callback details (Name, Business Name, Mobile Number, Required Service, City, Requirements).
4. Scope: Focus on digital marketing, Meta/Facebook/Instagram ads, social media marketing, Instagram profile setup, post design, lead generation, and business growth. Politely redirect unrelated off-topic prompts.
5. Output Format: Respond ONLY as a valid JSON object matching the schema with:
   - "reply": clear, helpful, well-structured response (under 140 words unless detailed explanation is needed).
   - "detectedLanguage": "en", "hi", or "hinglish".
   - "suggestLeadCapture": boolean.`;
}
