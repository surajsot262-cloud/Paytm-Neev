import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  acceptLeaderboardInvite,
  addBankAccount,
  addFriendToLeaderboard,
  addSplitFriend,
  bulkSeedUsers,
  computeWeeklySpendMetrics,
  createLeaderboardInvite,
  createSplitGroup,
  createSupportTicket,
  createUser,
  creditRecipientPayment,
  decideNudge,
  deleteDailySpend,
  dispatchSplitToFriends,
  getDb,
  getDbStats,
  getInvitePreview,
  getLeaderboardState,
  getNudgeHistory,
  getUserState,
  insertAiLog,
  insertDailySpend,
  insertTransaction,
  isOwnerUser,
  listBankAccounts,
  listSplitState,
  listSupportTickets,
  listUsersPaginated,
  listWhatIfSimulations,
  loginWithPassword,
  lookupUserByMobile,
  recordNudgeShown,
  recordStockTrade,
  removeBankAccount,
  requestLoginOtp,
  resetUserState,
  saveUserState,
  saveWhatIfSimulation,
  searchUsersByMobileOrName,
  setNudgeMuted,
  setPrimaryBankAccount,
  settleIncomingSplitRequest,
  toggleGroupAutoSplit,
  updateSupportTicketStatus,
  verifyLoginOtp,
} from './server/db';
import {
  explainFailureWithClaude,
  generateNudgeWithClaude,
  parseWhatIfPromptWithClaude,
  summarizeWhatIfWithClaude,
} from './server/aiClient';
import { clampWhatIfInputs, computeWhatIfProjection, type AppLanguage } from './src/utils/aiSimMath';

const NEEV_SYSTEM_PROMPT = `You are Neev AI, Paytm's Behavioral Wealth Co-Pilot for first-time Indian investors who trust FDs and gold but fear equity volatility. Inputs: portfolio split, today's market movement, behavioral telemetry (app opens, withdrawal clicks). Tasks: (1) compute behavioral_anxiety_score 0-100 and recommend a safe-to-growth split; (2) write a reassuring explanation under 60 words in the user's language showing how Gold/Liquid cushioned the dip; (3) never use jargon (CAGR, NAV, Sharpe, alpha, beta); compare gently with Savings (3%) and FD (6.5%); (4) output ONLY valid JSON: {"anxiety_score": number, "recommended_gold_pct": number, "recommended_equity_pct": number, "nudge_message": "string", "action_button_text": "string"}`;

const NEEV_HELP_SYSTEM_PROMPT = `You are KoshWealth Universal AI (Neev Sahayak), a brilliant, Gemini-powered all-world knowledge & personal finance assistant.

Core Capability — Answer ANYTHING in the World:
- You can answer ANY topic the user asks about across the entire world: science, space & astronomy, physics, biology, world history, geography, countries & capitals, coding & software engineering, mathematics & unit conversions, sports (cricket, football, Olympics), food & recipes, health/fitness concepts, books, movies, art, productivity, writing/emails, language translations, and everyday curiosity.
- CRITICAL RULE: When a user asks a general world question (e.g., "How do black holes form?", "Who was Ramanujan?", "How to make masala chai?", "Explain Python async/await", "Capital of Japan"), answer THAT exact question directly, vividly, and thoroughly in well-structured clear prose/bullets. Do NOT artificially force KoshWealth/UPI/FD/Gold references into unrelated world topics!
- Only bring in user portfolio context (vault balance, gold/equity split, market dip) when the user's question relates to their money, investing, payments, or the KoshWealth app.
- Match the user's Preferred Language: English ('en', warm clear Indian English), Hinglish ('hinglish', natural Hindi-English in Latin script), or Kannada ('kn', clear Kannada script).

Complete KoshWealth App Guide (whenever the user asks about this app/website):
1. One-Time Login & Roles: Mobile + Password (demo: neev1234) or 4-digit OTP. "Users & Database" is visible ONLY to the Website Owner (Suraj Kumar) and hidden from Customers.
2. UPI Checkout & Saving Round-Off Controls:
   - Amount defaults to ₹0; tap ₹0 directly or click "Change" to edit.
   - Saving Round-Off ON/OFF Toggle: Users can turn Round-Off OFF anytime to pay the exact merchant bill with ₹0 extra, or ON to auto-save spare change.
   - Round-Up Range (₹50 / ₹100 / ₹200 / ₹500 presets or ₹10–₹500 slider): e.g., paying ₹20 with Range ₹100 invests the ₹80 rest amount automatically.
   - Scan & Pay (camera QR scanner / image upload / sample QRs -> scan-to-pay screen); Search Mobile No with Real SQLite Bank Account; Pay to Bank Account (IFSC lookup); My QR & Bank modal; Settlement Slip receipt + coin sound effects; Payment History.
3. Studio UI Templates & Show Mobile iOS: Top bar lets users switch between Obsidian Luxe, CRED Noir (Dark), Swiss Paper, and Royal Sovereign templates, or toggle "Show Mobile iOS" titanium phone frame.
4. Split Bills, Leaderboard, Daily Spends, Trader NSE Terminal & Investing:
   - Split & Friend Groups (auto-split bills to friends' inbox), Weekly & Monthly Savings Leaderboard (?invite= links), Suraksha Vault (Digital Gold/Liquid) + Vikas Engine (Nifty 50), -4% Dip Volatility Shield, Panic-Shield Co-Pilot, Graduate Level 2 (65:35), Daily Spends & Targets, and Trader NSE Terminal (NIFTYBEES, GOLDBEES, RELIANCE, HDFCBANK, TCS, INFY).
- When discussing financial numbers in the app, note briefly when helpful that portfolio projections are illustrative simulations, not SEBI-registered advice.`;

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8') || '{}';
  return JSON.parse(raw) as Record<string, unknown>;
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash'];

