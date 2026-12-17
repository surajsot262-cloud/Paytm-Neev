import { z } from 'zod';
import { computeWhatIfProjection, type AppLanguage, type WhatIfInputs, type WhatIfProjection } from '../src/utils/aiSimMath';

const DEFAULT_CLAUDE_MODEL = 'claude-3-5-haiku-latest';

// ---------------------------------------------------------------------------
// Strict Zod Schemas (AI must return strict JSON matching these shapes)
// ---------------------------------------------------------------------------

export const NudgeAiOutputSchema = z.object({
  headline: z.string().min(4).max(120),
  reason: z.string().min(8).max(240),
  suggestedShiftAmount: z.number().int().min(50).max(5000),
  targetBucket: z.enum(['emergency', 'gold', 'nifty']),
  tone: z.literal('gentle'),
});
export type NudgeAiOutput = z.infer<typeof NudgeAiOutputSchema>;

export const ExplainFailureAiOutputSchema = z.object({
  whyItHappened: z.string().min(8).max(260),
  recommendation: z.enum(['wait', 'retry', 'contact_bank']),
  waitMinutes: z.number().int().min(0).max(1440),
  steps: z.array(z.string().min(3).max(140)).min(1).max(3),
  proofToSave: z.array(z.string().min(2).max(90)).min(1).max(5),
  riskNote: z.string().min(4).max(180),
});
export type ExplainFailureAiOutput = z.infer<typeof ExplainFailureAiOutputSchema>;

export const WhatIfParseAiOutputSchema = z.object({
  weeklyAmount: z.number().min(0).max(2000),
  months: z.number().int().min(1).max(24),
  goalName: z.string().min(1).max(50).optional(),
});
export type WhatIfParseAiOutput = z.infer<typeof WhatIfParseAiOutputSchema>;

export const WhatIfSummaryAiOutputSchema = z.object({
  summary: z.string().min(10).max(280),
  tip: z.string().min(8).max(180),
});
export type WhatIfSummaryAiOutput = z.infer<typeof WhatIfSummaryAiOutputSchema>;

// ---------------------------------------------------------------------------
// Safe JSON Extraction & Anthropic Claude API Client
// ---------------------------------------------------------------------------

function extractJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error('Could not extract valid JSON object from AI output');
  }
}

async function callClaudeStructured<T>(opts: {
  apiKey: string;
  systemPrompt: string;
  userPayload: unknown;
  schema: z.ZodType<T>;
  model?: string;
}): Promise<{ ok: true; data: T } | { ok: false; reason: string }> {
  if (!opts.apiKey.trim()) {
    return { ok: false, reason: 'ANTHROPIC_API_KEY not configured on server' };
  }

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': opts.apiKey.trim(),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: opts.model || DEFAULT_CLAUDE_MODEL,
        max_tokens: 512,
        temperature: 0.2,
        system: opts.systemPrompt,
        messages: [
          {
            role: 'user',
            content: JSON.stringify(opts.userPayload),
          },
        ],
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      return { ok: false, reason: `Claude HTTP ${res.status}` };
    }

    const body = (await res.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    const text = (body.content || [])
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => c.text as string)
      .join('')
      .trim();

    if (!text) {
      return { ok: false, reason: 'Empty Claude response' };
    }

    const parsedJson = extractJsonObject(text);
    const validated = opts.schema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        ok: false,
        reason: `Zod validation failed: ${validated.error.issues[0]?.message || 'invalid schema'}`,
      };
    }
    return { ok: true, data: validated.data };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Claude request error',
    };
  }
}

// ---------------------------------------------------------------------------
// Feature 1: Smart "Pause Before Spend" / Micro-Goal Nudge
// ---------------------------------------------------------------------------

export interface NudgeComputedMetrics {
  shouldNudge: boolean;
  triggerType: 'checkout_large_payment' | 'weekly_overspend' | 'calm_check';
  topExcessCategory: string;
  excessAmount: number;
  weeklyTotal: number;
  fourWeekWeeklyAvg: number;
  pendingAmount: number;
  categoryTotals: Array<{
    category: string;
    currentWeek: number;
    fourWeekAvg: number;
    excess: number;
    isNonEssential: boolean;
  }>;
  precomputedShiftAmount: number;
  defaultBucket: 'emergency' | 'gold' | 'nifty';
  userGoals: {
    monthlySpendTarget: number;
    monthlySaveTarget: number;
  };
}

