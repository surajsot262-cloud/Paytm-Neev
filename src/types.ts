export type Language = 'en' | 'hinglish' | 'kn';

export type TabId = 'upi' | 'dashboard' | 'copilot' | 'graduate';

export type AppExperienceMode = 'investor' | 'trader';

export type MarketRegime = 'calm' | 'crash';

export type PortfolioLevel = 1 | 2;

export interface UpiMerchantPreset {
  id: string;
  merchant: string;
  upiId: string;
  category: string;
  billAmount: number;
  roundUpAmount: number;
  emoji: string;
}

export type TxStatus = 'success' | 'pending' | 'failed' | 'processing_too_long';

export type FailureReasonCode =
  | 'bank_down'
  | 'timeout'
  | 'debit-but-no-credit'
  | 'daily_limit'
  | 'wrong_upi_pin';

export interface SweepTransaction {
  id: string;
  merchant: string;
  category: string;
  billAmount: number;
  sweptAmount: number;
  goldAdded: number;
  equityAdded: number;
  goldPctUsed: number;
  equityPctUsed: number;
  timestamp: string;
  type: 'upi-sweep' | 'upi-only' | 'profit-exit' | 'stock-trade';
  status?: TxStatus;
  reasonCode?: FailureReasonCode | string | null;
  paymentMethod?: string;
  utr?: string | null;
  debited?: boolean;
  ageMinutes?: number;
}

export interface DailySpendItem {
  id: string;
  title: string;
  category: 'Food & Tea' | 'Groceries' | 'Commute' | 'Bills' | 'Shopping';
  amount: number;
  dateLabel: string;
}

export interface StockSymbol {
  symbol: string;
  name: string;
  sector: string;
  price: number;
  changePct: number;
  sparkline: number[];
}

export interface StockHolding {
  symbol: string;
  qty: number;
  avgPrice: number;
}

export interface StockOrderRecord {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  qty: number;
  price: number;
  total: number;
  orderType: 'MARKET' | 'LIMIT';
  timestamp: string;
}

export interface BankAccount {
  id: string;
  bankName: string;
  accountNumberMasked: string;
  ifsc: string;
  holderName: string;
  isPrimary: boolean;
}

export interface SupportTicket {
  id: string;
  category: string;
  subject: string;
  description: string;
  priority: 'Normal' | 'Urgent';
  status: 'Open' | 'Resolved';
  aiReply: string;
  timestamp: string;
}

export interface TelemetryState {
  appOpensToday: number;
  withdrawClicks: number;
  calmDepositsCount: number;
  panicWithdrawalsCount: number;
  trustDays: number;
  daysSinceLastDeposit?: number;
  lastActionLabel: string;
}

export interface GetNeevAIRequest {
  portfolio: {
    total_rs: number;
    principal_rs: number;
    profit_rs: number;
    gold_pct: number;
    equity_pct: number;
    level: PortfolioLevel;
  };
  marketMove: {
    regime: MarketRegime;
    nifty_pct: number;
    gold_pct: number;
    net_today_rs: number;
  };
  telemetry: {
    app_opens_today: number;
    withdraw_clicks: number;
    calm_deposits: number;
  };
  language: Language;
}

export interface NeevAIDecision {
  anxiety_score: number;
  recommended_gold_pct: number;
  recommended_equity_pct: number;
  nudge_message: string;
  action_button_text: string;
  source: 'local-engine' | 'gemini-live';
  latencyMs: number;
  rawRequest?: GetNeevAIRequest;
}

export interface AiLogEntry {
  id: string;
  time: string;
  trigger: string;
  summary: string;
  anxietyScore: number;
  splitLabel: string;
  source: 'local-engine' | 'gemini-live';
}

export type ChatActionChipId = 'keep-growing' | 'withdraw-profit' | 'view-vault';

export interface ChatActionChip {
  id: ChatActionChipId;
  label: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  language: Language;
  timestamp: string;
  chips?: ChatActionChip[];
}

export interface SplitFriend {
  id: string;
  name: string;
  phone: string;
  upiHandle: string;
  linkedUserId: string | null;
}

