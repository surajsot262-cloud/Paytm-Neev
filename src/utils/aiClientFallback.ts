import type {
  BucketId,
  ExplainFailureResponse,
  Language,
  NudgeSuggestion,
  SweepTransaction,
} from '../types';
import {
  clampWhatIfInputs,
  computeWhatIfProjection,
  type WhatIfInputs,
} from './aiSimMath';

export function buildStaticNudgeFallback(opts: {
  language: Language;
  pendingAmount?: number;
  pendingCategory?: string;
}): NudgeSuggestion {
  const pending = Math.max(0, Math.round(opts.pendingAmount || 0));
  const cat = opts.pendingCategory || 'Shopping';
  const shift = pending >= 400 ? Math.max(100, Math.min(500, Math.round((pending * 0.2) / 50) * 50)) : 200;

  const headline =
    opts.language === 'hinglish'
      ? `Is week extra ₹600 bahar gaya hai`
      : opts.language === 'kn'
      ? `₹${shift} ಸುರಕ್ಷಿತ ಬಕೆಟ್‌ಗೆ ಸೇರಿಸೋಣವೇ?`
      : pending >= 400
      ? `Quick pause before your ₹${pending.toLocaleString('en-IN')} payment`
      : `₹600 more went into ${cat} this week`;

  const reason =
    opts.language === 'hinglish'
      ? `Is week ${cat} par ₹1,500 kharch hua hai (avg se ₹600 upar). Kya ₹${shift} emergency bucket mein shift karna hai?`
      : opts.language === 'kn'
      ? `ಈ ವಾರ ${cat} ಖರ್ಚು ಸರಾಸರಿಗಿಂತ ₹600 ಹೆಚ್ಚಾಗಿದೆ. ಒತ್ತಡವಿಲ್ಲದೆ ₹${shift} ಉಳಿಸಬಹುದು.`
      : `Your ${cat} spend this week is ₹600 above your 4-week average. Would you like to shift ₹${shift} gently into your emergency bucket?`;

  return {
    nudgeId: `ndg-local-${Date.now()}`,
    shouldNudge: true,
    muted: false,
    triggerType: pending >= 400 ? 'checkout_large_payment' : 'weekly_overspend',
    headline,
    reason,
    suggestedShiftAmount: shift,
    targetBucket: 'emergency' as BucketId,
    tone: 'gentle',
    source: 'safe-fallback',
    metrics: {
      topExcessCategory: cat,
      excessAmount: 600,
      weeklyTotal: 4900,
      fourWeekWeeklyAvg: 4300,
      pendingAmount: pending,
      categoryTotals: [
        { category: 'Food', currentWeek: 1320, fourWeekAvg: 1150, excess: 170, isNonEssential: true },
        { category: 'Shopping', currentWeek: 1500, fourWeekAvg: 900, excess: 600, isNonEssential: true },
        { category: 'Commute', currentWeek: 690, fourWeekAvg: 650, excess: 40, isNonEssential: true },
        { category: 'Bills', currentWeek: 1390, fourWeekAvg: 1600, excess: 0, isNonEssential: false },
      ],
    },
  };
}

