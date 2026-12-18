import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  buildAnkushSystemInstruction,
  DEFAULT_FAQS,
} from './src/lib/agencyKnowledge.ts';
import {
  cleanText,
  validateChatMessage,
  validateLeadInput,
  VALID_ID_REGEX,
} from './src/lib/validation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

interface RateBucket {
  timestamps: number[];
}

const ipChatBuckets = new Map<string, RateBucket>();
const ipLeadBuckets = new Map<string, RateBucket>();
const recentLeadPhones = new Map<string, number>();
const sessionBurstCache = new Map<string, { lastMsg: string; count: number; updatedAt: number }>();

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(
  store: Map<string, RateBucket>,
  key: string,
  maxRequests: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const bucket = store.get(key) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);
  if (bucket.timestamps.length >= maxRequests) {
    store.set(key, bucket);
    return false;
  }
  bucket.timestamps.push(now);
  store.set(key, bucket);
  return true;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let hydrogenQuotaCooldownUntil = 0;

const ALLOWED_DETECTED_SERVICES = new Set([
  'Meta Ads Management',
  'Facebook & Instagram Ads',
  'Social Media Marketing',
  'Instagram Profile Setup',
  'Social Media Post Design',
  'Lead Generation',
  'Digital Marketing Strategy',
  'Business Growth Services',
  'General',
]);