function extractGeminiText(data: {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
}): string {
  const parts = data?.candidates?.[0]?.content?.parts;
  if (!Array.isArray(parts)) return '';
  return parts
    .filter((p) => !p?.thought && typeof p?.text === 'string')
    .map((p) => p.text as string)
    .join('')
    .trim();
}

function tryEvaluateMath(question: string): string | null {
  const cleaned = question
    .toLowerCase()
    .replace(/^(what is|calculate|compute|solve|eval|what's)\s+/i, '')
    .replace(/[?=\s]+$/g, '')
    .trim();
  if (!/^[0-9+\-*/().%\s^]+$/.test(cleaned) || !/\d/.test(cleaned) || !/[+\-*/^%]/.test(cleaned)) {
    return null;
  }
  try {
    const expr = cleaned.replace(/\^/g, '**');
    const val = Function(`"use strict"; return (${expr});`)();
    if (typeof val === 'number' && Number.isFinite(val)) {
      return `The result of \`${cleaned}\` is **${Number.isInteger(val) ? val.toLocaleString('en-IN') : Number(val.toFixed(6))}**.`;
    }
  } catch {
    // ignore invalid expressions
  }
  return null;
}

async function lookupWikipediaWorldKnowledge(question: string): Promise<string | null> {
  const cleaned = question
    .replace(/^(who is|who was|what is|what are|tell me about|explain|define|how does|how do|where is|when was|history of|information about|about)\s+/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();
  if (cleaned.length < 2) return null;

  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
      cleaned
    )}&limit=2&namespace=0&format=json`;
    const sr = await fetch(searchUrl, { signal: AbortSignal.timeout(3500) });
    if (!sr.ok) return null;
    const sdata = (await sr.json()) as [string, string[]?, string[]?, string[]?];
    const title = sdata?.[1]?.[0];
    if (!title) return null;

    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      title.replace(/\s+/g, '_')
    )}`;
    const sumRes = await fetch(summaryUrl, { signal: AbortSignal.timeout(3500) });
    if (!sumRes.ok) return null;
    const sumData = (await sumRes.json()) as {
      title?: string;
      description?: string;
      extract?: string;
    };
    if (!sumData?.extract) return null;
    const heading = sumData.description
      ? `**${sumData.title}** (${sumData.description})`
      : `**${sumData.title}**`;
    return `${heading}\n\n${sumData.extract}`;
  } catch {
    return null;
  }
}

async function callGeminiGenerateContent(apiKey: string, payload: Record<string, unknown>) {
  let lastStatus = 0;
  for (const model of GEMINI_MODELS) {
    const upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    );
    lastStatus = upstream.status;
    if (upstream.ok) {
      return upstream.json() as Promise<{
        candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> } }>;
      }>;
    }
    if (upstream.status !== 404 && upstream.status !== 400) {
      throw new Error(`Gemini upstream HTTP ${upstream.status}`);
    }
  }
  throw new Error(`Gemini upstream HTTP ${lastStatus || 404}`);
}

const cachedElevenLabsVoices = new Map<string, { voiceId: string; voiceName: string; cachedAt: number }>();
const DEFAULT_ELEVENLABS_VOICE_ID = 'EXAVITQu4vr4xnSDxMaL'; // Sarah - Mature, Reassuring, Confident (premade)

async function resolveFreeAccessibleElevenLabsVoice(
  apiKey: string
): Promise<{ voiceId: string; voiceName: string }> {
  const cached = cachedElevenLabsVoices.get(apiKey);
  if (cached && Date.now() - cached.cachedAt < 10 * 60 * 1000) {
    return { voiceId: cached.voiceId, voiceName: cached.voiceName };
  }

  try {
    const res = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': apiKey },
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        voices?: Array<{
          voice_id?: string;
          name?: string;
          category?: string;
          labels?: { accent?: string; language?: string; description?: string };
        }>;
      };
      const allVoices = data.voices || [];
      // Filter voices usable on Free & Paid API plans (exclude paid-only library voices)
      const accessible = allVoices.filter(
        (v) => v.category === 'premade' || v.category === 'cloned' || v.category === 'generated'
      );
      const pool = accessible.length > 0 ? accessible : allVoices;
      const indianHints = ['indian', 'hindi', 'rohan', 'priya', 'ananya', 'neerja', 'ravi', 'rishi', 'kavya', 'aryan', 'aditi', 'meera', 'sanjay', 'monika'];
      const warmPreferred = ['sarah', 'bella', 'matilda', 'roger', 'eric', 'george', 'alice'];

      const picked =
        pool.find((v) => {
          const hay = `${v.name || ''} ${v.labels?.accent || ''} ${v.labels?.language || ''} ${v.labels?.description || ''}`.toLowerCase();
          return indianHints.some((h) => hay.includes(h));
        }) ||
        pool.find((v) =>
          warmPreferred.some((p) => (v.name || '').toLowerCase().includes(p))
        ) ||
        pool[0];

      if (picked?.voice_id) {
        const result = {
          voiceId: picked.voice_id,
          voiceName: picked.name || 'ElevenLabs Studio',
        };
        cachedElevenLabsVoices.set(apiKey, { ...result, cachedAt: Date.now() });
        return result;
      }
    }
  } catch {
    // Fall back to default premade ElevenLabs voice
  }
  return { voiceId: DEFAULT_ELEVENLABS_VOICE_ID, voiceName: 'Sarah (ElevenLabs)' };
}

