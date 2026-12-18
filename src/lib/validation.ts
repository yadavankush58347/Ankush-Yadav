export const FIELD_LIMITS = {
  nameMin: 2,
  nameMax: 100,
  businessNameMin: 2,
  businessNameMax: 120,
  phoneMin: 10,
  phoneMax: 16,
  serviceMin: 2,
  serviceMax: 100,
  cityMin: 2,
  cityMax: 80,
  requirementsMin: 5,
  requirementsMax: 1000,
  notesMax: 1000,
  chatMessageMax: 600,
  welcomeMessageMin: 10,
  welcomeMessageMax: 500,
  faqQuestionMin: 3,
  faqQuestionMax: 200,
  faqAnswerMin: 5,
  faqAnswerMax: 1500,
} as const;

export const PHONE_REGEX = /^[+]?[0-9]{10,15}$/;
export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export interface LeadInput {
  name: string;
  businessName: string;
  phone: string;
  service: string;
  city: string;
  requirements: string;
  consentGiven: boolean;
  source?: 'chatbot' | 'website_form';
}

export interface LeadValidationResult {
  valid: boolean;
  errors: Partial<Record<keyof LeadInput, string>>;
  sanitized: LeadInput & { normalizedPhone: string };
}

export function cleanText(input: unknown, maxLength: number): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function normalizePhone(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  const hasLeadingPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  return hasLeadingPlus ? `+${digits}` : digits;
}

export function validateLeadInput(input: Partial<LeadInput>): LeadValidationResult {
  const name = cleanText(input.name, FIELD_LIMITS.nameMax);
  const businessName = cleanText(input.businessName, FIELD_LIMITS.businessNameMax);
  const normalizedPhone = normalizePhone(input.phone);
  const service = cleanText(input.service, FIELD_LIMITS.serviceMax);
  const city = cleanText(input.city, FIELD_LIMITS.cityMax);
  const requirements = cleanText(input.requirements, FIELD_LIMITS.requirementsMax);
  const consentGiven = input.consentGiven === true;
  const source: 'chatbot' | 'website_form' =
    input.source === 'chatbot' ? 'chatbot' : 'website_form';

  const errors: Partial<Record<keyof LeadInput, string>> = {};

  if (name.length < FIELD_LIMITS.nameMin) {
    errors.name = 'Please enter your full name (at least 2 characters).';
  }
  if (businessName.length < FIELD_LIMITS.businessNameMin) {
    errors.businessName = 'Please enter your business or brand name.';
  }
  if (!PHONE_REGEX.test(normalizedPhone)) {
    errors.phone = 'Enter a valid 10 to 15 digit mobile number.';
  }
  if (service.length < FIELD_LIMITS.serviceMin) {
    errors.service = 'Please select the service you need.';
  }
  if (city.length < FIELD_LIMITS.cityMin) {
    errors.city = 'Please enter your city.';
  }
  if (requirements.length < FIELD_LIMITS.requirementsMin) {
    errors.requirements = 'Briefly describe your goals or requirements (min 5 characters).';
  }
  if (!consentGiven) {
    errors.consentGiven = 'Consent is required before saving your contact details.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      name,
      businessName,
      phone: normalizedPhone,
      normalizedPhone,
      service,
      city,
      requirements,
      consentGiven,
      source,
    },
  };
}

export function validateChatMessage(message: unknown): {
  valid: boolean;
  error?: string;
  sanitized: string;
} {
  const sanitized = cleanText(message, FIELD_LIMITS.chatMessageMax);
  if (!sanitized) {
    return { valid: false, error: 'Please enter a message.', sanitized: '' };
  }
  if (sanitized.length > FIELD_LIMITS.chatMessageMax) {
    return {
      valid: false,
      error: `Message must be ${FIELD_LIMITS.chatMessageMax} characters or fewer.`,
      sanitized,
    };
  }
  // Reject obvious repeated-character spam floods (e.g., 80 identical characters)
  if (/(.)\1{40,}/.test(sanitized)) {
    return {
      valid: false,
      error: 'Please enter a meaningful question.',
      sanitized,
    };
  }
  return { valid: true, sanitized };
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export interface ExportableLead {
  id: string;
  name: string;
  businessName: string;
  phone: string;
  service: string;
  city: string;
  requirements: string;
  source: string;
  status: string;
  createdAtText?: string;
}

export function leadsToCsv(leads: ExportableLead[]): string {
  const headers = [
    'Lead ID',
    'Customer Name',
    'Business Name',
    'Mobile Number',
    'Required Service',
    'City',
    'Requirements',
    'Source',
    'Status',
    'Submitted At',
  ];
  const rows = leads.map((lead) =>
    [
      lead.id,
      lead.name,
      lead.businessName,
      lead.phone,
      lead.service,
      lead.city,
      lead.requirements,
      lead.source,
      lead.status,
      lead.createdAtText || '',
    ]
      .map(sanitizeCsvCell)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}