function buildNudgeFallback(metrics: NudgeComputedMetrics, lang: AppLanguage): NudgeAiOutput {
  const excess = Math.max(metrics.excessAmount, metrics.pendingAmount > 0 ? Math.round(metrics.pendingAmount * 0.15) : 0);
  const shift = metrics.precomputedShiftAmount;
  const cat = metrics.topExcessCategory;
  const bucket = metrics.defaultBucket;
  const bucketLabelEn =
    bucket === 'emergency' ? 'emergency bucket' : bucket === 'gold' ? 'Gold safety anchor' : 'Nifty growth bucket';

  if (lang === 'hinglish') {
    if (metrics.pendingAmount >= 400) {
      return {
        headline: `₹${metrics.pendingAmount.toLocaleString('en-IN')} pay karne se pehle chhota sa pause?`,
        reason: `Is week ${cat} par ₹${metrics.weeklyTotal.toLocaleString('en-IN')} kharch hua hai (avg se ₹${metrics.excessAmount} upar). Kya ₹${shift} apne ${bucketLabelEn} mein shift karna hai?`,
        suggestedShiftAmount: shift,
        targetBucket: bucket,
        tone: 'gentle',
      };
    }
    return {
      headline: `Is week extra ₹${excess.toLocaleString('en-IN')} bahar gaya hai`,
      reason: `${cat} spend 4-week average se upar hai. Bina kisi pressure ke, kya ₹${shift} ${bucketLabelEn} mein safe rakhna chahenge?`,
      suggestedShiftAmount: shift,
      targetBucket: bucket,
      tone: 'gentle',
    };
  }

  if (lang === 'kn') {
    return {
      headline: `₹${shift.toLocaleString('en-IN')} ಸುರಕ್ಷಿತ ಬಕೆಟ್‌ಗೆ ಸೇರಿಸೋಣವೇ?`,
      reason: `ಈ ವಾರ ${cat} ಖರ್ಚು 4-ವಾರದ ಸರಾಸರಿಗಿಂತ ₹${metrics.excessAmount} ಹೆಚ್ಚಾಗಿದೆ. ಒತ್ತಡವಿಲ್ಲದೆ ₹${shift} ಉಳಿಸಬಹುದು.`,
      suggestedShiftAmount: shift,
      targetBucket: bucket,
      tone: 'gentle',
    };
  }

  return {
    headline:
      metrics.pendingAmount >= 400
        ? `Quick pause before your ₹${metrics.pendingAmount.toLocaleString('en-IN')} payment`
        : `₹${excess.toLocaleString('en-IN')} more went into ${cat} this week`,
    reason:
      metrics.excessAmount > 0
        ? `Your ${cat} outflow (₹${metrics.weeklyTotal.toLocaleString('en-IN')}) is ₹${metrics.excessAmount.toLocaleString('en-IN')} above your 4-week average. Would you like to gently shift ₹${shift} into your ${bucketLabelEn}?`
        : `Your weekly non-essential outflow is near your target. Setting aside ₹${shift} into your ${bucketLabelEn} keeps your goal on track.`,
    suggestedShiftAmount: shift,
    targetBucket: bucket,
    tone: 'gentle',
  };
}

