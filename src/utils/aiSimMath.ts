export type AppLanguage = 'en' | 'hinglish' | 'kn';

export interface WhatIfInputs {
  weeklyAmount: number; // ₹0 - ₹2000
  months: number; // 1 - 24
  goldPct: number; // 0 - 100
  equityPct: number; // 100 - goldPct
  expectedReturnPct: number; // e.g., 6 - 14
  goalName?: string;
  goalTargetRs?: number;
}

export interface WeeklyProjectionPoint {
  week: number;
  label: string;
  currentPath: number;
  conservative: number;
  expected: number;
  optimistic: number;
}

export interface WhatIfScenarioBreakdown {
  name: string;
  spendCut: number;
  saved: number;
  growth: number;
}

export interface WhatIfProjection {
  totalWeeks: number;
  totalSaved: number;
  conservativeTotal: number;
  expectedTotal: number;
  optimisticTotal: number;
  extraEarned: number;
  conservativeEarned: number;
  optimisticEarned: number;
  currentPathTotal: number;
  weeksEarlier: number;
  blendedExpectedAnnualPct: number;
  weeklySeries: WeeklyProjectionPoint[];
  breakdownBars: WhatIfScenarioBreakdown[];
}

export function clampWhatIfInputs(raw: Partial<WhatIfInputs>): WhatIfInputs {
  const weeklyAmount = Math.max(0, Math.min(2000, Math.round(Number(raw.weeklyAmount ?? 500))));
  const months = Math.max(1, Math.min(24, Math.round(Number(raw.months ?? 6))));
  const goldPct = Math.max(0, Math.min(100, Math.round(Number(raw.goldPct ?? 70))));
  const equityPct = 100 - goldPct;
  const expectedReturnPct = Math.max(
    4,
    Math.min(16, Number(Number(raw.expectedReturnPct ?? 9.5).toFixed(1)))
  );
  const goalName =
    typeof raw.goalName === 'string' && raw.goalName.trim()
      ? raw.goalName.trim().slice(0, 50)
      : undefined;
  const goalTargetRs = Math.max(
    5000,
    Math.min(200000, Math.round(Number(raw.goalTargetRs ?? 25000)))
  );

  return {
    weeklyAmount,
    months,
    goldPct,
    equityPct,
    expectedReturnPct,
    goalName,
    goalTargetRs,
  };
}

function futureValueWeekly(weeklyContribution: number, annualRatePct: number, weeks: number): number {
  if (weeks <= 0 || weeklyContribution <= 0) return 0;
  const r = annualRatePct / 100 / 52;
  if (r <= 0) return Math.round(weeklyContribution * weeks);
  let bal = 0;
  for (let w = 0; w < weeks; w++) {
    bal = (bal + weeklyContribution) * (1 + r);
  }
  return Math.round(bal);
}

function weeksToReachTarget(weeklyContribution: number, annualRatePct: number, targetRs: number): number {
  if (weeklyContribution <= 0 || targetRs <= 0) return 999;
  const r = annualRatePct / 100 / 52;
  let bal = 0;
  for (let w = 1; w <= 520; w++) {
    bal = (bal + weeklyContribution) * (1 + r);
    if (bal >= targetRs) return w;
  }
  return 520;
}

/**
 * Pure code financial math for "What-If" simulator:
 * computes weekly compounding across conservative / expected / optimistic scenarios
 * vs the baseline current saving path (~₹175/week savings-rate anchor).
 */
