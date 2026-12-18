import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizePhone,
  validateLeadInput,
  validateChatMessage,
  sanitizeCsvCell,
  leadsToCsv,
} from './validation';
import { buildAnkushSystemInstruction, DEFAULT_FAQS } from './agencyKnowledge';

test('normalizePhone strips formatting and preserves optional leading +', () => {
  assert.equal(normalizePhone('+91 91024-56010'), '+919102456010');
  assert.equal(normalizePhone('91024 56010'), '9102456010');
  assert.equal(normalizePhone('(910) 245-6010'), '9102456010');
  assert.equal(normalizePhone('invalid-phone'), '');
});

test('validateLeadInput rejects missing consent and invalid phone numbers', () => {
  const res = validateLeadInput({
    name: 'Ravi Sharma',
    businessName: 'Sharma Dental Clinic',
    phone: '12345',
    service: 'Meta Ads Management',
    city: 'Patna',
    requirements: 'Need patient appointment leads',
    consentGiven: false,
  });

  assert.equal(res.valid, false);
  assert.ok(res.errors.phone);
  assert.ok(res.errors.consentGiven);
});

test('validateLeadInput accepts valid lead with consent', () => {
  const res = validateLeadInput({
    name: 'Priya Verma',
    businessName: 'Verma Boutique',
    phone: '+91 98765 43210',
    service: 'Instagram Profile Setup',
    city: 'Jaipur',
    requirements: 'Need complete Instagram profile setup and festive post designs.',
    consentGiven: true,
    source: 'chatbot',
  });

  assert.equal(res.valid, true);
  assert.deepEqual(res.errors, {});
  assert.equal(res.sanitized.phone, '+919876543210');
  assert.equal(res.sanitized.source, 'chatbot');
});

test('validateChatMessage rejects empty input and character floods', () => {
  assert.equal(validateChatMessage('   ').valid, false);
  assert.equal(validateChatMessage('a'.repeat(50)).valid, false);
  assert.equal(validateChatMessage('Meta Ads kaise start kare?').valid, true);
  assert.equal(validateChatMessage('क्या आप इंस्टाग्राम एड्स चलाते हैं?').valid, true);
});

test('sanitizeCsvCell neutralizes spreadsheet formula injection', () => {
  assert.equal(sanitizeCsvCell('=CMD("calc")'), `"'=CMD(""calc"")"`);
  assert.equal(sanitizeCsvCell('+919102456010'), "'+919102456010");
  assert.equal(sanitizeCsvCell('Patna, Bihar'), '"Patna, Bihar"');
});

test('leadsToCsv generates clean header and escaped rows', () => {
  const csv = leadsToCsv([
    {
      id: 'lead-1',
      name: 'Amit Kumar',
      businessName: 'Kumar Electronics',
      phone: '9876543210',
      service: 'Lead Generation',
      city: 'Delhi',
      requirements: 'Need daily showroom leads',
      source: 'website_form',
      status: 'new',
      createdAtText: '2026-12-18',
    },
  ]);

  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^Lead ID,Customer Name/);
  assert.match(lines[1], /^lead-1,Amit Kumar,Kumar Electronics,9876543210/);
});

test('buildAnkushSystemInstruction enforces anti-fabrication and multilingual rules', () => {
  const prompt = buildAnkushSystemInstruction(DEFAULT_FAQS);
  assert.match(prompt, /Ankush Yadav/);
  assert.match(prompt, /9102456010/);
  assert.match(prompt, /NEVER invent prices/i);
  assert.match(prompt, /Hinglish/);
});