export async function generateNudgeWithClaude(opts: {
  apiKey: string;
  metrics: NudgeComputedMetrics;
  language: AppLanguage;
}): Promise<{ data: NudgeAiOutput; source: 'claude-live' | 'safe-fallback'; reason?: string }> {
  const { metrics, language } = opts;
  const langLabel =
    language === 'kn'
      ? 'Kannada (kn script)'
      : language === 'hinglish'
      ? 'Hinglish (natural Hindi-English in Latin script)'
      : 'warm, clear Indian English';

  const systemPrompt = `You are KoshWealth's calm behavioral money coach.
STRICT RULES:
1. Return ONLY valid JSON with exact keys: {"headline": string, "reason": string, "suggestedShiftAmount": number, "targetBucket": "emergency" | "gold" | "nifty", "tone": "gentle"}. No markdown, no extra text.
2. NEVER invent numbers. Use ONLY the exact numbers provided in the input JSON (suggestedShiftAmount MUST equal input.precomputedShiftAmount).
3. Language: write headline and reason in ${langLabel}.
4. Tone: warm, calm, encouraging, NEVER use fear, shame, or guilt wording.`;

  const res = await callClaudeStructured({
    apiKey: opts.apiKey,
    systemPrompt,
    userPayload: {
      language,
      categoryTotals: metrics.categoryTotals,
      fourWeekWeeklyAvg: metrics.fourWeekWeeklyAvg,
      weeklyTotal: metrics.weeklyTotal,
      topExcessCategory: metrics.topExcessCategory,
      excessAmount: metrics.excessAmount,
      pendingAmount: metrics.pendingAmount,
      precomputedShiftAmount: metrics.precomputedShiftAmount,
      defaultBucket: metrics.defaultBucket,
      userGoals: metrics.userGoals,
    },
    schema: NudgeAiOutputSchema,
  });

  if (res.ok) {
    // Enforce code-computed shift amount so AI cannot alter numbers
    return {
      data: {
        ...res.data,
        suggestedShiftAmount: metrics.precomputedShiftAmount,
        tone: 'gentle',
      },
      source: 'claude-live',
    };
  }

  return {
    data: buildNudgeFallback(metrics, language),
    source: 'safe-fallback',
    reason: res.reason,
  };
}

// ---------------------------------------------------------------------------
// Feature 2: Actionable "Stuck / Failed State" Explainer
// ---------------------------------------------------------------------------

export interface FailureRuleContext {
  txId: string;
  utr: string;
  status: 'pending' | 'failed' | 'processing_too_long' | 'success';
  reasonCode: 'bank_down' | 'timeout' | 'debit-but-no-credit' | 'daily_limit' | 'wrong_upi_pin' | string;
  amount: number;
  merchant: string;
  ageMinutes: number;
  paymentMethod: string;
  debited: boolean;
  timestamp: string;
  doNotRetryImmediately: boolean;
  enforcedRecommendation: 'wait' | 'retry' | 'contact_bank' | null;
  waitMinutes: number;
}