export function computeWhatIfProjection(inputRaw: Partial<WhatIfInputs>): WhatIfProjection {
  const input = clampWhatIfInputs(inputRaw);
  const totalWeeks = Math.max(4, Math.round((input.months * 52) / 12));

  // Blended portfolio anchor based on gold/equity split, anchored around user expected return slider
  const assetBlendPct = (input.goldPct * 7.6 + input.equityPct * 12.2) / 100;
  const expectedAnnualPct = Number(
    ((assetBlendPct * 0.45 + input.expectedReturnPct * 0.55)).toFixed(2)
  );
  const conservativeAnnualPct = Math.max(4.5, Number((expectedAnnualPct - 2.4).toFixed(2)));
  const optimisticAnnualPct = Math.min(18.0, Number((expectedAnnualPct + 2.6).toFixed(2)));

  // Baseline "current path": user keeps only typical ~₹175/wk round-ups at 6.5% (FD-like)
  const baselineWeekly = 175;
  const baselineRate = 6.5;

  const weeklySeries: WeeklyProjectionPoint[] = [];
  let cBal = 0;
  let eBal = 0;
  let oBal = 0;
  let curBal = 0;

  const rC = conservativeAnnualPct / 100 / 52;
  const rE = expectedAnnualPct / 100 / 52;
  const rO = optimisticAnnualPct / 100 / 52;
  const rCur = baselineRate / 100 / 52;

  const sampleEvery = totalWeeks > 26 ? 2 : 1;

  for (let w = 1; w <= totalWeeks; w++) {
    cBal = (cBal + input.weeklyAmount) * (1 + rC);
    eBal = (eBal + input.weeklyAmount) * (1 + rE);
    oBal = (oBal + input.weeklyAmount) * (1 + rO);
    curBal = (curBal + baselineWeekly) * (1 + rCur);

    if (w === 1 || w === totalWeeks || w % sampleEvery === 0) {
      weeklySeries.push({
        week: w,
        label: w === totalWeeks ? `Wk ${w}` : `W${w}`,
        currentPath: Math.round(curBal),
        conservative: Math.round(cBal),
        expected: Math.round(eBal),
        optimistic: Math.round(oBal),
      });
    }
  }

  const totalSaved = Math.round(input.weeklyAmount * totalWeeks);
  const conservativeTotal = futureValueWeekly(input.weeklyAmount, conservativeAnnualPct, totalWeeks);
  const expectedTotal = futureValueWeekly(input.weeklyAmount, expectedAnnualPct, totalWeeks);
  const optimisticTotal = futureValueWeekly(input.weeklyAmount, optimisticAnnualPct, totalWeeks);
  const currentPathTotal = futureValueWeekly(baselineWeekly, baselineRate, totalWeeks);

  const conservativeEarned = Math.max(0, conservativeTotal - totalSaved);
  const extraEarned = Math.max(0, expectedTotal - totalSaved);
  const optimisticEarned = Math.max(0, optimisticTotal - totalSaved);

  const goalTarget = input.goalTargetRs ?? 25000;
  const baselineWeeks = weeksToReachTarget(baselineWeekly, baselineRate, goalTarget);
  const expectedWeeks = weeksToReachTarget(input.weeklyAmount, expectedAnnualPct, goalTarget);
  const weeksEarlier = Math.max(0, baselineWeeks - expectedWeeks);

  const breakdownBars: WhatIfScenarioBreakdown[] = [
    {
      name: 'Current',
      spendCut: baselineWeekly * totalWeeks,
      saved: Math.round(baselineWeekly * totalWeeks * 0.85),
      growth: Math.max(0, currentPathTotal - baselineWeekly * totalWeeks),
    },
    {
      name: 'Conserv.',
      spendCut: totalSaved,
      saved: totalSaved,
      growth: conservativeEarned,
    },
    {
      name: 'Expected',
      spendCut: totalSaved,
      saved: totalSaved,
      growth: extraEarned,
    },
    {
      name: 'Optimistic',
      spendCut: totalSaved,
      saved: totalSaved,
      growth: optimisticEarned,
    },
  ];

  return {
    totalWeeks,
    totalSaved,
    conservativeTotal,
    expectedTotal,
    optimisticTotal,
    extraEarned,
    conservativeEarned,
    optimisticEarned,
    currentPathTotal,
    weeksEarlier,
    blendedExpectedAnnualPct: expectedAnnualPct,
    weeklySeries,
    breakdownBars,
  };
}
