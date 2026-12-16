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
  createLeaderboardInvite,
  createSplitGroup,
  createSupportTicket,
  createUser,
  creditRecipientPayment,
  deleteDailySpend,
  dispatchSplitToFriends,
  getDb,
  getDbStats,
  getInvitePreview,
  getLeaderboardState,
  getUserState,
  insertAiLog,
  insertDailySpend,
  insertTransaction,
  isOwnerUser,
  listBankAccounts,
  listSplitState,
  listSupportTickets,
  listUsersPaginated,
  loginWithPassword,
  lookupUserByMobile,
  recordStockTrade,
  removeBankAccount,
  requestLoginOtp,
  resetUserState,
  saveUserState,
  searchUsersByMobileOrName,
  setPrimaryBankAccount,
  settleIncomingSplitRequest,
  toggleGroupAutoSplit,
  updateSupportTicketStatus,
  verifyLoginOtp,
} from './server/db';

const NEEV_SYSTEM_PROMPT = `You are Neev AI, Paytm's Behavioral Wealth Co-Pilot for first-time Indian investors who trust FDs and gold but fear equity volatility. Inputs: portfolio split, today's market movement, behavioral telemetry (app opens, withdrawal clicks). Tasks: (1) compute behavioral_anxiety_score 0-100 and recommend a safe-to-growth split; (2) write a reassuring explanation under 60 words in the user's language showing how Gold/Liquid cushioned the dip; (3) never use jargon (CAGR, NAV, Sharpe, alpha, beta); compare gently with Savings (3%) and FD (6.5%); (4) output ONLY valid JSON: {"anxiety_score": number, "recommended_gold_pct": number, "recommended_equity_pct": number, "nudge_message": "string", "action_button_text": "string"}`;

const NEEV_HELP_SYSTEM_PROMPT = `You are Paytm Neev's comprehensive, Gemini-powered AI Assistant. You can answer ANY question in full, structured detail—both about this website/app AND any open-world topic (personal finance, taxes, SIP/mutual funds, technology, coding, science, history, business, travel, career, writing, or everyday life).

App & Website Capabilities you know accurately:
1. Login & Roles: One-Time Login (Mobile + Password or 4-digit OTP). "Users & Database" and account switching are visible only to the Website Owner, hidden from Customers.
2. Payments, QR & Banking: Scan & Pay real camera/upload QR scanner -> opens post-scan payment page; Search Mobile No with Real SQLite Bank Account & real recipient credit; Pay to Bank Account (Account No + IFSC); Tap-to-edit ₹0 amount; Change + Range Round-Up (₹50/₹100/₹200/₹500 or slider, e.g., ₹20 on Range ₹100 invests ₹80 rest amount); My QR & Bank modal; Receipt ("Paid Successfully") with words + Split button; Payment History.
3. Split & Friend App Delivery: Add Friends, create Split Groups with Auto-Split ON/OFF so every payment automatically splits equally and delivers straight to friends' Paytm Neev app inbox with 1-tap settlement.
4. Savings Leaderboard & Invite Links: Compare This Week / This Month savings rankings and invite friends via shareable "?invite=" links or codes.
5. Wealth, Spends, Trader & Support: Calm Vault (80% Gold/Liquid : 20% Nifty 50), -4% Dip Volatility Shield (90:10 cushion), Panic-Shield Co-Pilot (English/Hinglish/Kannada + Profit-Only exit), Graduate Level 2 (65:35 + FD comparison), Daily Spends & Monthly Targets chart, Trader NSE Terminal, Support Tickets, and Voice + Text AI responses.

How to answer:
- Give thorough, detailed, well-structured answers with clear explanations, numbered steps or bullet points where helpful, and real examples (in ₹ for money topics).
- Respond in the user's chosen language (English, Hinglish, or Kannada).
- Do not artificially shorten your answer when the user asks for anything in detail.`;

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

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash'];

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
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      }>;
    }
    if (upstream.status !== 404) {
      throw new Error(`Gemini upstream HTTP ${upstream.status}`);
    }
  }
  throw new Error(`Gemini upstream HTTP ${lastStatus || 404}`);
}

function neevBackendPlugin(envGeminiKey: string): Plugin {
  return {
    name: 'neev-backend-routes',
    configureServer(server) {
      // Ensure SQLite WAL database initializes on server startup
      getDb();

      server.middlewares.use('/api/env-status', (_req, res) => {
        sendJson(res, 200, {
          hasGeminiEnvKey: Boolean((envGeminiKey || process.env.GEMINI_API_KEY || '').trim()),
          envFile: '.env',
        });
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

        const apiKey =
          (typeof body.apiKey === 'string' && body.apiKey.trim()) ||
          envGeminiKey ||
          process.env.GEMINI_API_KEY ||
          '';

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
          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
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

        const apiKey =
          (typeof body.apiKey === 'string' && body.apiKey.trim()) ||
          envGeminiKey ||
          process.env.GEMINI_API_KEY ||
          '';

        if (!apiKey) {
          sendJson(res, 200, { fallback: true });
          return;
        }

        try {
          const historyItems = Array.isArray(body.history)
            ? (body.history as Array<{ role?: string; text?: string }>)
                .filter((m) => typeof m?.text === 'string' && m.text.trim())
                .slice(-8)
                .map((m) => ({
                  role: m.role === 'assistant' ? 'model' : 'user',
                  parts: [{ text: String(m.text).slice(0, 1200) }],
                }))
            : [];

          const prompt = `Context: ${JSON.stringify(body.context || {})}\nPreferred Language: ${String(
            body.language || 'en'
          )}\nInstruction: Answer thoroughly in complete, structured detail.\nUser question: "${String(
            body.question || ''
          )}"`;

          const data = await callGeminiGenerateContent(apiKey, {
            systemInstruction: { parts: [{ text: NEEV_HELP_SYSTEM_PROMPT }] },
            contents: [...historyItems, { role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.55,
              maxOutputTokens: 1536,
            },
          });
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (!text) throw new Error('Empty Gemini response');
          sendJson(res, 200, { fallback: false, text });
        } catch {
          sendJson(res, 200, { fallback: true });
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
    plugins: [react(), tailwindcss(), neevBackendPlugin(envGeminiKey)],
    server: {
      watch: {
        ignored: ['**/data/**'],
      },
    },
  };
});
