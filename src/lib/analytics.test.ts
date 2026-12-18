import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAdminAnalytics,
  inferServiceFromText,
  inferSentimentFromText,
} from './analytics';

test('computeAdminAnalytics computes empty summary safely', () => {
  const summary = computeAdminAnalytics([], []);
  assert.equal(summary.totalChatSessions, 0);
  assert.equal(summary.totalLeads, 0);
  assert.equal(summary.leadConversionRatePct, 0);
  assert.equal(summary.positiveSentimentPct, 0);
  assert.deepEqual(summary.topServices, []);
  assert.deepEqual(summary.sentimentOverTime, []);
});

test('computeAdminAnalytics calculates sessions, conversion rates, top services, and daily sentiment', () => {
  const day1 = Date.UTC(2026, 11, 16, 10, 0, 0);
  const day2 = Date.UTC(2026, 11, 17, 12, 0, 0);

  const summary = computeAdminAnalytics(
    [
      { id: 'l1', service: 'Meta Ads Management', status: 'converted', source: 'chatbot', createdAtMs: day1 },
      { id: 'l2', service: 'Meta Ads Management', status: 'qualified', source: 'website_form', createdAtMs: day1 },
      { id: 'l3', service: 'Instagram Profile Setup', status: 'new', source: 'chatbot', createdAtMs: day2 },
      { id: 'l4', service: 'Lead Generation', status: 'contacted', source: 'website_form', createdAtMs: day2 },
    ],
    [
      {
        id: 'c1',
        sessionId: 'sess_alpha_111111',
        userMessage: 'Meta Ads kaise start kare?',
        detectedService: 'Meta Ads Management',
        sentiment: 'positive',
        createdAtMs: day1,
      },
      {
        id: 'c2',
        sessionId: 'sess_alpha_111111',
        userMessage: 'Great, what about pixel setup?',
        detectedService: 'Meta Ads Management',
        sentiment: 'positive',
        createdAtMs: day1,
      },
      {
        id: 'c3',
        sessionId: 'sess_beta_222222',
        userMessage: 'Instagram profile setup charges?',
        detectedService: 'Instagram Profile Setup',
        sentiment: 'neutral',
        createdAtMs: day2,
      },
      {
        id: 'c4',
        sessionId: 'sess_gamma_333333',
        userMessage: 'Earlier agency was a waste of money',
        detectedService: 'Lead Generation',
        sentiment: 'negative',
        createdAtMs: day2,
      },
    ]
  );

  assert.equal(summary.totalChatSessions, 3);
  assert.equal(summary.totalChatMessages, 4);
  assert.equal(summary.totalLeads, 4);
  assert.equal(summary.convertedLeads, 1);
  assert.equal(summary.leadConversionRatePct, 25);
  assert.equal(summary.chatToLeadRatePct, 66.7);
  assert.equal(summary.positiveSentimentPct, 50);
  assert.equal(summary.topServices[0].service, 'Meta Ads Management');
  assert.equal(summary.topServices[0].totalInteractions, 4);
  assert.equal(summary.sentimentOverTime.length, 2);
  assert.equal(summary.sentimentOverTime[0].date, '2026-12-16');
  assert.equal(summary.sentimentOverTime[0].positive, 2);
  assert.equal(summary.sentimentOverTime[1].date, '2026-12-17');
  assert.equal(summary.sentimentOverTime[1].negative, 1);
});

test('inferServiceFromText and inferSentimentFromText fall back accurately', () => {
  assert.equal(inferServiceFromText('Need Instagram profile setup and bio help'), 'Instagram Profile Setup');
  assert.equal(inferSentimentFromText('Namaste, great service!'), 'positive');
  assert.equal(inferSentimentFromText('This is a bad experience'), 'negative');
});