function buildExplainFailureFallback(
  ctx: FailureRuleContext,
  lang: AppLanguage
): ExplainFailureAiOutput {
  const rec: 'wait' | 'retry' | 'contact_bank' =
    ctx.enforcedRecommendation ??
    (ctx.reasonCode === 'daily_limit' || ctx.reasonCode === 'debit-but-no-credit'
      ? 'contact_bank'
      : ctx.status === 'pending' || ctx.status === 'processing_too_long'
      ? 'wait'
      : 'retry');

  const proof = [
    `UPI Txn ID: ${ctx.txId}`,
    `UTR Ref: ${ctx.utr}`,
    `Amount: ₹${Math.round(ctx.amount).toLocaleString('en-IN')}`,
    `Time: ${ctx.timestamp}`,
  ];

  if (lang === 'hinglish') {
    const whyMap: Record<string, string> = {
      'debit-but-no-credit': `Aapke account se ₹${ctx.amount} kata hai, lekin ${ctx.merchant} ke bank se confirmation abhi pending hai. NPCI T+1/auto-reversal rule ke tahat aisa paisa aksar 24–48 ghante mein wapas aa jata hai.`,
      bank_down: `${ctx.merchant} ya aapke bank ka UPI server temporarily slow ya down tha. Isliye payment complete nahi ho paya.`,
      timeout: `Bank server ne 30 seconds mein confirmation nahi bheja, isliye UPI gateway ne request pause kar di.`,
      daily_limit: `Aaj ka ₹1,00,000 (ya bank-set) UPI daily limit cross hone ke karan bank ne payment rok diya.`,
      wrong_upi_pin: `Galat UPI PIN enter hone ki wajah se bank ne security ke liye payment decline kar diya.`,
    };
    return {
      whyItHappened:
        whyMap[ctx.reasonCode] ||
        `₹${ctx.amount} ka payment ${ctx.merchant} ke liye abhi bank confirmation stage par ruka hai (${ctx.ageMinutes} min se).`,
      recommendation: rec,
      waitMinutes: ctx.waitMinutes,
      steps: ctx.debited
        ? [
            'Bilkul turant dubara payment (retry) NA karein — double debit ho sakta hai.',
            `Agla status check ${Math.max(1, ctx.waitMinutes)} minute baad karein ya UTR save rakhein.`,
            'Agar 24 ghante mein auto-refund na aaye toh Copy Details karke Support se share karein.',
          ]
        : [
            rec === 'wait'
              ? `${Math.max(1, ctx.waitMinutes)} minute wait karke bank status refresh karein.`
              : rec === 'contact_bank'
              ? 'Apna linked bank app check karein ya daily UPI limit verify karein.'
              : 'Network stable rakhkar sahi UPI PIN ya dusre linked bank account se try karein.',
            'Reference ke liye neeche diye UTR aur Transaction ID copy kar lein.',
          ],
      proofToSave: proof,
      riskNote: ctx.debited
        ? 'Money debited rule: Turant dubara pay karne par paisa do baar kat sakta hai.'
        : 'Koi double debit detect nahi hua; aap safely upar diye steps follow kar sakte hain.',
    };
  }

  if (lang === 'kn') {
    return {
      whyItHappened: ctx.debited
        ? `₹${ctx.amount} ಖಾತೆಯಿಂದ ಕಡಿತಗೊಂಡಿದೆ, ಆದರೆ ${ctx.merchant} ಬ್ಯಾಂಕ್ ದೃಢೀಕರಣ ಬಾಕಿಯಿದೆ. ಸಾಮಾನ್ಯವಾಗಿ ಇದು ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಹಿಂತಿರುಗುತ್ತದೆ.`
        : `${ctx.merchant} ಗೆ ₹${ctx.amount} ಪಾವತಿ (${ctx.reasonCode.replace(/_/g, ' ')}) ಕಾರಣದಿಂದ ಪೂರ್ಣಗೊಂಡಿಲ್ಲ.`,
      recommendation: rec,
      waitMinutes: ctx.waitMinutes,
      steps: ctx.debited
        ? [
            'ತಕ್ಷಣ ಮತ್ತೆ ಪಾವತಿ (Retry) ಮಾಡಬೇಡಿ — ಎರಡು ಬಾರಿ ಹಣ ಕಡಿತಗೊಳ್ಳಬಹುದು.',
            `${Math.max(1, ctx.waitMinutes)} ನಿಮಿಷದ ನಂತರ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.`,
            'UTR ಮತ್ತು ವಿವರಗಳನ್ನು ಕಾಪಿ ಮಾಡಿ ಸಪೋರ್ಟ್‌ಗೆ ಹಂಚಿಕೊಳ್ಳಿ.',
          ]
        : [
            'ದಯವಿಟ್ಟು ಕೆಳಗಿನ ಹಂತದಂತೆ ಸ್ಥಿತಿಯನ್ನು ಪರಿಶೀಲಿಸಿ.',
            'ಸಂದೇಹವಿದ್ದರೆ Copy Details ಒತ್ತಿ ಸಪೋರ್ಟ್ ಟಿಕೆಟ್ ತೆರೆಯಿರಿ.',
          ],
      proofToSave: proof,
      riskNote: ctx.debited
        ? 'ಹಣ ಕಡಿತಗೊಂಡಿರುವುದರಿಂದ ತಕ್ಷಣ Retry ಮಾಡಬೇಡಿ.'
        : 'ಹೆಚ್ಚುವರಿ ಹಣ ಕಡಿತವಾಗಿಲ್ಲ; ಸುರಕ್ಷಿತವಾಗಿ ಮುಂದುವರಿಯಬಹುದು.',
    };
  }

  const whyEnMap: Record<string, string> = {
    'debit-but-no-credit': `₹${ctx.amount} was debited from your bank, while ${ctx.merchant}'s bank has not confirmed receipt yet. Under NPCI rules, unsettled debits auto-reverse within 24–48 hours.`,
    bank_down: `Either your bank's CBS or ${ctx.merchant}'s UPI switch was temporarily unavailable. Your transaction could not be settled safely.`,
    timeout: `The bank switch took too long to respond within the UPI timeout window. The payment is awaiting reconciliation.`,
    daily_limit: `Your bank declined the ₹${ctx.amount} payment because your daily UPI transfer count or rupee limit was reached.`,
    wrong_upi_pin: `The bank declined the transaction for security because an incorrect UPI PIN was entered.`,
  };

  return {
    whyItHappened:
      whyEnMap[ctx.reasonCode] ||
      `Your ₹${ctx.amount} payment to ${ctx.merchant} has been in ${ctx.status.replace(/_/g, ' ')} state for ${ctx.ageMinutes} minutes.`,
    recommendation: rec,
    waitMinutes: ctx.waitMinutes,
    steps: ctx.debited
      ? [
          'Do not retry the payment immediately so you avoid a double debit.',
          `Wait ${Math.max(1, ctx.waitMinutes)} mins for automatic bank status reconciliation.`,
          'Save the UTR number below and tap Share with support if unresolved after 24 hrs.',
        ]
      : [
          rec === 'wait'
            ? `Wait ${Math.max(1, ctx.waitMinutes)} mins before checking bank confirmation.`
            : rec === 'contact_bank'
            ? 'Check your bank app daily limit or switch to another linked bank account.'
            : 'Verify your UPI PIN / bank availability and retry once ready.',
          'Copy the transaction ID & UTR reference for your records.',
        ],
    proofToSave: proof,
    riskNote: ctx.debited
      ? 'Account was debited — never pay the same merchant twice while reconciliation is pending.'
      : 'No debit risk detected — safe to follow the suggested action above.',
  };
}