export function buildStaticFailureExplainFallback(
  tx: SweepTransaction,
  language: Language
): ExplainFailureResponse {
  const reasonCode = String(tx.reasonCode || 'timeout');
  const status = (tx.status || 'failed') as ExplainFailureResponse['status'];
  const debited = Boolean(tx.debited) || reasonCode === 'debit-but-no-credit';
  const utr = tx.utr || `4352${String(Date.now()).slice(-8)}`;
  const ageMinutes = tx.ageMinutes ?? 8;
  const doNotRetryImmediately = debited || reasonCode === 'debit-but-no-credit';
  const recommendation: 'wait' | 'retry' | 'contact_bank' = doNotRetryImmediately
    ? ageMinutes > 30
      ? 'contact_bank'
      : 'wait'
    : reasonCode === 'daily_limit'
    ? 'contact_bank'
    : status === 'pending' || status === 'processing_too_long'
    ? 'wait'
    : 'retry';

  const whyItHappened =
    language === 'hinglish'
      ? debited
        ? `Aapke account se ₹${tx.billAmount} kata hai, lekin ${tx.merchant} ke bank se confirmation pending hai. NPCI rule ke tahat paisa aksar 24–48 ghante mein wapas aa jata hai.`
        : `${tx.merchant} ke liye ₹${tx.billAmount} ka payment ${reasonCode.replace(/_/g, ' ')} ki wajah se ruk gaya.`
      : language === 'kn'
      ? debited
        ? `₹${tx.billAmount} ಖಾತೆಯಿಂದ ಕಡಿತಗೊಂಡಿದೆ, ಆದರೆ ${tx.merchant} ಬ್ಯಾಂಕ್ ದೃಢೀಕರಣ ಬಾಕಿಯಿದೆ.`
        : `${tx.merchant} ಗೆ ₹${tx.billAmount} ಪಾವತಿ ${reasonCode.replace(/_/g, ' ')} ಕಾರಣದಿಂದ ನಿಂತಿದೆ.`
      : debited
      ? `₹${tx.billAmount} was debited from your bank, while ${tx.merchant}'s bank has not confirmed receipt yet. Under NPCI rules, unsettled debits auto-reverse within 24–48 hours.`
      : `Your ₹${tx.billAmount} payment to ${tx.merchant} stopped due to ${reasonCode.replace(/_/g, ' ')}.`;

  return {
    txId: tx.id,
    utr,
    status,
    reasonCode,
    amount: tx.billAmount,
    merchant: tx.merchant,
    ageMinutes,
    paymentMethod: tx.paymentMethod || 'UPI',
    debited,
    timestamp: tx.timestamp,
    doNotRetryImmediately,
    nextCheckSeconds: status === 'pending' || status === 'processing_too_long' ? 45 : 0,
    timeline: [
      { key: 'initiated', label: 'Initiated', state: 'done' },
      {
        key: 'sent_to_bank',
        label: 'Sent to bank',
        state:
          reasonCode === 'bank_down' || reasonCode === 'wrong_upi_pin' || reasonCode === 'daily_limit'
            ? 'failed'
            : 'done',
      },
      {
        key: 'awaiting_confirmation',
        label: 'Awaiting confirmation',
        state:
          reasonCode === 'bank_down' || reasonCode === 'wrong_upi_pin' || reasonCode === 'daily_limit'
            ? 'pending'
            : status === 'pending' || status === 'processing_too_long'
            ? 'stuck'
            : 'failed',
      },
    ],
    explanation: {
      whyItHappened,
      recommendation,
      waitMinutes: debited ? 15 : 5,
      steps: doNotRetryImmediately
        ? [
            'Do not retry immediately to avoid a duplicate deduction.',
            'Wait 15 mins for bank UTR reconciliation.',
            'Tap Copy details or Share with support if pending after 24 hrs.',
          ]
        : [
            'Check your network/bank status or verify UPI PIN.',
            'Keep the UTR reference saved before retrying.',
          ],
      proofToSave: [
        `UPI Txn ID: ${tx.id}`,
        `UTR Ref: ${utr}`,
        `Amount: ₹${Math.round(tx.billAmount).toLocaleString('en-IN')}`,
        `Time: ${tx.timestamp}`,
      ],
      riskNote: debited
        ? 'Account was debited — never pay the same merchant twice while reconciliation is pending.'
        : 'No debit risk detected — safe to follow the suggested action above.',
    },
    source: 'safe-fallback',
  };
}

export function buildStaticSimulateFallback(opts: {
  prompt?: string;
  inputs?: Partial<WhatIfInputs>;
  language: Language;
}) {
  let weeklyAmount = opts.inputs?.weeklyAmount ?? 500;
  let months = opts.inputs?.months ?? 6;
  let goalName = opts.inputs?.goalName || 'Emergency Cushion';

  if (opts.prompt && !opts.inputs) {
    const p = opts.prompt;
    const amtMatch = p.match(/(?:₹|rs\.?|inr)\s*(\d{2,5})/i) || p.match(/\b(\d{2,5})\b/);
    if (amtMatch) {
      weeklyAmount = Math.max(0, Math.min(2000, Math.round(Number(amtMatch[1]))));
    }
    const moMatch = p.match(/(\d+)\s*(?:month|months|mahine|mahina|ತಿಂಗಳು)/i);
    if (moMatch) {
      months = Math.max(1, Math.min(24, Math.round(Number(moMatch[1]))));
    }
    if (/gold|sona/i.test(p)) goalName = 'Gold Goal';
  }

  const inputs = clampWhatIfInputs({
    ...opts.inputs,
    weeklyAmount,
    months,
    goalName,
  });
  const projection = computeWhatIfProjection(inputs);

  const summary =
    opts.language === 'hinglish'
      ? `Har hafte ₹${inputs.weeklyAmount.toLocaleString('en-IN')} ${inputs.months} mahine tak alag rakhne se ₹${projection.totalSaved.toLocaleString('en-IN')} save honge aur estimated ₹${projection.expectedTotal.toLocaleString('en-IN')} (+₹${projection.extraEarned.toLocaleString('en-IN')} growth) ban sakte hain.`
      : opts.language === 'kn'
      ? `ವಾರಕ್ಕೆ ₹${inputs.weeklyAmount.toLocaleString('en-IN')} ಅನ್ನು ${inputs.months} ತಿಂಗಳು ಉಳಿಸುವುದರಿಂದ ₹${projection.totalSaved.toLocaleString('en-IN')} ಮೂಲಧನದೊಂದಿಗೆ ಅಂದಾಜು ₹${projection.expectedTotal.toLocaleString('en-IN')} ಆಗಬಹುದು.`
      : `Setting aside ₹${inputs.weeklyAmount.toLocaleString('en-IN')}/week for ${inputs.months} months builds ₹${projection.totalSaved.toLocaleString('en-IN')} saved and an estimated ₹${projection.expectedTotal.toLocaleString('en-IN')} (+₹${projection.extraEarned.toLocaleString('en-IN')} est. growth), reaching your goal ${projection.weeksEarlier} weeks earlier.`;

  const tip =
    opts.language === 'hinglish'
      ? `Practical tip: Apne UPI Round-Up ke saath weekly ₹${inputs.weeklyAmount} auto-shift set karein.`
      : `Practical tip: Pair one skipped impulse spend per week with your ${inputs.goldPct}% Gold / ${inputs.equityPct}% Equity split.`;

  return { inputs, projection, summary, tip, source: 'safe-fallback' as const };
}
