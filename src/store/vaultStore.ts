import { useCallback, useMemo, useState } from 'react';
import { computeAnxietyScore, computeAnxietyBreakdown } from '../ai/neevEngine';
import { INITIAL_PORTFOLIO } from '../data/presets';
import type {
  LeaderboardEntry,
  LeaderboardPayload,
  MarketRegime,
  PortfolioLevel,
  SplitStatePayload,
  TelemetryState,
} from '../types';

export interface VaultCoreState {
  principal: number;
  goldValue: number;
  equityValue: number;
  level: PortfolioLevel;
  marketRegime: MarketRegime;
  crashDelta: { gold: number; equity: number };
  telemetry: TelemetryState;
}

export const INITIAL_VAULT_TELEMETRY: TelemetryState = {
  appOpensToday: 1,
  withdrawClicks: 0,
  calmDepositsCount: 2,
  panicWithdrawalsCount: 0,
  trustDays: 14,
  daysSinceLastDeposit: 1,
  lastActionLabel: '2 calm UPI deposits recorded',
};

export const INITIAL_VAULT_STATE: VaultCoreState = {
  principal: INITIAL_PORTFOLIO.principal,
  goldValue: INITIAL_PORTFOLIO.goldLiquidValue,
  equityValue: INITIAL_PORTFOLIO.equityValue,
  level: 1,
  marketRegime: 'calm',
  crashDelta: { gold: 0, equity: 0 },
  telemetry: INITIAL_VAULT_TELEMETRY,
};

export const DEMO_LEADERBOARD_ENTRIES: LeaderboardEntry[] = [
  {
    rank: 1,
    userId: 'user-ananya',
    name: 'Ananya Rao',
    upiHandle: 'ananya.blr@paytm',
    weeklySaved: 620,
    monthlySaved: 2480,
    trustDays: 28,
    totalVault: 6800,
    isSelf: false,
    joinedVia: 'friend',
  },
  {
    rank: 2,
    userId: 'user-suraj',
    name: 'Suraj Kumar',
    upiHandle: 'neev.suraj@paytm',
    weeklySaved: 465,
    monthlySaved: 1850,
    trustDays: 14,
    totalVault: 4850,
    isSelf: true,
    joinedVia: 'self',
  },
  {
    rank: 3,
    userId: 'user-meera',
    name: 'Meera Nair',
    upiHandle: 'meera.kochi@paytm',
    weeklySaved: 410,
    monthlySaved: 1640,
    trustDays: 21,
    totalVault: 5120,
    isSelf: false,
    joinedVia: 'invite-link',
  },
  {
    rank: 4,
    userId: 'user-rohan',
    name: 'Rohan Verma',
    upiHandle: 'rohan.pune@paytm',
    weeklySaved: 355,
    monthlySaved: 1420,
    trustDays: 14,
    totalVault: 3500,
    isSelf: false,
    joinedVia: 'friend',
  },
  {
    rank: 5,
    userId: 'user-karthik',
    name: 'Karthik Shetty',
    upiHandle: 'karthikm@okicici',
    weeklySaved: 290,
    monthlySaved: 1180,
    trustDays: 7,
    totalVault: 2940,
    isSelf: false,
    joinedVia: 'invite-link',
  },
];

export const DEFAULT_DEMO_LEADERBOARD: LeaderboardPayload = {
  entries: DEMO_LEADERBOARD_ENTRIES,
  invites: [
    {
      code: 'NEEV-8421',
      inviterUserId: 'user-suraj',
      inviterName: 'Suraj Kumar',
      targetName: 'Priya',
      status: 'Pending',
      acceptedByName: null,
      createdAtLabel: 'Today',
    },
  ],
};

export const DEFAULT_DEMO_SPLITS: SplitStatePayload = {
  friends: [
    {
      id: 'fr-ananya',
      name: 'Ananya Rao',
      phone: '+91 99001 44556',
      upiHandle: 'ananya.blr@paytm',
      linkedUserId: 'user-ananya',
    },
    {
      id: 'fr-rohan',
      name: 'Rohan Verma',
      phone: '+91 98204 77889',
      upiHandle: 'rohan.pune@paytm',
      linkedUserId: 'user-rohan',
    },
    {
      id: 'fr-meera',
      name: 'Meera Nair',
      phone: '+91 98112 33445',
      upiHandle: 'meera.kochi@paytm',
      linkedUserId: 'user-meera',
    },
  ],
  groups: [
    {
      id: 'grp-pg-chai',
      name: 'Bengaluru Chai & Tiffins',
      autoSplit: true,
      friendIds: ['fr-ananya', 'fr-rohan'],
    },
  ],
  sentSplits: [
    {
      id: 'spl-demo-1',
      groupId: 'grp-pg-chai',
      groupName: 'Bengaluru Chai & Tiffins',
      merchant: 'Asha Tiffins, Bengaluru',
      totalAmount: 360,
      perPersonAmount: 120,
      shares: [
        {
          friendId: 'fr-ananya',
          name: 'Ananya Rao',
          upiHandle: 'ananya.blr@paytm',
          amount: 120,
          linkedUserId: 'user-ananya',
          status: 'Paid',
        },
        {
          friendId: 'fr-rohan',
          name: 'Rohan Verma',
          upiHandle: 'rohan.pune@paytm',
          amount: 120,
          linkedUserId: 'user-rohan',
          status: 'Pending',
        },
      ],
      timestampLabel: 'Yesterday',
    },
  ],
  incomingRequests: [
    {
      id: 'req-demo-1',
      senderUserId: 'user-ananya',
      senderName: 'Ananya Rao',
      senderUpi: 'ananya.blr@paytm',
      groupName: 'Bengaluru Chai & Tiffins',
      merchant: 'Third Wave Coffee',
      totalAmount: 420,
      shareAmount: 140,
      status: 'Pending',
      timestampLabel: 'Today',
    },
  ],
};

