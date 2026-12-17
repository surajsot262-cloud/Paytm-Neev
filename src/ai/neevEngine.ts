import {
  ChatActionChip,
  GetNeevAIRequest,
  Language,
  MarketRegime,
  NeevAIDecision,
  PortfolioLevel,
  TelemetryState,
} from '../types';

export const NEEV_AI_SYSTEM_PROMPT = `You are Neev, KoshWealth's AI assistant built for first-time Indian investors who trust FDs and gold but fear market volatility. Inputs: portfolio split, today's market movement, behavioral telemetry (app opens, withdrawal clicks). Tasks: (1) compute behavioral_anxiety_score 0-100 and recommend a safe-to-growth split; (2) write a reassuring explanation under 60 words in the user's language showing how Suraksha Vault cushioned the dip; (3) never claim returns are guaranteed or safe like an FD; compare gently with Savings (3%) and FD (6.5%); (4) output ONLY valid JSON: {"anxiety_score": number, "recommended_gold_pct": number, "recommended_equity_pct": number, "nudge_message": "string", "action_button_text": "string"}`;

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

export interface AnxietyScoreBreakdown {
  total: number;
  marketDipWeight: number;
  appOpensWeight: number;
  exitAttemptsWeight: number;
  inactivityWeight: number;
  calmDepositCredit: number;
}

export function computeAnxietyBreakdown(
  marketRegime: MarketRegime,
  telemetry: TelemetryState
): AnxietyScoreBreakdown {
  const marketDipWeight = marketRegime === 'crash' ? 42 : 14;
  const appOpensWeight = Math.min(30, Math.max(0, telemetry.appOpensToday - 1) * 9);
  const exitAttemptsWeight = Math.min(28, telemetry.withdrawClicks * 18);
  const daysSince = Math.max(0, telemetry.daysSinceLastDeposit ?? 1);
  const inactivityWeight = Math.min(10, daysSince * 2);
  const calmDepositCredit = Math.min(12, telemetry.calmDepositsCount * 3);
  const total = Math.max(
    6,
    Math.min(
      96,
      marketDipWeight +
        appOpensWeight +
        exitAttemptsWeight +
        inactivityWeight -
        calmDepositCredit
    )
  );
  return {
    total,
    marketDipWeight,
    appOpensWeight,
    exitAttemptsWeight,
    inactivityWeight,
    calmDepositCredit,
  };
}

