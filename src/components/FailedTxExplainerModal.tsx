import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  LifeBuoy,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import { modalBackdropVariants, modalPanelVariants } from '../motion/tokens';
import type { ExplainFailureResponse, Language, SweepTransaction } from '../types';
import { Button } from './ui/Button';
import { buildStaticFailureExplainFallback } from '../utils/aiClientFallback';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  transaction: SweepTransaction | null;
  language: Language;
  onShareWithSupport: (summaryText: string, tx: SweepTransaction) => void;
  onSafeRetry?: (tx: SweepTransaction) => void;
}

const REC_BADGE: Record<'wait' | 'retry' | 'contact_bank', { label: string; cls: string }> = {
  wait: {
    label: 'Recommended: Wait for bank check',
    cls: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  retry: {
    label: 'Recommended: Safe to Retry',
    cls: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  contact_bank: {
    label: 'Recommended: Contact Bank / Support',
    cls: 'bg-rose-100 text-rose-900 border-rose-300',
  },
};

export const FailedTxExplainerModal: React.FC<Props> = ({
  isOpen,
  onClose,
  transaction,
  language,
  onShareWithSupport,
  onSafeRetry,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<ExplainFailureResponse | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [copied, setCopied] = useState(false);
  const [sharedSent, setSharedSent] = useState(false);

  const loadExplanation = async () => {
    if (!transaction) return;
    setLoading(true);
    setError(null);
    setSharedSent(false);
    try {
      const res = await fetch('/api/ai/explain-failure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          txId: transaction.id,
          utr: transaction.utr || `4352${String(Date.now()).slice(-8)}`,
          status: transaction.status || 'failed',
          reasonCode: transaction.reasonCode || 'timeout',
          amount: transaction.billAmount,
          merchant: transaction.merchant,
          ageMinutes: transaction.ageMinutes ?? 8,
          paymentMethod: transaction.paymentMethod || 'UPI',
          debited: Boolean(transaction.debited) || transaction.reasonCode === 'debit-but-no-credit',
          timestamp: transaction.timestamp,
          language,
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (res.status === 404 || !ct.includes('application/json')) {
        const fallback = buildStaticFailureExplainFallback(transaction, language);
        setData(fallback);
        setCountdown(fallback.nextCheckSeconds || 0);
        return;
      }
      if (!res.ok) {
        throw new Error(`Could not analyze transaction (HTTP ${res.status})`);
      }
      const parsed = (await res.json()) as ExplainFailureResponse;
      setData(parsed);
      setCountdown(parsed.nextCheckSeconds || 0);
    } catch {
      const fallback = buildStaticFailureExplainFallback(transaction, language);
      setData(fallback);
      setCountdown(fallback.nextCheckSeconds || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && transaction) {
      void loadExplanation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, transaction?.id, language]);

  useEffect(() => {
    if (!isOpen || countdown <= 0) return;
    const t = window.setInterval(() => {
      setCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, [isOpen, countdown]);

  const handleCopyDetails = async () => {
    if (!data) return;
    const text = [
      `Merchant: ${data.merchant}`,
      `Amount: ₹${data.amount}`,
      `Status: ${data.status} (${data.reasonCode})`,
      `UPI Txn ID: ${data.txId}`,
      `UTR Number: ${data.utr}`,
      `Time: ${data.timestamp}`,
      `Payment Method: ${data.paymentMethod}`,
      `Debited: ${data.debited ? 'Yes' : 'No'}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard restrictions in headless env
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleShareSupport = () => {
    if (!transaction || !data) return;
    const text = `Txn ID: ${data.txId} | UTR: ${data.utr} | ₹${data.amount} to ${data.merchant} (${data.status} - ${data.reasonCode}) at ${data.timestamp}.`;
    setSharedSent(true);
    onShareWithSupport(text, transaction);
  };

  return (
    <AnimatePresence>
      {isOpen && transaction && (
        <motion.div
          variants={modalBackdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
        >
          <motion.div
            variants={modalPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="w-full max-w-lg rounded-t-[26px] sm:rounded-[26px] bg-white border border-stone-200 shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#0F172A] to-[#064E3B] px-4 sm:px-5 py-4 text-white flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300 shrink-0">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold truncate">
                    Explain Payment Issue • {transaction.merchant}
                  </h3>
                  <p className="text-[11px] text-emerald-100/80 tabular-nums truncate">
                    ₹{transaction.billAmount.toLocaleString('en-IN')} •{' '}
                    {transaction.paymentMethod || 'UPI'} •{' '}
                    {(transaction.reasonCode || 'timeout').replace(/_/g, ' ')}
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                onClick={onClose}
                aria-label="Close Failure Explainer"
                className="!text-white hover:!bg-white/15 shrink-0"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
              {loading ? (
                <div className="space-y-3 animate-pulse">
                  <div className="h-14 rounded-2xl bg-stone-100" />
                  <div className="h-16 rounded-2xl bg-stone-100" />
                  <div className="h-24 rounded-2xl bg-stone-100" />
                </div>
              ) : error ? (
                <div className="rounded-2xl bg-rose-50 border border-rose-200 p-4 space-y-3">
                  <p className="text-xs font-bold text-rose-800">{error}</p>
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={<RefreshCw className="w-4 h-4" />}
                    onClick={() => void loadExplanation()}
                  >
                    Retry Explanation
                  </Button>
                </div>
              ) : data ? (
                <>
                  {/* Rule-Enforced Debit Safety Banner (in code, not AI) */}
                  {data.doNotRetryImmediately && (
                    <div className="rounded-2xl bg-rose-50 border border-rose-300 px-3.5 py-3 flex items-start gap-2.5">
                      <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                      <div className="text-xs text-rose-900">
                        <p className="font-extrabold">
                          Money debited — do not retry immediately
                        </p>
                        <p className="text-[11px] text-rose-800 mt-0.5">
                          Retrying right now can cause a duplicate deduction while the bank
                          reconciles UTR <span className="font-mono font-bold">{data.utr}</span>.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Live Pending Countdown Timer */}
                  {(data.status === 'pending' || data.status === 'processing_too_long') && (
                    <div className="rounded-2xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-amber-900 flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                        {countdown > 0
                          ? `Next bank status check in ${countdown}s`
                          : 'Ready to re-check bank confirmation'}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        leftIcon={<RefreshCw className="w-4 h-4" />}
                        onClick={() => void loadExplanation()}
                      >
                        Check now
                      </Button>
                    </div>
                  )}

                  {/* 3-Step Visual Timeline (Initiated -> Sent to bank -> Awaiting confirmation) */}
                  <div className="rounded-2xl bg-[#F6F5F0] border border-stone-200 p-3.5 space-y-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Settlement Timeline
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {data.timeline.map((step, i) => {
                        const isStuck = step.state === 'stuck' || step.state === 'failed';
                        return (
                          <div
                            key={step.key}
                            className={`rounded-xl border p-2 text-center ${
                              step.state === 'done'
                                ? 'bg-emerald-50 border-emerald-200'
                                : step.state === 'stuck'
                                ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-300'
                                : step.state === 'failed'
                                ? 'bg-rose-50 border-rose-300 ring-1 ring-rose-300'
                                : 'bg-white border-stone-200'
                            }`}
                          >
                            <div className="flex items-center justify-center mb-1">
                              {step.state === 'done' ? (
                                <CheckCircle2 className="h-4 w-4 text-[#10B981]" />
                              ) : isStuck ? (
                                <AlertTriangle
                                  className={`h-4 w-4 ${
                                    step.state === 'stuck' ? 'text-amber-600' : 'text-rose-600'
                                  }`}
                                />
                              ) : (
                                <Clock className="h-4 w-4 text-slate-400" />
                              )}
                            </div>
                            <p className="text-[10px] font-extrabold text-[#0F172A] leading-tight">
                              {i + 1}. {step.label}
                            </p>
                            <p className="text-[9px] font-bold uppercase text-slate-500 mt-0.5">
                              {step.state === 'stuck'
                                ? 'Stuck here'
                                : step.state === 'failed'
                                ? 'Stopped'
                                : step.state}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* AI Explanation Card */}
                  <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-2.5 shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${
                          REC_BADGE[data.explanation.recommendation].cls
                        }`}
                      >
                        {REC_BADGE[data.explanation.recommendation].label}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {data.source === 'claude-live' ? 'Claude AI' : 'Settlement Rules'}
                      </span>
                    </div>

                    <p className="text-xs text-[#0F172A] font-semibold leading-relaxed">
                      {data.explanation.whyItHappened}
                    </p>

                    <div className="space-y-1.5 pt-1">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                        What to do next
                      </p>
                      <ul className="space-y-1">
                        {data.explanation.steps.slice(0, 3).map((st, idx) => (
                          <li key={idx} className="text-xs text-slate-700 flex items-start gap-2">
                            <span className="h-4 w-4 rounded-full bg-emerald-100 text-[#064E3B] text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                              {idx + 1}
                            </span>
                            <span>{st}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <p className="text-[11px] font-semibold text-slate-500 bg-[#F6F5F0] rounded-xl px-3 py-2">
                      {data.explanation.riskNote}
                    </p>
                  </div>

                  {/* Proof To Save */}
                  <div className="rounded-2xl bg-[#F6F5F0] border border-stone-200 p-3 space-y-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      Proof To Save
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {data.explanation.proofToSave.map((item, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg bg-white border border-stone-200 px-2.5 py-1 text-[10px] font-mono font-bold text-[#0F172A]"
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>

                  {sharedSent && (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800">
                      Ticket details prepared and shared with KoshWealth Support.
                    </div>
                  )}

                  {/* Actions */}
                  <div className="space-y-3 mt-4">
                    <div className="grid grid-cols-2 gap-3">
                      <Button
                        variant="secondary"
                        size="md"
                        leftIcon={copied ? <Check className="w-4 h-4 text-[#10B981]" /> : <Copy className="w-4 h-4" />}
                        onClick={() => void handleCopyDetails()}
                      >
                        {copied ? 'Details Copied' : 'Copy details'}
                      </Button>
                      <Button
                        variant="primary"
                        size="md"
                        leftIcon={<LifeBuoy className="w-4 h-4" />}
                        onClick={handleShareSupport}
                      >
                        Share with support
                      </Button>
                    </div>

                    {!data.doNotRetryImmediately &&
                      data.explanation.recommendation === 'retry' &&
                      onSafeRetry && (
                        <Button
                          variant="primary"
                          size="lg"
                          fullWidth
                          onClick={() => {
                            onClose();
                            onSafeRetry(transaction);
                          }}
                        >
                          Safe Retry ₹{data.amount.toLocaleString('en-IN')}
                        </Button>
                      )}
                  </div>
                </>
              ) : null}

              <p className="text-[10px] text-center text-slate-400">
                Educational guidance, not financial advice.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