async function callGeminiWithRetry(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  systemInstruction: string;
}) {
  if (!ai) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const boundedHistory = params.history.slice(-10);
  const inputTurns = [
    ...boundedHistory.map((turn) => ({
      type: turn.role === 'user' ? ('user_input' as const) : ('model_output' as const),
      content: [{ type: 'text' as const, text: cleanText(turn.content, 1200) }],
    })),
    {
      type: 'user_input' as const,
      content: [{ type: 'text' as const, text: params.message }],
    },
  ];

  const candidateModels =
    Date.now() < hydrogenQuotaCooldownUntil
      ? (['gemini-3.5-flash-lite'] as const)
      : (['gemini-4-hydrogen', 'gemini-3.5-flash-lite'] as const);

  let lastError: unknown;

  for (const modelName of candidateModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const interaction = await ai.interactions.create(
          {
            model: modelName,
            input: inputTurns,
            system_instruction: params.systemInstruction,
            ...(modelName === 'gemini-4-hydrogen'
              ? { generation_config: { thinking_level: 'low' as const } }
              : {}),
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: {
                type: 'object',
                properties: {
                  reply: {
                    type: 'string',
                    description: 'Natural, helpful answer in English, Hindi, or Hinglish.',
                  },
                  detectedLanguage: {
                    type: 'string',
                    enum: ['en', 'hi', 'hinglish'],
                    description: 'Language style used in reply.',
                  },
                  detectedService: {
                    type: 'string',
                    enum: Array.from(ALLOWED_DETECTED_SERVICES),
                    description: 'Primary digital marketing service the customer asked about.',
                  },
                  sentiment: {
                    type: 'string',
                    enum: ['positive', 'neutral', 'negative'],
                    description: 'Sentiment of the customer message.',
                  },
                  suggestLeadCapture: {
                    type: 'boolean',
                    description:
                      'True when the user asks about pricing, packages, hiring, leads, or wants a callback.',
                  },
                },
                required: [
                  'reply',
                  'detectedLanguage',
                  'detectedService',
                  'sentiment',
                  'suggestLeadCapture',
                ],
              },
            },
            store: false,
          },
          { maxRetries: 0, timeout_ms: 15000 }
        );

        const rawText = interaction.output_text?.trim() || '';
        if (!rawText) {
          throw new Error('Empty response received from Gemini model.');
        }

        try {
          const parsed = JSON.parse(rawText) as {
            reply?: string;
            detectedLanguage?: 'en' | 'hi' | 'hinglish';
            detectedService?: string;
            sentiment?: 'positive' | 'neutral' | 'negative';
            suggestLeadCapture?: boolean;
          };
          if (typeof parsed.reply === 'string' && parsed.reply.trim().length > 0) {
            const safeService =
              parsed.detectedService && ALLOWED_DETECTED_SERVICES.has(parsed.detectedService)
                ? parsed.detectedService
                : 'General';
            return {
              reply: parsed.reply.trim(),
              detectedLanguage: parsed.detectedLanguage || 'en',
              detectedService: safeService,
              sentiment: parsed.sentiment || 'neutral',
              suggestLeadCapture: Boolean(parsed.suggestLeadCapture),
            };
          }
        } catch {
          // Fallback if model returned plain text
        }

        return {
          reply: rawText,
          detectedLanguage: 'en' as const,
          detectedService: 'General',
          sentiment: 'neutral' as const,
          suggestLeadCapture: false,
        };
      } catch (error) {
        lastError = error;
        const msg = error instanceof Error ? error.message : String(error);
        const status =
          (error as { status?: number; statusCode?: number }).status ||
          (error as { status?: number; statusCode?: number }).statusCode;

        if (
          msg.includes('API_KEY_INVALID') ||
          msg.includes('PERMISSION_DENIED') ||
          msg.includes('INVALID_ARGUMENT')
        ) {
          throw error;
        }

        if (status === 429 || msg.includes('429') || msg.includes('Rate limit exceeded')) {
          if (modelName === 'gemini-4-hydrogen') {
            // Skip exhausted daily quota for 15 minutes and try flash-lite immediately
            hydrogenQuotaCooldownUntil = Date.now() + 15 * 60_000;
            break;
          }
        }

        if (attempt === 0) {
          await sleep(300);
        }
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      model: 'gemini-4-hydrogen',
      appCheckConfigured: Boolean(process.env.VITE_RECAPTCHA_SITE_KEY),
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const ip = getClientIp(req);
      if (!checkRateLimit(ipChatBuckets, ip, 20, 60_000)) {
        res.status(429).json({
          error: 'Too many chat messages in a short time. Please wait a minute and try again.',
        });
        return;
      }

      const body = req.body as {
        message?: unknown;
        sessionId?: unknown;
        history?: unknown;
        faqs?: unknown;
      };

      const msgCheck = validateChatMessage(body.message);
      if (!msgCheck.valid) {
        res.status(400).json({ error: msgCheck.error || 'Invalid message.' });
        return;
      }

      const sessionId =
        typeof body.sessionId === 'string' && VALID_ID_REGEX.test(body.sessionId)
          ? body.sessionId.slice(0, 80)
          : `ip-${ip}`;

      const now = Date.now();
      const normalizedBurstKey = msgCheck.sanitized.toLowerCase();
      const prevBurst = sessionBurstCache.get(sessionId);
      if (
        prevBurst &&
        prevBurst.lastMsg === normalizedBurstKey &&
        now - prevBurst.updatedAt < 30_000
      ) {
        if (prevBurst.count >= 3) {
          res.status(429).json({
            error: 'Duplicate message limit reached. Please ask a new question or contact us on WhatsApp.',
          });
          return;
        }
        sessionBurstCache.set(sessionId, {
          lastMsg: normalizedBurstKey,
          count: prevBurst.count + 1,
          updatedAt: now,
        });
      } else {
        sessionBurstCache.set(sessionId, {
          lastMsg: normalizedBurstKey,
          count: 1,
          updatedAt: now,
        });
      }

      const rawHistory = Array.isArray(body.history) ? body.history : [];
      const history: Array<{ role: 'user' | 'assistant'; content: string }> = rawHistory
        .filter(
          (item): item is { role: 'user' | 'assistant'; content: string } =>
            Boolean(item) &&
            typeof item === 'object' &&
            ((item as { role?: unknown }).role === 'user' ||
              (item as { role?: unknown }).role === 'assistant') &&
            typeof (item as { content?: unknown }).content === 'string'
        )
        .slice(-10);

      const rawFaqs = Array.isArray(body.faqs) ? body.faqs : DEFAULT_FAQS;
      const safeFaqs = rawFaqs
        .filter(
          (f): f is { question: string; answer: string; category?: string; active?: boolean } =>
            Boolean(f) &&
            typeof f === 'object' &&
            typeof (f as { question?: unknown }).question === 'string' &&
            typeof (f as { answer?: unknown }).answer === 'string'
        )
        .slice(0, 25)
        .map((f) => ({
          question: cleanText(f.question, 200),
          answer: cleanText(f.answer, 1500),
          category: cleanText(f.category || 'General', 50),
          active: f.active !== false,
        }));

      const systemInstruction = buildAnkushSystemInstruction(
        safeFaqs.length > 0 ? safeFaqs : DEFAULT_FAQS
      );

      const aiResult = await callGeminiWithRetry({
        message: msgCheck.sanitized,
        history,
        systemInstruction,
      });

      res.json(aiResult);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to generate AI response.';
      const statusCode =
        (error as Error & { statusCode?: number }).statusCode ||
        (msg.includes('API_KEY_INVALID') ? 503 : msg.includes('RESOURCE_EXHAUSTED') ? 429 : 500);
      console.error('[POST /api/chat] Error:', msg);
      res.status(statusCode).json({
        error:
          statusCode === 503
            ? 'ANKUSH AI service is temporarily unavailable. Please contact Ankush Yadav directly on WhatsApp (+91 9102456010).'
            : 'Could not reach ANKUSH AI right now. Please try again or reach us on WhatsApp.',
      });
    }
  });

  app.post('/api/leads/preflight', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(ipLeadBuckets, ip, 5, 15 * 60_000)) {
      res.status(429).json({
        error: 'Too many inquiries submitted from this connection. Please wait 15 minutes or message us on WhatsApp.',
      });
      return;
    }

    const validation = validateLeadInput(req.body || {});
    if (!validation.valid) {
      res.status(400).json({
        error: 'Please check the highlighted lead fields.',
        errors: validation.errors,
      });
      return;
    }

    const phoneKey = validation.sanitized.normalizedPhone.replace(/^\+?91/, '');
    const lastSubmittedAt = recentLeadPhones.get(phoneKey);
    const now = Date.now();
    if (lastSubmittedAt && now - lastSubmittedAt < 10 * 60_000) {
      res.status(409).json({
        error:
          'We recently received an inquiry with this mobile number. Our team will reach out shortly, or you can message Ankush on WhatsApp (+91 9102456010).',
      });
      return;
    }

    recentLeadPhones.set(phoneKey, now);
    res.json({
      ok: true,
      sanitized: validation.sanitized,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ankush Digital Marketing server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