export function computeAnxietyScore(
  marketRegime: MarketRegime,
  telemetry: TelemetryState
): number {
  return computeAnxietyBreakdown(marketRegime, telemetry).total;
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
      nudge = `Everything is steady. Your ${input.goldPct}% Suraksha Vault anchors your portfolio, while ${input.equityPct}% Vikas Engine adds estimated long-term growth for 3+ year goals (not guaranteed like a 6.5% Bank FD). You're ${netStr} ahead today.`;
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
      body: JSON.stringify(rawRequest),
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
    history,
  } = params;
  const q = question.toLowerCase();
  const chips = getDefaultChips(language, profit);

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

  if (isFdOrZero) {
    if (language === 'hinglish') {
      return {
        text: `Nahi — Bank FD bank-guaranteed hota hai (DICGC ₹5 lakh tak insured). KoshWealth mein ${goldPct}% Suraksha Vault (Digital Gold/Liquid) aur ${equityPct}% Vikas Engine (Nifty 50) market se jude hain, isliye short term mein neeche bhi ja sakte hain. Yeh 3+ saal ke goals ke liye design kiya gaya hai, guaranteed FD replacement nahi hai.`,
        source: 'local-engine',
        chips,
      };
    }
    if (language === 'kn') {
      return {
        text: `ಇಲ್ಲ — ಬ್ಯಾಂಕ್ FD ಯಂತೆ ಇದು ಬ್ಯಾಂಕ್ ಗ್ಯಾರಂಟಿ ಹೊಂದಿಲ್ಲ. ಡಿಜಿಟಲ್ ಚಿನ್ನ (${goldPct}%) ಮತ್ತು Nifty 50 ಇಕ್ವಿಟಿ (${equityPct}%) ಅಲ್ಪಾವಧಿಯಲ್ಲಿ ಕಡಿಮೆಯಾಗಬಹುದು. KoshWealth ಅನ್ನು 3+ ವರ್ಷಗಳ ದೀರ್ಘಾವಧಿ ಗುರಿಗಳಿಗಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಲಾಗಿದೆ (ನಿದರ್ಶನ ಸಿಮ್ಯುಲೇಶನ್, ಹೂಡಿಕೆ ಸಲಹೆಯಲ್ಲ).`,
        source: 'local-engine',
        chips,
      };
    }
    return {
      text: `No. An FD is bank-guaranteed (DICGC insured up to ₹5 lakh). Digital Gold and equity in Suraksha Vault (${goldPct}%) and Vikas Engine (${equityPct}%) are market-linked and can fall in the short term. KoshWealth is designed for 3+ year goals, not guaranteed short-term returns.`,
      source: 'local-engine',
      chips,
    };
  }

  // Only call server /api/help-chat when topic is related to KoshWealth/finance; politely decline off-topic world queries
  const isKoshWealthTopic =
    isWithdrawPenalty ||
    isSplitAdjust ||
    isMarketDrop ||
    q.includes('koshwealth') ||
    q.includes('neev') ||
    q.includes('vault') ||
    q.includes('suraksha') ||
    q.includes('vikas') ||
    q.includes('upi') ||
    q.includes('paytm') ||
    q.includes('round') ||
    q.includes('portfolio') ||
    q.includes('gold') ||
    q.includes('nifty') ||
    q.includes('profit') ||
    q.includes('balance') ||
    q.includes('wealth') ||
    q.includes('saving') ||
    q.includes('paisa') ||
    q.includes('sip') ||
    q.includes('invest') ||
    q.includes('dip') ||
    q.includes('market') ||
    q.includes('anxiety') ||
    q.includes('graduate') ||
    q.includes('level') ||
    q.includes('money') ||
    q.includes('ಹಣ') ||
    question.trim().length < 3;

  if (!isKoshWealthTopic) {
    if (language === 'hinglish') {
      return {
        text: `Maaf kijiye, main Neev hoon — main sirf KoshWealth, UPI round-ups, Suraksha Vault, Vikas Engine aur aapke savings goals se jude sawaalon mein madad karta hoon. Kripya KoshWealth ya investing ke baare mein poochein!`,
        source: 'local-engine',
        chips,
      };
    }
    if (language === 'kn') {
      return {
        text: `ಕ್ಷಮಿಸಿ, ನಾನು Neev — ನಾನು KoshWealth, UPI ರೌಂಡ್-ಅಪ್‌ಗಳು, ಸುರಕ್ಷಾ ವಾಲ್ಟ್, ವಿಕಾಸ್ ಎಂಜಿನ್ ಮತ್ತು ನಿಮ್ಮ ಉಳಿತಾಯ ಗುರಿಗಳ ಬಗ್ಗೆ ಮಾತ್ರ ಸಹಾಯ ಮಾಡಬಲ್ಲೆ.`,
        source: 'local-engine',
        chips,
      };
    }
    return {
      text: `I'm Neev, your KoshWealth assistant — I focus specifically on UPI round-ups, Suraksha Vault, Vikas Engine, Panic-Shield, and your savings goals. Please ask me anything about KoshWealth!`,
      source: 'local-engine',
      chips,
    };
  }

  try {
    const res = await fetch('/api/help-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        language,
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
    // Fallback cleanly to deterministic behavioral engine
  }

  if (isWithdrawPenalty) {
    if (language === 'hinglish') {
      return {
        text: `Haan, bilkul! Bank FD mein todne par penalty lagti hai, par KoshWealth mein koi lock-in ya penalty nahi hai. Aap jab chahein apna ₹${Math.round(
          profit
        )} profit UPI se nikaal sakte hain aur baaki paisa 3+ saal ke goals ke liye rehne de sakte hain.`,
        source: 'local-engine',
        chips,
      };
    }
    if (language === 'kn') {
      return {
        text: `ಖಂಡಿತ! ಬ್ಯಾಂಕ್ FD ಯಲ್ಲಿ ಮಧ್ಯೆ ತೆಗೆದರೆ ದಂಡ ಇರುತ್ತದೆ, ಆದರೆ KoshWealth ನಲ್ಲಿ ಯಾವುದೇ ಲಾಕ್-ಇನ್ ಅಥವಾ ದಂಡವಿಲ್ಲ. ನೀವು ಬೇಕಾದಾಗ ₹${Math.round(
          profit
        )} ಲಾಭವನ್ನು UPI ಮೂಲಕ ಪಡೆಯಬಹುದು.`,
        source: 'local-engine',
        chips,
      };
    }
    return {
      text: `Yes! Unlike a Bank FD that charges an early-exit penalty, KoshWealth has zero lock-in and zero exit penalty. You can withdraw anytime, though keeping funds invested helps 3+ year goals.`,
      source: 'local-engine',
      chips,
    };
  }

  if (isSplitAdjust) {
    if (language === 'hinglish') {
      return {
        text: `Neev roz market aur aapke comfort ko dekhta hai. Shaant dinon mein split 80:20 (ya Level 2 pe 65:35) rehta hai. Market girte hi Neev naye round-ups ko 90% Suraksha Vault : 10% Vikas Engine pe shift kar deta hai.`,
        source: 'local-engine',
        chips,
      };
    }
    if (language === 'kn') {
      return {
        text: `Neev ಪ್ರತಿದಿನ ಮಾರುಕಟ್ಟೆಯ ಸ್ಥಿತಿಯನ್ನು ಗಮನಿಸುತ್ತದೆ. ಶಾಂತ ದಿನಗಳಲ್ಲಿ 80:20 (ಅಥವಾ Level 2 ರಲ್ಲಿ 65:35) ಇರುತ್ತದೆ. ಮಾರುಕಟ್ಟೆ ಕುಸಿದಾಗ 90% ಸುರಕ್ಷಾ ವಾಲ್ಟ್ : 10% ವಿಕಾಸ್ ಎಂಜಿನ್ ಮೋಡ್‌ಗೆ ಬದಲಾಗುತ್ತದೆ.`,
        source: 'local-engine',
        chips,
      };
    }
    return {
      text: `Neev watches market volatility for you. On calm days it keeps your split at 80:20 (or 65:35 at Level 2). When equity markets dip sharply, new spare change shifts to 90% Suraksha Vault : 10% Vikas Engine.`,
      source: 'local-engine',
      chips,
    };
  }

  if (isMarketDrop) {
    if (language === 'hinglish') {
      return {
        text: `Global news ki wajah se Nifty mein short-term girawat aati rehti hai. Aapka ${goldPct}% Suraksha Vault cushion madad karta hai, aur 3+ saal ke goals ke liye time dips ko smooth kar deta hai.`,
        source: 'local-engine',
        chips,
      };
    }
    if (language === 'kn') {
      return {
        text: `ಜಾಗತಿಕ ಸುದ್ದಿಗಳಿಂದ Nifty ಯಲ್ಲಿ ಅಲ್ಪಾವಧಿಯ ಏರಿಳಿತ ಸಹಜ. ನಿಮ್ಮ ${goldPct}% ಸುರಕ್ಷಾ ವಾಲ್ಟ್ ರಕ್ಷಣೆ ಸಮತೋಲನ ನೀಡುತ್ತದೆ — ಇದು 3+ ವರ್ಷಗಳ ಗುರಿಗಳಿಗೆ ಸೂಕ್ತ.`,
        source: 'local-engine',
        chips,
      };
    }
    return {
      text: `Short-term equity dips happen regularly with market news, and gold/equity can fall in the short term. Having ${goldPct}% in Suraksha Vault softens equity swings while your portfolio stays focused on 3+ year goals.`,
      source: 'local-engine',
      chips,
    };
  }

  if (language === 'hinglish') {
    return {
      text: `Aapke My Vault mein ₹${Math.round(totalValue).toLocaleString(
        'en-IN'
      )} hain (${goldPct}% Suraksha Vault + ${equityPct}% Vikas Engine). Abhi ₹${Math.round(
        profit
      )} estimated profit dikh raha hai (illustrative simulation, guaranteed nahi).`,
      source: 'local-engine',
      chips,
    };
  }
  if (language === 'kn') {
    return {
      text: `ನಿಮ್ಮ My Vault ನಲ್ಲಿ ₹${Math.round(totalValue).toLocaleString(
        'en-IN'
      )} ಇದೆ (${goldPct}% ಸುರಕ್ಷಾ ವಾಲ್ಟ್ + ${equityPct}% ವಿಕಾಸ್ ಎಂಜಿನ್). ಪ್ರಸ್ತುತ ಅಂದಾಜು ಲಾಭ ₹${Math.round(
        profit
      )}.`,
      source: 'local-engine',
      chips,
    };
  }
  return {
    text: `Your My Vault holds ₹${Math.round(totalValue).toLocaleString(
      'en-IN'
    )} across ${goldPct}% Suraksha Vault and ${equityPct}% Vikas Engine, with ₹${Math.round(
      profit
    )} estimated gain. Figures are illustrative simulations, not guaranteed returns.`,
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
      'You can turn Saving Round-Off ON or OFF anytime inside UPI Checkout:\n' +
      '• Tap "Round: ON/OFF" next to Change & Range.\n' +
      '• When OFF, you pay ONLY your exact merchant bill (₹0 extra deducted).\n' +
      '• When ON, payments round up to the next ₹10 / ₹20 / ₹50 (never exceeding 10% of the payment) into My Vault.'
    );
  }
  if (q.includes('login') || q.includes('otp') || q.includes('password') || q.includes('sign in')) {
    return (
      'KoshWealth uses One-Time Login:\n' +
      '1. Enter your 10-digit mobile number (auto-detects existing accounts).\n' +
      '2. Choose Password or 4-digit OTP (or toggle Demo mode in the login footer).\n' +
      '3. Your session stays active across visits until you tap Sign Out.'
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
    q.includes('invest') ||
    q.includes('fd') ||
    q.includes('safe')
  ) {
    if (q.includes('fd') || q.includes('safe')) {
      return (
        `No. An FD is bank-guaranteed (DICGC insured up to ₹5 lakh). Digital Gold and equity in Suraksha Vault (${ctx.goldPct}%) and Vikas Engine (${ctx.equityPct}%) can fall in the short term.\n` +
        `This mix is designed for 3+ year goals — illustrative simulation, not investment advice.`
      );
    }
    return (
      `Here is how KoshWealth structures your round-ups for 3+ year goals:\n` +
      `• Suraksha Vault (${ctx.goldPct}% Digital Gold & Liquid Funds): Cushions short-term market swings, though not bank-guaranteed like an FD.\n` +
      `• Vikas Engine (${ctx.equityPct}% Nifty 50 Index): Spreads equity exposure across India’s top 50 companies for estimated long-term compounding (not guaranteed).\n` +
      `• Educational simulation, not investment advice.`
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
  if (q.includes('range') || q.includes('change') || q.includes('10%') || q.includes('cap')) {
    return 'In UPI Checkout, payments default to rounding up to the next ₹10 (you can switch Range to ₹10 / ₹20 / ₹50). Round-ups never exceed 10% of the payment amount, and you always see the exact ₹ round-up split (80% Suraksha Vault / 20% Vikas Engine) before tapping Pay.';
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
    history,
  } = params;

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

  const copilotCheck = await generateCoPilotChatReply({
    question,
    language,
    goldPct,
    equityPct,
    totalValue,
    profit,
    marketRegime,
    history,
  });

  // If co-pilot declined off-topic or matched locally, return without calling Gemini
  if (!copilotCheck.text.includes('My Vault holds ₹')) {
    return { text: copilotCheck.text, source: copilotCheck.source };
  }

  try {
    const res = await fetch('/api/help-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question,
        language,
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

  return { text: copilotCheck.text, source: copilotCheck.source };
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
