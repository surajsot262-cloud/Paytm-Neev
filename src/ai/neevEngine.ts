import {
  ChatActionChip,
  GetNeevAIRequest,
  Language,
  MarketRegime,
  NeevAIDecision,
  PortfolioLevel,
  TelemetryState,
} from '../types';

export const NEEV_AI_SYSTEM_PROMPT = `You are Neev AI, KoshWealth's Behavioral Wealth Co-Pilot built for first-time Indian investors who trust FDs and gold but fear equity volatility. Inputs: portfolio split, today's market movement, behavioral telemetry (app opens, withdrawal clicks). Tasks: (1) compute behavioral_anxiety_score 0-100 and recommend a safe-to-growth split; (2) write a reassuring explanation under 60 words in the user's language showing how Gold/Liquid cushioned the dip; (3) never use jargon (CAGR, NAV, Sharpe, alpha, beta); compare gently with Savings (3%) and FD (6.5%); (4) output ONLY valid JSON: {"anxiety_score": number, "recommended_gold_pct": number, "recommended_equity_pct": number, "nudge_message": "string", "action_button_text": "string"}`;

export interface DecisionInput {
  goldPct: number;
  equityPct: number;
  marketRegime: MarketRegime;
  niftyChangePct: number;
  goldChangePct: number;
  netPortfolioTodayRs: number;
  profitAvailableRs: number;
  principalRs: number;
  telemetry: TelemetryState;
  language: Language;
  level: PortfolioLevel;
  geminiApiKey?: string;
}

export function buildRawRequest(input: DecisionInput): GetNeevAIRequest {
  return {
    portfolio: {
      total_rs: Math.round(input.principalRs + input.profitAvailableRs),
      principal_rs: Math.round(input.principalRs),
      profit_rs: Math.round(input.profitAvailableRs),
      gold_pct: input.goldPct,
      equity_pct: input.equityPct,
      level: input.level,
    },
    marketMove: {
      regime: input.marketRegime,
      nifty_pct: input.niftyChangePct,
      gold_pct: input.goldChangePct,
      net_today_rs: Math.round(input.netPortfolioTodayRs),
    },
    telemetry: {
      app_opens_today: input.telemetry.appOpensToday,
      withdraw_clicks: input.telemetry.withdrawClicks,
      calm_deposits: input.telemetry.calmDepositsCount,
    },
    language: input.language,
  };
}

export function computeAnxietyScore(
  marketRegime: MarketRegime,
  telemetry: TelemetryState
): number {
  const base = marketRegime === 'crash' ? 42 : 14;
  const openPoints = Math.min(30, Math.max(0, telemetry.appOpensToday - 1) * 9);
  const withdrawPoints = Math.min(28, telemetry.withdrawClicks * 20);
  const calmCredit = Math.min(12, telemetry.calmDepositsCount * 3);
  return Math.max(6, Math.min(96, base + openPoints + withdrawPoints - calmCredit));
}

export function computeRecommendedSplit(
  marketRegime: MarketRegime,
  level: PortfolioLevel,
  anxietyScore: number
): { goldPct: number; equityPct: number } {
  if (marketRegime === 'crash') {
    return { goldPct: 90, equityPct: 10 };
  }
  if (anxietyScore >= 70) {
    return { goldPct: 85, equityPct: 15 };
  }
  if (level === 2) {
    return { goldPct: 65, equityPct: 35 };
  }
  return { goldPct: 80, equityPct: 20 };
}