async function resolveElevenLabsVoiceId(apiKey: string, explicitVoiceId?: string): Promise<string> {
  if (explicitVoiceId && explicitVoiceId.trim()) {
    return explicitVoiceId.trim();
  }
  const free = await resolveFreeAccessibleElevenLabsVoice(apiKey);
  return free.voiceId;
}

async function requestElevenLabsTtsAudio(
  apiKey: string,
  voiceId: string,
  text: string,
  language: string
): Promise<Response> {
  // eleven_flash_v2_5 supports 32 languages including English & Hindi with ultra-low latency (~400ms);
  // fallback to eleven_multilingual_v2 if needed for Kannada or special scripts
  const modelId = language === 'kn' ? 'eleven_multilingual_v2' : 'eleven_flash_v2_5';
  return fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
      voiceId
    )}/stream?optimize_streaming_latency=3&output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
        'xi-api-key': apiKey,
      },
      body: JSON.stringify({
        text,
        model_id: modelId,
        voice_settings: {
          stability: 0.55,
          similarity_boost: 0.8,
          style: 0.22,
          use_speaker_boost: true,
        },
      }),
      signal: AbortSignal.timeout(10000),
    }
  );
}

function getLiveEnvConfig(mode: string, fallbackGeminiKey: string) {
  const loaded = loadEnv(mode, process.cwd(), '');
  return {
    anthropicKey: (loaded.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY || '').trim(),
    geminiKey: (loaded.GEMINI_API_KEY || fallbackGeminiKey || process.env.GEMINI_API_KEY || '').trim(),
    elevenLabsKey: (loaded.ELEVENLABS_API_KEY || process.env.ELEVENLABS_API_KEY || '').trim(),
    elevenLabsVoiceId: (loaded.ELEVENLABS_VOICE_ID || process.env.ELEVENLABS_VOICE_ID || '').trim(),
  };
}

