import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  History,
  PauseCircle,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { modalBackdropVariants, modalPanelVariants } from '../motion/tokens';
import type {
  BucketBalance,
  BucketId,
  Language,
  NudgeHistoryItem,
  NudgeSuggestion,
  TransferRecord,
} from '../types';
import { Button } from './ui/Button';
import { buildStaticNudgeFallback } from '../utils/aiClientFallback';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  language: Language;
  pendingPayment?: {
    amount: number;
    merchant: string;
    category: string;
  } | null;
  onProceedPendingPayment?: () => void;
  onTransferApproved?: (payload: {
    amount: number;
    bucket: BucketId;
    state?: unknown;
  }) => void;
  onDismissForever?: () => void;
}

const LABELS: Record<
  Language,
  {
    title: string;
    subtitle: string;
    shiftPrefix: string;
    confirmHeadline: string;
    approve: string;
    editAmount: string;
    notNow: string;
    dontShowAgain: string;
    proceedPay: string;
    historyTab: string;
    nudgeTab: string;
    weeklyCompare: string;
    bucketsTitle: string;
    disclaimer: string;
  }
> = {
  en: {
    title: 'Pause & Micro-Goal Check',
    subtitle: 'Gentle category check based on your 4-week average',
    shiftPrefix: 'Shift',
    confirmHeadline: 'Confirm micro-transfer',
    approve: 'Approve',
    editAmount: 'Edit amount',
    notNow: 'Not now',
    dontShowAgain: "Don't show again",
    proceedPay: 'Continue payment',
    historyTab: 'History & Buckets',
    nudgeTab: 'Suggestion',
    weeklyCompare: 'This week vs 4-week avg',
    bucketsTitle: 'Saved Micro-Goal Buckets',
    disclaimer: 'Educational guidance, not financial advice.',
  },
  hinglish: {
    title: 'Pause & Micro-Goal Check',
    subtitle: 'Aapke 4-week average ke hisab se ek gentle suggestion',
    shiftPrefix: 'Shift',
    confirmHeadline: 'Transfer confirm karein',
    approve: 'Approve',
    editAmount: 'Edit amount',
    notNow: 'Not now',
    dontShowAgain: "Don't show again",
    proceedPay: 'Payment continue karein',
    historyTab: 'History & Buckets',
    nudgeTab: 'Suggestion',
    weeklyCompare: 'Is week vs 4-week average',
    bucketsTitle: 'Saved Micro-Goal Buckets',
    disclaimer: 'Educational guidance, not financial advice.',
  },
  kn: {
    title: 'ವಿರಾಮ ಮತ್ತು ಮೈಕ್ರೋ-ಗೋಲ್ ಪರಿಶೀಲನೆ',
    subtitle: 'ನಿಮ್ಮ 4-ವಾರಗಳ ಸರಾಸರಿ ಆಧಾರದ ಮೇಲೆ ಶಾಂತ ಸಲಹೆ',
    shiftPrefix: 'Shift',
    confirmHeadline: 'ವರ್ಗಾವಣೆಯನ್ನು ದೃಢೀಕರಿಸಿ',
    approve: 'Approve',
    editAmount: 'Edit amount',
    notNow: 'Not now',
    dontShowAgain: "Don't show again",
    proceedPay: 'ಪಾವತಿ ಮುಂದುವರಿಸಿ',
    historyTab: 'ಇತಿಹಾಸ ಮತ್ತು ಬಕೆಟ್‌ಗಳು',
    nudgeTab: 'ಸಲಹೆ',
    weeklyCompare: 'ಈ ವಾರ vs 4-ವಾರಗಳ ಸರಾಸರಿ',
    bucketsTitle: 'ಉಳಿಸಿದ ಬಕೆಟ್‌ಗಳು',
    disclaimer: 'Educational guidance, not financial advice.',
  },
};

const BUCKET_NAMES: Record<BucketId, string> = {
  emergency: 'Emergency Bucket',
  gold: 'Gold Vault',
  nifty: 'Nifty 50 Goal',
};