export function computeLocalNeevDecision(input: DecisionInput): NeevAIDecision {
  const start = performance.now();
  const rawRequest = buildRawRequest(input);
  const anxietyScore = computeAnxietyScore(input.marketRegime, input.telemetry);
  const { goldPct, equityPct } = computeRecommendedSplit(
    input.marketRegime,
    input.level,
    anxietyScore
  );

  const profitStr = `₹${Math.round(input.profitAvailableRs).toLocaleString('en-IN')}`;
  const principalStr = `₹${Math.round(input.principalRs).toLocaleString('en-IN')}`;
  const netStr = `${input.netPortfolioTodayRs >= 0 ? '+' : ''}₹${Math.round(
    input.netPortfolioTodayRs
  ).toLocaleString('en-IN')}`;

  let nudge = '';
  let actionText = '';

  if (input.marketRegime === 'crash') {
    if (input.language === 'hinglish') {
      nudge = `Aaj Nifty ${input.niftyChangePct}% gira, par aapka ${input.goldPct}% Gold & Liquid shield +${input.goldChangePct}% badh gaya! Isliye aapka kul portfolio aaj bhi ${netStr} green mein hai. Humne naye round-ups ko ${goldPct}:${equityPct} safe mode pe shift kar diya hai.`;
      actionText =
        input.profitAvailableRs > 0
          ? `Sirf ${profitStr} profit nikalein, ${principalStr} badhne dein`
          : `90% Suraksha Shield ON rakhein`;
    } else if (input.language === 'kn') {
      nudge = `ಇಂದು Nifty ${input.niftyChangePct}% ಕುಸಿದರೂ, ನಿಮ್ಮ ${input.goldPct}% ಚಿನ್ನ ಮತ್ತು ಲಿಕ್ವಿಡ್ ರಕ್ಷಣೆ +${input.goldChangePct}% ಏರಿದೆ! ಹೀಗಾಗಿ ನಿಮ್ಮ ಒಟ್ಟು ಹಣ ಇಂದೂ ${netStr} ಲಾಭದಲ್ಲಿದೆ. ಮುಂದಿನ ಸೇವಿಂಗ್ಸ್ ಅನ್ನು ${goldPct}:${equityPct} ಸುರಕ್ಷಿತ ಮೋಡ್‌ಗೆ ಬದಲಿಸಿದ್ದೇವೆ.`;
      actionText =
        input.profitAvailableRs > 0
          ? `${profitStr} ಲಾಭ ಮಾತ್ರ ತೆಗೆಯಿರಿ, ${principalStr} ಬೆಳೆಯಲಿ`
          : `90% ಸುರಕ್ಷಾ ಶೀಲ್ಡ್ ಮುಂದುವರಿಸಿ`;
    } else {
      nudge = `Nifty dipped ${input.niftyChangePct}% today, but your ${input.goldPct}% Gold & Liquid shield rose +${input.goldChangePct}% — keeping you ${netStr} green overall! Unlike a 3% savings account or 6.5% FD, your safety anchor cushioned the drop. Future spare change is now at ${goldPct}:${equityPct} safe mode.`;
      actionText =
        input.profitAvailableRs > 0
          ? `Withdraw only ${profitStr} profit, keep ${principalStr} growing`
          : `Keep 90% Gold Shield Active`;
    }
  } else {
    if (input.language === 'hinglish') {
      nudge = `Sab shaant aur surakshit hai! Aapka ${input.goldPct}% Gold & Liquid base 6.5% FD jaisa bharosa deta hai, aur ${input.equityPct}% Nifty 50 chupchaap extra growth laata hai. Aap aaj ${netStr} aage hain.`;
      actionText = `UPI Round-Up chalu rakhein (${goldPct}:${equityPct})`;
    } else if (input.language === 'kn') {
      nudge = `ಎಲ್ಲವೂ ಶಾಂತ ಮತ್ತು ಸುರಕ್ಷಿತವಾಗಿದೆ! ನಿಮ್ಮ ${input.goldPct}% ಚಿನ್ನ ಮತ್ತು ಲಿಕ್ವಿಡ್ ಹಣ FD ಯಂತೆ ಭದ್ರತೆ ನೀಡುತ್ತದೆ, ಮತ್ತು ${input.equityPct}% Nifty 50 ಹೆಚ್ಚುವರಿ ಬೆಳವಣಿಗೆ ತರುತ್ತದೆ. ಇಂದು ನೀವು ${netStr} ಮುಂದಿದ್ದೀರಿ.`;
      actionText = `UPI ರೌಂಡ್-ಅಪ್ ಮುಂದುವರಿಸಿ (${goldPct}:${equityPct})`;
    } else {
      nudge = `Everything is calm and steady. Your ${input.goldPct}% Suraksha Vault anchors your money like gold and an FD (6.5%), while ${input.equityPct}% Vikas Engine quietly beats a 3% savings account. You're ${netStr} ahead today.`;
      actionText = `Keep Auto-Sweep Active (${goldPct}:${equityPct})`;
    }
  }

  return {
    anxiety_score: anxietyScore,
    recommended_gold_pct: goldPct,
    recommended_equity_pct: equityPct,
    nudge_message: nudge,
    action_button_text: actionText,
    source: 'local-engine',
    latencyMs: Math.max(12, Math.round(performance.now() - start) + 18),
    rawRequest,
  };
}