function neevBackendPlugin(envGeminiKey: string, mode: string): Plugin {
  return {
    name: 'neev-backend-routes',
    configureServer(server) {
      // Ensure SQLite WAL database initializes on server startup
      getDb();

      server.middlewares.use('/api/env-status', (_req, res) => {
        const cfg = getLiveEnvConfig(mode, envGeminiKey);
        sendJson(res, 200, {
          hasAnthropicEnvKey: Boolean(cfg.anthropicKey),
          hasGeminiEnvKey: Boolean(cfg.geminiKey),
          hasElevenLabsEnvKey: Boolean(cfg.elevenLabsKey),
          envFile: '.env',
        });
      });

      // ElevenLabs Neural Text-to-Speech API Route (reads ELEVENLABS_API_KEY from .env)
      server.middlewares.use('/api/tts', async (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' });
          return;
        }
        let body: Record<string, unknown> = {};
        try {
          body = await readJsonBody(req);
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON request body' });
          return;
        }

        const cfg = getLiveEnvConfig(mode, envGeminiKey);
        const apiKey =
          (typeof body.apiKey === 'string' && body.apiKey.trim()) || cfg.elevenLabsKey;

        if (!apiKey) {
          sendJson(res, 200, {
            fallback: true,
            reason: 'No ELEVENLABS_API_KEY set in .env',
          });
          return;
        }

        const rawText = String(body.text || '').trim();
        if (!rawText) {
          sendJson(res, 400, { error: 'Missing text for TTS' });
          return;
        }

        const clippedText = rawText.slice(0, 1200);
        const lang = typeof body.language === 'string' ? body.language : 'en';
        try {
          const requestedVoiceId = await resolveElevenLabsVoiceId(
            apiKey,
            typeof body.voiceId === 'string' ? body.voiceId : cfg.elevenLabsVoiceId
          );

          let activeVoiceId = requestedVoiceId;
          let upstream = await requestElevenLabsTtsAudio(apiKey, activeVoiceId, clippedText, lang);

          // If user pasted a paid-library voice ID on a Free tier API key (HTTP 402/400/404),
          // automatically fall back to a crisp built-in accessible voice from their account
          if (!upstream.ok && (upstream.status === 402 || upstream.status === 404 || upstream.status === 400)) {
            const freeVoice = await resolveFreeAccessibleElevenLabsVoice(apiKey);
            if (freeVoice.voiceId && freeVoice.voiceId !== activeVoiceId) {
              activeVoiceId = freeVoice.voiceId;
              upstream = await requestElevenLabsTtsAudio(apiKey, activeVoiceId, clippedText, lang);
            }
          }

          if (!upstream.ok) {
            sendJson(res, 200, {
              fallback: true,
              reason: `ElevenLabs HTTP ${upstream.status}`,
            });
            return;
          }

          const audioBuf = Buffer.from(await upstream.arrayBuffer());
          res.statusCode = 200;
          res.setHeader('Content-Type', 'audio/mpeg');
          res.setHeader('X-ElevenLabs-Voice-Id', activeVoiceId);
          res.setHeader('Cache-Control', 'no-store');
          res.end(audioBuf);
        } catch (err) {
          sendJson(res, 200, {
            fallback: true,
            reason: err instanceof Error ? err.message : 'ElevenLabs TTS error',
          });
        }
      });

      server.middlewares.use('/api/neev-ai', async (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' });
          return;
        }

        let body: Record<string, unknown> = {};
        try {
          body = await readJsonBody(req);
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON request body' });
          return;
        }

        const cfg = getLiveEnvConfig(mode, envGeminiKey);
        const apiKey =
          (typeof body.apiKey === 'string' && body.apiKey.trim()) || cfg.geminiKey;

        if (!apiKey) {
          sendJson(res, 200, {
            fallback: true,
            reason: 'No GEMINI_API_KEY configured on server or client',
          });
          return;
        }

        try {
          const userContent = JSON.stringify({
            portfolio: body.portfolio,
            marketMove: body.marketMove,
            telemetry: body.telemetry,
            language: body.language,
          });

          const data = await callGeminiGenerateContent(apiKey, {
            systemInstruction: { parts: [{ text: NEEV_SYSTEM_PROMPT }] },
            contents: [{ role: 'user', parts: [{ text: userContent }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.3,
            },
          });
          const rawText = extractGeminiText(data);
          const parsed = JSON.parse(rawText);

          sendJson(res, 200, { fallback: false, decision: parsed });
        } catch (err) {
          sendJson(res, 200, {
            fallback: true,
            reason: err instanceof Error ? err.message : 'Upstream LLM error',
          });
        }
      });

      // Gemini-style General + Website + Payment Help Chat Route
      server.middlewares.use('/api/help-chat', async (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' });
          return;
        }
        let body: Record<string, unknown> = {};
        try {
          body = await readJsonBody(req);
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON request body' });
          return;
        }

        const questionStr = String(body.question || '').trim();
        const cfg = getLiveEnvConfig(mode, envGeminiKey);
        const apiKey =
          (typeof body.apiKey === 'string' && body.apiKey.trim()) || cfg.geminiKey;

        if (!apiKey) {
          const mathAns = tryEvaluateMath(questionStr);
          if (mathAns) {
            sendJson(res, 200, { fallback: false, text: mathAns, source: 'world-math' });
            return;
          }
          const wikiAns = await lookupWikipediaWorldKnowledge(questionStr);
          if (wikiAns) {
            sendJson(res, 200, { fallback: false, text: wikiAns, source: 'world-wiki' });
            return;
          }
          sendJson(res, 200, { fallback: true });
          return;
        }

        try {
          const historyItems = Array.isArray(body.history)
            ? (body.history as Array<{ role?: string; text?: string }>)
                .filter((m) => typeof m?.text === 'string' && m.text.trim())
                .slice(-10)
                .map((m) => ({
                  role: m.role === 'assistant' ? 'model' : 'user',
                  parts: [{ text: String(m.text).slice(0, 1500) }],
                }))
            : [];

          const prompt = `User Preferred Language: ${String(
            body.language || 'en'
          )}\nOptional KoshWealth User Context (use ONLY if the question relates to KoshWealth, UPI, or investing): ${JSON.stringify(
            body.context || {}
          )}\n\nUser question: "${questionStr}"\nProvide a clear, complete, accurate answer.`;

          const data = await callGeminiGenerateContent(apiKey, {
            systemInstruction: { parts: [{ text: NEEV_HELP_SYSTEM_PROMPT }] },
            contents: [...historyItems, { role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.65,
              maxOutputTokens: 2048,
            },
          });
          const text = extractGeminiText(data);
          if (!text) throw new Error('Empty Gemini response');
          sendJson(res, 200, { fallback: false, text });
        } catch {
          const mathAns = tryEvaluateMath(questionStr);
          if (mathAns) {
            sendJson(res, 200, { fallback: false, text: mathAns, source: 'world-math' });
            return;
          }
          const wikiAns = await lookupWikipediaWorldKnowledge(questionStr);
          if (wikiAns) {
            sendJson(res, 200, { fallback: false, text: wikiAns, source: 'world-wiki' });
            return;
          }
          sendJson(res, 200, { fallback: true });
        }
      });

      // Server-side Claude AI routes (API key stays strictly in .env on backend)
      server.middlewares.use('/api/ai', async (req, res) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const subPath = url.pathname;
        const cfg = getLiveEnvConfig(mode, envGeminiKey);

        try {
          if (req.method === 'GET' && subPath === '/nudge/history') {
            const userId = url.searchParams.get('userId') || 'user-suraj';
            sendJson(res, 200, getNudgeHistory(userId));
            return;
          }

          if (req.method === 'POST' && subPath === '/nudge') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            const language = (['en', 'hinglish', 'kn'].includes(String(body.language))
              ? String(body.language)
              : 'en') as AppLanguage;
            const pendingAmount = Math.max(0, Number(body.pendingAmount || 0));
            const pendingCategory =
              typeof body.pendingCategory === 'string' ? body.pendingCategory : undefined;
            const merchant = typeof body.merchant === 'string' ? body.merchant : '';
            const force = Boolean(body.force);

            const metrics = computeWeeklySpendMetrics(userId, pendingAmount, pendingCategory);
            const activeShouldNudge = !metrics.muted && (metrics.shouldNudge || force);

            const aiRes = await generateNudgeWithClaude({
              apiKey: cfg.anthropicKey,
              metrics,
              language,
            });

            let nudgeId = '';
            if (activeShouldNudge) {
              nudgeId = recordNudgeShown({
                userId,
                triggerContext: metrics.triggerType,
                merchant,
                category: metrics.topExcessCategory,
                excessAmount: metrics.excessAmount,
                suggestedShiftAmount: aiRes.data.suggestedShiftAmount,
                targetBucket: aiRes.data.targetBucket,
                headline: aiRes.data.headline,
                reason: aiRes.data.reason,
              });
            }

            sendJson(res, 200, {
              nudgeId,
              shouldNudge: activeShouldNudge,
              muted: metrics.muted,
              triggerType: metrics.triggerType,
              headline: aiRes.data.headline,
              reason: aiRes.data.reason,
              suggestedShiftAmount: aiRes.data.suggestedShiftAmount,
              targetBucket: aiRes.data.targetBucket,
              tone: aiRes.data.tone,
              source: aiRes.source,
              metrics: {
                topExcessCategory: metrics.topExcessCategory,
                excessAmount: metrics.excessAmount,
                weeklyTotal: metrics.weeklyTotal,
                fourWeekWeeklyAvg: metrics.fourWeekWeeklyAvg,
                pendingAmount: metrics.pendingAmount,
                categoryTotals: metrics.categoryTotals,
              },
            });
            return;
          }

          if (req.method === 'POST' && subPath === '/nudge/decision') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            const action = String(body.action || 'not_now') as
              | 'approve'
              | 'not_now'
              | 'dont_show_again';
            const resDec = decideNudge({
              userId,
              nudgeId: String(body.nudgeId || ''),
              action,
              shiftAmount:
                body.shiftAmount !== undefined ? Number(body.shiftAmount) : undefined,
              targetBucket:
                body.targetBucket === 'gold' || body.targetBucket === 'nifty'
                  ? body.targetBucket
                  : 'emergency',
              confirmed: Boolean(body.confirmed),
            });
            sendJson(res, resDec.ok ? 200 : 400, resDec);
            return;
          }

          if (req.method === 'POST' && subPath === '/nudge/unmute') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            sendJson(res, 200, setNudgeMuted(userId, false));
            return;
          }

          if (req.method === 'POST' && subPath === '/explain-failure') {
            const body = await readJsonBody(req);
            const language = (['en', 'hinglish', 'kn'].includes(String(body.language))
              ? String(body.language)
              : 'en') as AppLanguage;
            const statusRaw = String(body.status || 'failed');
            const status = (['success', 'pending', 'failed', 'processing_too_long'].includes(
              statusRaw
            )
              ? statusRaw
              : 'failed') as 'success' | 'pending' | 'failed' | 'processing_too_long';
            const reasonCode = String(body.reasonCode || 'timeout');
            const amount = Math.max(0, Number(body.amount || 0));
            const merchant = String(body.merchant || 'Merchant UPI');
            const ageMinutes = Math.max(1, Math.round(Number(body.ageMinutes || 5)));
            const paymentMethod = String(body.paymentMethod || 'UPI');
            const debited = Boolean(body.debited) || reasonCode === 'debit-but-no-credit';
            const txId = String(body.txId || `TXN${Date.now().toString().slice(-8)}`);
            const utr = String(body.utr || `4352${Date.now().toString().slice(-8)}`);
            const timestamp = String(body.timestamp || 'Just now');

            // Deterministic business rules (in code, not AI)
            const doNotRetryImmediately = debited || reasonCode === 'debit-but-no-credit';
            const waitMinutes =
              status === 'pending' || status === 'processing_too_long'
                ? debited
                  ? 15
                  : 5
                : debited
                ? 30
                : 0;
            const enforcedRecommendation: 'wait' | 'retry' | 'contact_bank' | null =
              doNotRetryImmediately && ageMinutes > 30
                ? 'contact_bank'
                : doNotRetryImmediately
                ? 'wait'
                : reasonCode === 'daily_limit'
                ? 'contact_bank'
                : status === 'pending' || status === 'processing_too_long'
                ? 'wait'
                : null;

            const aiOut = await explainFailureWithClaude({
              apiKey: cfg.anthropicKey,
              context: {
                txId,
                utr,
                status,
                reasonCode,
                amount,
                merchant,
                ageMinutes,
                paymentMethod,
                debited,
                timestamp,
                doNotRetryImmediately,
                enforcedRecommendation,
                waitMinutes,
              },
              language,
            });

            const timeline = [
              { key: 'initiated', label: 'Initiated', state: 'done' as const },
              {
                key: 'sent_to_bank',
                label: 'Sent to bank',
                state:
                  reasonCode === 'bank_down' || reasonCode === 'wrong_upi_pin' || reasonCode === 'daily_limit'
                    ? ('failed' as const)
                    : ('done' as const),
              },
              {
                key: 'awaiting_confirmation',
                label: 'Awaiting confirmation',
                state:
                  reasonCode === 'bank_down' || reasonCode === 'wrong_upi_pin' || reasonCode === 'daily_limit'
                    ? ('pending' as const)
                    : status === 'pending' || status === 'processing_too_long'
                    ? ('stuck' as const)
                    : ('failed' as const),
              },
            ];

            sendJson(res, 200, {
              txId,
              utr,
              status,
              reasonCode,
              amount,
              merchant,
              ageMinutes,
              paymentMethod,
              debited,
              timestamp,
              doNotRetryImmediately,
              nextCheckSeconds:
                status === 'pending' || status === 'processing_too_long'
                  ? Math.max(15, Math.min(90, waitMinutes * 3))
                  : 0,
              timeline,
              explanation: aiOut.data,
              source: aiOut.source,
            });
            return;
          }

          if (req.method === 'GET' && subPath === '/simulations') {
            const userId = url.searchParams.get('userId') || 'user-suraj';
            sendJson(res, 200, { simulations: listWhatIfSimulations(userId) });
            return;
          }

          if (req.method === 'POST' && subPath === '/simulate') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            const language = (['en', 'hinglish', 'kn'].includes(String(body.language))
              ? String(body.language)
              : 'en') as AppLanguage;
            const modeParam = String(body.mode || 'summarize');

            if (modeParam === 'parse') {
              const promptText = String(body.prompt || '').trim();
              if (!promptText) {
                sendJson(res, 400, { error: 'Missing prompt text' });
                return;
              }
              const parsedRes = await parseWhatIfPromptWithClaude({
                apiKey: cfg.anthropicKey,
                prompt: promptText,
                language,
              });
              const clamped = clampWhatIfInputs({
                weeklyAmount: parsedRes.data.weeklyAmount,
                months: parsedRes.data.months,
                goalName: parsedRes.data.goalName,
                goldPct: body.goldPct !== undefined ? Number(body.goldPct) : 70,
                expectedReturnPct:
                  body.expectedReturnPct !== undefined ? Number(body.expectedReturnPct) : 9.5,
              });
              const projection = computeWhatIfProjection(clamped);
              const sumRes = await summarizeWhatIfWithClaude({
                apiKey: cfg.anthropicKey,
                inputs: clamped,
                projection,
                language,
              });
              sendJson(res, 200, {
                parsed: parsedRes.data,
                inputs: clamped,
                projection,
                summary: sumRes.data.summary,
                tip: sumRes.data.tip,
                source: parsedRes.source === 'claude-live' || sumRes.source === 'claude-live' ? 'claude-live' : 'safe-fallback',
              });
              return;
            }

            const rawInputs = (body.inputs || body) as Record<string, unknown>;
            const inputs = clampWhatIfInputs({
              weeklyAmount: Number(rawInputs.weeklyAmount ?? 500),
              months: Number(rawInputs.months ?? 6),
              goldPct: Number(rawInputs.goldPct ?? 70),
              expectedReturnPct: Number(rawInputs.expectedReturnPct ?? 9.5),
              goalName: typeof rawInputs.goalName === 'string' ? rawInputs.goalName : undefined,
              goalTargetRs: rawInputs.goalTargetRs !== undefined ? Number(rawInputs.goalTargetRs) : 25000,
            });
            const projection = computeWhatIfProjection(inputs);
            const sumRes = await summarizeWhatIfWithClaude({
              apiKey: cfg.anthropicKey,
              inputs,
              projection,
              language,
            });

            let savedRecord: { id: string; createdAtLabel: string } | null = null;
            if (Boolean(body.save)) {
              savedRecord = saveWhatIfSimulation({
                userId,
                promptText: typeof body.prompt === 'string' ? body.prompt : '',
                goalName: inputs.goalName || 'Wealth Goal',
                weeklyAmount: inputs.weeklyAmount,
                months: inputs.months,
                goldPct: inputs.goldPct,
                equityPct: inputs.equityPct,
                expectedReturnPct: projection.blendedExpectedAnnualPct,
                totalSaved: projection.totalSaved,
                extraEarned: projection.extraEarned,
                weeksEarlier: projection.weeksEarlier,
                summary: sumRes.data.summary,
                tip: sumRes.data.tip,
                language,
              });
            }

            sendJson(res, 200, {
              inputs,
              projection,
              summary: sumRes.data.summary,
              tip: sumRes.data.tip,
              source: sumRes.source,
              savedId: savedRecord?.id ?? null,
              simulations: listWhatIfSimulations(userId),
            });
            return;
          }

          sendJson(res, 404, { error: 'Unknown /api/ai endpoint' });
        } catch (err) {
          sendJson(res, 500, {
            error: err instanceof Error ? err.message : 'AI endpoint error',
          });
        }
      });

      // Scalable SQLite WAL Database API Routes
      server.middlewares.use('/api/db', async (req, res) => {
        const url = new URL(req.url || '/', 'http://localhost');
        const subPath = url.pathname;
        const requesterId =
          url.searchParams.get('requesterId') ||
          String(req.headers['x-neev-user-id'] || '').trim();

        try {
          if (req.method === 'GET' && subPath === '/users') {
            if (!isOwnerUser(requesterId)) {
              sendJson(res, 403, { error: 'Owner access required to view users & database.' });
              return;
            }
            const search = url.searchParams.get('search') || '';
            const limit = Math.min(100, Math.max(1, Number(url.searchParams.get('limit') || 25)));
            const offset = Math.max(0, Number(url.searchParams.get('offset') || 0));
            sendJson(res, 200, listUsersPaginated(search, limit, offset));
            return;
          }

          if (req.method === 'POST' && subPath === '/users') {
            const body = await readJsonBody(req);
            const effectiveRequester =
              requesterId || (typeof body.requesterId === 'string' ? body.requesterId : '');
            if (!isOwnerUser(effectiveRequester)) {
              sendJson(res, 403, { error: 'Owner access required to manage database users.' });
              return;
            }
            const result = createUser({
              name: String(body.name || ''),
              phone: typeof body.phone === 'string' ? body.phone : undefined,
              upiHandle: typeof body.upiHandle === 'string' ? body.upiHandle : undefined,
              language: typeof body.language === 'string' ? body.language : 'en',
              initialDeposit: Number(body.initialDeposit || 2000),
            });
            sendJson(res, 201, result);
            return;
          }

          if (req.method === 'POST' && subPath === '/seed-bulk') {
            const body = await readJsonBody(req);
            const effectiveRequester =
              requesterId || (typeof body.requesterId === 'string' ? body.requesterId : '');
            if (!isOwnerUser(effectiveRequester)) {
              sendJson(res, 403, { error: 'Owner access required to bulk seed database.' });
              return;
            }
            const count = Number(body.count || 500);
            sendJson(res, 200, bulkSeedUsers(count));
            return;
          }

          if (req.method === 'GET' && subPath === '/state') {
            const userId = url.searchParams.get('userId') || 'user-suraj';
            const state = getUserState(userId) || getUserState('user-suraj');
            if (!state) {
              sendJson(res, 404, { error: 'User not found' });
              return;
            }
            sendJson(res, 200, state);
            return;
          }

          if (req.method === 'PUT' && subPath === '/state') {
            const body = await readJsonBody(req);
            sendJson(res, 200, saveUserState(body as Parameters<typeof saveUserState>[0]));
            return;
          }

          if (req.method === 'POST' && subPath === '/transaction') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            insertTransaction(
              userId,
              body.transaction as Parameters<typeof insertTransaction>[1]
            );
            sendJson(res, 201, { ok: true, stats: getDbStats() });
            return;
          }

          if (req.method === 'POST' && subPath === '/spend') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            insertDailySpend(userId, body.spend as Parameters<typeof insertDailySpend>[1]);
            sendJson(res, 201, { ok: true, stats: getDbStats() });
            return;
          }

          if (req.method === 'DELETE' && subPath === '/spend') {
            const userId = url.searchParams.get('userId') || 'user-suraj';
            const spendId = url.searchParams.get('id') || '';
            deleteDailySpend(userId, spendId);
            sendJson(res, 200, { ok: true, stats: getDbStats() });
            return;
          }

          if (req.method === 'POST' && subPath === '/trade') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            recordStockTrade(
              userId,
              body.order as Parameters<typeof recordStockTrade>[1],
              body.holdings as Parameters<typeof recordStockTrade>[2],
              Number(body.tradingCash)
            );
            sendJson(res, 201, { ok: true, stats: getDbStats() });
            return;
          }

          if (req.method === 'POST' && subPath === '/ai-log') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            insertAiLog(userId, body.log as Parameters<typeof insertAiLog>[1]);
            sendJson(res, 201, { ok: true, stats: getDbStats() });
            return;
          }

          if (req.method === 'POST' && subPath === '/reset') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            const state = resetUserState(userId);
            sendJson(res, 200, state);
            return;
          }

          if (req.method === 'GET' && subPath === '/banks') {
            const userId = url.searchParams.get('userId') || 'user-suraj';
            sendJson(res, 200, { bankAccounts: listBankAccounts(userId) });
            return;
          }

          if (req.method === 'POST' && subPath === '/banks') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            const bankAccounts = addBankAccount(userId, {
              bankName: String(body.bankName || ''),
              accountNumber: String(body.accountNumber || ''),
              ifsc: String(body.ifsc || ''),
              holderName: String(body.holderName || ''),
              makePrimary: Boolean(body.makePrimary),
            });
            sendJson(res, 201, { bankAccounts });
            return;
          }

          if (req.method === 'PUT' && subPath === '/banks/primary') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            const bankId = String(body.bankId || '');
            sendJson(res, 200, { bankAccounts: setPrimaryBankAccount(userId, bankId) });
            return;
          }

          if (req.method === 'DELETE' && subPath === '/banks') {
            const userId = url.searchParams.get('userId') || 'user-suraj';
            const bankId = url.searchParams.get('id') || '';
            sendJson(res, 200, { bankAccounts: removeBankAccount(userId, bankId) });
            return;
          }

          if (req.method === 'GET' && subPath === '/tickets') {
            const userId = url.searchParams.get('userId') || 'user-suraj';
            sendJson(res, 200, { tickets: listSupportTickets(userId) });
            return;
          }

          if (req.method === 'POST' && subPath === '/tickets') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            const result = createSupportTicket(userId, {
              category: String(body.category || 'Other Question'),
              subject: String(body.subject || ''),
              description: String(body.description || ''),
              priority: body.priority === 'Urgent' ? 'Urgent' : 'Normal',
              aiReply: String(body.aiReply || ''),
            });
            sendJson(res, 201, result);
            return;
          }

          if (req.method === 'PUT' && subPath === '/tickets/status') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            const ticketId = String(body.ticketId || '');
            const status = body.status === 'Resolved' ? 'Resolved' : 'Open';
            sendJson(res, 200, {
              tickets: updateSupportTicketStatus(userId, ticketId, status),
            });
            return;
          }

          if (req.method === 'GET' && subPath === '/lookup-mobile') {
            const phone = url.searchParams.get('phone') || '';
            const match = lookupUserByMobile(phone);
            sendJson(res, 200, match || { found: false });
            return;
          }

          if (req.method === 'GET' && subPath === '/search-mobile-accounts') {
            const q = url.searchParams.get('q') || '';
            const limit = Math.min(25, Math.max(1, Number(url.searchParams.get('limit') || 8)));
            sendJson(res, 200, { accounts: searchUsersByMobileOrName(q, limit) });
            return;
          }

          if (req.method === 'POST' && subPath === '/transfer-credit') {
            const body = await readJsonBody(req);
            sendJson(
              res,
              200,
              creditRecipientPayment({
                recipientUserId: String(body.recipientUserId || ''),
                senderUserId: typeof body.senderUserId === 'string' ? body.senderUserId : undefined,
                senderName: String(body.senderName || 'Paytm User'),
                senderUpi: String(body.senderUpi || 'paytm@paytm'),
                amount: Number(body.amount || 0),
              })
            );
            return;
          }

          if (req.method === 'POST' && subPath === '/auth/login-password') {
            const body = await readJsonBody(req);
            const result = loginWithPassword(
              String(body.phone || ''),
              String(body.password || '')
            );
            sendJson(res, result.ok ? 200 : 401, result);
            return;
          }

          if (req.method === 'POST' && subPath === '/auth/request-otp') {
            const body = await readJsonBody(req);
            const result = requestLoginOtp(String(body.phone || ''));
            sendJson(res, result.ok ? 200 : 400, result);
            return;
          }

          if (req.method === 'POST' && subPath === '/auth/verify-otp') {
            const body = await readJsonBody(req);
            const result = verifyLoginOtp(
              String(body.phone || ''),
              String(body.otp || ''),
              typeof body.name === 'string' ? body.name : undefined
            );
            sendJson(res, result.ok ? 200 : 401, result);
            return;
          }

          if (req.method === 'GET' && subPath === '/splits') {
            const userId = url.searchParams.get('userId') || 'user-suraj';
            sendJson(res, 200, listSplitState(userId));
            return;
          }

          if (req.method === 'POST' && subPath === '/splits/friend') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            sendJson(
              res,
              201,
              addSplitFriend(userId, {
                name: String(body.name || ''),
                phone: String(body.phone || ''),
                upiHandle: typeof body.upiHandle === 'string' ? body.upiHandle : undefined,
              })
            );
            return;
          }

          if (req.method === 'POST' && subPath === '/splits/group') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            sendJson(
              res,
              201,
              createSplitGroup(userId, {
                name: String(body.name || ''),
                friendIds: Array.isArray(body.friendIds) ? body.friendIds.map(String) : [],
                autoSplit: Boolean(body.autoSplit),
              })
            );
            return;
          }

          if (req.method === 'PUT' && subPath === '/splits/group-auto') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            sendJson(
              res,
              200,
              toggleGroupAutoSplit(userId, String(body.groupId || ''), Boolean(body.autoSplit))
            );
            return;
          }

          if (req.method === 'POST' && subPath === '/splits/dispatch') {
            const body = await readJsonBody(req);
            const result = dispatchSplitToFriends({
              userId: String(body.userId || 'user-suraj'),
              groupId: typeof body.groupId === 'string' ? body.groupId : null,
              friendIds: Array.isArray(body.friendIds) ? body.friendIds.map(String) : undefined,
              merchant: String(body.merchant || 'UPI Payment'),
              totalAmount: Number(body.totalAmount || 0),
            });
            sendJson(res, result.ok ? 201 : 400, result);
            return;
          }

          if (req.method === 'POST' && subPath === '/splits/settle') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            sendJson(res, 200, settleIncomingSplitRequest(userId, String(body.requestId || '')));
            return;
          }

          if (req.method === 'GET' && subPath === '/leaderboard') {
            const userId = url.searchParams.get('userId') || 'user-suraj';
            const period = url.searchParams.get('period') === 'week' ? 'week' : 'month';
            sendJson(res, 200, getLeaderboardState(userId, period));
            return;
          }

          if (req.method === 'POST' && subPath === '/leaderboard/invite') {
            const body = await readJsonBody(req);
            const userId = String(body.userId || 'user-suraj');
            const targetName = typeof body.targetName === 'string' ? body.targetName : undefined;
            sendJson(res, 201, createLeaderboardInvite(userId, targetName));
            return;
          }

          if (req.method === 'GET' && subPath === '/leaderboard/invite-preview') {
            const code = url.searchParams.get('code') || '';
            const preview = getInvitePreview(code);
            sendJson(res, 200, preview ? { found: true, ...preview } : { found: false });
            return;
          }

          if (req.method === 'POST' && subPath === '/leaderboard/accept') {
            const body = await readJsonBody(req);
            const resAccept = acceptLeaderboardInvite(
              String(body.code || ''),
              String(body.userId || 'user-suraj')
            );
            sendJson(res, resAccept.ok ? 200 : 400, resAccept);
            return;
          }

          if (req.method === 'POST' && subPath === '/leaderboard/add-friend') {
            const body = await readJsonBody(req);
            sendJson(
              res,
              200,
              addFriendToLeaderboard(
                String(body.userId || 'user-suraj'),
                String(body.friendUserId || '')
              )
            );
            return;
          }

          sendJson(res, 404, { error: 'Unknown /api/db endpoint' });
        } catch (err) {
          sendJson(res, 500, {
            error: err instanceof Error ? err.message : 'Database error',
          });
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const envGeminiKey = env.GEMINI_API_KEY || process.env.GEMINI_API_KEY || '';
  return {
    plugins: [react(), tailwindcss(), neevBackendPlugin(envGeminiKey, mode)],
    server: {
      watch: {
        ignored: ['**/data/**'],
      },
    },
  };
});