/**
 * Single Source of Truth store for all KoshWealth portfolio numbers.
 * Every screen (UPI, My Vault, Panic-Shield, Graduate, Telemetry, Bento card)
 * derives its balances, gains, deposits, trust days, and anxiety score here.
 */
export function useVaultStore() {
  const [principal, setPrincipal] = useState<number>(INITIAL_VAULT_STATE.principal);
  const [goldValue, setGoldValue] = useState<number>(INITIAL_VAULT_STATE.goldValue);
  const [equityValue, setEquityValue] = useState<number>(INITIAL_VAULT_STATE.equityValue);
  const [level, setLevel] = useState<PortfolioLevel>(INITIAL_VAULT_STATE.level);
  const [marketRegime, setMarketRegime] = useState<MarketRegime>(INITIAL_VAULT_STATE.marketRegime);
  const [crashDelta, setCrashDelta] = useState<{ gold: number; equity: number }>(
    INITIAL_VAULT_STATE.crashDelta
  );
  const [telemetry, setTelemetry] = useState<TelemetryState>(INITIAL_VAULT_TELEMETRY);

  const currentValue = useMemo(
    () => Number(Math.max(0, goldValue + equityValue).toFixed(1)),
    [goldValue, equityValue]
  );

  // Single authoritative profit & net gain figure (never contradicts currentValue - principal)
  const allTimeProfit = useMemo(
    () => Number(Math.max(0, currentValue - principal).toFixed(1)),
    [currentValue, principal]
  );

  const netGain = allTimeProfit;
  const calmDepositsCount = telemetry.calmDepositsCount;
  const depositCount = telemetry.calmDepositsCount;
  const trustDays = telemetry.trustDays;
  const level2Unlocked = calmDepositsCount >= 3;

  const activeSplit = useMemo(() => {
    if (marketRegime === 'crash') return { goldPct: 90, equityPct: 10 };
    if (level === 2) return { goldPct: 65, equityPct: 35 };
    return { goldPct: 80, equityPct: 20 };
  }, [marketRegime, level]);

  const anxietyScore = useMemo(
    () => computeAnxietyScore(marketRegime, telemetry),
    [marketRegime, telemetry]
  );

  const anxietyBreakdown = useMemo(
    () => computeAnxietyBreakdown(marketRegime, telemetry),
    [marketRegime, telemetry]
  );

  const todayNetChange = useMemo(() => {
    if (marketRegime === 'crash') {
      return Math.round(crashDelta.gold + INITIAL_PORTFOLIO.baseCalmGainToday + crashDelta.equity);
    }
    return INITIAL_PORTFOLIO.baseCalmGainToday;
  }, [marketRegime, crashDelta]);

  const todayNiftyImpactRs =
    marketRegime === 'crash' ? crashDelta.equity : Math.round(equityValue * 0.004);
  const todayGoldImpactRs =
    marketRegime === 'crash'
      ? crashDelta.gold + INITIAL_PORTFOLIO.baseCalmGainToday
      : Math.round(goldValue * 0.007);

  const resetVault = useCallback(() => {
    setPrincipal(INITIAL_VAULT_STATE.principal);
    setGoldValue(INITIAL_VAULT_STATE.goldValue);
    setEquityValue(INITIAL_VAULT_STATE.equityValue);
    setLevel(1);
    setMarketRegime('calm');
    setCrashDelta({ gold: 0, equity: 0 });
    setTelemetry({
      ...INITIAL_VAULT_TELEMETRY,
      lastActionLabel: 'Demo reset',
    });
  }, []);

  return {
    principal,
    setPrincipal,
    goldValue,
    setGoldValue,
    equityValue,
    setEquityValue,
    currentValue,
    netGain,
    allTimeProfit,
    depositCount,
    calmDepositsCount,
    trustDays,
    level,
    setLevel,
    level2Unlocked,
    marketRegime,
    setMarketRegime,
    crashDelta,
    setCrashDelta,
    telemetry,
    setTelemetry,
    activeSplit,
    anxietyScore,
    anxietyBreakdown,
    todayNetChange,
    todayNiftyImpactRs,
    todayGoldImpactRs,
    resetVault,
  };
}