/**
 * Primary AI Engine entry point: calls backend /api/neev-ai (Gemini LLM)
 * and gracefully falls back to the deterministic behavioral engine if no key
 * is configured or the upstream request fails.
 */
export async function getNeevAI(input: DecisionInput): Promise<NeevAIDecision> {
  const start = performance.now();
  const rawRequest = buildRawRequest(input);

  try {
    const res = await fetch('/api/neev-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...rawRequest,
        apiKey: input.geminiApiKey?.trim() || undefined,
      }),
    });

    if (res.ok) {
      const payload = await res.json();
      if (!payload.fallback && payload.decision) {
        const parsed = payload.decision;
        return {
          anxiety_score:
            Number(parsed.anxiety_score) ||
            computeAnxietyScore(input.marketRegime, input.telemetry),
          recommended_gold_pct:
            Number(parsed.recommended_gold_pct) ||
            (input.marketRegime === 'crash' ? 90 : input.goldPct),
          recommended_equity_pct:
            Number(parsed.recommended_equity_pct) ||
            (input.marketRegime === 'crash' ? 10 : input.equityPct),
          nudge_message: String(parsed.nudge_message || ''),
          action_button_text: String(
            parsed.action_button_text || 'Keep Safe Plan Active'
          ),
          source: 'gemini-live',
          latencyMs: Math.round(performance.now() - start),
          rawRequest,
        };
      }
    }
  } catch {
    // Fall back cleanly to local deterministic behavioral engine
  }

  return computeLocalNeevDecision(input);
}

function getDefaultChips(language: Language, profit: number): ChatActionChip[] {
  const profitRs = Math.round(profit);
  if (language === 'hinglish') {
    return [
      { id: 'keep-growing', label: 'Keep Growing' },
      ...(profitRs > 0
        ? [{ id: 'withdraw-profit' as const, label: `Withdraw ₹${profitRs} Profit` }]
        : []),
    ];
  }
  if (language === 'kn') {
    return [
      { id: 'keep-growing', label: 'ಮುಂದುವರಿಸಿ (Keep Growing)' },
      ...(profitRs > 0
        ? [{ id: 'withdraw-profit' as const, label: `₹${profitRs} ಲಾಭ ಮಾತ್ರ ಪಡೆಯಿರಿ` }]
        : []),
    ];
  }
  return [
    { id: 'keep-growing', label: 'Keep Growing' },
    ...(profitRs > 0
      ? [{ id: 'withdraw-profit' as const, label: `Withdraw ₹${profitRs} Profit Only` }]
      : []),
  ];
}

