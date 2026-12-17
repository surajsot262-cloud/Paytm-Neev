import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from 'framer-motion';
import {
  QrCode,
  TrendingUp,
  ShieldAlert,
  Award,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  RefreshCw,
  Zap,
  ArrowUpRight,
  MessageCircleHeart,
  HelpCircle,
  QrCode as QrCodeIcon,
  Smartphone,
  Palette,
  Check,
  PauseCircle,
  Calculator,
} from 'lucide-react';
import {
  computeLocalNeevDecision,
  generateCoPilotChatReply,
  generateTicketAutoReply,
  generateWebsiteHelpReply,
  getNeevAI,
} from './ai/neevEngine';
import { AiBrainInspector } from './components/AiBrainInspector';
import { DailySpendTargetPanel } from './components/DailySpendTargetPanel';
import { DatabaseUsersPanel, type DbStats } from './components/DatabaseUsersPanel';
import { FloatingNeevSahayak } from './components/FloatingNeevSahayak';
import { HelpSupportPanel } from './components/HelpSupportPanel';
import { HowToUseModal } from './components/HowToUseModal';
import { LeaderboardPanel } from './components/LeaderboardPanel';
import { LoginPage, type AuthSession } from './components/LoginPage';
import { PaymentHistoryModal } from './components/PaymentHistoryModal';
import { QrProfileBankModal } from './components/QrProfileBankModal';
import { Screen1UpiSimulator, computeRoundUpForRange } from './components/Screen1UpiSimulator';
import { Screen2CalmDashboard } from './components/Screen2CalmDashboard';
import { Screen3PanicShield } from './components/Screen3PanicShield';
import { Screen4GraduatePortfolio } from './components/Screen4GraduatePortfolio';
import { SideNav, SidebarScreenId } from './components/SideNav';
import { SplitGroupPanel } from './components/SplitGroupPanel';
import { TraderTerminal, getLiveStockPrice } from './components/TraderTerminal';
import { TransactionDetailsView, type ReceiptData } from './components/TransactionDetailsView';
import { SmartSpendNudgeSheet } from './components/SmartSpendNudgeSheet';
import { FailedTxExplainerModal } from './components/FailedTxExplainerModal';
import { WhatIfSimulatorPanel } from './components/WhatIfSimulatorPanel';
import { PaytmIntegrationPage } from './components/PaytmIntegrationPage';
import {
  DEFAULT_DEMO_LEADERBOARD,
  DEFAULT_DEMO_SPLITS,
  INITIAL_VAULT_TELEMETRY,
  useVaultStore,
} from './store/vaultStore';
import {
  INITIAL_DAILY_SPENDS,
  INITIAL_PORTFOLIO,
  INITIAL_STOCK_HOLDINGS,
  INITIAL_TRADER_WATCHLIST,
  SEVEN_DAY_UPI_SWEEPS,
  UPI_PRESETS,
} from './data/presets';
import { AnimatedRupee, AnimatedSplitBar } from './motion/MotionPrimitives';
import { Button } from './components/ui/Button';
import {
  playCoinGeneratedSound,
  playPaymentProcessingSound,
  playPaymentSuccessSound,
  unlockSpeechAndSound,
} from './utils/voiceSpeech';
import {
  UI_TEMPLATES,
  UI_TEMPLATE_STORAGE_KEY,
  UiTemplateId,
  getUiTemplateMeta,
} from './utils/uiTemplates';
import {
  MOTION_EASINGS,
  screenSlideVariants,
} from './motion/tokens';
import {
  AiLogEntry,
  BankAccount,
  ChatActionChipId,
  ChatMessage,
  DailySpendItem,
  Language,
  LeaderboardPayload,
  MarketRegime,
  NeevAIDecision,
  PortfolioLevel,
  SplitStatePayload,
  StockHolding,
  StockOrderRecord,
  SupportTicket,
  SweepTransaction,
  TabId,
  TelemetryState,
} from './types';

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function makeUpiRefNo(): string {
  return `6350${Math.floor(10000000 + Math.random() * 89999999)}`;
}

function formatReceiptDateTime(): string {
  const now = new Date();
  const time = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
  const date = now.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return `${time.toUpperCase()}, ${date}`;
}

const SCREEN_HEADERS: Record<SidebarScreenId, { title: string; subtitle: string }> = {
  upi: {
    title: 'UPI Checkout & Spare-Change Sweep',
    subtitle: 'Round up daily UPI payments automatically into Gold/Liquid + Nifty 50',
  },
  dashboard: {
    title: 'My Vault',
    subtitle: 'Track cushioned growth & test the -4% Market Dip Volatility Shield',
  },
  insights: {
    title: 'AI Insights & What-If Simulator',
    subtitle: 'Smart pause nudges, actionable failure explainer & interactive goal projections',
  },
  copilot: {
    title: 'Panic-Shield Vernacular Co-Pilot',
    subtitle: 'Behavioral anxiety protection in English, Hinglish & Kannada',
  },
  graduate: {
    title: 'Graduate to Level 2 (65:35)',
    subtitle: '90-day trust streak & 5-year wealth comparison vs 6.5% Bank FD',
  },
  spends: {
    title: 'Daily Spends & Monthly Targets',
    subtitle: 'Auto-updating daily spend chart with monthly spend & save goals',
  },
  split: {
    title: 'Split Bills & Friend Groups',
    subtitle: 'Add friends, create auto-split groups & push splits directly to friends’ apps',
  },
  leaderboard: {
    title: 'Savings Leaderboard & Invite Friends',
    subtitle: 'Compare who saves more this week or month & add friends via invite link',
  },
  trader: {
    title: 'Stocks & ETF Trading Terminal',
    subtitle: 'Separate active NSE trading desk with live watchlist, chart & order ticket',
  },
  history: {
    title: 'Payment & Investment History',
    subtitle: 'Searchable ledger of UPI round-ups, stock trades & profit exits',
  },
  telemetry: {
    title: 'Neev AI Telemetry',
    subtitle: 'Live behavioral inputs, anxiety score formula & AI decision stream',
  },
  database: {
    title: 'Users & Database',
    subtitle: 'Multi-user persistence, search pagination & 500-user scale testing',
  },
  paytm: {
    title: 'How It Plugs Into Paytm',
    subtitle: 'Post-payment webhook architecture, AUM model & illustrative behavioral impact',
  },
  help: {
    title: 'Help Center, Tickets & Neev AI',
    subtitle: 'Raise support tickets or ask Neev anything about KoshWealth',
  },
};

const INITIAL_SWEEPS: SweepTransaction[] = [
  {
    id: 'init-1',
    merchant: 'Third Wave Coffee',
    category: 'Food & Tea',
    billAmount: 228,
    sweptAmount: 22,
    goldAdded: 18,
    equityAdded: 4,
    goldPctUsed: 80,
    equityPctUsed: 20,
    timestamp: 'Yesterday',
    type: 'upi-sweep',
  },
  {
    id: 'init-2',
    merchant: 'Namma Metro Top-up',
    category: 'Commute',
    billAmount: 185,
    sweptAmount: 15,
    goldAdded: 12,
    equityAdded: 3,
    goldPctUsed: 80,
    equityPctUsed: 20,
    timestamp: '2 days ago',
    type: 'upi-sweep',
  },
  {
    id: 'init-stuck-1',
    merchant: 'Swiggy Instamart',
    category: 'Food & Tea',
    billAmount: 640,
    sweptAmount: 0,
    goldAdded: 0,
    equityAdded: 0,
    goldPctUsed: 80,
    equityPctUsed: 20,
    timestamp: '6 mins ago',
    type: 'upi-only',
    status: 'pending',
    reasonCode: 'debit-but-no-credit',
    paymentMethod: 'UPI • SBI 4821',
    utr: '435218990412',
    debited: true,
    ageMinutes: 6,
  },
  {
    id: 'init-stuck-2',
    merchant: 'Amazon Shopping',
    category: 'Shopping',
    billAmount: 1299,
    sweptAmount: 0,
    goldAdded: 0,
    equityAdded: 0,
    goldPctUsed: 80,
    equityPctUsed: 20,
    timestamp: '14 mins ago',
    type: 'upi-only',
    status: 'processing_too_long',
    reasonCode: 'timeout',
    paymentMethod: 'UPI • HDFC 9104',
    utr: '435218991105',
    debited: true,
    ageMinutes: 14,
  },
  {
    id: 'init-fail-1',
    merchant: 'BSES Electricity',
    category: 'Bills',
    billAmount: 1850,
    sweptAmount: 0,
    goldAdded: 0,
    equityAdded: 0,
    goldPctUsed: 80,
    equityPctUsed: 20,
    timestamp: '42 mins ago',
    type: 'upi-only',
    status: 'failed',
    reasonCode: 'bank_down',
    paymentMethod: 'UPI • SBI 4821',
    utr: '435218988210',
    debited: false,
    ageMinutes: 42,
  },
];

const AUTH_STORAGE_KEY = 'paytm_neev_auth_session_v1';

function readStoredAuthSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && typeof parsed.userId === 'string' && parsed.userId.length > 0) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function App() {
  const prefersReduced = useReducedMotion();
  const [authSession, setAuthSession] = useState<AuthSession | null>(() =>
    readStoredAuthSession()
  );
  const [activeScreen, setActiveScreen] = useState<SidebarScreenId>('upi');
  const [activeTab, setActiveTab] = useState<TabId>('upi');
  const [tabDirection, setTabDirection] = useState<number>(1);
  const [dipShakeTick, setDipShakeTick] = useState<number>(0);
  const [vaultPulseTick, setVaultPulseTick] = useState<number>(0);
  const [isAiEvaluating, setIsAiEvaluating] = useState<boolean>(false);

  const [language, setLanguage] = useState<Language>('en');
  const [roundUpRange, setRoundUpRange] = useState<number>(10);
  const [activeUserId, setActiveUserId] = useState<string>('user-suraj');
  const [activeUserRole, setActiveUserRole] = useState<'owner' | 'customer'>(() =>
    authSession?.role === 'owner' || authSession?.userId === 'user-suraj' ? 'owner' : 'customer'
  );
  const [activeUserName, setActiveUserName] = useState<string>('Suraj Kumar');
  const [activeUserPhone, setActiveUserPhone] = useState<string>('+91 98450 11223');
  const [activeUserUpi, setActiveUserUpi] = useState<string>('neev.suraj@paytm');
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([
    {
      id: 'bank-sbi-user-suraj',
      bankName: 'State Bank of India',
      accountNumberMasked: '•••• 4821',
      ifsc: 'SBIN0004120',
      holderName: 'Suraj Kumar',
      isPrimary: true,
    },
    {
      id: 'bank-hdfc-user-suraj',
      bankName: 'HDFC Bank',
      accountNumberMasked: '•••• 9104',
      ifsc: 'HDFC0001234',
      holderName: 'Suraj Kumar',
      isPrimary: false,
    },
  ]);
  const [isProfileQrOpen, setIsProfileQrOpen] = useState<boolean>(false);
  const [showIosMobile, setShowIosMobile] = useState<boolean>(false);
  const [uiTemplate, setUiTemplate] = useState<UiTemplateId>(() => {
    try {
      const saved = window.localStorage.getItem(UI_TEMPLATE_STORAGE_KEY);
      if (saved === 'editorial' || saved === 'noir' || saved === 'swiss' || saved === 'royal') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'editorial';
  });
  const [showTemplatePicker, setShowTemplatePicker] = useState<boolean>(false);
  const activeTemplateMeta = getUiTemplateMeta(uiTemplate);

  const handleSelectUiTemplate = (nextId: UiTemplateId) => {
    setUiTemplate(nextId);
    try {
      window.localStorage.setItem(UI_TEMPLATE_STORAGE_KEY, nextId);
    } catch {
      // ignore storage errors
    }
  };
  const [splitState, setSplitState] = useState<SplitStatePayload>(DEFAULT_DEMO_SPLITS);
  const [splitOnPayEnabled, setSplitOnPayEnabled] = useState<boolean>(true);
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<'week' | 'month'>('month');
  const [leaderboard, setLeaderboard] = useState<LeaderboardPayload>(DEFAULT_DEMO_LEADERBOARD);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(() => {
    try {
      const code = new URLSearchParams(window.location.search).get('invite');
      return code ? code.trim().toUpperCase() : null;
    } catch {
      return null;
    }
  });
  const [inviteJoinNotice, setInviteJoinNotice] = useState<string | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<{
    data: ReceiptData;
    animate: boolean;
  } | null>(null);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [dbUsersCount, setDbUsersCount] = useState<number>(3);
  const [dbHydrated, setDbHydrated] = useState<boolean>(false);
  const {
    principal,
    setPrincipal,
    goldValue,
    setGoldValue,
    equityValue,
    setEquityValue,
    currentValue: totalBalance,
    netGain: monthlyGain,
    allTimeProfit: profit,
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
    todayNetChange,
    todayNiftyImpactRs,
    todayGoldImpactRs,
    resetVault,
  } = useVaultStore();

  const [recentSweeps, setRecentSweeps] = useState<SweepTransaction[]>(INITIAL_SWEEPS);

  // Daily Spends & Monthly Spend/Save Targets
  const [dailySpends, setDailySpends] = useState<DailySpendItem[]>(INITIAL_DAILY_SPENDS);
  const [monthlySpendTarget, setMonthlySpendTarget] = useState<number>(18000);
  const [monthlySaveTarget, setMonthlySaveTarget] = useState<number>(3500);
  const [monthlyBaseSpend, setMonthlyBaseSpend] = useState<number>(9420);
  const [monthlySavedAmount, setMonthlySavedAmount] = useState<number>(1850);

  // Trader Mode State
  const [holdings, setHoldings] = useState<StockHolding[]>(INITIAL_STOCK_HOLDINGS);
  const [tradingCash, setTradingCash] = useState<number>(25000);
  const [stockOrders, setStockOrders] = useState<StockOrderRecord[]>([
    {
      id: 'ord-init-1',
      symbol: 'NIFTYBEES',
      side: 'BUY',
      qty: 12,
      price: 268.5,
      total: 3222,
      orderType: 'MARKET',
      timestamp: 'Yesterday',
    },
  ]);

  const [showInterventionModal, setShowInterventionModal] = useState<boolean>(false);
  const [isHowToUseOpen, setIsHowToUseOpen] = useState<boolean>(false);
  const [isThinking, setIsThinking] = useState<boolean>(false);

  // Floating Neev Chatbot State
  const [isSahayakOpen, setIsSahayakOpen] = useState<boolean>(false);
  const [hasUnreadNudge, setHasUnreadNudge] = useState<boolean>(false);

  // 7-day animated micro-sweep state
  const [isSimulating7Days, setIsSimulating7Days] = useState<boolean>(false);
  const [sim7DayStep, setSim7DayStep] = useState<number>(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      text: 'Namaste! I am Neev, your calm wealth assistant. 80% of your vault is anchored in Digital Gold & Liquid Funds — ask me anything without jargon!',
      language: 'en',
      timestamp: formatTimeNow(),
    },
  ]);

  const [latestDecision, setLatestDecision] = useState<NeevAIDecision>(() =>
    computeLocalNeevDecision({
      goldPct: 80,
      equityPct: 20,
      marketRegime: 'calm',
      niftyChangePct: 0.4,
      goldChangePct: 0.2,
      netPortfolioTodayRs: 34,
      profitAvailableRs: INITIAL_PORTFOLIO.profit,
      principalRs: INITIAL_PORTFOLIO.principal,
      telemetry: {
        appOpensToday: 1,
        withdrawClicks: 0,
        calmDepositsCount: 0,
        panicWithdrawalsCount: 0,
        trustDays: 68,
        lastActionLabel: 'Session started',
      },
      language: 'en',
      level: 1,
    })
  );

  const [logs, setLogs] = useState<AiLogEntry[]>([
    {
      id: 'log-init',
      time: formatTimeNow(),
      trigger: 'Neev AI Initialized',
      summary:
        'Comfort Ratio set to 80% Suraksha Vault (Gold/Liquid) : 20% Vikas Engine (Nifty 50).',
      anxietyScore: 14,
      splitLabel: '80:20',
      source: 'local-engine',
    },
  ]);

  // AI Features 1, 2, 3 State
  const [nudgeMuted, setNudgeMuted] = useState<boolean>(false);
  const [isNudgeSheetOpen, setIsNudgeSheetOpen] = useState<boolean>(false);
  const [nudgePendingPay, setNudgePendingPay] = useState<{
    amount: number;
    merchant: string;
    category: string;
    proceed: () => void;
  } | null>(null);
  const [explainingTx, setExplainingTx] = useState<SweepTransaction | null>(null);

  const appendLog = useCallback(
    (trigger: string, summary: string, decision: NeevAIDecision) => {
      const entry: AiLogEntry = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: formatTimeNow(),
        trigger,
        summary,
        anxietyScore: decision.anxiety_score,
        splitLabel: `${decision.recommended_gold_pct}:${decision.recommended_equity_pct}`,
        source: decision.source,
      };
      setLogs((prev) => [entry, ...prev.slice(0, 19)]);
      if (dbHydrated) {
        void fetch('/api/db/ai-log', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: activeUserId, log: entry }),
        }).catch(() => {});
      }
    },
    [activeUserId, dbHydrated]
  );

  const loadUserFromDb = useCallback(async (userId: string) => {
    try {
      const res = await fetch(`/api/db/state?userId=${encodeURIComponent(userId)}`);
      if (!res.ok) return;
      const data = await res.json();
      const nextRole: 'owner' | 'customer' =
        data.user.role === 'owner' || data.user.id === 'user-suraj' ? 'owner' : 'customer';
      setActiveUserId(data.user.id);
      setActiveUserRole(nextRole);
      setActiveUserName(data.user.name);
      if (nextRole !== 'owner') {
        setActiveScreen((prev) => (prev === 'database' ? 'upi' : prev));
      }
      setActiveUserPhone(data.user.phone || '+91 98450 11223');
      setActiveUserUpi(data.user.upiHandle || 'neev.suraj@paytm');
      setLanguage((data.user.language as Language) || 'en');
      if (data.bankAccounts?.length) setBankAccounts(data.bankAccounts);
      if (Array.isArray(data.tickets)) setTickets(data.tickets);
      setPrincipal(data.portfolio.principal);
      setGoldValue(data.portfolio.goldValue);
      setEquityValue(data.portfolio.equityValue);
      setLevel(data.portfolio.level);
      setMarketRegime(data.portfolio.marketRegime);
      setCrashDelta(data.portfolio.crashDelta);
      setMonthlySpendTarget(data.portfolio.monthlySpendTarget);
      setMonthlySaveTarget(data.portfolio.monthlySaveTarget);
      setMonthlyBaseSpend(data.portfolio.monthlyBaseSpend);
      setMonthlySavedAmount(data.portfolio.monthlySavedAmount);
      setTradingCash(data.portfolio.tradingCash);
      setNudgeMuted(Boolean(data.portfolio.nudgeMuted));
      setTelemetry(data.telemetry);
      setRecentSweeps(data.transactions || []);
      setDailySpends(data.dailySpends || []);
      setHoldings(data.holdings || []);
      setStockOrders(data.stockOrders || []);
      if (data.aiLogs?.length) setLogs(data.aiLogs);
      if (data.stats?.users) setDbUsersCount(data.stats.users);

      try {
        const splitRes = await fetch(
          `/api/db/splits?userId=${encodeURIComponent(data.user.id || userId)}`
        );
        if (splitRes.ok) {
          const splitData = (await splitRes.json()) as SplitStatePayload;
          if (splitData.friends?.length || splitData.groups?.length || splitData.sentSplits?.length) {
            setSplitState(splitData);
          }
        }
      } catch {
        // ignore split hydration error
      }

      try {
        const lbRes = await fetch(
          `/api/db/leaderboard?userId=${encodeURIComponent(data.user.id || userId)}&period=month`
        );
        if (lbRes.ok) {
          const lbData = (await lbRes.json()) as LeaderboardPayload;
          if (lbData.entries?.length) {
            setLeaderboard(lbData);
          }
        }
      } catch {
        // ignore leaderboard hydration error
      }

      setAuthSession((prev) => {
        if (!prev) return prev;
        const next: AuthSession = {
          ...prev,
          userId: data.user.id,
          name: data.user.name,
          phone: data.user.phone || '+91 98450 11223',
          upiHandle: data.user.upiHandle || 'neev.suraj@paytm',
          role: nextRole,
        };
        try {
          window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    } finally {
      setDbHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!authSession?.userId) return;
    setDbHydrated(false);
    void loadUserFromDb(authSession.userId);
  }, [authSession?.userId, loadUserFromDb]);

  const handleLoginSuccess = useCallback(
    (session: AuthSession) => {
      try {
        window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      } catch {
        // ignore storage quota errors
      }
      if (pendingInviteCode) {
        void fetch('/api/db/leaderboard/accept', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: pendingInviteCode, userId: session.userId }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => {
            if (d?.ok) {
              setLeaderboard({ entries: d.entries || [], invites: d.invites || [] });
              setInviteJoinNotice(
                `Joined ${d.inviterName || "your friend's"} Savings Leaderboard via invite link!`
              );
              setPendingInviteCode(null);
              try {
                window.history.replaceState({}, '', window.location.pathname);
              } catch {
                // ignore history errors
              }
            }
          })
          .catch(() => {});
        setActiveScreen('leaderboard');
      } else {
        setActiveScreen('upi');
      }
      setActiveTab('upi');
      setAuthSession(session);
    },
    [pendingInviteCode]
  );

  const handleLogout = useCallback(() => {
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setDbHydrated(false);
    setAuthSession(null);
  }, []);

  // Persist portfolio & telemetry changes back to SQLite WAL database
  useEffect(() => {
    if (!dbHydrated) return;
    const timer = window.setTimeout(() => {
      void fetch('/api/db/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: activeUserId,
          language,
          portfolio: {
            principal,
            goldValue,
            equityValue,
            level,
            marketRegime,
            crashDelta,
            monthlySpendTarget,
            monthlySaveTarget,
            monthlySavedAmount,
            tradingCash,
          },
          telemetry,
        }),
      }).catch(() => {});
    }, 220);
    return () => window.clearTimeout(timer);
  }, [
    activeUserId,
    crashDelta,
    dbHydrated,
    equityValue,
    goldValue,
    language,
    level,
    marketRegime,
    monthlySaveTarget,
    monthlySavedAmount,
    monthlySpendTarget,
    principal,
    telemetry,
    tradingCash,
  ]);

  const evaluateAI = useCallback(
    async (
      overrides?: Partial<{
        regime: MarketRegime;
        nextTelemetry: TelemetryState;
        nextLang: Language;
        nextLevel: PortfolioLevel;
        nextGoldVal: number;
        nextEquityVal: number;
        nextPrincipal: number;
        logTrigger: string;
        logSummary: string;
      }>
    ) => {
      const regime = overrides?.regime ?? marketRegime;
      const nextTelemetry = overrides?.nextTelemetry ?? telemetry;
      const nextLang = overrides?.nextLang ?? language;
      const nextLevel = overrides?.nextLevel ?? level;
      const gVal = overrides?.nextGoldVal ?? goldValue;
      const eVal = overrides?.nextEquityVal ?? equityValue;
      const pVal = overrides?.nextPrincipal ?? principal;
      const tot = Math.max(0, gVal + eVal);
      const prof = Math.max(0, tot - pVal);

      const currentSplit =
        regime === 'crash'
          ? { goldPct: 90, equityPct: 10 }
          : nextLevel === 2
          ? { goldPct: 65, equityPct: 35 }
          : { goldPct: 80, equityPct: 20 };

      const niftyChangePct = regime === 'crash' ? -4.0 : 0.4;
      const goldChangePct = regime === 'crash' ? 0.6 : 0.2;
      const netToday =
        regime === 'crash'
          ? Math.round(gVal * 0.006) +
            INITIAL_PORTFOLIO.baseCalmGainToday -
            Math.round(eVal * 0.04)
          : 34;

      setIsAiEvaluating(true);
      const decision = await getNeevAI({
        goldPct: currentSplit.goldPct,
        equityPct: currentSplit.equityPct,
        marketRegime: regime,
        niftyChangePct,
        goldChangePct,
        netPortfolioTodayRs: netToday,
        profitAvailableRs: prof,
        principalRs: pVal,
        telemetry: nextTelemetry,
        language: nextLang,
        level: nextLevel,
      });
      setIsAiEvaluating(false);

      setLatestDecision(decision);
      if (overrides?.logTrigger && overrides?.logSummary) {
        appendLog(overrides.logTrigger, overrides.logSummary, decision);
      }
      return decision;
    },
    [
      appendLog,
      equityValue,
      goldValue,
      language,
      level,
      marketRegime,
      principal,
      telemetry,
    ]
  );

  useEffect(() => {
    void evaluateAI();
  }, [language]); // eslint-disable-line react-hooks/exhaustive-deps

  const pushSahayakContextNudge = useCallback(
    (decision: NeevAIDecision, currentProfit: number, lang: Language, openDrawer: boolean) => {
      const profitNum = Math.round(currentProfit);
      const chips = [
        {
          id: 'keep-growing' as const,
          label: lang === 'kn' ? 'ಮುಂದುವರಿಸಿ (Keep Growing)' : 'Keep Growing',
        },
        ...(profitNum > 0
          ? [
              {
                id: 'withdraw-profit' as const,
                label:
                  lang === 'kn'
                    ? `₹${profitNum} ಲಾಭ ಮಾತ್ರ ಪಡೆಯಿರಿ`
                    : `Withdraw ₹${profitNum} Profit Only`,
              },
            ]
          : []),
      ];

      setChatMessages((prev) => [
        ...prev,
        {
          id: `nudge-${Date.now()}`,
          role: 'assistant',
          text: decision.nudge_message,
          language: lang,
          timestamp: formatTimeNow(),
          chips,
        },
      ]);

      if (openDrawer) {
        setIsSahayakOpen(true);
        setHasUnreadNudge(false);
      } else {
        setHasUnreadNudge(true);
      }
    },
    []
  );

  const tabOrder: TabId[] = ['upi', 'dashboard', 'copilot', 'graduate'];

  const handleSelectSideScreen = (id: SidebarScreenId) => {
    if (id === 'database' && activeUserRole !== 'owner') {
      setActiveScreen('upi');
      setActiveTab('upi');
      return;
    }
    setActiveScreen(id);
    if (id !== 'upi') {
      setActiveReceipt(null);
    }
    if (id === 'upi' || id === 'dashboard' || id === 'copilot' || id === 'graduate') {
      const curIdx = tabOrder.indexOf(activeTab);
      const nextIdx = tabOrder.indexOf(id);
      setTabDirection(nextIdx >= curIdx ? 1 : -1);
      setActiveTab(id);
    }
  };

  const switchPhoneTab = (next: TabId) => {
    const curIdx = tabOrder.indexOf(activeTab);
    const nextIdx = tabOrder.indexOf(next);
    setTabDirection(nextIdx >= curIdx ? 1 : -1);
    setActiveTab(next);
    setActiveScreen(next);
  };

  const persistTx = useCallback(
    (tx: SweepTransaction) => {
      if (!dbHydrated) return;
      void fetch('/api/db/transaction', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: activeUserId, transaction: tx }),
      }).catch(() => {});
    },
    [activeUserId, dbHydrated]
  );

  const persistSpend = useCallback(
    (spend: DailySpendItem) => {
      if (!dbHydrated) return;
      void fetch('/api/db/spend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: activeUserId, spend }),
      }).catch(() => {});
    },
    [activeUserId, dbHydrated]
  );

  const handleExecutePayment = ({
    merchant,
    recipientUpi,
    recipientUserId,
    billAmount,
    roundUpAmount,
    enableRoundUp,
    showReceipt = true,
  }: {
    merchant: string;
    recipientUpi?: string;
    recipientUserId?: string;
    billAmount: number;
    roundUpAmount: number;
    enableRoundUp: boolean;
    showReceipt?: boolean;
  }) => {
    const newSpend: DailySpendItem = {
      id: makeId('sp-upi'),
      title: `UPI: ${merchant}`,
      category: merchant.toLowerCase().includes('uber')
        ? 'Commute'
        : merchant.toLowerCase().includes('kirana')
        ? 'Groceries'
        : 'Food & Tea',
      amount: billAmount,
      dateLabel: 'Today',
    };
    setDailySpends((prev) => [newSpend, ...prev]);
    persistSpend(newSpend);

    if (recipientUserId && recipientUserId !== activeUserId && billAmount > 0) {
      void fetch('/api/db/transfer-credit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientUserId,
          senderUserId: activeUserId,
          senderName: activeUserName,
          senderUpi: activeUserUpi,
          amount: billAmount,
        }),
      }).catch(() => {});
    }

    const openReceiptForTx = (tx: SweepTransaction) => {
      if (!showReceipt) {
        unlockSpeechAndSound();
        playPaymentSuccessSound({
          totalPaid: tx.billAmount + tx.sweptAmount,
          sweptAmount: tx.sweptAmount,
          merchant: tx.merchant,
        });
        return;
      }
      unlockSpeechAndSound();
      playPaymentProcessingSound();
      const bank = bankAccounts.find((b) => b.isPrimary) ?? bankAccounts[0];
      const digits = activeUserPhone.replace(/\D/g, '').slice(-4) || '1223';
      setActiveReceipt({
        animate: true,
        data: {
          id: tx.id,
          merchant: tx.merchant,
          recipientUpi: recipientUpi || `${tx.merchant.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}@paytm`,
          category: tx.category || 'Services',
          billAmount: tx.billAmount,
          sweptAmount: tx.sweptAmount,
          totalPaid: tx.billAmount + tx.sweptAmount,
          goldAdded: tx.goldAdded,
          equityAdded: tx.equityAdded,
          goldPctUsed: tx.goldPctUsed,
          equityPctUsed: tx.equityPctUsed,
          senderName: activeUserName,
          senderUpiMasked: `******${digits}@paytm`,
          senderBankLabel: bank
            ? `${bank.bankName} - ${bank.accountNumberMasked.slice(-4)}`
            : 'State Bank of India - 4821',
          paidAtLabel: formatReceiptDateTime(),
          upiRefNo: makeUpiRefNo(),
        },
      });
    };

    const autoSplitGroup = splitState.groups.find((g) => g.autoSplit) || null;
    if (autoSplitGroup && splitOnPayEnabled && billAmount > 0 && showReceipt) {
      void fetch('/api/db/splits/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: activeUserId,
          groupId: autoSplitGroup.id,
          merchant,
          totalAmount: billAmount,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.ok) {
            setSplitState({
              friends: d.friends,
              groups: d.groups,
              sentSplits: d.sentSplits,
              incomingRequests: d.incomingRequests,
            });
          }
        })
        .catch(() => {});
    }

    if (!enableRoundUp || roundUpAmount <= 0) {
      const tx: SweepTransaction = {
        id: makeId('tx'),
        merchant,
        category: 'UPI Payment',
        billAmount,
        sweptAmount: 0,
        goldAdded: 0,
        equityAdded: 0,
        goldPctUsed: activeSplit.goldPct,
        equityPctUsed: activeSplit.equityPct,
        timestamp: formatTimeNow(),
        type: 'upi-only',
      };
      setRecentSweeps((prev) => [tx, ...prev]);
      persistTx(tx);
      openReceiptForTx(tx);
      void evaluateAI({
        logTrigger: 'UPI Payment (No Sweep)',
        logSummary: `Paid ₹${billAmount} to ${merchant}; round-up toggle was OFF.`,
      });
      return;
    }

    const { goldPct, equityPct } = activeSplit;
    const goldAdd = Number(((roundUpAmount * goldPct) / 100).toFixed(1));
    const equityAdd = Number((roundUpAmount - goldAdd).toFixed(1));

    const nextGold = Number((goldValue + goldAdd).toFixed(1));
    const nextEquity = Number((equityValue + equityAdd).toFixed(1));
    const nextPrincipal = Number((principal + roundUpAmount).toFixed(1));
    const nextCalmCount = telemetry.calmDepositsCount + 1;
    const nextTrustDays = Math.min(90, telemetry.trustDays + 7);

    const nextTelemetry: TelemetryState = {
      ...telemetry,
      calmDepositsCount: nextCalmCount,
      trustDays: nextTrustDays,
      daysSinceLastDeposit: 0,
      lastActionLabel: `Paid ₹${billAmount}, ₹${roundUpAmount} swept: ₹${goldAdd} to Gold, ₹${equityAdd} to Nifty`,
    };

    setGoldValue(nextGold);
    setEquityValue(nextEquity);
    setPrincipal(nextPrincipal);
    setMonthlySavedAmount((s) => s + roundUpAmount);
    setLeaderboard((prev) => ({
      ...prev,
      entries: prev.entries.map((entry) =>
        entry.isSelf
          ? {
              ...entry,
              weeklySaved: entry.weeklySaved + roundUpAmount,
              monthlySaved: entry.monthlySaved + roundUpAmount,
              trustDays: nextTrustDays,
              totalVault: Math.round(nextGold + nextEquity),
            }
          : entry
      ),
    }));
    setVaultPulseTick((t) => t + 1);
    setTelemetry(nextTelemetry);

    const tx: SweepTransaction = {
      id: makeId('tx'),
      merchant,
      category: 'UPI Round-Up',
      billAmount,
      sweptAmount: roundUpAmount,
      goldAdded: goldAdd,
      equityAdded: equityAdd,
      goldPctUsed: goldPct,
      equityPctUsed: equityPct,
      timestamp: 'Just now',
      type: 'upi-sweep',
    };
    setRecentSweeps((prev) => [tx, ...prev]);
    persistTx(tx);
    openReceiptForTx(tx);

    void evaluateAI({
      nextTelemetry,
      nextGoldVal: nextGold,
      nextEquityVal: nextEquity,
      nextPrincipal,
      logTrigger: `Auto-Sweep +₹${roundUpAmount}`,
      logSummary: `Paid ₹${billAmount} to ${merchant}. Split ${goldPct}:${equityPct} → +₹${goldAdd} Gold/Liquid, +₹${equityAdd} Nifty 50. Calm streak: ${nextCalmCount}/3.`,
    });
  };

  const handleSimulate7Days = () => {
    if (isSimulating7Days) return;
    unlockSpeechAndSound();
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];

    setIsSimulating7Days(true);
    setSim7DayStep(0);

    const { goldPct, equityPct } = activeSplit;
    let runningGold = goldValue;
    let runningEquity = equityValue;
    let runningPrincipal = principal;
    let runningCalm = telemetry.calmDepositsCount;
    let runningTrust = telemetry.trustDays;

    SEVEN_DAY_UPI_SWEEPS.forEach((item, idx) => {
      const timerId = window.setTimeout(() => {
        const gAdd = Number(((item.roundUpAmount * goldPct) / 100).toFixed(1));
        const eAdd = Number((item.roundUpAmount - gAdd).toFixed(1));
        runningGold = Number((runningGold + gAdd).toFixed(1));
        runningEquity = Number((runningEquity + eAdd).toFixed(1));
        runningPrincipal = Number((runningPrincipal + item.roundUpAmount).toFixed(1));
        runningCalm += 1;
        runningTrust = Math.min(90, runningTrust + 7);

        const nextTelemetry: TelemetryState = {
          ...telemetry,
          calmDepositsCount: runningCalm,
          trustDays: runningTrust,
          daysSinceLastDeposit: 0,
          lastActionLabel: `Day ${idx + 1}: +₹${item.roundUpAmount} swept`,
        };

        setGoldValue(runningGold);
        setEquityValue(runningEquity);
        setPrincipal(runningPrincipal);
        setMonthlySavedAmount((s) => s + item.roundUpAmount);
        setVaultPulseTick((t) => t + 1);
        const spendItem: DailySpendItem = {
          id: `sp-7d-${Date.now()}-${idx}`,
          title: item.merchant,
          category: item.category,
          amount: item.billAmount,
          dateLabel: item.day,
        };
        setDailySpends((prev) => [spendItem, ...prev]);
        persistSpend(spendItem);
        setTelemetry(nextTelemetry);
        setSim7DayStep(idx + 1);

        const txItem: SweepTransaction = {
          id: `7day-${Date.now()}-${idx}`,
          merchant: item.merchant,
          category: item.category,
          billAmount: item.billAmount,
          sweptAmount: item.roundUpAmount,
          goldAdded: gAdd,
          equityAdded: eAdd,
          goldPctUsed: goldPct,
          equityPctUsed: equityPct,
          timestamp: item.day,
          type: 'upi-sweep',
        };
        setRecentSweeps((prev) => [txItem, ...prev]);
        persistTx(txItem);
        playCoinGeneratedSound(1);

        if (idx === SEVEN_DAY_UPI_SWEEPS.length - 1) {
          setIsSimulating7Days(false);
          playPaymentSuccessSound({ totalPaid: 168, sweptAmount: 168, merchant: '7-Day Sweeps' });
          void evaluateAI({
            nextTelemetry,
            nextGoldVal: runningGold,
            nextEquityVal: runningEquity,
            nextPrincipal: runningPrincipal,
            logTrigger: '7-Day UPI Micro-Sweeps (+₹168)',
            logSummary: `Streamed 7 daily UPI round-ups (₹12–₹45) at ${goldPct}:${equityPct} into vault. Level 2 unlocked!`,
          });
        }
      }, idx * 240);

      timersRef.current.push(timerId);
    });
  };

  const handleToggleMarketCrash = async () => {
    if (marketRegime === 'calm') {
      const niftyDrop = -Math.round(equityValue * 0.04);
      const goldGain = Math.round(goldValue * 0.006);

      const nextGold = goldValue + goldGain;
      const nextEquity = Math.max(0, equityValue + niftyDrop);
      const nextTelemetry: TelemetryState = {
        ...telemetry,
        appOpensToday: Math.max(telemetry.appOpensToday, 4),
        lastActionLabel: 'Simulated -4% Market Dip',
      };

      setMarketRegime('crash');
      setCrashDelta({ gold: goldGain, equity: niftyDrop });
      setGoldValue(nextGold);
      setEquityValue(nextEquity);
      setTelemetry(nextTelemetry);
      setDipShakeTick((t) => t + 1);

      const decision = await evaluateAI({
        regime: 'crash',
        nextTelemetry,
        nextGoldVal: nextGold,
        nextEquityVal: nextEquity,
        logTrigger: 'Volatility Shield Triggered',
        logSummary: `Nifty -4.0% (${niftyDrop}) absorbed by Gold/Liquid +0.6% (+₹${goldGain} + daily buffer = +₹${
          goldGain + INITIAL_PORTFOLIO.baseCalmGainToday + niftyDrop
        } green). Future round-ups shifted to 90:10.`,
      });

      if (isPhoneStage) {
        pushSahayakContextNudge(
          decision,
          Math.max(0, nextGold + nextEquity - principal),
          language,
          true
        );
      }
    } else {
      const hasBalance = totalBalance > 0;
      const nextGold = hasBalance ? Math.max(0, goldValue - crashDelta.gold) : 0;
      const nextEquity = hasBalance ? Math.max(0, equityValue - crashDelta.equity) : 0;
      const nextTelemetry: TelemetryState = {
        ...telemetry,
        appOpensToday: 1,
        withdrawClicks: 0,
        lastActionLabel: 'Market Cooled Down',
      };

      setMarketRegime('calm');
      setGoldValue(nextGold);
      setEquityValue(nextEquity);
      setCrashDelta({ gold: 0, equity: 0 });
      setTelemetry(nextTelemetry);

      await evaluateAI({
        regime: 'calm',
        nextTelemetry,
        nextGoldVal: nextGold,
        nextEquityVal: nextEquity,
        logTrigger: 'Market Cooled Down',
        logSummary: `Volatility normalized. Comfort Ratio restored to ${
          level === 2 ? '65:35' : '80:20'
        }.`,
      });
    }
  };

  const handleSimulateAppCheck = () => {
    const nextTelemetry: TelemetryState = {
      ...telemetry,
      appOpensToday: telemetry.appOpensToday + 1,
      lastActionLabel: 'Repeated app check detected',
    };
    setTelemetry(nextTelemetry);
    void evaluateAI({
      nextTelemetry,
      logTrigger: 'Behavioral Check-In',
      logSummary: `User opened app ${nextTelemetry.appOpensToday}x in 10 mins. Anxiety score recalculated.`,
    });
  };

  const handleTriggerWithdrawAll = async () => {
    const nextTelemetry: TelemetryState = {
      ...telemetry,
      appOpensToday: Math.max(telemetry.appOpensToday, 4),
      withdrawClicks: telemetry.withdrawClicks + 1,
      lastActionLabel: 'Tapped Withdraw All Money',
    };
    setTelemetry(nextTelemetry);
    const decision = await evaluateAI({
      nextTelemetry,
      logTrigger: 'Panic-Shield Intercepted',
      logSummary: `Intercepted "Withdraw All" tap (opens: ${nextTelemetry.appOpensToday}, clicks: ${nextTelemetry.withdrawClicks}). Neev & Intervention Modal activated.`,
    });
    setShowInterventionModal(true);
    pushSahayakContextNudge(decision, profit, language, false);
  };

  const handleStayInvested = () => {
    const nextTelemetry: TelemetryState = {
      ...telemetry,
      withdrawClicks: 0,
      lastActionLabel: 'Stayed invested via Panic-Shield',
    };
    setTelemetry(nextTelemetry);
    setShowInterventionModal(false);
    setChatMessages((prev) => [
      ...prev,
      {
        id: `stay-${Date.now()}`,
        role: 'assistant',
        text:
          language === 'kn'
            ? 'ಚೆನ್ನಾಗಿದೆ! ನೀವು ಹೂಡಿಕೆಯಲ್ಲಿ ಉಳಿದಿರುವಿರಿ — ನಿಮ್ಮ 80% ಸುರಕ್ಷಾ ವಾಲ್ಟ್ ನಿಮ್ಮ ಹಣವನ್ನು ಸ್ಥಿರವಾಗಿ ಇರಿಸುತ್ತದೆ.'
            : language === 'hinglish'
            ? 'Bahut badhiya! Aapne panic sell nahi kiya — aapka Gold anchor aur Nifty 50 ab long-term growth ke liye kaam karta rahega.'
            : 'Great choice staying invested. Your Suraksha Vault anchor stays steady while Nifty 50 recovers over time.',
        language,
        timestamp: formatTimeNow(),
      },
    ]);
    void evaluateAI({
      nextTelemetry,
      logTrigger: 'Panic-Shield Choice: Stay Invested',
      logSummary: `User chose "Stay invested" inside Panic-Shield friction modal. Trust streak (${telemetry.trustDays} days) preserved.`,
    });
  };

  const handleWithdrawQuarter = () => {
    if (totalBalance <= 0) return;
    const withdrawnAmount = Math.round(totalBalance * 0.25);
    const nextGold = Number((goldValue * 0.75).toFixed(1));
    const nextEquity = Number((equityValue * 0.75).toFixed(1));
    const nextPrincipal = Number((principal * 0.75).toFixed(1));
    const nextTelemetry: TelemetryState = {
      ...telemetry,
      withdrawClicks: 0,
      lastActionLabel: `Withdrew 25% (₹${withdrawnAmount.toLocaleString('en-IN')}) calmly`,
    };

    setGoldValue(nextGold);
    setEquityValue(nextEquity);
    setPrincipal(nextPrincipal);
    setTelemetry(nextTelemetry);
    setShowInterventionModal(false);

    const quarterTx: SweepTransaction = {
      id: `quarter-exit-${Date.now()}`,
      merchant: '25% Partial Withdrawal to Bank',
      category: 'Calm Partial Exit',
      billAmount: withdrawnAmount,
      sweptAmount: 0,
      goldAdded: 0,
      equityAdded: 0,
      goldPctUsed: activeSplit.goldPct,
      equityPctUsed: activeSplit.equityPct,
      timestamp: 'Just now',
      type: 'profit-exit',
    };
    setRecentSweeps((prev) => [quarterTx, ...prev]);
    persistTx(quarterTx);

    setChatMessages((prev) => [
      ...prev,
      {
        id: `quarter-done-${Date.now()}`,
        role: 'assistant',
        text: `Processed ₹${withdrawnAmount.toLocaleString('en-IN')} (25% partial withdrawal) to your bank. 75% (₹${Math.round(
          nextGold + nextEquity
        ).toLocaleString('en-IN')}) remains invested for your goals.`,
        language,
        timestamp: formatTimeNow(),
      },
    ]);

    void evaluateAI({
      nextTelemetry,
      nextGoldVal: nextGold,
      nextEquityVal: nextEquity,
      nextPrincipal,
      logTrigger: 'Panic-Shield Choice: Withdraw 25%',
      logSummary: `User chose "Withdraw only 25%" (₹${withdrawnAmount}), keeping 75% invested in My Vault.`,
    });
  };

  const handleRemindLater = () => {
    const nextTelemetry: TelemetryState = {
      ...telemetry,
      withdrawClicks: 0,
      lastActionLabel: '24-hour cooling reminder scheduled',
    };
    setTelemetry(nextTelemetry);
    setShowInterventionModal(false);
    setChatMessages((prev) => [
      ...prev,
      {
        id: `remind-${Date.now()}`,
        role: 'assistant',
        text:
          language === 'kn'
            ? '24 ಗಂಟೆಗಳ ರಿಮೈಂಡರ್ ಸೆಟ್ ಆಗಿದೆ. ಮಾರುಕಟ್ಟೆ ಶಾಂತವಾದ ನಂತರ ನಾವು ಮತ್ತೆ ಪರಿಶೀಲಿಸೋಣ.'
            : language === 'hinglish'
            ? '24 ghante ka calm reminder set ho gaya hai. Kal market stable hone par phir review karenge.'
            : '24-hour cooling reminder set. Giving dips one night to settle helps avoid locking in temporary losses.',
        language,
        timestamp: formatTimeNow(),
      },
    ]);
    void evaluateAI({
      nextTelemetry,
      logTrigger: 'Panic-Shield Choice: Remind in 24 Hours',
      logSummary: 'User paused withdrawal decision for 24 hours instead of panic selling.',
    });
  };

  const handleWithdrawProfitOnly = () => {
    if (profit <= 0) return;
    const withdrawnProfit = Math.round(profit);
    const gRatio = totalBalance > 0 ? goldValue / totalBalance : 0.8;
    const gDeduct = Math.round(profit * gRatio);
    const eDeduct = Math.round(profit - gDeduct);

    const nextGold = Math.max(0, goldValue - gDeduct);
    const nextEquity = Math.max(0, equityValue - eDeduct);
    const nextTelemetry: TelemetryState = {
      ...telemetry,
      withdrawClicks: 0,
      lastActionLabel: `Withdrew ₹${withdrawnProfit} profit only`,
    };

    setGoldValue(nextGold);
    setEquityValue(nextEquity);
    setTelemetry(nextTelemetry);

    const exitTx: SweepTransaction = {
      id: `exit-${Date.now()}`,
      merchant: 'Profit Withdrawal to Bank',
      category: 'Smart Profit Exit',
      billAmount: withdrawnProfit,
      sweptAmount: 0,
      goldAdded: 0,
      equityAdded: 0,
      goldPctUsed: activeSplit.goldPct,
      equityPctUsed: activeSplit.equityPct,
      timestamp: 'Just now',
      type: 'profit-exit',
    };
    setRecentSweeps((prev) => [exitTx, ...prev]);
    persistTx(exitTx);

    setChatMessages((prev) => [
      ...prev,
      {
        id: `profit-done-${Date.now()}`,
        role: 'assistant',
        text: `Done! ₹${withdrawnProfit.toLocaleString(
          'en-IN'
        )} profit is on its way to your UPI bank account, while your ₹${Math.round(
          principal
        ).toLocaleString('en-IN')} principal stays invested and growing!`,
        language,
        timestamp: formatTimeNow(),
      },
    ]);

    void evaluateAI({
      nextTelemetry,
      nextGoldVal: nextGold,
      nextEquityVal: nextEquity,
      logTrigger: 'Smart Profit-Only Exit',
      logSummary: `User withdrew ₹${withdrawnProfit} profit and kept ₹${Math.round(
        principal
      )} principal growing! Trust streak preserved.`,
    });
  };

  const handleConfirmFullWithdraw = () => {
    const prevBal = Math.round(totalBalance);
    const nextTelemetry: TelemetryState = {
      ...telemetry,
      calmDepositsCount: 0,
      panicWithdrawalsCount: telemetry.panicWithdrawalsCount + 1,
      trustDays: 10,
      lastActionLabel: 'Full withdrawal executed',
    };
    setGoldValue(0);
    setEquityValue(0);
    setPrincipal(0);
    setLevel(1);
    setTelemetry(nextTelemetry);

    const fullTx: SweepTransaction = {
      id: `full-exit-${Date.now()}`,
      merchant: 'Full Vault Withdrawal',
      category: 'Full Exit',
      billAmount: prevBal,
      sweptAmount: 0,
      goldAdded: 0,
      equityAdded: 0,
      goldPctUsed: activeSplit.goldPct,
      equityPctUsed: activeSplit.equityPct,
      timestamp: 'Just now',
      type: 'profit-exit',
    };
    setRecentSweeps((prev) => [fullTx, ...prev]);
    persistTx(fullTx);

    void evaluateAI({
      nextTelemetry,
      nextLevel: 1,
      nextGoldVal: 0,
      nextEquityVal: 0,
      nextPrincipal: 0,
      logTrigger: 'Panic-Shield Choice: Withdraw Anyway (After 10s Wait)',
      logSummary: 'User completed full withdrawal after the 10-second Panic-Shield countdown. Trust meter reset.',
    });
  };

  const handlePlaceStockOrder = ({
    symbol,
    side,
    qty,
    orderType,
    limitPrice,
  }: {
    symbol: string;
    side: 'BUY' | 'SELL';
    qty: number;
    orderType: 'MARKET' | 'LIMIT';
    limitPrice?: number;
  }): string | null => {
    const stock = INITIAL_TRADER_WATCHLIST.find((s) => s.symbol === symbol);
    if (!stock) return 'Symbol not found';

    const livePrice = getLiveStockPrice(stock, marketRegime);
    const execPrice = orderType === 'LIMIT' && limitPrice ? limitPrice : livePrice;
    const total = Number((execPrice * qty).toFixed(2));

    let nextHoldings = holdings;
    let nextCash = tradingCash;

    if (side === 'BUY') {
      if (total > tradingCash) return 'Insufficient trading margin';
      nextCash = tradingCash - total;
      const existing = holdings.find((h) => h.symbol === symbol);
      if (!existing) {
        nextHoldings = [...holdings, { symbol, qty, avgPrice: execPrice }];
      } else {
        const newQty = existing.qty + qty;
        const newAvg = (existing.qty * existing.avgPrice + total) / newQty;
        nextHoldings = holdings.map((h) =>
          h.symbol === symbol ? { ...h, qty: newQty, avgPrice: newAvg } : h
        );
      }
      setTradingCash(nextCash);
      setHoldings(nextHoldings);
    } else {
      const existing = holdings.find((h) => h.symbol === symbol);
      if (!existing || existing.qty < qty) return `Insufficient ${symbol} shares to sell`;
      nextCash = tradingCash + total;
      nextHoldings = holdings
        .map((h) => (h.symbol === symbol ? { ...h, qty: h.qty - qty } : h))
        .filter((h) => h.qty > 0);
      setTradingCash(nextCash);
      setHoldings(nextHoldings);
    }

    const ord: StockOrderRecord = {
      id: makeId('ord'),
      symbol,
      side,
      qty,
      price: execPrice,
      total,
      orderType,
      timestamp: formatTimeNow(),
    };
    setStockOrders((prev) => [ord, ...prev]);

    const tradeTx: SweepTransaction = {
      id: makeId('trade'),
      merchant: `${side} ${qty} ${symbol}`,
      category: `Trader ${orderType}`,
      billAmount: total,
      sweptAmount: 0,
      goldAdded: 0,
      equityAdded: 0,
      goldPctUsed: activeSplit.goldPct,
      equityPctUsed: activeSplit.equityPct,
      timestamp: 'Just now',
      type: 'stock-trade',
    };
    setRecentSweeps((prev) => [tradeTx, ...prev]);
    persistTx(tradeTx);
    unlockSpeechAndSound();
    playPaymentSuccessSound({ totalPaid: total, sweptAmount: 0, merchant: symbol });

    if (dbHydrated) {
      void fetch('/api/db/trade', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: activeUserId,
          order: ord,
          holdings: nextHoldings,
          tradingCash: nextCash,
        }),
      }).catch(() => {});
    }

    appendLog(
      `Trader ${side} ${symbol}`,
      `${side} ${qty} shares @ ₹${execPrice.toFixed(2)} (₹${Math.round(total).toLocaleString(
        'en-IN'
      )}).`,
      latestDecision
    );
    return null;
  };

  const handleTopUpMargin = (amount: number) => {
    setTradingCash((c) => c + amount);
    appendLog(
      `Trader Margin +₹${amount.toLocaleString('en-IN')}`,
      `Added ₹${amount.toLocaleString('en-IN')} trading margin to NSE wallet.`,
      latestDecision
    );
  };

  const handleAddBankAccount = async (input: {
    bankName: string;
    accountNumber: string;
    ifsc: string;
    holderName: string;
    makePrimary: boolean;
  }) => {
    if (dbHydrated) {
      const res = await fetch('/api/db/banks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: activeUserId, ...input }),
      });
      if (res.ok) {
        const data = await res.json();
        setBankAccounts(data.bankAccounts);
        return;
      }
    }
    const last4 = input.accountNumber.replace(/\D/g, '').slice(-4).padStart(4, '0');
    const newAcc: BankAccount = {
      id: makeId('bank'),
      bankName: input.bankName,
      accountNumberMasked: `•••• ${last4}`,
      ifsc: input.ifsc,
      holderName: input.holderName,
      isPrimary: input.makePrimary,
    };
    setBankAccounts((prev) =>
      input.makePrimary
        ? [newAcc, ...prev.map((b) => ({ ...b, isPrimary: false }))]
        : [...prev, newAcc]
    );
  };

  const handleSetPrimaryBank = async (bankId: string) => {
    if (dbHydrated) {
      const res = await fetch('/api/db/banks/primary', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: activeUserId, bankId }),
      });
      if (res.ok) {
        const data = await res.json();
        setBankAccounts(data.bankAccounts);
        return;
      }
    }
    setBankAccounts((prev) =>
      prev.map((b) => ({ ...b, isPrimary: b.id === bankId }))
    );
  };

  const handleRemoveBank = async (bankId: string) => {
    if (dbHydrated) {
      const res = await fetch(
        `/api/db/banks?userId=${encodeURIComponent(activeUserId)}&id=${encodeURIComponent(
          bankId
        )}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        const data = await res.json();
        setBankAccounts(data.bankAccounts);
        return;
      }
    }
    setBankAccounts((prev) => prev.filter((b) => b.id !== bankId || b.isPrimary));
  };

  const primaryBank = bankAccounts.find((b) => b.isPrimary) ?? bankAccounts[0];
  const issueTransactions = useMemo(
    () => recentSweeps.filter((tx) => tx.status && tx.status !== 'success'),
    [recentSweeps]
  );
  const weeklyOverspendRs = useMemo(() => {
    const weeklyTotal = dailySpends.reduce((acc, s) => acc + s.amount, 0);
    return Math.max(0, Math.round(weeklyTotal - 2600));
  }, [dailySpends]);

  const inspectTransaction = (tx: SweepTransaction) => {
    if (tx.status && tx.status !== 'success') {
      setExplainingTx(tx);
      return;
    }
    const digits = activeUserPhone.replace(/\D/g, '').slice(-4) || '1223';
    setActiveReceipt({
      animate: false,
      data: {
        id: tx.id,
        merchant: tx.merchant,
        recipientUpi: `${tx.merchant
          .toLowerCase()
          .replace(/[^a-z0-9]/g, '')
          .slice(0, 12)}@paytm`,
        category: tx.category || 'Services',
        billAmount: tx.billAmount,
        sweptAmount: tx.sweptAmount,
        totalPaid: tx.billAmount + tx.sweptAmount,
        goldAdded: tx.goldAdded,
        equityAdded: tx.equityAdded,
        goldPctUsed: tx.goldPctUsed,
        equityPctUsed: tx.equityPctUsed,
        senderName: activeUserName,
        senderUpiMasked: `******${digits}@paytm`,
        senderBankLabel: primaryBank
          ? `${primaryBank.bankName} - ${primaryBank.accountNumberMasked.slice(-4)}`
          : 'State Bank of India - 4821',
        paidAtLabel:
          tx.timestamp === 'Just now'
            ? formatReceiptDateTime()
            : `${tx.timestamp} • ${formatReceiptDateTime().split(',')[1] || '17 Dec 2026'}`,
        upiRefNo: makeUpiRefNo(),
      },
    });
    handleSelectSideScreen('upi');
  };

  const handleCreateTicket = async (input: {
    category: string;
    subject: string;
    description: string;
    priority: 'Normal' | 'Urgent';
  }): Promise<string> => {
    const aiReply = generateTicketAutoReply(
      input.category,
      input.subject,
      input.description
    );
    if (dbHydrated) {
      try {
        const res = await fetch('/api/db/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: activeUserId, ...input, aiReply }),
        });
        if (res.ok) {
          const data = await res.json();
          setTickets(data.tickets || []);
          return data.id;
        }
      } catch {
        // fallback below
      }
    }
    const id = `NEEV-${Math.floor(1000 + Math.random() * 9000)}`;
    const newTicket: SupportTicket = {
      id,
      ...input,
      status: 'Open',
      aiReply,
      timestamp: formatTimeNow(),
    };
    setTickets((prev) => [newTicket, ...prev]);
    return id;
  };

  const handleToggleTicketStatus = async (
    ticketId: string,
    nextStatus: 'Open' | 'Resolved'
  ) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, status: nextStatus } : t))
    );
    if (dbHydrated) {
      try {
        const res = await fetch('/api/db/tickets/status', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: activeUserId, ticketId, status: nextStatus }),
        });
        if (res.ok) {
          const data = await res.json();
          setTickets(data.tickets || []);
        }
      } catch {
        // local already updated
      }
    }
  };

  const handleAskHelpChat = async (
    question: string,
    history?: Array<{ role: 'user' | 'assistant'; text: string }>
  ) => {
    const bankLabel = primaryBank
      ? `${primaryBank.bankName} ${primaryBank.accountNumberMasked}`
      : 'State Bank of India •••• 4821';
    return generateWebsiteHelpReply({
      question,
      language,
      goldPct: activeSplit.goldPct,
      equityPct: activeSplit.equityPct,
      totalValue: totalBalance,
      profit,
      marketRegime,
      primaryBankLabel: bankLabel,
      history,
    });
  };

  const handleResetDemo = async () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    setIsSimulating7Days(false);
    setSim7DayStep(0);
    resetVault();
    setRecentSweeps(INITIAL_SWEEPS);
    setDailySpends(INITIAL_DAILY_SPENDS);
    setMonthlySpendTarget(18000);
    setMonthlySaveTarget(3500);
    setMonthlyBaseSpend(9420);
    setMonthlySavedAmount(1850);
    setHoldings(INITIAL_STOCK_HOLDINGS);
    setTradingCash(25000);
    setLeaderboard(DEFAULT_DEMO_LEADERBOARD);
    setSplitState(DEFAULT_DEMO_SPLITS);
    setRoundUpRange(10);
    setIsSahayakOpen(false);
    setHasUnreadNudge(false);

    const cleanTelemetry: TelemetryState = {
      ...INITIAL_VAULT_TELEMETRY,
      lastActionLabel: 'Demo reset',
    };
    setShowInterventionModal(false);
    if (dbHydrated) {
      try {
        await fetch('/api/db/reset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: activeUserId }),
        });
      } catch {
        // Non-blocking fallback
      }
    }
    void evaluateAI({
      regime: 'calm',
      nextLevel: 1,
      nextTelemetry: cleanTelemetry,
      nextGoldVal: INITIAL_PORTFOLIO.goldLiquidValue,
      nextEquityVal: INITIAL_PORTFOLIO.equityValue,
      nextPrincipal: INITIAL_PORTFOLIO.principal,
      logTrigger: 'Demo Reset',
      logSummary: 'My Vault restored to ₹4,850 (80% Gold/Liquid : 20% Nifty 50, 2 calm deposits, 14 trust days).',
    });
  };

  const handleSendChat = async (question: string) => {
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: question,
      language,
      timestamp: formatTimeNow(),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setIsThinking(true);

    const recentHistory = chatMessages
      .filter((m) => m.id !== 'welcome-msg')
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    const reply = await generateCoPilotChatReply({
      question,
      language,
      goldPct: activeSplit.goldPct,
      equityPct: activeSplit.equityPct,
      totalValue: totalBalance,
      profit,
      marketRegime,
      history: recentHistory,
    });

    const botMsg: ChatMessage = {
      id: `bot-${Date.now()}`,
      role: 'assistant',
      text: reply.text,
      language,
      timestamp: formatTimeNow(),
      chips: reply.chips,
    };
    setChatMessages((prev) => [...prev, botMsg]);
    setIsThinking(false);

    appendLog(
      `Neev Chat (${language.toUpperCase()})`,
      `Answered "${question.slice(0, 42)}${question.length > 42 ? '…' : ''}" via ${
        reply.source === 'gemini-live' ? 'Server AI' : 'Neev Engine'
      }.`,
      latestDecision
    );
  };

  const handleActionChipClick = (chipId: ChatActionChipId) => {
    if (chipId === 'keep-growing') {
      setIsSahayakOpen(false);
      switchPhoneTab('dashboard');
      appendLog(
        'Neev Action: Keep Growing',
        'User chose [Keep Growing] inside Neev chat.',
        latestDecision
      );
    } else if (chipId === 'withdraw-profit') {
      handleWithdrawProfitOnly();
    } else if (chipId === 'view-vault') {
      setIsSahayakOpen(false);
      switchPhoneTab('dashboard');
    }
  };

  const handleActivateLevel = (nextLvl: PortfolioLevel) => {
    setLevel(nextLvl);
    void evaluateAI({
      nextLevel: nextLvl,
      logTrigger: nextLvl === 2 ? 'Level 2 Unlocked & Activated' : 'Switched to Level 1',
      logSummary:
        nextLvl === 2
          ? 'Portfolio graduated to Level 2: Balanced Builder (65% Gold/Liquid : 35% Equity).'
          : 'Reverted to Level 1: Gentle Shield (80% Gold/Liquid : 20% Equity).',
    });
  };

  const navTabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
    { id: 'upi', label: 'UPI Pay', icon: <QrCode className="h-4 w-4" /> },
    { id: 'dashboard', label: 'My Vault', icon: <TrendingUp className="h-4 w-4" /> },
    { id: 'copilot', label: 'Panic-Shield', icon: <ShieldAlert className="h-4 w-4" /> },
    { id: 'graduate', label: 'Graduate', icon: <Award className="h-4 w-4" /> },
  ];

  const isPhoneStage =
    activeScreen === 'upi' ||
    activeScreen === 'dashboard' ||
    activeScreen === 'copilot' ||
    activeScreen === 'graduate';

  const currentHeader = SCREEN_HEADERS[activeScreen];

  if (!authSession) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="kw-shell" data-template={uiTemplate}>
          <LoginPage onLoginSuccess={handleLoginSuccess} pendingInviteCode={pendingInviteCode} />
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        data-template={uiTemplate}
        className="kw-shell min-h-[100dvh] px-2.5 py-2.5 sm:px-4 md:px-6 md:py-5 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto max-w-[1440px] flex flex-col lg:flex-row gap-3 sm:gap-5 items-start">
          {/* Left Side Navigation Rail (Named Side Buttons) */}
          <SideNav
            activeScreen={activeScreen}
            onSelectScreen={handleSelectSideScreen}
            totalBalance={totalBalance}
            goldPct={activeSplit.goldPct}
            equityPct={activeSplit.equityPct}
            historyCount={recentSweeps.length}
            anxietyScore={latestDecision.anxiety_score}
            activeUserName={activeUserName}
            activeUserPhone={activeUserPhone}
            activeUserUpi={activeUserUpi}
            primaryBankLabel={
              primaryBank
                ? `${primaryBank.bankName} ${primaryBank.accountNumberMasked}`
                : 'State Bank of India •••• 4821'
            }
            onOpenProfileQr={() => setIsProfileQrOpen(true)}
            onLogout={handleLogout}
            isOwner={activeUserRole === 'owner'}
            dbUsersCount={dbUsersCount}
            openTicketsCount={tickets.filter((t) => t.status === 'Open').length}
            pendingSplitsCount={
              splitState.incomingRequests.filter((r) => r.status === 'Pending').length
            }
            hasAutoSplitGroup={splitState.groups.some((g) => g.autoSplit)}
            leaderboardRank={
              leaderboard.entries.findIndex((e) => e.isSelf) >= 0
                ? leaderboard.entries.findIndex((e) => e.isSelf) + 1
                : 1
            }
          />

          {/* Right Main Clean Stage */}
          <div className="flex-1 min-w-0 w-full space-y-5">
            {/* Slim Top Action Bar */}
            {pendingInviteCode && (
              <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 shadow-xs">
                <span className="font-bold">
                  🏆 You opened leaderboard invite <code className="font-mono">{pendingInviteCode}</code>. Join your friend&apos;s savings race?
                </span>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={async () => {
                      const res = await fetch('/api/db/leaderboard/accept', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ code: pendingInviteCode, userId: activeUserId }),
                      });
                      if (res.ok) {
                        const d = await res.json();
                        setLeaderboard({ entries: d.entries || [], invites: d.invites || [] });
                        setInviteJoinNotice(
                          `Added to ${d.inviterName}'s Savings Leaderboard!`
                        );
                        setPendingInviteCode(null);
                        handleSelectSideScreen('leaderboard');
                        try {
                          window.history.replaceState({}, '', window.location.pathname);
                        } catch {
                          // ignore
                        }
                      }
                    }}
                  >
                    Accept &amp; Join Leaderboard
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setPendingInviteCode(null)}
                  >
                    Dismiss
                  </Button>
                </div>
              </div>
            )}
            {inviteJoinNotice && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-2 flex items-center justify-between gap-3 text-xs font-bold text-emerald-800">
                <span>{inviteJoinNotice}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setInviteJoinNotice(null)}
                  className="text-emerald-700"
                >
                  Close
                </Button>
              </div>
            )}
            <header className="rounded-[20px] sm:rounded-[24px] bg-white/95 backdrop-blur-xl border border-stone-200/85 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.08)] px-3.5 py-2.5 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 sm:gap-3">
              <div>
                <h2 className="text-sm sm:text-base md:text-lg font-extrabold text-[#0F172A] leading-tight">
                  {currentHeader.title}
                </h2>
                <p className="text-[10px] sm:text-[11px] text-slate-600">{currentHeader.subtitle}</p>
              </div>

              <div className="flex flex-col items-stretch sm:items-end gap-2 w-full sm:w-auto">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-nowrap pb-0.5 sm:pb-0">
                  <Button
                    variant={showTemplatePicker ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => setShowTemplatePicker((v) => !v)}
                    aria-pressed={showTemplatePicker}
                    leftIcon={<Palette className="w-4 h-4" />}
                    className="shrink-0"
                  >
                    {activeTemplateMeta.name}
                  </Button>

                  <Button
                    variant={showIosMobile ? 'primary' : 'secondary'}
                    size="sm"
                    onClick={() => {
                      setShowIosMobile((prev) => {
                        const next = !prev;
                        if (next && !isPhoneStage) {
                          handleSelectSideScreen('upi');
                        }
                        return next;
                      });
                    }}
                    aria-pressed={showIosMobile}
                    leftIcon={<Smartphone className="w-4 h-4" />}
                    className="shrink-0"
                  >
                    {showIosMobile ? 'iOS Mobile: ON' : 'Show Mobile iOS'}
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsProfileQrOpen(true)}
                    leftIcon={<QrCodeIcon className="w-4 h-4" />}
                    className="shrink-0"
                  >
                    QR &amp; Bank
                  </Button>

                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsHowToUseOpen(true)}
                    leftIcon={<HelpCircle className="w-4 h-4" />}
                    className="shrink-0"
                  >
                    How to Use
                  </Button>
                </div>

                {(activeScreen === 'upi' || activeScreen === 'dashboard') && (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar sm:flex-wrap sm:justify-end pb-0.5 sm:pb-0">
                    <Button
                      variant="primary"
                      size="sm"
                      loading={isSimulating7Days}
                      onClick={() => {
                        handleSelectSideScreen('upi');
                        handleSimulate7Days();
                      }}
                      leftIcon={<Zap className="w-4 h-4" />}
                      className="shrink-0"
                    >
                      {isSimulating7Days
                        ? `Simulating (${sim7DayStep}/7)...`
                        : 'Simulate 7 Days of UPI Spends'}
                    </Button>

                    <Button
                      variant={marketRegime === 'crash' ? 'primary' : 'secondary'}
                      size="sm"
                      onClick={handleToggleMarketCrash}
                      leftIcon={
                        marketRegime === 'crash' ? (
                          <RefreshCw className="w-4 h-4" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600" />
                        )
                      }
                      className="shrink-0"
                    >
                      {marketRegime === 'crash' ? 'Cool Down Market' : 'Simulate -4% Market Dip'}
                    </Button>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleResetDemo}
                      leftIcon={<RotateCcw className="w-4 h-4" />}
                      className="shrink-0"
                    >
                      Reset
                    </Button>
                  </div>
                )}
              </div>
            </header>

            {/* Studio UI Template Switcher Drawer */}
            <AnimatePresence>
              {showTemplatePicker && (
                <motion.div
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2 }}
                  className="rounded-[22px] bg-white/95 backdrop-blur-xl border border-stone-200/85 p-3.5 shadow-sm space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Palette className="h-4 w-4 text-[#10B981]" />
                      <p className="text-xs font-extrabold text-[#0F172A]">
                        Select KoshWealth Studio UI Template
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowTemplatePicker(false)}
                    >
                      Done
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                    {UI_TEMPLATES.map((tpl) => {
                      const selected = tpl.id === uiTemplate;
                      return (
                        <Button
                          key={tpl.id}
                          variant={selected ? 'primary' : 'secondary'}
                          size="md"
                          onClick={() => handleSelectUiTemplate(tpl.id)}
                          className="!h-auto !min-h-[76px] !py-3 !px-3.5 !flex-col !items-start !justify-between !whitespace-normal text-left w-full"
                        >
                          <div className="flex items-center justify-between gap-2 w-full">
                            <div className="flex items-center gap-1.5">
                              {tpl.swatches.map((hex, i) => (
                                <span
                                  key={`${tpl.id}-sw-${i}`}
                                  style={{ backgroundColor: hex }}
                                  className="h-4 w-4 rounded-full border border-black/15 shadow-2xs"
                                />
                              ))}
                            </div>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-extrabold ${
                                selected
                                  ? 'bg-[#06241C] text-[#4FD1A1]'
                                  : 'bg-[#F6F5F0] text-slate-600 border border-stone-200'
                              }`}
                            >
                              {selected && <Check className="h-2.5 w-2.5" />}
                              {tpl.badge}
                            </span>
                          </div>
                          <div className="w-full text-left mt-1">
                            <p className="text-xs font-extrabold">{tpl.name}</p>
                            <p className="text-[10px] opacity-80 leading-snug font-medium">
                              {tpl.tagline}
                            </p>
                          </div>
                        </Button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Focused Content View (One Clean Screen at a Time) */}
            <AnimatePresence mode="wait">
              {isPhoneStage ? (
                <motion.main
                  key="stage-phone"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                  className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start"
                >
                  {/* Concise 3-Step Story Panel (Left Side on Desktop) */}
                  <aside className="hidden xl:flex xl:col-span-3 flex-col gap-3">
                    <div className="rounded-[24px] bg-white border border-stone-200/90 p-5 shadow-sm space-y-4">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-[#047857]">
                          How It Works
                        </p>
                        <h3 className="text-sm font-extrabold text-[#0F172A] mt-0.5">
                          Spare Change to Calm Wealth
                        </h3>
                      </div>

                      <div className="space-y-3 text-xs">
                        <div className="rounded-xl bg-[#F6F5F0] border border-stone-200 p-3">
                          <p className="font-extrabold text-[#0F172A]">1. Pay &amp; Round Up</p>
                          <p className="text-slate-700 mt-1 leading-relaxed">
                            Daily UPI payments round up cleanly (default ₹10, capped at 10% of the bill).
                          </p>
                        </div>

                        <div className="rounded-xl bg-[#F6F5F0] border border-stone-200 p-3">
                          <p className="font-extrabold text-[#0F172A]">2. 80:20 Calm Anchor</p>
                          <p className="text-slate-700 mt-1 leading-relaxed">
                            80% builds your Suraksha Vault (Gold + Liquid) and 20% grows in Nifty 50 (Vikas Engine).
                          </p>
                        </div>

                        <div className="rounded-xl bg-[#F6F5F0] border border-stone-200 p-3">
                          <p className="font-extrabold text-[#0F172A]">3. Panic-Shield &amp; Graduate</p>
                          <p className="text-slate-700 mt-1 leading-relaxed">
                            During market dips, Neev explains the cushion calmly so you reach Level 2 without panic-selling.
                          </p>
                        </div>
                      </div>

                      <Button
                        variant="secondary"
                        size="sm"
                        fullWidth
                        onClick={() => handleSelectSideScreen('paytm')}
                      >
                        How It Plugs Into Paytm →
                      </Button>
                    </div>
                  </aside>

                  {/* Centered Mobile Frame (Phone Stage) */}
                  <div className="xl:col-span-5 flex justify-center w-full">
                    <motion.div
                      key={`phone-shake-${dipShakeTick}`}
                      animate={
                        dipShakeTick > 0 && !prefersReduced
                          ? { x: [0, -4, 4, -3, 3, 0] }
                          : { x: 0 }
                      }
                      transition={{ duration: 0.36 }}
                      className={
                        showIosMobile
                          ? 'w-full sm:w-[390px] max-w-full rounded-[46px] bg-gradient-to-b from-stone-700 via-slate-800 to-slate-950 p-[10px] shadow-[0_28px_75px_-16px_rgba(15,23,42,0.45)] border border-stone-500/60 relative'
                          : 'w-full md:w-[404px] max-w-full rounded-[28px] md:rounded-[34px] bg-white p-1 md:p-2 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.18)] border border-stone-200/90 relative'
                      }
                    >
                      <div
                        className={
                          showIosMobile
                            ? 'rounded-[36px] bg-[#0B1412] p-[3px]'
                            : ''
                        }
                      >
                        <div
                          className={`${
                            showIosMobile
                              ? 'rounded-[33px] h-[750px]'
                              : 'rounded-[24px] md:rounded-[28px] h-[calc(100dvh-225px)] min-h-[540px] max-h-[760px] md:h-[744px]'
                          } bg-[#F6F5F0] text-slate-900 overflow-hidden flex flex-col relative border border-stone-200/70`}
                        >
                          {/* Optional iOS Dynamic Island & Status Bar when Show Mobile iOS is toggled ON */}
                          {showIosMobile && (
                            <div className="bg-[#0F172A] text-white px-6 pt-2.5 pb-2 flex items-center justify-between text-[11px] font-semibold relative">
                              <span className="tabular-nums font-bold">9:41</span>
                              <div className="h-[22px] w-[96px] rounded-full bg-black flex items-center justify-between px-2.5 shadow-inner border border-white/10">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/70" />
                                <span className="h-2 w-2 rounded-full bg-[#10B981]/50 border border-emerald-300/40" />
                              </div>
                              <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-emerald-300">
                                <span>5G</span>
                                <span className="inline-block h-2.5 w-4 rounded-[3px] border border-emerald-300/80 p-[1px]">
                                  <span className="block h-full w-3/4 rounded-[1px] bg-emerald-400" />
                                </span>
                              </div>
                            </div>
                          )}

                          {/* KoshWealth Header Bar */}
                          <div className="bg-white/95 backdrop-blur-md text-[#0F172A] px-4 py-3 flex items-center justify-between border-b border-stone-200/80">
                            <div className="flex items-center gap-2">
                              <Button
                                variant="secondary"
                                size="sm"
                                iconOnly
                                onClick={() => setIsProfileQrOpen(true)}
                                title="My QR & Bank Accounts"
                                className="!min-h-[36px] !min-w-[36px] !h-9 !w-9 font-black text-xs"
                              >
                                {activeUserName.slice(0, 1).toUpperCase()}
                              </Button>
                              <div className="leading-none">
                                <span className="text-sm font-black tracking-tight text-[#0F172A]">
                                  Kosh<span className="text-[#059669]">Wealth</span>
                                </span>
                                <span className="ml-1.5 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[9px] font-extrabold text-[#059669] tabular-nums">
                                  {activeSplit.goldPct}:{activeSplit.equityPct}
                                </span>
                              </div>
                            </div>
                            <motion.span
                              key={`vault-pill-${vaultPulseTick}`}
                              animate={
                                vaultPulseTick > 0 && !prefersReduced
                                  ? { scale: [1, 1.12, 1] }
                                  : { scale: 1 }
                              }
                              transition={{ duration: 0.35 }}
                              className="flex items-center gap-1 rounded-full bg-[#0F172A] px-2.5 py-1 text-[11px] font-extrabold text-[#34D399] tabular-nums shadow-xs"
                            >
                              <Sparkles className="h-3 w-3 text-[#10B981]" />
                              <AnimatedRupee value={totalBalance} durationMs={650} />
                            </motion.span>
                          </div>

                          {/* Scrollable Screen Content */}
                          <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 overflow-x-hidden">
                            <AnimatePresence mode="wait" custom={tabDirection}>
                              {activeTab === 'upi' && (
                                <motion.div
                                  key="tab-upi"
                                  custom={tabDirection}
                                  variants={screenSlideVariants}
                                  initial="initial"
                                  animate="animate"
                                  exit="exit"
                                >
                                  <Screen1UpiSimulator
                                    goldPct={activeSplit.goldPct}
                                    equityPct={activeSplit.equityPct}
                                    marketRegime={marketRegime}
                                    roundUpRange={roundUpRange}
                                    onChangeRoundUpRange={setRoundUpRange}
                                    primaryBank={primaryBank}
                                    recentSweeps={recentSweeps}
                                    isSimulating7Days={isSimulating7Days}
                                    sim7DayStep={sim7DayStep}
                                    onExecutePayment={handleExecutePayment}
                                    onSimulate7Days={handleSimulate7Days}
                                    onGoToDashboard={() => switchPhoneTab('dashboard')}
                                    onOpenHistory={() => handleSelectSideScreen('history')}
                                    onOpenProfileQr={() => setIsProfileQrOpen(true)}
                                    onInspectTransaction={inspectTransaction}
                                    activeAutoSplitGroup={
                                      splitState.groups.find((g) => g.autoSplit) || null
                                    }
                                    onOpenSplitGroups={() => handleSelectSideScreen('split')}
                                    splitOnPayEnabled={splitOnPayEnabled}
                                    onToggleSplitOnPay={() => setSplitOnPayEnabled((v) => !v)}
                                    nudgeMuted={nudgeMuted}
                                    onTriggerPauseNudge={(opts) => {
                                      setNudgePendingPay(opts);
                                      setIsNudgeSheetOpen(true);
                                    }}
                                  />
                                </motion.div>
                              )}

                              {activeTab === 'dashboard' && (
                                <motion.div
                                  key="tab-dashboard"
                                  custom={tabDirection}
                                  variants={screenSlideVariants}
                                  initial="initial"
                                  animate="animate"
                                  exit="exit"
                                >
                                  <Screen2CalmDashboard
                                    totalBalance={totalBalance}
                                    principal={principal}
                                    profit={profit}
                                    monthlyGain={monthlyGain}
                                    goldValue={goldValue}
                                    equityValue={equityValue}
                                    goldPct={activeSplit.goldPct}
                                    equityPct={activeSplit.equityPct}
                                    marketRegime={marketRegime}
                                    todayNetChange={todayNetChange}
                                    todayNiftyImpactRs={todayNiftyImpactRs}
                                    todayGoldImpactRs={todayGoldImpactRs}
                                    level={level}
                                    onToggleMarketCrash={handleToggleMarketCrash}
                                    onOpenPanicShield={() => switchPhoneTab('copilot')}
                                    weeklyOverspendRs={weeklyOverspendRs}
                                    issueTxCount={issueTransactions.length}
                                    onOpenNudgeCheck={() => {
                                      setNudgePendingPay(null);
                                      setIsNudgeSheetOpen(true);
                                    }}
                                    onOpenFailureExplainer={() => {
                                      if (issueTransactions.length > 0) {
                                        setExplainingTx(issueTransactions[0]);
                                      } else {
                                        handleSelectSideScreen('history');
                                      }
                                    }}
                                    onOpenWhatIfSimulator={() => handleSelectSideScreen('insights')}
                                  />
                                </motion.div>
                              )}

                              {activeTab === 'copilot' && (
                                <motion.div
                                  key="tab-copilot"
                                  custom={tabDirection}
                                  variants={screenSlideVariants}
                                  initial="initial"
                                  animate="animate"
                                  exit="exit"
                                >
                                  <Screen3PanicShield
                                    language={language}
                                    onChangeLanguage={setLanguage}
                                    totalBalance={totalBalance}
                                    principal={principal}
                                    profit={profit}
                                    goldPct={activeSplit.goldPct}
                                    equityPct={activeSplit.equityPct}
                                    marketRegime={marketRegime}
                                    telemetry={telemetry}
                                    latestDecision={latestDecision}
                                    chatMessages={chatMessages}
                                    isThinking={isThinking}
                                    onSimulateAppCheck={handleSimulateAppCheck}
                                    onTriggerWithdrawAll={handleTriggerWithdrawAll}
                                    onStayInvested={handleStayInvested}
                                    onWithdrawQuarter={handleWithdrawQuarter}
                                    onRemindLater={handleRemindLater}
                                    onConfirmFullWithdraw={handleConfirmFullWithdraw}
                                    onRestoreDemo={handleResetDemo}
                                    onSendChat={handleSendChat}
                                    showInterventionModal={showInterventionModal}
                                    onCloseModal={() => setShowInterventionModal(false)}
                                  />
                                </motion.div>
                              )}

                              {activeTab === 'graduate' && (
                                <motion.div
                                  key="tab-graduate"
                                  custom={tabDirection}
                                  variants={screenSlideVariants}
                                  initial="initial"
                                  animate="animate"
                                  exit="exit"
                                >
                                  <Screen4GraduatePortfolio
                                    trustDays={telemetry.trustDays}
                                    calmDepositsCount={telemetry.calmDepositsCount}
                                    level={level}
                                    level2Unlocked={level2Unlocked}
                                    onQuickCalmDeposit={() => {
                                      handleExecutePayment({
                                        merchant: 'Daily UPI Round-Up',
                                        billAmount: 175,
                                        roundUpAmount: 25,
                                        enableRoundUp: true,
                                        showReceipt: false,
                                      });
                                    }}
                                    onActivateLevel={handleActivateLevel}
                                  />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>

                          {/* Persistent Floating Neev AI Assistant */}
                          <FloatingNeevSahayak
                            isOpen={isSahayakOpen}
                            isHidden={activeTab === 'copilot'}
                            onToggleOpen={(open) => {
                              setIsSahayakOpen(open);
                              if (open) setHasUnreadNudge(false);
                            }}
                            language={language}
                            onChangeLanguage={setLanguage}
                            messages={chatMessages}
                            isThinking={isThinking}
                            hasUnreadNudge={hasUnreadNudge}
                            onSendQuestion={handleSendChat}
                            onActionChipClick={handleActionChipClick}
                          />

                          {/* Paytm-Style Payment Animation + Paid Successfully Transaction Details Page */}
                          {activeReceipt && (
                            <TransactionDetailsView
                              receipt={activeReceipt.data}
                              animateOnOpen={activeReceipt.animate}
                              onBack={() => setActiveReceipt(null)}
                              onPayAgain={() => setActiveReceipt(null)}
                              onViewHistory={() => {
                                setActiveReceipt(null);
                                handleSelectSideScreen('history');
                              }}
                              onOpenHelp={() => {
                                setActiveReceipt(null);
                                handleSelectSideScreen('help');
                              }}
                              splitGroups={splitState.groups}
                              splitFriends={splitState.friends}
                              onSplitPayment={async (input) => {
                                const res = await fetch('/api/db/splits/dispatch', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    userId: activeUserId,
                                    ...input,
                                  }),
                                });
                                if (res.ok) {
                                  const d = await res.json();
                                  setSplitState({
                                    friends: d.friends,
                                    groups: d.groups,
                                    sentSplits: d.sentSplits,
                                    incomingRequests: d.incomingRequests,
                                  });
                                }
                              }}
                              onOpenSplitGroups={() => {
                                setActiveReceipt(null);
                                handleSelectSideScreen('split');
                              }}
                            />
                          )}

                          {/* Floating Template-Adaptive Capsule Dock */}
                          <div className="px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] md:pb-3 pt-1.5 bg-gradient-to-t from-[#F6F5F0] via-[#F6F5F0]/80 to-transparent relative z-20">
                            <nav
                              className={`${activeTemplateMeta.dockBg} border border-emerald-500/20 rounded-2xl p-1.5 grid grid-cols-4 gap-1.5 shadow-lg`}
                            >
                              {navTabs.map((tab) => {
                                const active = activeTab === tab.id;
                                return (
                                  <Button
                                    key={tab.id}
                                    variant={active ? 'primary' : 'ghost'}
                                    size="md"
                                    onClick={() => switchPhoneTab(tab.id)}
                                    className={`!min-h-[48px] !h-12 !px-1 !py-1.5 !flex-col !gap-1 !text-[10px] ${
                                      active
                                        ? ''
                                        : '!text-slate-300 hover:!bg-white/10 hover:!text-emerald-200'
                                    }`}
                                  >
                                    <span className="inline-flex items-center justify-center [&>svg]:w-4 [&>svg]:h-4">
                                      {tab.icon}
                                    </span>
                                    <span className="leading-none">{tab.label}</span>
                                  </Button>
                                );
                              })}
                            </nav>
                            {showIosMobile && (
                              <div className="pt-2 pb-0.5 flex justify-center">
                                <span className="h-1 w-28 rounded-full bg-[#0F172A]/25" />
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  </div>

                  {/* Clean Bento Wealth Companion beside the Centered Terminal */}
                  <div className="xl:col-span-4 space-y-4">
                    {/* Smart Vault Signature Card */}
                    <div
                      className={`rounded-[26px] bg-gradient-to-br ${activeTemplateMeta.heroGradient} p-5 text-white shadow-[0_20px_50px_-15px_rgba(6,78,59,0.4)] space-y-4 relative overflow-hidden`}
                    >
                      <div className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#10B981]/20 blur-2xl pointer-events-none" />
                      <div className="absolute -left-12 -bottom-12 h-36 w-36 rounded-full bg-amber-400/15 blur-2xl pointer-events-none" />

                      <div className="flex items-start justify-between relative z-10">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="rounded-lg bg-white/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-200">
                              KoshWealth My Vault
                            </span>
                            <span className="rounded-full bg-white/10 border border-white/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                              {activeTemplateMeta.name}
                            </span>
                          </div>
                          <h3 className="text-3xl font-extrabold mt-2 tabular-nums">
                            <AnimatedRupee value={totalBalance} />
                          </h3>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 border border-emerald-300/35 px-2.5 py-1 text-xs font-extrabold text-emerald-200 tabular-nums">
                          <ArrowUpRight className="h-3.5 w-3.5" />
                          {marketRegime === 'crash' ? (
                            <>
                              <AnimatedRupee value={todayNetChange} prefix="+₹" /> today
                            </>
                          ) : (
                            <>
                              <AnimatedRupee value={monthlyGain} prefix="+₹" /> gain
                            </>
                          )}
                        </span>
                      </div>

                      <div className="space-y-1.5 relative z-10">
                        <div className="flex justify-between text-xs font-semibold text-emerald-100 tabular-nums">
                          <span>
                            🪙 Gold/Liquid: <AnimatedRupee value={goldValue} /> (
                            {activeSplit.goldPct}%)
                          </span>
                          <span>
                            📈 Nifty 50: <AnimatedRupee value={equityValue} /> (
                            {activeSplit.equityPct}%)
                          </span>
                        </div>
                        <AnimatedSplitBar
                          goldPct={activeSplit.goldPct}
                          trackClass="bg-white/15"
                          heightClass="h-2.5"
                        />
                      </div>

                      {/* 4-Tile Bento Wealth Snapshot */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 relative z-10">
                        <div className="rounded-2xl bg-white/10 border border-white/10 p-2.5">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-200/80">
                            Principal
                          </p>
                          <p className="text-xs font-extrabold text-white mt-0.5 tabular-nums">
                            <AnimatedRupee value={principal} />
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white/10 border border-white/10 p-2.5">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-200/80">
                            Net Profit
                          </p>
                          <p className="text-xs font-extrabold text-emerald-300 mt-0.5 tabular-nums">
                            +<AnimatedRupee value={profit} />
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white/10 border border-white/10 p-2.5">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-200/80">
                            90d Trust
                          </p>
                          <p className="text-xs font-extrabold text-amber-300 mt-0.5 tabular-nums">
                            {telemetry.trustDays} Days
                          </p>
                        </div>
                        <div className="rounded-2xl bg-white/10 border border-white/10 p-2.5">
                          <p className="text-[9px] font-bold uppercase tracking-wider text-emerald-200/80">
                            Calm Meter
                          </p>
                          <p className="text-xs font-extrabold text-white mt-0.5 tabular-nums">
                            Level {level}
                          </p>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-white/10 border border-white/15 p-3 text-xs text-emerald-100 leading-relaxed relative z-10">
                        <strong className="text-white">AI Co-Pilot Note:</strong>{' '}
                        {latestDecision.nudge_message}
                      </div>

                      <div className="space-y-3 mt-4 relative z-10">
                        <div className="grid grid-cols-2 gap-3">
                          <Button
                            variant="secondary"
                            size="md"
                            onClick={() => handleSelectSideScreen('spends')}
                          >
                            Open Daily Spends →
                          </Button>
                          <Button
                            variant="secondary"
                            size="md"
                            onClick={() => handleSelectSideScreen('telemetry')}
                          >
                            View AI JSON →
                          </Button>
                        </div>
                        <Button
                          variant="primary"
                          size="lg"
                          fullWidth
                          leftIcon={<MessageCircleHeart className="w-4 h-4" />}
                          onClick={() => {
                            setIsSahayakOpen(true);
                            setHasUnreadNudge(false);
                          }}
                        >
                          Ask Neev
                        </Button>
                      </div>
                    </div>

                    {/* Quick UI Theme Swatch Bar */}
                    <div className="rounded-[22px] bg-white/95 border border-stone-200/85 px-4 py-3 space-y-2.5 shadow-xs">
                      <div className="flex items-center gap-2">
                        <Palette className="h-4 w-4 text-[#10B981]" />
                        <span className="text-xs font-extrabold text-[#0F172A]">UI Style</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {UI_TEMPLATES.map((tpl) => {
                          const active = tpl.id === uiTemplate;
                          return (
                            <Button
                              key={`quick-tpl-${tpl.id}`}
                              variant={active ? 'primary' : 'secondary'}
                              size="sm"
                              onClick={() => handleSelectUiTemplate(tpl.id)}
                            >
                              <span
                                style={{ backgroundColor: tpl.swatches[1] }}
                                className="h-2.5 w-2.5 rounded-full border border-black/10"
                              />
                              {tpl.name}
                            </Button>
                          );
                        })}
                      </div>
                    </div>

                    {/* AI Insights Hub Card (Features 1, 2, 3) */}
                    <div className="rounded-[24px] bg-white border border-emerald-200/90 p-5 shadow-sm space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                          <Sparkles className="h-4 w-4 text-[#10B981]" />
                          AI Insights
                        </h4>
                        <span className="text-[10px] font-bold text-slate-600">
                          Educational guidance, not financial advice
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <Button
                          variant="secondary"
                          size="md"
                          leftIcon={<PauseCircle className="w-4 h-4 text-[#10B981]" />}
                          onClick={() => {
                            setNudgePendingPay(null);
                            setIsNudgeSheetOpen(true);
                          }}
                        >
                          Pause Spend Check
                        </Button>

                        <Button
                          variant="secondary"
                          size="md"
                          leftIcon={<ShieldAlert className="w-4 h-4 text-amber-600" />}
                          onClick={() => {
                            if (issueTransactions.length > 0) {
                              setExplainingTx(issueTransactions[0]);
                            } else {
                              handleSelectSideScreen('history');
                            }
                          }}
                        >
                          Explain Stuck ({issueTransactions.length})
                        </Button>

                        <Button
                          variant="primary"
                          size="md"
                          leftIcon={<Calculator className="w-4 h-4" />}
                          onClick={() => handleSelectSideScreen('insights')}
                        >
                          What-If Simulator
                        </Button>
                      </div>
                    </div>

                    {/* Quick 1-Tap Merchants */}
                    <div className="rounded-[24px] bg-white border border-stone-200/85 p-5 shadow-sm space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold text-[#0F172A]">
                          Quick Send &amp; Auto-Sweep (Range ₹{roundUpRange})
                        </h4>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleSelectSideScreen('history')}
                          className="text-[#059669]"
                        >
                          Full History ({recentSweeps.length}) →
                        </Button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {UPI_PRESETS.map((preset) => {
                          const dynamicRoundUp = computeRoundUpForRange(
                            preset.billAmount,
                            roundUpRange
                          );
                          return (
                            <Button
                              key={preset.id}
                              variant="secondary"
                              size="md"
                              onClick={() =>
                                handleExecutePayment({
                                  merchant: preset.merchant,
                                  billAmount: preset.billAmount,
                                  roundUpAmount: dynamicRoundUp,
                                  enableRoundUp: true,
                                })
                              }
                              className="!h-auto !min-h-[68px] !py-2.5 !px-2 !flex-col !gap-1 !bg-[#F6F5F0]"
                            >
                              <span className="text-lg leading-none">{preset.emoji}</span>
                              <span className="text-[11px] font-bold text-slate-800 truncate w-full text-center">
                                {preset.merchant.split(',')[0].split(' ')[0]}
                              </span>
                              <span className="text-[10px] font-extrabold text-[#059669] tabular-nums">
                                +₹{dynamicRoundUp}
                              </span>
                            </Button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </motion.main>
              ) : activeScreen === 'insights' ? (
                <motion.main
                  key="stage-insights"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                  className="space-y-4"
                >
                  {/* Feature 1 & 2 Quick Strip */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-[22px] bg-white border border-stone-200 p-4 shadow-sm space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                          <PauseCircle className="h-4 w-4 text-[#10B981]" />
                          1. Smart Pause-Before-Spend Nudge
                        </h4>
                        {nudgeMuted && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={async () => {
                              await fetch('/api/ai/nudge/unmute', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ userId: activeUserId }),
                              });
                              setNudgeMuted(false);
                            }}
                            className="!text-[#059669]"
                          >
                            Re-enable nudges
                          </Button>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        Compares this week&apos;s category outflow with your 4-week average and offers an
                        optional micro-goal transfer without blocking payments.
                      </p>
                      <Button
                        variant="primary"
                        size="md"
                        fullWidth
                        leftIcon={<PauseCircle className="w-4 h-4" />}
                        onClick={() => {
                          setNudgePendingPay(null);
                          setIsNudgeSheetOpen(true);
                        }}
                      >
                        Run Weekly Spend Pause Check
                      </Button>
                    </div>

                    <div className="rounded-[22px] bg-white border border-stone-200 p-4 shadow-sm space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                          <ShieldAlert className="h-4 w-4 text-amber-600" />
                          2. Actionable Stuck / Failed Explainer ({issueTransactions.length})
                        </h4>
                      </div>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {issueTransactions.length === 0 ? (
                          <p className="text-xs text-slate-500">
                            All recent transactions settled cleanly.
                          </p>
                        ) : (
                          issueTransactions.slice(0, 4).map((tx) => (
                            <div
                              key={tx.id}
                              className="rounded-xl bg-[#F6F5F0] border border-stone-200 px-3 py-2 flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-[#0F172A] truncate">
                                  {tx.merchant} • ₹{tx.billAmount}
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  {(tx.status || 'failed').replace(/_/g, ' ')} •{' '}
                                  {(tx.reasonCode || 'timeout').replace(/_/g, ' ')}
                                </p>
                              </div>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => setExplainingTx(tx)}
                                className="shrink-0"
                              >
                                Explain this
                              </Button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Feature 3: Interactive Recharts What-If Simulator */}
                  <WhatIfSimulatorPanel
                    userId={activeUserId}
                    language={language}
                    defaultGoldPct={activeSplit.goldPct}
                  />
                </motion.main>
              ) : activeScreen === 'spends' ? (
                <motion.main
                  key="stage-spends"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                >
                  <DailySpendTargetPanel
                    dailySpends={dailySpends}
                    monthlySpendTarget={monthlySpendTarget}
                    monthlySaveTarget={monthlySaveTarget}
                    monthlyBaseSpend={monthlyBaseSpend}
                    monthlySavedAmount={monthlySavedAmount}
                    onChangeSpendTarget={setMonthlySpendTarget}
                    onChangeSaveTarget={setMonthlySaveTarget}
                    onAddDailySpend={(item) => {
                      const newItem: DailySpendItem = {
                        ...item,
                        id: `sp-${Date.now()}`,
                        dateLabel: 'Today',
                      };
                      setDailySpends((prev) => [newItem, ...prev]);
                      persistSpend(newItem);
                    }}
                    onRemoveDailySpend={(id) => {
                      setDailySpends((prev) => prev.filter((item) => item.id !== id));
                      if (dbHydrated) {
                        void fetch(
                          `/api/db/spend?userId=${encodeURIComponent(
                            activeUserId
                          )}&id=${encodeURIComponent(id)}`,
                          { method: 'DELETE' }
                        ).catch(() => {});
                      }
                    }}
                  />
                </motion.main>
              ) : activeScreen === 'split' ? (
                <motion.main
                  key="stage-split"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                >
                  <SplitGroupPanel
                    activeUserName={activeUserName}
                    splitState={splitState}
                    onAddFriend={async (input) => {
                      const res = await fetch('/api/db/splits/friend', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: activeUserId, ...input }),
                      });
                      if (res.ok) {
                        const d = await res.json();
                        setSplitState({
                          friends: d.friends,
                          groups: d.groups,
                          sentSplits: d.sentSplits,
                          incomingRequests: d.incomingRequests,
                        });
                      }
                    }}
                    onCreateGroup={async (input) => {
                      const res = await fetch('/api/db/splits/group', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: activeUserId, ...input }),
                      });
                      if (res.ok) {
                        const d = await res.json();
                        setSplitState({
                          friends: d.friends,
                          groups: d.groups,
                          sentSplits: d.sentSplits,
                          incomingRequests: d.incomingRequests,
                        });
                        if (input.autoSplit) setSplitOnPayEnabled(true);
                      }
                    }}
                    onToggleGroupAutoSplit={async (groupId, autoSplit) => {
                      const res = await fetch('/api/db/splits/group-auto', {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: activeUserId, groupId, autoSplit }),
                      });
                      if (res.ok) {
                        const d = await res.json();
                        setSplitState({
                          friends: d.friends,
                          groups: d.groups,
                          sentSplits: d.sentSplits,
                          incomingRequests: d.incomingRequests,
                        });
                        if (autoSplit) setSplitOnPayEnabled(true);
                      }
                    }}
                    onDispatchSplit={async (input) => {
                      const res = await fetch('/api/db/splits/dispatch', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: activeUserId, ...input }),
                      });
                      if (res.ok) {
                        const d = await res.json();
                        setSplitState({
                          friends: d.friends,
                          groups: d.groups,
                          sentSplits: d.sentSplits,
                          incomingRequests: d.incomingRequests,
                        });
                      }
                    }}
                    onSettleIncoming={async (requestId) => {
                      unlockSpeechAndSound();
                      const res = await fetch('/api/db/splits/settle', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: activeUserId, requestId }),
                      });
                      if (res.ok) {
                        const d = await res.json();
                        playPaymentSuccessSound({ sweptAmount: 1 });
                        setSplitState({
                          friends: d.friends,
                          groups: d.groups,
                          sentSplits: d.sentSplits,
                          incomingRequests: d.incomingRequests,
                        });
                        void loadUserFromDb(activeUserId);
                      }
                    }}
                    onGoToUpiCheckout={() => handleSelectSideScreen('upi')}
                  />
                </motion.main>
              ) : activeScreen === 'leaderboard' ? (
                <motion.main
                  key="stage-leaderboard"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                >
                  <LeaderboardPanel
                    activeUserName={activeUserName}
                    period={leaderboardPeriod}
                    onChangePeriod={async (nextPeriod) => {
                      setLeaderboardPeriod(nextPeriod);
                      try {
                        const res = await fetch(
                          `/api/db/leaderboard?userId=${encodeURIComponent(
                            activeUserId
                          )}&period=${nextPeriod}`
                        );
                        if (res.ok) {
                          const d = (await res.json()) as LeaderboardPayload;
                          setLeaderboard(d);
                        }
                      } catch {
                        // keep existing
                      }
                    }}
                    leaderboard={leaderboard}
                    onCreateInvite={async (targetName) => {
                      const res = await fetch('/api/db/leaderboard/invite', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: activeUserId, targetName }),
                      });
                      if (!res.ok) return null;
                      const d = await res.json();
                      setLeaderboard({ entries: d.entries || [], invites: d.invites || [] });
                      return String(d.code || '');
                    }}
                    onAcceptInviteCode={async (code) => {
                      const res = await fetch('/api/db/leaderboard/accept', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ code, userId: activeUserId }),
                      });
                      const d = await res.json();
                      if (res.ok && d.ok) {
                        setLeaderboard({ entries: d.entries || [], invites: d.invites || [] });
                        return { ok: true, inviterName: d.inviterName };
                      }
                      return { ok: false, error: d.error || 'Invalid invite code' };
                    }}
                    onAddExistingFriend={async (friendUserId) => {
                      const res = await fetch('/api/db/leaderboard/add-friend', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: activeUserId, friendUserId }),
                      });
                      if (res.ok) {
                        const d = (await res.json()) as LeaderboardPayload;
                        setLeaderboard(d);
                      }
                    }}
                    onPreviewInviteFlow={(code) => {
                      setPendingInviteCode(code);
                      handleLogout();
                    }}
                  />
                </motion.main>
              ) : activeScreen === 'trader' ? (
                <motion.main
                  key="stage-trader"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                >
                  <TraderTerminal
                    watchlist={INITIAL_TRADER_WATCHLIST}
                    holdings={holdings}
                    orders={stockOrders}
                    tradingCash={tradingCash}
                    marketRegime={marketRegime}
                    onPlaceOrder={handlePlaceStockOrder}
                    onTopUpMargin={handleTopUpMargin}
                    onSwitchToInvestor={() => handleSelectSideScreen('dashboard')}
                  />
                </motion.main>
              ) : activeScreen === 'history' ? (
                <motion.main
                  key="stage-history"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                >
                  <PaymentHistoryModal
                    inline
                    transactions={recentSweeps}
                    onSelectTransaction={inspectTransaction}
                    onExplainFailure={(tx) => setExplainingTx(tx)}
                  />
                </motion.main>
              ) : activeScreen === 'database' && activeUserRole === 'owner' ? (
                <motion.main
                  key="stage-database"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                >
                  <DatabaseUsersPanel
                    activeUserId={activeUserId}
                    onSelectUser={loadUserFromDb}
                    onStatsUpdated={(s: DbStats) => setDbUsersCount(s.users)}
                  />
                </motion.main>
              ) : activeScreen === 'database' ? (
                <motion.main
                  key="stage-database-locked"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                  className="rounded-[24px] bg-white border border-rose-200 p-8 text-center space-y-2 shadow-sm"
                >
                  <p className="text-sm font-extrabold text-[#0F172A]">
                    Owner Access Only
                  </p>
                  <p className="text-xs text-slate-500">
                    Users &amp; Database management is restricted to the website owner account.
                  </p>
                </motion.main>
              ) : activeScreen === 'paytm' ? (
                <motion.main
                  key="stage-paytm"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                >
                  <PaytmIntegrationPage
                    onOpenCheckout={() => handleSelectSideScreen('upi')}
                    onOpenVault={() => handleSelectSideScreen('dashboard')}
                  />
                </motion.main>
              ) : activeScreen === 'help' ? (
                <motion.main
                  key="stage-help"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                >
                  <HelpSupportPanel
                    language={language}
                    tickets={tickets}
                    onAskHelpChat={handleAskHelpChat}
                    onCreateTicket={handleCreateTicket}
                    onToggleTicketStatus={handleToggleTicketStatus}
                    onJumpToScreen={handleSelectSideScreen}
                    onOpenQrBankModal={() => setIsProfileQrOpen(true)}
                  />
                </motion.main>
              ) : (
                <motion.main
                  key="stage-telemetry"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: MOTION_EASINGS.entrance }}
                >
                  <AiBrainInspector
                    decision={latestDecision}
                    telemetry={telemetry}
                    marketRegime={marketRegime}
                    goldPct={activeSplit.goldPct}
                    equityPct={activeSplit.equityPct}
                    level={level}
                    language={language}
                    logs={logs}
                    onRefreshAiNow={async () => {
                      await evaluateAI({
                        logTrigger: 'Manual AI Re-evaluation',
                        logSummary:
                          'Re-evaluated behavioral score and asset split via Neev AI Telemetry.',
                      });
                    }}
                    isCollapsed={false}
                    onToggleCollapse={() => handleSelectSideScreen('dashboard')}
                    isEvaluating={isAiEvaluating}
                  />
                </motion.main>
              )}
            </AnimatePresence>

            <footer className="pt-2 text-center text-[11px] text-slate-500">
              Illustrative simulation, not investment advice.
            </footer>
          </div>
        </div>

        <HowToUseModal
          isOpen={isHowToUseOpen}
          onClose={() => setIsHowToUseOpen(false)}
          onJumpToScreen={handleSelectSideScreen}
        />

        <QrProfileBankModal
          isOpen={isProfileQrOpen}
          onClose={() => setIsProfileQrOpen(false)}
          userName={activeUserName}
          userPhone={activeUserPhone}
          upiHandle={activeUserUpi}
          bankAccounts={bankAccounts}
          onAddBankAccount={handleAddBankAccount}
          onSetPrimaryBank={handleSetPrimaryBank}
          onRemoveBank={handleRemoveBank}
        />

        <SmartSpendNudgeSheet
          isOpen={isNudgeSheetOpen}
          onClose={() => {
            setIsNudgeSheetOpen(false);
            setNudgePendingPay(null);
          }}
          userId={activeUserId}
          language={language}
          pendingPayment={
            nudgePendingPay
              ? {
                  amount: nudgePendingPay.amount,
                  merchant: nudgePendingPay.merchant,
                  category: nudgePendingPay.category,
                }
              : null
          }
          onProceedPendingPayment={() => {
            const fn = nudgePendingPay?.proceed;
            setNudgePendingPay(null);
            fn?.();
          }}
          onTransferApproved={({ amount, state }) => {
            unlockSpeechAndSound();
            playPaymentSuccessSound({ totalPaid: amount, sweptAmount: amount });
            const st = state as {
              portfolio?: {
                principal: number;
                goldValue: number;
                equityValue: number;
                monthlySavedAmount: number;
                nudgeMuted?: boolean;
              };
            } | null;
            if (st?.portfolio) {
              setPrincipal(st.portfolio.principal);
              setGoldValue(st.portfolio.goldValue);
              setEquityValue(st.portfolio.equityValue);
              setMonthlySavedAmount(st.portfolio.monthlySavedAmount);
              if (typeof st.portfolio.nudgeMuted === 'boolean') {
                setNudgeMuted(st.portfolio.nudgeMuted);
              }
            }
          }}
          onDismissForever={() => setNudgeMuted(true)}
        />

        <FailedTxExplainerModal
          isOpen={Boolean(explainingTx)}
          onClose={() => setExplainingTx(null)}
          transaction={explainingTx}
          language={language}
          onShareWithSupport={async (summaryText, tx) => {
            await handleCreateTicket({
              category: 'Failed / Pending UPI Payment',
              subject: `${tx.merchant} (₹${tx.billAmount}) - ${tx.status || 'failed'}`,
              description: summaryText,
              priority: tx.debited ? 'Urgent' : 'Normal',
            });
          }}
          onSafeRetry={(tx) => {
            setExplainingTx(null);
            handleSelectSideScreen('upi');
            handleExecutePayment({
              merchant: tx.merchant,
              billAmount: tx.billAmount,
              roundUpAmount: computeRoundUpForRange(tx.billAmount, roundUpRange),
              enableRoundUp: true,
            });
          }}
        />
      </div>
    </MotionConfig>
  );
}

export default App;
