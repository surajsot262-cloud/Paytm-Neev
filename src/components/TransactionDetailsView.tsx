import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Copy,
  CheckCircle2,
  MapPin,
  User,
  Landmark,
  ShieldCheck,
  Users,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatedRupee } from '../motion/MotionPrimitives';
import { MOTION_EASINGS, MOTION_SPRING, buttonMotionProps } from '../motion/tokens';
import type { SplitFriend, SplitGroup } from '../types';
import { playPaymentSuccessSound, unlockSpeechAndSound } from '../utils/voiceSpeech';

export interface ReceiptData {
  id: string;
  merchant: string;
  recipientUpi: string;
  category: string;
  billAmount: number;
  sweptAmount: number;
  totalPaid: number;
  goldAdded: number;
  equityAdded: number;
  goldPctUsed: number;
  equityPctUsed: number;
  senderName: string;
  senderUpiMasked: string;
  senderBankLabel: string;
  paidAtLabel: string;
  upiRefNo: string;
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitsToWords(n: number): string {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
}

export function numberToIndianWords(amount: number): string {
  const n = Math.max(0, Math.round(amount));
  if (n === 0) return 'Rupees Zero Only';
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;

  if (crore) parts.push(`${twoDigitsToWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  if (hundred) parts.push(`${ONES[hundred]} Hundred`);
  if (rest) parts.push(twoDigitsToWords(rest));

  return `Rupees ${parts.join(' ')} Only`;
}

const CATEGORY_OPTIONS = ['Services', 'Food & Tea', 'Groceries', 'Commute', 'UPI Round-Up', 'Shopping'];

interface Props {
  receipt: ReceiptData;
  animateOnOpen?: boolean;
  onBack: () => void;
  onPayAgain: () => void;
  onViewHistory: () => void;
  onOpenHelp: () => void;
  splitGroups?: SplitGroup[];
  splitFriends?: SplitFriend[];
  onSplitPayment?: (input: {
    groupId?: string | null;
    friendIds?: string[];
    merchant: string;
    totalAmount: number;
  }) => Promise<void>;
  onOpenSplitGroups?: () => void;
}

export const TransactionDetailsView: React.FC<Props> = ({
  receipt,
  animateOnOpen = true,
  onBack,
  onPayAgain,
  onViewHistory,
  onOpenHelp,
  splitGroups = [],
  splitFriends = [],
  onSplitPayment,
  onOpenSplitGroups,
}) => {
  const prefersReduced = useReducedMotion();
  const [phase, setPhase] = useState<'processing' | 'burst' | 'details'>(
    animateOnOpen && !prefersReduced ? 'processing' : 'details'
  );
  const [category, setCategory] = useState<string>(receipt.category || 'Services');
  const [editingCat, setEditingCat] = useState<boolean>(false);
  const [showSplitBox, setShowSplitBox] = useState<boolean>(false);
  const [selectedSplitGroupId, setSelectedSplitGroupId] = useState<string>(
    () => splitGroups.find((g) => g.autoSplit)?.id || splitGroups[0]?.id || ''
  );
  const [splitDispatchStatus, setSplitDispatchStatus] = useState<string | null>(null);
  const [isSendingSplit, setIsSendingSplit] = useState<boolean>(false);
  const [showDetailsAccordion, setShowDetailsAccordion] = useState<boolean>(false);
  const [copiedRef, setCopiedRef] = useState<boolean>(false);
  const [sharedFlash, setSharedFlash] = useState<boolean>(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('paytm_neev_pay_sound') !== 'off';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!animateOnOpen || prefersReduced) {
      setPhase('details');
      if (animateOnOpen && soundEnabled) {
        playPaymentSuccessSound({
          totalPaid: receipt.totalPaid,
          sweptAmount: receipt.sweptAmount,
          merchant: receipt.merchant,
          announceVoice: false,
        });
      }
      return;
    }
    setPhase('processing');
    const t1 = window.setTimeout(() => {
      setPhase('burst');
      if (soundEnabled) {
        playPaymentSuccessSound({
          totalPaid: receipt.totalPaid,
          sweptAmount: receipt.sweptAmount,
          merchant: receipt.merchant,
          announceVoice: false,
        });
      }
    }, 650);
    const t2 = window.setTimeout(() => setPhase('details'), 1450);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [receipt.id, receipt.totalPaid, receipt.sweptAmount, receipt.merchant, animateOnOpen, prefersReduced, soundEnabled]);

  const handleCopyRef = () => {
    void navigator.clipboard?.writeText(receipt.upiRefNo);
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 1500);
  };

  const handleShare = () => {
    const text = `Settled ₹${receipt.totalPaid} to ${receipt.merchant} via KoshWealth • UPI Ref: ${receipt.upiRefNo}`;
    void navigator.clipboard?.writeText(text);
    setSharedFlash(true);
    window.setTimeout(() => setSharedFlash(false), 1600);
  };

  return (
    <div className="absolute inset-0 z-40 bg-[#F6F5F0] flex flex-col overflow-hidden">
      <AnimatePresence mode="wait">
        {phase === 'processing' && (
          <motion.div
            key="pay-processing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center bg-gradient-to-b from-[#0F172A] via-[#132A23] to-[#064E3B] text-white p-6 text-center space-y-4"
          >
            <div className="relative h-20 w-20 flex items-center justify-center">
              <motion.span
                animate={{ rotate: 360 }}
                transition={{ duration: 0.9, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 rounded-full border-4 border-emerald-400/20 border-t-[#10B981]"
              />
              <span className="text-2xl font-black text-[#34D399]">₹</span>
            </div>
            <div>
              <p className="text-sm font-extrabold">Minting Settlement...</p>
              <p className="text-xs text-emerald-200 mt-1 tabular-nums">
                Transferring ₹{receipt.totalPaid.toLocaleString('en-IN')} to {receipt.merchant}
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-[10px] text-emerald-300 font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" />
              KoshWealth Instant Rail • {receipt.senderBankLabel}
            </div>
          </motion.div>
        )}

        {phase === 'burst' && (
          <motion.div
            key="pay-burst"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center bg-white p-6 text-center space-y-4"
          >
            <div className="relative flex items-center justify-center">
              <motion.span
                initial={{ scale: 0.6, opacity: 0.85 }}
                animate={{ scale: 2.2, opacity: 0 }}
                transition={{ duration: 0.75, ease: MOTION_EASINGS.entrance }}
                className="absolute h-20 w-20 rounded-full bg-emerald-400"
              />
              <motion.div
                initial={{ scale: 0.3, rotate: -18 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={MOTION_SPRING}
                className="relative h-20 w-20 rounded-full bg-[#1DB954] flex items-center justify-center text-white shadow-xl shadow-emerald-500/35"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} className="h-10 w-10">
                  <motion.path
                    d="M5 13l4 4L19 7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.35, delay: 0.1 }}
                  />
                </svg>
              </motion.div>
            </div>
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
            >
              <p className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                ₹{receipt.totalPaid.toLocaleString('en-IN')}
              </p>
              <p className="text-xs font-extrabold text-[#059669] mt-0.5">
                Transfer Settled!
              </p>
              {receipt.sweptAmount > 0 && (
                <p className="text-[11px] font-bold text-[#0F172A] mt-1">
                  🪙 +₹{receipt.sweptAmount} coins dropped into Neev Vault
                </p>
              )}
            </motion.div>
          </motion.div>
        )}

        {phase === 'details' && (
          <motion.div
            key="pay-details"
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: MOTION_EASINGS.entrance }}
            className="flex-1 flex flex-col overflow-hidden"
          >
            {/* Top Bar (← Settlement Receipt | Sound | Share | Help) */}
            <div className="px-4 py-3 flex items-center justify-between bg-[#F6F5F0]">
              <button
                type="button"
                onClick={onBack}
                className="flex items-center gap-2 text-[#0F172A] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="text-sm font-extrabold">Settlement Slip</span>
              </button>

              <div className="flex items-center gap-2.5 text-xs font-bold text-[#0F172A]">
                <button
                  type="button"
                  onClick={() => {
                    unlockSpeechAndSound();
                    if (soundEnabled) {
                      setSoundEnabled(false);
                      try {
                        window.localStorage.setItem('paytm_neev_pay_sound', 'off');
                      } catch {
                        // ignore
                      }
                    } else {
                      setSoundEnabled(true);
                      try {
                        window.localStorage.setItem('paytm_neev_pay_sound', 'on');
                      } catch {
                        // ignore
                      }
                      playPaymentSuccessSound({
                        totalPaid: receipt.totalPaid,
                        sweptAmount: receipt.sweptAmount,
                        merchant: receipt.merchant,
                        announceVoice: false,
                      });
                    }
                  }}
                  title={soundEnabled ? 'Mute payment coin sound' : 'Play payment coin sound'}
                  className="inline-flex items-center gap-1 rounded-full bg-white border border-stone-200 px-2 py-0.5 text-[10px] font-extrabold text-[#0F172A] hover:border-[#10B981] cursor-pointer"
                >
                  {soundEnabled ? (
                    <Volume2 className="h-3 w-3 text-[#059669]" />
                  ) : (
                    <VolumeX className="h-3 w-3 text-slate-400" />
                  )}
                  <span>{soundEnabled ? 'Sound' : 'Muted'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="hover:text-[#059669] cursor-pointer"
                >
                  {sharedFlash ? 'Copied ✓' : 'Share'}
                </button>
                <button
                  type="button"
                  onClick={onOpenHelp}
                  className="hover:text-[#059669] cursor-pointer"
                >
                  Help
                </button>
              </div>
            </div>

            {/* Scrollable KoshWealth Bento Passbook Slip */}
            <div className="flex-1 overflow-y-auto px-3.5 pb-4 space-y-3 no-scrollbar">
              {/* Top Obsidian Settlement Hero Card */}
              <div className="rounded-[22px] bg-gradient-to-br from-[#0F172A] via-[#132A23] to-[#064E3B] text-white p-4 shadow-md space-y-2.5">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
                    Settled Amount
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 border border-emerald-300/30 px-2 py-0.5 text-[10px] font-extrabold text-emerald-200">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </span>
                </div>
                <div className="text-3xl font-black text-white tabular-nums">
                  <AnimatedRupee value={receipt.totalPaid} durationMs={420} />
                </div>
                <p className="text-xs font-medium text-emerald-100/80">
                  {numberToIndianWords(receipt.totalPaid)}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    {editingCat ? (
                      <select
                        value={category}
                        onChange={(e) => {
                          setCategory(e.target.value);
                          setEditingCat(false);
                        }}
                        className="rounded-xl border border-emerald-400/40 bg-[#0F172A] px-2.5 py-1 text-xs font-bold text-white"
                      >
                        {CATEGORY_OPTIONS.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1 text-xs font-bold text-white">
                        <span>🏦</span> {category}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingCat((v) => !v)}
                      className="text-xs font-bold text-[#34D399] hover:text-white cursor-pointer"
                    >
                      {editingCat ? 'Done' : 'Edit'}
                    </button>
                  </div>

                  <motion.button
                    {...buttonMotionProps}
                    type="button"
                    onClick={() => setShowSplitBox((v) => !v)}
                    className="rounded-full bg-[#10B981] hover:bg-[#059669] px-3.5 py-1 text-xs font-extrabold text-[#06231B] cursor-pointer"
                  >
                    Split this Payment
                  </motion.button>
                </div>

                <AnimatePresence>
                  {showSplitBox && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      className="mt-2 rounded-xl bg-white text-[#0F172A] p-3 text-[11px] space-y-2 tabular-nums"
                    >
                      <div className="flex justify-between">
                        <span>Merchant Bill Paid</span>
                        <strong>₹{receipt.billAmount}</strong>
                      </div>
                      {receipt.sweptAmount > 0 && (
                        <div className="flex justify-between text-[#059669]">
                          <span>Neev Coin Round-Up Saved</span>
                          <strong>+₹{receipt.sweptAmount}</strong>
                        </div>
                      )}

                      {onSplitPayment && (
                        <div className="pt-2 border-t border-stone-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="font-extrabold flex items-center gap-1">
                              <Users className="h-3.5 w-3.5 text-[#059669]" />
                              Split &amp; Send to Friends&apos; App
                            </span>
                            {onOpenSplitGroups && (
                              <button
                                type="button"
                                onClick={onOpenSplitGroups}
                                className="text-[10px] font-extrabold text-[#059669] hover:underline cursor-pointer"
                              >
                                Add Friend / Group
                              </button>
                            )}
                          </div>

                          {splitGroups.length > 0 ? (
                            <>
                              <select
                                value={selectedSplitGroupId || splitGroups[0].id}
                                onChange={(e) => setSelectedSplitGroupId(e.target.value)}
                                className="w-full rounded-lg border border-stone-200 bg-[#F6F5F0] px-2 py-1.5 text-[11px] font-bold text-[#0F172A]"
                              >
                                {splitGroups.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.name} ({g.friendIds.length + 1} ways • ₹
                                    {Math.max(
                                      1,
                                      Math.round(receipt.billAmount / (g.friendIds.length + 1))
                                    )}
                                    /each)
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                disabled={isSendingSplit}
                                onClick={async () => {
                                  setIsSendingSplit(true);
                                  const gid = selectedSplitGroupId || splitGroups[0].id;
                                  const grp = splitGroups.find((g) => g.id === gid);
                                  await onSplitPayment({
                                    groupId: gid,
                                    merchant: receipt.merchant,
                                    totalAmount: receipt.billAmount,
                                  });
                                  const ways = (grp?.friendIds.length || 1) + 1;
                                  const perHead = Math.max(1, Math.round(receipt.billAmount / ways));
                                  setSplitDispatchStatus(
                                    `Sent ₹${perHead}/friend directly to ${grp?.name || 'group'} members' KoshWealth app!`
                                  );
                                  setIsSendingSplit(false);
                                }}
                                className="w-full rounded-xl bg-[#0F172A] text-white py-1.5 px-3 text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                              >
                                <Send className="h-3 w-3 text-[#34D399]" />
                                {isSendingSplit
                                  ? 'Sending to Friends...'
                                  : 'Send Split to Friends’ App'}
                              </button>
                            </>
                          ) : splitFriends.length > 0 ? (
                            <button
                              type="button"
                              disabled={isSendingSplit}
                              onClick={async () => {
                                setIsSendingSplit(true);
                                await onSplitPayment({
                                  friendIds: splitFriends.map((f) => f.id),
                                  merchant: receipt.merchant,
                                  totalAmount: receipt.billAmount,
                                });
                                setSplitDispatchStatus(
                                  `Split pushed to ${splitFriends.length} friends' KoshWealth app!`
                                );
                                setIsSendingSplit(false);
                              }}
                              className="w-full rounded-xl bg-[#0F172A] text-white py-1.5 px-3 text-[11px] font-extrabold cursor-pointer"
                            >
                              Split with All {splitFriends.length} Friends
                            </button>
                          ) : (
                            <p className="text-[10px] text-slate-500">
                              No friends/groups yet. Tap &ldquo;Add Friend / Group&rdquo; above.
                            </p>
                          )}

                          {splitDispatchStatus && (
                            <p className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-1">
                              {splitDispatchStatus}
                            </p>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Dual Transfer Counterparty Card */}
              <div className="rounded-[22px] bg-white shadow-sm border border-stone-200/80 divide-y divide-stone-100">
                {/* 2. To (Recipient) Section */}
                <div className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Paid To
                      </p>
                      <h4 className="text-base font-extrabold text-[#0F172A] truncate">
                        {receipt.merchant}
                      </h4>
                      <p className="text-[11px] text-slate-500 truncate">
                        Handle: <span className="font-mono">{receipt.recipientUpi}</span>
                      </p>
                    </div>
                    <div className="h-10 w-10 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#059669] shrink-0">
                      <User className="h-5 w-5" />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-0.5">
                    <motion.button
                      {...buttonMotionProps}
                      type="button"
                      onClick={onPayAgain}
                      className="rounded-xl bg-[#0F172A] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#1E293B] cursor-pointer"
                    >
                      Pay Again
                    </motion.button>
                    <motion.button
                      {...buttonMotionProps}
                      type="button"
                      onClick={onViewHistory}
                      className="rounded-xl border border-stone-200 bg-[#F6F5F0] px-3.5 py-1.5 text-xs font-extrabold text-[#0F172A] hover:border-[#10B981] cursor-pointer"
                    >
                      View History
                    </motion.button>
                  </div>
                </div>

                {/* 3. From (Sender) & UPI Reference Section */}
                <div className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Debited From
                      </p>
                      <h4 className="text-base font-extrabold text-[#0F172A] truncate">
                        {receipt.senderName}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-mono truncate">
                        ID: {receipt.senderUpiMasked}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                        <span>{receipt.senderBankLabel}</span>
                        <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-100 text-[#0F172A]">
                          <Landmark className="h-2.5 w-2.5" />
                        </span>
                      </p>
                    </div>
                    <div className="h-10 w-10 rounded-2xl bg-[#0F172A] text-[#34D399] flex items-center justify-center font-extrabold text-xs shrink-0">
                      {receipt.senderName.slice(0, 2).toUpperCase()}
                    </div>
                  </div>

                  <div className="pt-1 space-y-1 text-[11px] text-slate-500">
                    <p>Settled at {receipt.paidAtLabel}</p>
                    <p className="flex items-center gap-2 tabular-nums">
                      <span>Ref No: {receipt.upiRefNo}</span>
                      <button
                        type="button"
                        onClick={handleCopyRef}
                        className="font-extrabold text-[#059669] hover:text-[#0F172A] inline-flex items-center gap-0.5 cursor-pointer"
                      >
                        {copiedRef ? 'Copied ✓' : 'Copy'}
                        {!copiedRef && <Copy className="h-3 w-3" />}
                      </button>
                    </p>
                  </div>

                  {/* Payment Details Expandable Toggle */}
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setShowDetailsAccordion((v) => !v)}
                      className="text-xs font-extrabold text-[#059669] flex items-center gap-1 cursor-pointer"
                    >
                      Split &amp; Coin Breakdown
                      {showDetailsAccordion ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <AnimatePresence>
                      {showDetailsAccordion && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          className="mt-2 rounded-xl bg-[#F6F5F0] p-2.5 text-[11px] text-slate-700 space-y-1 tabular-nums"
                        >
                          <div className="flex justify-between">
                            <span>Order / Bill Amount</span>
                            <strong>₹{receipt.billAmount}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Neev Coin Round-Up Saved</span>
                            <strong className="text-[#059669]">+₹{receipt.sweptAmount}</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Gold / Equity Split</span>
                            <strong>
                              {receipt.goldPctUsed}% : {receipt.equityPctUsed}%
                            </strong>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* View Payment Location Card */}
              <div className="rounded-2xl bg-white border border-stone-200/80 px-4 py-3 flex items-center justify-between shadow-2xs">
                <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#059669]" />
                  Merchant Settlement Zone
                </span>
                <span className="text-[10px] font-semibold text-slate-400">Bengaluru, IN</span>
              </div>

              {/* KoshWealth Clearing Footer */}
              <div className="py-1 flex items-center justify-center gap-2 text-[10px] text-slate-400 font-bold">
                <span className="text-[#0F172A] font-black">
                  Kosh<span className="text-[#059669]">Wealth</span>
                </span>
                <span>•</span>
                <span>Instant UPI Clearing</span>
                <span>•</span>
                <span>Coin-Verified</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