export async function generateCoPilotChatReply(params: {
  question: string;
  language: Language;
  goldPct: number;
  equityPct: number;
  totalValue: number;
  profit: number;
  marketRegime: MarketRegime;
  geminiApiKey?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<{
  text: string;
  source: 'local-engine' | 'gemini-live';
  chips: ChatActionChip[];
}> {
  const {
    question,
    language,
    goldPct,
    equityPct,
    totalValue,
    profit,
    marketRegime,
    geminiApiKey,
    history,
  } = params;
  const q = question.toLowerCase();
  const chips = getDefaultChips(language, profit);

  // Try backend /api/help-chat (works with server GEMINI_API_KEY or optional client key)
  try {
    const res = await fetch('/api/help-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        language,
        apiKey: geminiApiKey?.trim() || undefined,
        history,
        context: {
          totalValue: Math.round(totalValue),
          profit: Math.round(profit),
          goldPct,
          equityPct,
          marketRegime,
        },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (!data.fallback && data.text) {
        return { text: String(data.text), source: 'gemini-live', chips };
      }
    }
  } catch {
    // Fallback cleanly to contextual behavioral & website engine
  }

  // Check if user is asking about website/payment actions inside Sahayak too
  const websiteReply = matchWebsiteOrPaymentQuestion(q, {
    goldPct,
    equityPct,
    totalValue,
    profit,
    language,
  });
  if (websiteReply) {
    return { text: websiteReply, source: 'local-engine', chips };
  }

  const isFdOrZero =
    q.includes('fd') ||
    q.includes('bank') ||
    q.includes('safe') ||
    q.includes('zero') ||
    q.includes('ಸುರಕ್ಷಿತ') ||
    q.includes('ಶೂನ್ಯ');
  const isWithdrawPenalty =
    q.includes('withdraw') ||
    q.includes('penalty') ||
    q.includes('lock') ||
    q.includes('ದಂಡ');
  const isSplitAdjust =
    q.includes('adjust') ||
    q.includes('split') ||
    q.includes('ratio') ||
    q.includes('ಪಾಲ') ||
    q.includes('kaise');
  const isMarketDrop =
    q.includes('drop') ||
    q.includes('crash') ||
    q.includes('dip') ||
    q.includes('gira') ||
    q.includes('ಕುಸಿದ');

  if (isWithdrawPenalty) {
    if (language === 'hinglish') {
      return {
        text: `Haan, bilkul! Bank FD mein todne par penalty lagti hai, par KoshWealth mein koi lock-in ya penalty nahi hai. Aap jab chahein apna ₹${Math.round(
          profit
        )} profit turant UPI se nikaal sakte hain aur baaki paisa badhne de sakte hain.`,
        source: 'local-engine',
        chips,
      };
    }
    if (language === 'kn') {
      return {
        text: `ಖಂಡಿತ! ಬ್ಯಾಂಕ್ FD ಯಲ್ಲಿ ಮಧ್ಯೆ ತೆಗೆದರೆ ದಂಡ ಇರುತ್ತದೆ, ಆದರೆ KoshWealth ನಲ್ಲಿ ಯಾವುದೇ ಲಾಕ್-ಇನ್ ಅಥವಾ ದಂಡವಿಲ್ಲ. ನೀವು ಬೇಕಾದಾಗ ₹${Math.round(
          profit
        )} ಲಾಭವನ್ನು ತಕ್ಷಣ UPI ಮೂಲಕ ಪಡೆಯಬಹುದು.`,
        source: 'local-engine',
        chips,
      };
    }
    return {
      text: `Yes! Unlike a Bank FD that charges a penalty for early exit, KoshWealth has zero lock-in and zero exit penalty. You can withdraw just your ₹${Math.round(
        profit
      )} profit anytime to your bank via UPI, while your principal keeps growing.`,
      source: 'local-engine',
      chips,
    };
  }

  if (isSplitAdjust) {
    if (language === 'hinglish') {
      return {
        text: `Neev AI roz market aur aapke comfort ko dekhta hai. Shaant dinon mein split 80:20 (ya Level 2 pe 65:35) rehta hai. Market girte hi AI apne-aap naye round-ups ko 90% Gold/Liquid : 10% Equity pe shift kar deta hai.`,
        source: 'local-engine',
        chips,
      };
    }
    if (language === 'kn') {
      return {
        text: `Neev AI ಪ್ರತಿದಿನ ಮಾರುಕಟ್ಟೆಯ ಸ್ಥಿತಿಯನ್ನು ಗಮನಿಸುತ್ತದೆ. ಶಾಂತ ದಿನಗಳಲ್ಲಿ 80:20 (ಅಥವಾ Level 2 ರಲ್ಲಿ 65:35) ಇರುತ್ತದೆ. ಮಾರುಕಟ್ಟೆ ಕುಸಿದಾಗ ತಕ್ಷಣ ಹೊಸ ಉಳಿತಾಯವನ್ನು 90% ಚಿನ್ನ : 10% ಇಕ್ವಿಟಿಗೆ ಸುರಕ್ಷಿತವಾಗಿ ಬದಲಾಯಿಸುತ್ತದೆ.`,
        source: 'local-engine',
        chips,
      };
    }
    return {
      text: `Neev AI watches market volatility for you. On calm days it keeps your split at 80:20 (or 65:35 at Level 2). The moment markets dip sharply, it automatically shifts new spare change to 90% Gold & Liquid : 10% Equity until things calm down.`,
      source: 'local-engine',
      chips,
    };
  }

  if (isMarketDrop) {
    if (language === 'hinglish') {
      return {
        text: `Global news ki wajah se Nifty mein chhota utaar-chadhav aata rehta hai. Par tension mat lijiye — aapka ${goldPct}% Digital Gold aur Liquid cushion upar gaya hai, isliye aapka kul paisa abhi bhi green mein safe hai!`,
        source: 'local-engine',
        chips,
      };
    }
    if (language === 'kn') {
      return {
        text: `ಜಾಗತಿಕ ಸುದ್ದಿಗಳಿಂದ Nifty ಯಲ್ಲಿ ಸಣ್ಣ ಏರಿಳಿತ ಸಹಜ. ಆದರೆ ಚಿಂತಿಸಬೇಡಿ — ನಿಮ್ಮ ${goldPct}% ಡಿಜಿಟಲ್ ಚಿನ್ನ ಮತ್ತು ಲಿಕ್ವಿಡ್ ರಕ್ಷಣೆ ಏರಿಕೆಯಾಗಿರುವುದರಿಂದ ನಿಮ್ಮ ಒಟ್ಟು ಹಣ ಇಂದೂ ಹಸಿರು ಲಾಭದಲ್ಲೇ ಸುರಕ್ಷಿತವಾಗಿದೆ!`,
        source: 'local-engine',
        chips,
      };
    }
    return {
      text: `Short-term dips happen in Nifty 50 due to global market news, and they usually recover. Because ${goldPct}% of your ₹${Math.round(
        totalValue
      ).toLocaleString(
        'en-IN'
      )} sits in Digital Gold & Liquid Funds (which gain during dips), your total balance stayed protected in green!`,
      source: 'local-engine',
      chips,
    };
  }

  if (isFdOrZero) {
    if (language === 'hinglish') {
      return {
        text: `Bilkul! Aapka ${goldPct}% paisa Digital Gold aur Liquid Fund mein hai — bilkul FD aur sone jaisa bharosa, aur woh kabhi zero nahi hota. Baaki ${equityPct}% India ki top 50 companies mein lagta hai taaki aapko 6.5% FD aur 3% savings se zyada growth mile.`,
        source: 'local-engine',
        chips,
      };
    }
    if (language === 'kn') {
      return {
        text: `ಖಂಡಿತ! ನಿಮ್ಮ ${goldPct}% ಹಣ ಡಿಜಿಟಲ್ ಚಿನ್ನ ಮತ್ತು ಲಿಕ್ವಿಡ್ ಫಂಡ್‌ನಲ್ಲಿ FD ಯಂತೆ ಭದ್ರವಾಗಿದೆ — ಅದು ಎಂದಿಗೂ ಶೂನ್ಯವಾಗುವುದಿಲ್ಲ. ಉಳಿದ ${equityPct}% ಟಾಪ್ 50 ಕಂಪನಿಗಳಲ್ಲಿ ಹೂಡಿಕೆಯಾಗಿ 6.5% FD ಹಾಗೂ 3% ಸೇವಿಂಗ್ಸ್‌ಗಿಂತ ಉತ್ತಮ ಬೆಳವಣಿಗೆ ನೀಡುತ್ತದೆ.`,
        source: 'local-engine',
        chips,
      };
    }
    return {
      text: `Yes — ${goldPct}% of your ₹${Math.round(totalValue).toLocaleString(
        'en-IN'
      )} stays in Digital Gold and Liquid Funds, giving you FD-like stability with zero lock-in. The other ${equityPct}% is spread across India’s top 50 companies (never one risky stock) so you comfortably beat a 3% savings account and 6.5% FD.`,
      source: 'local-engine',
      chips,
    };
  }

  const isWealthPortfolioQuestion =
    q.includes('vault') ||
    q.includes('portfolio') ||
    q.includes('gold') ||
    q.includes('nifty') ||
    q.includes('profit') ||
    q.includes('balance') ||
    q.includes('wealth') ||
    q.includes('saving') ||
    q.includes('paisa') ||
    q.includes('ಹಣ') ||
    question.trim().length < 3;

  if (!isWealthPortfolioQuestion) {
    return {
      text: `I could not reach Gemini Live for "${question.trim().slice(0, 80)}" right now (offline or network unavailable). Check your internet connection or GEMINI_API_KEY in Help & Support and try again — when connected, I answer any topic in the world (science, history, coding, space, sports, recipes, math, and finance).`,
      source: 'local-engine',
      chips,
    };
  }

  if (language === 'hinglish') {
    return {
      text: `Aapka ₹${Math.round(totalValue).toLocaleString(
        'en-IN'
      )} (${goldPct}% Suraksha Vault + ${equityPct}% Vikas Engine) bina stress ke badh raha hai. Abhi aapko ₹${Math.round(
        profit
      )} profit mil chuka hai — 3% savings account se kaafi aage!`,
      source: 'local-engine',
      chips,
    };
  }
  if (language === 'kn') {
    return {
      text: `ನಿಮ್ಮ ₹${Math.round(totalValue).toLocaleString(
        'en-IN'
      )} (${goldPct}% ಸುರಕ್ಷಾ ವಾಲ್ಟ್ + ${equityPct}% ವಿಕಾಸ್ ಎಂಜಿನ್) ಚಿಂತೆಯಿಲ್ಲದೆ ಬೆಳೆಯುತ್ತಿದೆ. ಈಗಾಗಲೇ ₹${Math.round(
        profit
      )} ಲಾಭ ಬಂದಿದೆ — 3% ಸೇವಿಂಗ್ಸ್ ಖಾತೆಗಿಂತ ಬಹಳ ಮುಂದಿದೆ!`,
      source: 'local-engine',
      chips,
    };
  }
  return {
    text: `Your ₹${Math.round(totalValue).toLocaleString(
      'en-IN'
    )} sits safely in ${goldPct}% Gold/Liquid and ${equityPct}% Nifty 50. You’re ₹${Math.round(
      profit
    )} in profit right now, comfortably ahead of a 3% savings account or 6.5% FD.`,
    source: 'local-engine',
    chips,
  };
}

function matchWebsiteOrPaymentQuestion(
  q: string,
  ctx: {
    goldPct: number;
    equityPct: number;
    totalValue: number;
    profit: number;
    language: Language;
  }
): string | null {
  if (q.includes('round-off') || q.includes('round off') || q.includes('off') || q.includes('pause') || q.includes('low balance')) {
    return (
      'You can turn Saving Round-Off ON or OFF anytime inside UPI Checkout (and inside the QR Scan-to-Pay screen):\n' +
      '• Tap "Round-Off: ON/OFF" next to Change & Range, or use the "ON | OFF" buttons on the Saving card.\n' +
      '• When OFF (e.g., low balance or changed mind), you pay ONLY your exact merchant bill (₹0 extra deducted).\n' +
      '• When ON, spare change up to your chosen Range (₹50/₹100/₹200/₹500) auto-invests into your Calm Vault.'
    );
  }
  if (q.includes('login') || q.includes('otp') || q.includes('password') || q.includes('sign in')) {
    return (
      'KoshWealth uses One-Time Login:\n' +
      '1. Enter your 10-digit mobile number (auto-detects existing accounts).\n' +
      '2. Choose Password (demo: neev1234) OR 4-digit OTP (OTP creates an account automatically for brand-new mobile numbers).\n' +
      '3. Once verified, your session stays signed in automatically across refreshes until you tap Sign Out.'
    );
  }
  if (q.includes('split') || q.includes('group') || q.includes('friend')) {
    return (
      'Here is how KoshWealth Split & Friend Groups works step-by-step:\n' +
      '1. Open "Split & Groups" in the left sidebar (or mobile quick tabs).\n' +
      '2. Add friends by their 10-digit mobile number (registered KoshWealth users link automatically).\n' +
      '3. Create a group (e.g., Bengaluru Flatmates) and toggle "Auto-Split ON" so every future UPI payment splits equally and goes directly to your friends’ KoshWealth app inbox.\n' +
      '4. Or tap "Split this Payment" right on any Settlement Slip receipt!'
    );
  }
  if (q.includes('leaderboard') || q.includes('invite') || q.includes('rank') || q.includes('week')) {
    return (
      'KoshWealth Leaderboard lets you compare who saves the most every week or month:\n' +
      '1. Open "Leaderboard" and switch between "This Week" and "This Month".\n' +
      '2. Click "Create Link" under Invite Friend via Link to generate a shareable invite URL (?invite=NEEV-...).\n' +
      '3. When your friend opens that link and signs in (or clicks Accept), both of you appear on each other’s live savings rankings!'
    );
  }
  if (q.includes('voice') || q.includes('speak') || q.includes('mic') || q.includes('talk') || q.includes('audio')) {
    return (
      'Both AI chatboxes support Indian Voice + Live Talk:\n' +
      '• Tap "Talk Live" to have a real hands-free conversation — speak naturally like talking to a person, Gemini replies aloud with an Indian voice & animated avatar, and keeps listening.\n' +
      '• Tap "Voice / Sound" in the header to toggle voice replies, or click Listen/Voice on any answer.\n' +
      '• Tap the Microphone icon next to Send for a single voice question.'
    );
  }
  if (
    q.includes('sip') ||
    q.includes('compound') ||
    q.includes('mutual') ||
    q.includes('nifty') ||
    q.includes('gold') ||
    q.includes('liquid') ||
    q.includes('tax') ||
    q.includes('inflation') ||
    q.includes('emergency') ||
    q.includes('invest')
  ) {
    return (
      `Here is a complete guide to how KoshWealth & Indian investments grow your money:\n` +
      `• Safety Anchor (${ctx.goldPct}% Digital Gold & Liquid Funds): Gives FD-like stability with instant liquidity and zero lock-in penalty; gold typically acts as a shield during stock dips.\n` +
      `• Growth Engine (${ctx.equityPct}% Nifty 50 Index): Spreads your money across India’s top 50 blue-chip companies (never one risky stock), beating 3% Savings Accounts and ~6.5% Bank FDs over 3–5+ years via compounding.\n` +
      `• Rupee Cost Averaging & Emergency First: Small daily UPI round-ups mean dips actually buy more units cheaply, while keeping your principal protected.`
    );
  }
  if (q.includes('scan') || q.includes('qr')) {
    return 'To scan & pay: open UPI Checkout → tap "Scan & Pay" to launch your live camera QR scanner (or upload/pick a sample QR). After scanning, the recipient payment screen opens where you enter ₹ amount and pay with optional spare-change sweep!';
  }
  if (q.includes('mobile') || q.includes('phone') || q.includes('number')) {
    return 'To pay by mobile number with a real account: open UPI Checkout → tap "To Mobile" → type a mobile number, name, or UPI ID to search real registered accounts (showing Banking Name, Bank Name, Account No & IFSC) → enter amount and tap Pay.';
  }
  if (q.includes('add bank') || q.includes('link bank') || q.includes('ifsc') || q.includes('account')) {
    return 'To add or switch your bank account: click "My QR & Bank" in your left profile card (or "QR & Bank" at the top) → click "Add Bank Account" → enter Bank Name, IFSC, and Account Number. To transfer to another bank, use "To Bank" inside UPI Checkout!';
  }
  if (q.includes('range') || q.includes('change') || q.includes('80') || q.includes('50')) {
    return 'In UPI Checkout, tap directly on ₹0 (or click "Change") to type any amount, and choose "Range ₹50 / ₹100 / ₹200 / ₹500" or drag the slider. Example: paying ₹20 with Range ₹100 automatically invests the ₹80 rest amount into your Neev Vault!';
  }
  if (q.includes('history') || q.includes('ledger') || q.includes('receipt')) {
    return 'Click "Payment History" in the left sidebar (or inside UPI Checkout) to search and inspect every UPI payment, spare-change sweep receipt, stock trade, and profit withdrawal.';
  }
  if (q.includes('spend') || q.includes('target') || q.includes('budget') || q.includes('chart')) {
    return 'Open "Daily Spends" from the left sidebar to log expenses, watch your Daily Spend Live Chart auto-update on every UPI payment, and manage your Monthly Spend Limit & Save Target.';
  }
  if (q.includes('stock') || q.includes('trade') || q.includes('trader') || q.includes('buy') || q.includes('sell')) {
    return 'Click "Stocks Trading" in the left sidebar to open the separate Trader NSE Terminal. Pick an equity/ETF (NIFTYBEES, GOLDBEES, RELIANCE, etc.), choose BUY or SELL, set quantity and Market/Limit price, and place orders against your virtual cash balance.';
  }
  if (q.includes('ticket') || q.includes('problem') || q.includes('complaint') || q.includes('help') || q.includes('support')) {
    return 'You can raise a support ticket right here in "Help & Support"! Fill out Category, Priority, Subject, and Description to save a tracked ticket in SQLite along with instant AI guidance.';
  }
  if (q.includes('database') || q.includes('owner') || q.includes('500')) {
    return 'Users & Database administration is exclusive to the Website Owner account (Suraj Kumar) for switching users, inspecting SQLite WAL metrics, or benchmarking 500+ accounts—hidden from Customer logins.';
  }
  if (q.includes('level') || q.includes('graduate') || q.includes('65')) {
    return `After 3 calm UPI round-up deposits without panic-withdrawing, "Graduate Level 2" unlocks 65:35 Balanced Builder mode and compares your 5-year projected wealth against a 6.5% Bank FD. Currently your vault holds ₹${Math.round(
      ctx.totalValue
    ).toLocaleString('en-IN')} (${ctx.goldPct}:${ctx.equityPct}).`;
  }
  return null;
}

export async function generateWebsiteHelpReply(params: {
  question: string;
  language: Language;
  goldPct: number;
  equityPct: number;
  totalValue: number;
  profit: number;
  marketRegime: MarketRegime;
  primaryBankLabel: string;
  geminiApiKey?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<{ text: string; source: 'local-engine' | 'gemini-live' }> {
  const {
    question,
    language,
    goldPct,
    equityPct,
    totalValue,
    profit,
    marketRegime,
    primaryBankLabel,
    geminiApiKey,
    history,
  } = params;

  try {
    const res = await fetch('/api/help-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        language,
        apiKey: geminiApiKey?.trim() || undefined,
        history,
        context: {
          totalValue: Math.round(totalValue),
          profit: Math.round(profit),
          goldPct,
          equityPct,
          marketRegime,
          primaryBankLabel,
        },
      }),
    });
    if (res.ok) {
      const data = await res.json();
      if (!data.fallback && data.text) {
        return { text: String(data.text), source: 'gemini-live' };
      }
    }
  } catch {
    // Fallback cleanly
  }

  const matched = matchWebsiteOrPaymentQuestion(question.toLowerCase(), {
    goldPct,
    equityPct,
    totalValue,
    profit,
    language,
  });
  if (matched) {
    return { text: matched, source: 'local-engine' };
  }

  const copilotFallback = await generateCoPilotChatReply({
    question,
    language,
    goldPct,
    equityPct,
    totalValue,
    profit,
    marketRegime,
  });
  return { text: copilotFallback.text, source: copilotFallback.source };
}

export function generateTicketAutoReply(
  category: string,
  subject: string,
  description: string
): string {
  const combined = `${category} ${subject} ${description}`.toLowerCase();
  if (combined.includes('bank') || combined.includes('ifsc') || combined.includes('qr')) {
    return 'Ticket logged. Tip: Open "QR & Bank" in the top bar to verify your primary bank account or link a new IFSC/account anytime.';
  }
  if (combined.includes('payment') || combined.includes('upi') || combined.includes('sweep')) {
    return 'Ticket logged. Tip: Check "Payment History" in the left sidebar to verify transaction IDs and Gold/Equity sweep splits.';
  }
  if (combined.includes('stock') || combined.includes('trade') || combined.includes('order')) {
    return 'Ticket logged. Tip: Check "Stocks Trading" → Recent Orders & Active Positions, or use +₹10k Margin if an order showed insufficient margin.';
  }
  return 'Ticket logged in SQLite. Our AI assistant & KoshWealth support desk have attached this to your account—you can also ask the Help Chatbox on the left for instant answers.';
}