export async function explainFailureWithClaude(opts: {
  apiKey: string;
  context: FailureRuleContext;
  language: AppLanguage;
}): Promise<{ data: ExplainFailureAiOutput; source: 'claude-live' | 'safe-fallback'; reason?: string }> {
  const { context, language } = opts;
  const langLabel =
    language === 'kn'
      ? 'Kannada (kn script)'
      : language === 'hinglish'
      ? 'Hinglish (natural Hindi-English in Latin script)'
      : 'clear, reassuring Indian English';

  const systemPrompt = `You are KoshWealth's UPI Settlement Explainer AI.
STRICT RULES:
1. Return ONLY valid JSON: {"whyItHappened": string (max 2 lines), "recommendation": "wait" | "retry" | "contact_bank", "waitMinutes": number, "steps": string[] (max 3 items), "proofToSave": string[], "riskNote": string}.
2. NEVER invent amounts, UTRs, or transaction IDs. Use ONLY the exact input fields.
3. If input.doNotRetryImmediately is true, recommendation MUST NOT be "retry" and the first step MUST advise not retrying immediately.
4. Write human text in ${langLabel}. Keep tone calm and factual.`;

  const res = await callClaudeStructured({
    apiKey: opts.apiKey,
    systemPrompt,
    userPayload: {
      language,
      ...context,
    },
    schema: ExplainFailureAiOutputSchema,
  });

  if (res.ok) {
    // Hard code rules override AI output for safety
    let recommendation = res.data.recommendation;
    if (context.enforcedRecommendation) {
      recommendation = context.enforcedRecommendation;
    } else if (context.doNotRetryImmediately && recommendation === 'retry') {
      recommendation = 'wait';
    }
    const steps = res.data.steps.slice(0, 3);
    if (context.debited && steps[0] && !/not retry|dubara|ಮತ್ತೆ|avoid/i.test(steps[0])) {
      steps[0] =
        language === 'hinglish'
          ? 'Turant retry NA karein — paisa account se kat chuka hai.'
          : language === 'kn'
          ? 'ತಕ್ಷಣ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಬೇಡಿ — ಹಣ ಕಡಿತವಾಗಿದೆ.'
          : 'Do not retry immediately because the amount was debited.';
    }
    return {
      data: {
        ...res.data,
        recommendation,
        waitMinutes: context.waitMinutes,
        steps,
        proofToSave: [
          `UPI Txn ID: ${context.txId}`,
          `UTR: ${context.utr}`,
          `Amount: ₹${Math.round(context.amount).toLocaleString('en-IN')}`,
          `Time: ${context.timestamp}`,
        ],
      },
      source: 'claude-live',
    };
  }

  return {
    data: buildExplainFailureFallback(context, language),
    source: 'safe-fallback',
    reason: res.reason,
  };
}

// ---------------------------------------------------------------------------
// Feature 3: "What-If" Goal & Cashflow Simulator (Step 1 Parse + Step 3 Summary)
// ---------------------------------------------------------------------------