export interface SplitGroup {
  id: string;
  name: string;
  autoSplit: boolean;
  friendIds: string[];
}

export interface SplitShareItem {
  friendId: string;
  name: string;
  upiHandle: string;
  amount: number;
  linkedUserId: string | null;
  status: 'Pending' | 'Paid';
}

export interface SplitBillRecord {
  id: string;
  groupId: string | null;
  groupName: string;
  merchant: string;
  totalAmount: number;
  perPersonAmount: number;
  shares: SplitShareItem[];
  timestampLabel: string;
}

export interface FriendSplitRequest {
  id: string;
  senderUserId: string;
  senderName: string;
  senderUpi: string;
  groupName: string;
  merchant: string;
  totalAmount: number;
  shareAmount: number;
  status: 'Pending' | 'Paid';
  timestampLabel: string;
}

export interface SplitStatePayload {
  friends: SplitFriend[];
  groups: SplitGroup[];
  sentSplits: SplitBillRecord[];
  incomingRequests: FriendSplitRequest[];
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  upiHandle: string;
  weeklySaved: number;
  monthlySaved: number;
  trustDays: number;
  totalVault: number;
  isSelf: boolean;
  joinedVia: 'self' | 'friend' | 'invite-link';
}

export interface LeaderboardInvite {
  code: string;
  inviterUserId: string;
  inviterName: string;
  targetName: string;
  status: 'Pending' | 'Joined';
  acceptedByName: string | null;
  createdAtLabel: string;
}

export interface LeaderboardPayload {
  entries: LeaderboardEntry[];
  invites: LeaderboardInvite[];
}

export type BucketId = 'emergency' | 'gold' | 'nifty';

export interface BucketBalance {
  bucketId: BucketId;
  label: string;
  balance: number;
}

export interface NudgeSuggestion {
  nudgeId: string;
  shouldNudge: boolean;
  muted: boolean;
  triggerType: 'checkout_large_payment' | 'weekly_overspend' | 'calm_check';
  headline: string;
  reason: string;
  suggestedShiftAmount: number;
  targetBucket: BucketId;
  tone: 'gentle';
  source: 'claude-live' | 'safe-fallback';
  metrics: {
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
  };
}

export interface NudgeHistoryItem {
  id: string;
  triggerContext: string;
  merchant: string;
  category: string;
  excessAmount: number;
  suggestedShiftAmount: number;
  targetBucket: BucketId;
  headline: string;
  reason: string;
  status: 'shown' | 'approved' | 'not_now' | 'dismissed';
  optedAmount: number;
  createdAtLabel: string;
}

export interface TransferRecord {
  id: string;
  nudgeId: string | null;
  fromSource: string;
  targetBucket: BucketId;
  amount: number;
  note: string;
  createdAtLabel: string;
}

export interface FailureTimelineStep {
  key: 'initiated' | 'sent_to_bank' | 'awaiting_confirmation';
  label: string;
  state: 'done' | 'stuck' | 'failed' | 'pending';
}

export interface ExplainFailureResponse {
  txId: string;
  utr: string;
  status: TxStatus;
  reasonCode: string;
  amount: number;
  merchant: string;
  ageMinutes: number;
  paymentMethod: string;
  debited: boolean;
  timestamp: string;
  doNotRetryImmediately: boolean;
  nextCheckSeconds: number;
  timeline: FailureTimelineStep[];
  explanation: {
    whyItHappened: string;
    recommendation: 'wait' | 'retry' | 'contact_bank';
    waitMinutes: number;
    steps: string[];
    proofToSave: string[];
    riskNote: string;
  };
  source: 'claude-live' | 'safe-fallback';
}

export interface SimulationHistoryRecord {
  id: string;
  promptText: string;
  goalName: string;
  weeklyAmount: number;
  months: number;
  goldPct: number;
  equityPct: number;
  expectedReturnPct: number;
  totalSaved: number;
  extraEarned: number;
  weeksEarlier: number;
  summary: string;
  tip: string;
  language: Language;
  createdAtLabel: string;
}