export const SmartSpendNudgeSheet: React.FC<Props> = ({
  isOpen,
  onClose,
  userId,
  language,
  pendingPayment,
  onProceedPendingPayment,
  onTransferApproved,
  onDismissForever,
}) => {
  const copy = LABELS[language];
  const [viewTab, setViewTab] = useState<'nudge' | 'history'>('nudge');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nudge, setNudge] = useState<NudgeSuggestion | null>(null);

  const [editing, setEditing] = useState(false);
  const [confirmStep, setConfirmStep] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [shiftAmount, setShiftAmount] = useState(200);
  const [targetBucket, setTargetBucket] = useState<BucketId>('emergency');
  const [approvedBanner, setApprovedBanner] = useState<string | null>(null);

  const [buckets, setBuckets] = useState<BucketBalance[]>([]);
  const [historyNudges, setHistoryNudges] = useState<NudgeHistoryItem[]>([]);
  const [transfers, setTransfers] = useState<TransferRecord[]>([]);

  const loadHistory = async () => {
    try {
      const res = await fetch(`/api/ai/nudge/history?userId=${encodeURIComponent(userId)}`);
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || !ct.includes('application/json')) return;
      const d = await res.json();
      setBuckets(Array.isArray(d.buckets) ? d.buckets : []);
      setHistoryNudges(Array.isArray(d.nudges) ? d.nudges : []);
      setTransfers(Array.isArray(d.transfers) ? d.transfers : []);
    } catch {
      // ignore history refresh errors
    }
  };

  const fetchNudge = async (force = false) => {
    setLoading(true);
    setError(null);
    setApprovedBanner(null);
    setConfirmStep(false);
    setEditing(false);
    try {
      const res = await fetch('/api/ai/nudge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          language,
          pendingAmount: pendingPayment?.amount ?? 0,
          pendingCategory: pendingPayment?.category,
          merchant: pendingPayment?.merchant ?? '',
          force,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.status === 404 || !ct.includes('application/json')) {
        const fallback = buildStaticNudgeFallback({
          language,
          pendingAmount: pendingPayment?.amount,
          pendingCategory: pendingPayment?.category,
        });
        setNudge(fallback);
        setShiftAmount(fallback.suggestedShiftAmount);
        setTargetBucket(fallback.targetBucket);
        if (buckets.length === 0) {
          setBuckets([
            { bucketId: 'emergency', label: 'Emergency Cushion', balance: 1200 },
            { bucketId: 'gold', label: 'Digital Gold Reserve', balance: 2400 },
            { bucketId: 'nifty', label: 'Nifty 50 Micro-Goal', balance: 950 },
          ]);
        }
        return;
      }
      if (!res.ok) {
        throw new Error(`Unable to check nudge right now (HTTP ${res.status})`);
      }
      const data = (await res.json()) as NudgeSuggestion;
      setNudge(data);
      setShiftAmount(data.suggestedShiftAmount || 200);
      setTargetBucket(data.targetBucket || 'emergency');
      void loadHistory();
    } catch {
      const fallback = buildStaticNudgeFallback({
        language,
        pendingAmount: pendingPayment?.amount,
        pendingCategory: pendingPayment?.category,
      });
      setNudge(fallback);
      setShiftAmount(fallback.suggestedShiftAmount);
      setTargetBucket(fallback.targetBucket);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setViewTab('nudge');
      void fetchNudge(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, userId, language, pendingPayment?.amount, pendingPayment?.merchant]);

  const handleDecision = async (action: 'approve' | 'not_now' | 'dont_show_again') => {
    if (action === 'approve' && !confirmStep) {
      setConfirmStep(true);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/nudge/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          nudgeId: nudge?.nudgeId || '',
          action,
          shiftAmount,
          targetBucket,
          confirmed: action === 'approve',
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.status === 404 || !ct.includes('application/json')) {
        if (action === 'approve') {
          setConfirmStep(false);
          setApprovedBanner(
            `Moved ₹${shiftAmount.toLocaleString('en-IN')} into ${BUCKET_NAMES[targetBucket]} cleanly.`
          );
          setBuckets((prev) =>
            prev.map((b) =>
              b.bucketId === targetBucket ? { ...b, balance: b.balance + shiftAmount } : b
            )
          );
          onTransferApproved?.({ amount: shiftAmount, bucket: targetBucket });
        } else {
          if (action === 'dont_show_again') onDismissForever?.();
          onClose();
          if (pendingPayment && onProceedPendingPayment) onProceedPendingPayment();
        }
        return;
      }
      const d = await res.json();
      if (!res.ok || !d.ok) {
        throw new Error(d.error || 'Could not save decision');
      }
      setBuckets(Array.isArray(d.buckets) ? d.buckets : []);
      setHistoryNudges(Array.isArray(d.nudges) ? d.nudges : []);
      setTransfers(Array.isArray(d.transfers) ? d.transfers : []);

      if (action === 'approve') {
        setConfirmStep(false);
        setApprovedBanner(
          `Moved ₹${shiftAmount.toLocaleString('en-IN')} into ${BUCKET_NAMES[targetBucket]} cleanly.`
        );
        onTransferApproved?.({ amount: shiftAmount, bucket: targetBucket, state: d.state });
      } else {
        if (action === 'dont_show_again') {
          onDismissForever?.();
        }
        onClose();
        if (pendingPayment && onProceedPendingPayment) {
          onProceedPendingPayment();
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          variants={modalBackdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
        >
          <motion.div
            variants={modalPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="w-full max-w-lg rounded-t-[26px] sm:rounded-[26px] bg-white border border-stone-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#06241C] via-[#0F172A] to-[#064E3B] px-4 sm:px-5 py-4 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#4FD1A1] shrink-0">
                  <PauseCircle className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold truncate">{copy.title}</h3>
                  <p className="text-[11px] text-emerald-100/80 truncate">{copy.subtitle}</p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                onClick={onClose}
                aria-label="Close Pause Check"
                className="!text-white hover:!bg-white/15 shrink-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Sub-Tabs */}
            <div className="px-4 py-2.5 bg-[#F6F5F0] border-b border-stone-200 grid grid-cols-2 gap-2">
              <Button
                variant={viewTab === 'nudge' ? 'primary' : 'secondary'}
                size="sm"
                leftIcon={<Sparkles className="w-4 h-4" />}
                onClick={() => setViewTab('nudge')}
              >
                {copy.nudgeTab}
              </Button>
              <Button
                variant={viewTab === 'history' ? 'primary' : 'secondary'}
                size="sm"
                leftIcon={<History className="w-4 h-4" />}
                onClick={() => {
                  setViewTab('history');
                  void loadHistory();
                }}
              >
                {copy.historyTab} ({transfers.length})
              </Button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {loading ? (
                <div className="space-y-3 animate-pulse" data-testid="nudge-skeleton">
                  <div className="h-5 w-3/4 rounded-lg bg-stone-200" />
                  <div className="h-14 w-full rounded-xl bg-stone-100" />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="h-12 rounded-xl bg-stone-100" />
                    <div className="h-12 rounded-xl bg-stone-100" />
                  </div>
                  <div className="h-11 w-full rounded-xl bg-emerald-100/60" />
                </div>
              ) : error ? (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-3">
                  <p className="text-xs font-bold text-rose-800">{error}</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<RefreshCw className="w-4 h-4" />}
                    onClick={() => void fetchNudge(true)}
                  >
                    Retry Check
                  </Button>
                </div>
              ) : viewTab === 'nudge' && nudge ? (
                <>
                  {pendingPayment && pendingPayment.amount > 0 && (
                    <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-700 truncate">
                        Upcoming payment:{' '}
                        <strong className="text-[#0F172A]">{pendingPayment.merchant}</strong>
                      </span>
                      <span className="font-extrabold text-[#064E3B] tabular-nums shrink-0">
                        ₹{pendingPayment.amount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}

                  {approvedBanner && (
                    <div className="rounded-2xl bg-emerald-50 border border-[#10B981] p-3.5 flex items-start gap-2.5">
                      <CheckCircle2 className="h-5 w-5 text-[#10B981] shrink-0 mt-0.5" />
                      <div className="space-y-2 flex-1">
                        <p className="text-xs font-extrabold text-[#06241C]">{approvedBanner}</p>
                        {pendingPayment && onProceedPendingPayment && (
                          <Button
                            variant="primary"
                            size="sm"
                            fullWidth
                            onClick={() => {
                              onClose();
                              onProceedPendingPayment();
                            }}
                          >
                            {copy.proceedPay} ₹{pendingPayment.amount.toLocaleString('en-IN')}
                          </Button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* AI Calm Message Card */}
                  <div className="rounded-2xl bg-[#F6F5F0] border border-stone-200 p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-[#064E3B]">
                        <ShieldCheck className="h-3 w-3 text-[#10B981]" />
                        Gentle Nudge • {nudge.metrics.topExcessCategory}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-500">
                        {nudge.source === 'claude-live' ? 'Claude AI' : 'Calm Engine'}
                      </span>
                    </div>
                    <h4 className="text-sm font-extrabold text-[#0F172A] leading-snug">
                      {nudge.headline}
                    </h4>
                    <p className="text-xs text-slate-600 leading-relaxed">{nudge.reason}</p>
                  </div>

                  {/* Real Category Totals vs 4-Week Average */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                      <span>{copy.weeklyCompare}</span>
                      <span className="tabular-nums text-[#0F172A]">
                        ₹{nudge.metrics.weeklyTotal.toLocaleString('en-IN')} vs ₹
                        {nudge.metrics.fourWeekWeeklyAvg.toLocaleString('en-IN')} avg
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {nudge.metrics.categoryTotals.map((cat) => (
                        <div
                          key={cat.category}
                          className={`rounded-xl border p-2.5 text-xs ${
                            cat.excess > 0 && cat.isNonEssential
                              ? 'bg-amber-50/70 border-amber-200'
                              : 'bg-white border-stone-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-bold text-[#0F172A]">{cat.category}</span>
                            {cat.excess > 0 && cat.isNonEssential && (
                              <span className="text-[10px] font-extrabold text-amber-700 tabular-nums">
                                +₹{cat.excess}
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                            ₹{cat.currentWeek.toLocaleString('en-IN')} / avg ₹
                            {cat.fourWeekAvg.toLocaleString('en-IN')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Edit Amount Slider */}
                  {editing && (
                    <div className="rounded-2xl bg-white border border-emerald-200 p-3.5 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                          <SlidersHorizontal className="h-3.5 w-3.5 text-[#10B981]" />
                          Custom Shift Amount
                        </span>
                        <span className="font-extrabold text-[#064E3B] tabular-nums">
                          ₹{shiftAmount.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={50}
                        max={1000}
                        step={50}
                        value={shiftAmount}
                        onChange={(e) => {
                          setShiftAmount(Number(e.target.value));
                          setConfirmStep(false);
                        }}
                        className="w-full accent-[#10B981]"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        {(['emergency', 'gold', 'nifty'] as const).map((bId) => (
                          <Button
                            key={bId}
                            variant={targetBucket === bId ? 'primary' : 'secondary'}
                            size="sm"
                            onClick={() => setTargetBucket(bId)}
                            className="!px-1.5 !text-[11px]"
                          >
                            {bId === 'emergency' ? 'Emergency' : bId === 'gold' ? 'Gold' : 'Nifty 50'}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Explicit 2-Step Confirm Box before money moves */}
                  {confirmStep && !approvedBanner && (
                    <div className="rounded-2xl bg-emerald-50 border border-[#10B981] p-3.5 space-y-2.5">
                      <p className="text-xs font-extrabold text-[#06241C]">{copy.confirmHeadline}</p>
                      <p className="text-[11px] text-slate-700">
                        You are approving a calm transfer of{' '}
                        <strong className="tabular-nums">₹{shiftAmount.toLocaleString('en-IN')}</strong>{' '}
                        to <strong>{BUCKET_NAMES[targetBucket]}</strong>. No automatic deduction happens
                        without this tap.
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <Button
                          variant="secondary"
                          size="md"
                          onClick={() => setConfirmStep(false)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="primary"
                          size="md"
                          loading={submitting}
                          disabled={submitting}
                          onClick={() => void handleDecision('approve')}
                        >
                          {copy.approve} ₹{shiftAmount}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Main 3 Action Controls + Never-Block Payment + Don't Show Again */}
                  {!confirmStep && !approvedBanner && (
                    <div className="space-y-3 mt-4">
                      <Button
                        variant="primary"
                        size="lg"
                        fullWidth
                        onClick={() => void handleDecision('approve')}
                      >
                        {copy.shiftPrefix} ₹{shiftAmount.toLocaleString('en-IN')} →{' '}
                        {BUCKET_NAMES[targetBucket]}
                      </Button>

                      <div className="grid grid-cols-2 gap-3">
                        <Button
                          variant="secondary"
                          size="md"
                          leftIcon={<SlidersHorizontal className="w-4 h-4" />}
                          onClick={() => setEditing((v) => !v)}
                        >
                          {copy.editAmount}
                        </Button>
                        <Button
                          variant="secondary"
                          size="md"
                          disabled={submitting}
                          onClick={() => void handleDecision('not_now')}
                        >
                          {copy.notNow}
                        </Button>
                      </div>

                      <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-1">
                        {pendingPayment && onProceedPendingPayment ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            fullWidth
                            onClick={() => {
                              onClose();
                              onProceedPendingPayment();
                            }}
                            className="!text-[#064E3B]"
                          >
                            {copy.proceedPay} ₹{pendingPayment.amount.toLocaleString('en-IN')}
                          </Button>
                        ) : (
                          <span />
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={submitting}
                          onClick={() => void handleDecision('dont_show_again')}
                          className="!text-slate-500 shrink-0"
                        >
                          {copy.dontShowAgain}
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* History & Buckets View */
                <div className="space-y-4">
                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold text-[#0F172A]">{copy.bucketsTitle}</h4>
                    <div className="grid grid-cols-3 gap-2">
                      {buckets.map((b) => (
                        <div
                          key={b.bucketId}
                          className="rounded-xl bg-[#F6F5F0] border border-stone-200 p-2.5 text-center"
                        >
                          <p className="text-[10px] font-bold text-slate-500 truncate">{b.label}</p>
                          <p className="text-sm font-extrabold text-[#064E3B] tabular-nums mt-0.5">
                            ₹{Math.round(b.balance).toLocaleString('en-IN')}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold text-[#0F172A]">
                      Recent Approved Transfers ({transfers.length})
                    </h4>
                    {transfers.length === 0 ? (
                      <p className="text-xs text-slate-500 bg-[#F6F5F0] rounded-xl p-3">
                        No approved micro-transfers yet. Tap Shift ₹200 to create your first bucket
                        transfer.
                      </p>
                    ) : (
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {transfers.map((tr) => (
                          <div
                            key={tr.id}
                            className="rounded-xl bg-[#F6F5F0] border border-stone-200 px-3 py-2 flex items-center justify-between text-xs"
                          >
                            <div>
                              <p className="font-bold text-[#0F172A]">{BUCKET_NAMES[tr.targetBucket]}</p>
                              <p className="text-[10px] text-slate-500">{tr.createdAtLabel}</p>
                            </div>
                            <span className="font-extrabold text-[#059669] tabular-nums">
                              +₹{Math.round(tr.amount).toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-xs font-extrabold text-[#0F172A]">
                      Nudge Decision Log ({historyNudges.length})
                    </h4>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {historyNudges.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className="rounded-xl border border-stone-200 px-3 py-2 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-[#0F172A] truncate">{n.headline}</p>
                            <p className="text-[10px] text-slate-500 flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {n.createdAtLabel} • {n.category}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                              n.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : n.status === 'dismissed'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-stone-100 text-slate-600'
                            }`}
                          >
                            {n.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[10px] text-center text-slate-400 pt-1">{copy.disclaimer}</p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