function fallbackParseWhatIfPrompt(prompt: string): WhatIfParseAiOutput {
  const lower = prompt.toLowerCase();

  // Extract rupee amount (e.g., ₹500, 500, rs 800)
  let weeklyAmount = 500;
  const amtMatch =
    prompt.match(/(?:₹|rs\.?|inr)\s*(\d{2,5})/i) ||
    prompt.match(/\b(\d{2,5})\s*(?:rupees|rs|₹|kam|save|bacch|bacha|weekly|week|hafte)?/i);
  if (amtMatch) {
    const val = Number(amtMatch[1]);
    if (val >= 50 && val <= 20000) {
      if (/daily|roz|har din|per day/i.test(lower)) {
        weeklyAmount = Math.min(2000, Math.round(val * 7));
      } else if (/month|mahine|mahina|monthly/i.test(lower) && !/hafte|week/i.test(lower) && val > 1000) {
        weeklyAmount = Math.min(2000, Math.round(val / 4));
      } else {
        weeklyAmount = Math.min(2000, Math.max(0, Math.round(val)));
      }
    }
  }

  // Extract duration in months
  let months = 6;
  const yearMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:year|years|saal|yr)/i);
  const monthMatch = lower.match(/(\d+)\s*(?:month|months|mahine|mahina|mahi|ತಿಂಗಳು)/i);
  const weekMatch = lower.match(/(\d+)\s*(?:week|weeks|hafte)/i);
  if (yearMatch) {
    months = Math.max(1, Math.min(24, Math.round(Number(yearMatch[1]) * 12)));
  } else if (monthMatch) {
    months = Math.max(1, Math.min(24, Math.round(Number(monthMatch[1]))));
  } else if (weekMatch) {
    months = Math.max(1, Math.min(24, Math.round(Number(weekMatch[1]) / 4)));
  }

  // Optional goal detection
  let goalName: string | undefined;
  if (/emergency|suraksha|backup/i.test(lower)) goalName = 'Emergency Cushion';
  else if (/gold|sona/i.test(lower)) goalName = 'Gold Goal';
  else if (/phone|iphone|laptop|bike|scooter/i.test(lower)) goalName = 'Gadget / Upgrade Goal';
  else if (/trip|travel|goa|vacation/i.test(lower)) goalName = 'Travel Fund';
  else if (/wedding|shaadi|education|fees/i.test(lower)) goalName = 'Family Milestone';

  return {
    weeklyAmount,
    months,
    ...(goalName ? { goalName } : {}),
  };
}

export async function parseWhatIfPromptWithClaude(opts: {
  apiKey: string;
  prompt: string;
  language: AppLanguage;
}): Promise<{ data: WhatIfParseAiOutput; source: 'claude-live' | 'safe-fallback'; reason?: string }> {
  const systemPrompt = `You parse a user's Hindi/Hinglish/English/Kannada savings goal sentence into strict JSON.
RULES:
1. Return ONLY valid JSON: {"weeklyAmount": number (0 to 2000), "months": integer (1 to 24), "goalName": optional short string}.
2. Convert daily to weekly (*7, capped at 2000), years to months (*12, capped at 24).
3. Never invent unrealistic amounts; clamp to 0..2000 weeklyAmount and 1..24 months.`;

  const res = await callClaudeStructured({
    apiKey: opts.apiKey,
    systemPrompt,
    userPayload: { prompt: opts.prompt, language: opts.language },
    schema: WhatIfParseAiOutputSchema,
  });

  if (res.ok) {
    return {
      data: {
        weeklyAmount: Math.max(0, Math.min(2000, Math.round(res.data.weeklyAmount))),
        months: Math.max(1, Math.min(24, Math.round(res.data.months))),
        ...(res.data.goalName ? { goalName: res.data.goalName } : {}),
      },
      source: 'claude-live',
    };
  }

  return {
    data: fallbackParseWhatIfPrompt(opts.prompt),
    source: 'safe-fallback',
    reason: res.reason,
  };
}

function buildWhatIfSummaryFallback(
  inputs: WhatIfInputs,
  proj: WhatIfProjection,
  lang: AppLanguage
): WhatIfSummaryAiOutput {
  const goalLabel = inputs.goalName || 'your savings goal';
  if (lang === 'hinglish') {
    return {
      summary: `Har hafte ₹${inputs.weeklyAmount.toLocaleString('en-IN')} ${inputs.months} mahine tak alag rakhne se aap ₹${proj.totalSaved.toLocaleString('en-IN')} save karenge aur estimated ₹${proj.expectedTotal.toLocaleString('en-IN')} (+₹${proj.extraEarned.toLocaleString('en-IN')} growth) ban sakte hain. Isse ${goalLabel} ${proj.weeksEarlier} hafte pehle poora hone ka estimate hai.`,
      tip: `Practical tip: Apne UPI Round-Up aur Monday ke ek non-essential spend ko ${inputs.goldPct}:${inputs.equityPct} Vault mein auto-transfer par rakhein.`,
    };
  }

  if (lang === 'kn') {
    return {
      summary: `ಪ್ರತಿ ವಾರ ₹${inputs.weeklyAmount.toLocaleString('en-IN')} ಅನ್ನು ${inputs.months} ತಿಂಗಳು ಉಳಿಸುವುದರಿಂದ ₹${proj.totalSaved.toLocaleString('en-IN')} ಮೂಲಧನದೊಂದಿಗೆ ಅಂದಾಜು ₹${proj.expectedTotal.toLocaleString('en-IN')} (+₹${proj.extraEarned.toLocaleString('en-IN')} ಬೆಳವಣಿಗೆ) ಆಗಬಹುದು. ಗುರಿಯು ${proj.weeksEarlier} ವಾರ ಮುಂಚಿತವಾಗಿ ತಲುಪಬಹುದು.`,
      tip: `ಸಲಹೆ: ವಾರದ ಆರಂಭದಲ್ಲೇ ₹${inputs.weeklyAmount} ಸ್ವಯಂಚಾಲಿತವಾಗಿ ${inputs.goldPct}:${inputs.equityPct} ವಾಲ್ಟ್‌ಗೆ ಉಳಿಸಲು ಆಯ್ಕೆಮಾಡಿ.`,
    };
  }

  return {
    summary: `Setting aside ₹${inputs.weeklyAmount.toLocaleString('en-IN')}/week for ${inputs.months} months builds ₹${proj.totalSaved.toLocaleString('en-IN')} in disciplined savings and an estimated ₹${proj.expectedTotal.toLocaleString('en-IN')} (+₹${proj.extraEarned.toLocaleString('en-IN')} estimated growth). That puts ${goalLabel} roughly ${proj.weeksEarlier} weeks ahead of your current path.`,
    tip: `Practical tip: Pair one skipped impulse order each week with your ${inputs.goldPct}% Gold / ${inputs.equityPct}% Equity split so consistency stays effortless.`,
  };
}

export async function summarizeWhatIfWithClaude(opts: {
  apiKey: string;
  inputs: WhatIfInputs;
  projection?: WhatIfProjection;
  language: AppLanguage;
}): Promise<{ data: WhatIfSummaryAiOutput; source: 'claude-live' | 'safe-fallback'; reason?: string }> {
  const proj = opts.projection ?? computeWhatIfProjection(opts.inputs);
  const langLabel =
    opts.language === 'kn'
      ? 'Kannada (kn script)'
      : opts.language === 'hinglish'
      ? 'Hinglish (natural Hindi-English in Latin script)'
      : 'plain, warm Indian English';

  const systemPrompt = `You summarize a pre-calculated cashflow simulation in 2 plain-language sentences plus 1 practical tip.
STRICT RULES:
1. Return ONLY valid JSON: {"summary": string, "tip": string}.
2. NEVER invent or recalculate numbers. Quote ONLY the exact numbers provided in projection and inputs.
3. Make sure you state numbers clearly as estimates, not guaranteed returns.
4. Write in ${langLabel}.`;

  const res = await callClaudeStructured({
    apiKey: opts.apiKey,
    systemPrompt,
    userPayload: {
      language: opts.language,
      inputs: opts.inputs,
      projection: {
        totalSaved: proj.totalSaved,
        expectedTotal: proj.expectedTotal,
        conservativeTotal: proj.conservativeTotal,
        optimisticTotal: proj.optimisticTotal,
        extraEarned: proj.extraEarned,
        weeksEarlier: proj.weeksEarlier,
        blendedExpectedAnnualPct: proj.blendedExpectedAnnualPct,
      },
    },
    schema: WhatIfSummaryAiOutputSchema,
  });

  if (res.ok) {
    return { data: res.data, source: 'claude-live' };
  }

  return {
    data: buildWhatIfSummaryFallback(opts.inputs, proj, opts.language),
    source: 'safe-fallback',
    reason: res.reason,
  };
}
