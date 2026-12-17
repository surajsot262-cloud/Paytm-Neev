import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  QrCode,
  Landmark,
  Plus,
  CheckCircle2,
  Copy,
  ShieldCheck,
  Trash2,
  Star,
  UserCircle2,
} from 'lucide-react';
import {
  buttonMotionProps,
  modalBackdropVariants,
  modalPanelVariants,
} from '../motion/tokens';
import { BankAccount } from '../types';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  userName: string;
  userPhone: string;
  upiHandle: string;
  bankAccounts: BankAccount[];
  onAddBankAccount: (input: {
    bankName: string;
    accountNumber: string;
    ifsc: string;
    holderName: string;
    makePrimary: boolean;
  }) => Promise<void>;
  onSetPrimaryBank: (bankId: string) => Promise<void>;
  onRemoveBank: (bankId: string) => Promise<void>;
}

/**
 * Generates a deterministic 15x15 visual QR pattern for the user's UPI handle.
 */
function buildQrCells(seedText: string): boolean[][] {
  const size = 15;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  // Finder corners (top-left, top-right, bottom-left)
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        grid[r0 + r][c0 + c] = border || center;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 5);
  drawFinder(size - 5, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 6 && c < 6) ||
        (r < 6 && c >= size - 6) ||
        (r >= size - 6 && c < 6);
      if (inFinder) continue;
      hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
      grid[r][c] = (hash >>> 28) % 2 === 0;
    }
  }
  return grid;
}

const POPULAR_BANKS = [
  'State Bank of India',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Canara Bank',
];

export const QrProfileBankModal: React.FC<Props> = ({
  isOpen,
  onClose,
  userName,
  userPhone,
  upiHandle,
  bankAccounts,
  onAddBankAccount,
  onSetPrimaryBank,
  onRemoveBank,
}) => {
  const [copied, setCopied] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [bankName, setBankName] = useState('ICICI Bank');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('ICIC0000412');
  const [holderName, setHolderName] = useState(userName);
  const [makePrimary, setMakePrimary] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const qrCells = buildQrCells(upiHandle);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(upiHandle);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const digits = accountNumber.replace(/\D/g, '');
    if (!bankName.trim()) {
      setFormError('Select or enter a bank name.');
      return;
    }
    if (digits.length < 6) {
      setFormError('Enter at least 6 digits for the bank account number.');
      return;
    }
    if (ifsc.trim().length < 6) {
      setFormError('Enter a valid IFSC code (e.g. ICIC0000412).');
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onAddBankAccount({
        bankName: bankName.trim(),
        accountNumber: digits,
        ifsc: ifsc.trim().toUpperCase(),
        holderName: holderName.trim() || userName,
        makePrimary,
      });
      setAccountNumber('');
      setShowAddForm(false);
    } finally {
      setSaving(false);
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <motion.div
            variants={modalPanelVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="w-full max-w-lg rounded-[26px] bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#0F172A] via-[#003b99] to-[#059669] px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-[#10B981] text-[#06231B] flex items-center justify-center font-extrabold text-sm shadow-sm">
                  <UserCircle2 className="h-6 w-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-extrabold">{userName}</h3>
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-400/20 border border-emerald-300/35 px-2 py-0.5 text-[9px] font-bold text-emerald-200">
                      <ShieldCheck className="h-3 w-3" /> UPI Verified
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-100/85 font-mono">{userPhone}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Profile and QR"
                className="rounded-full p-1.5 text-white/80 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-4 overflow-y-auto space-y-4 bg-[#F6F5F0]/70">
              {/* Personal Receive QR Section */}
              <div className="rounded-2xl bg-white border border-slate-200/85 p-4 flex flex-col sm:flex-row items-center gap-4 shadow-2xs">
                <div className="rounded-2xl bg-white p-2.5 border-2 border-[#0F172A]/15 shadow-xs shrink-0">
                  <svg
                    viewBox="0 0 150 150"
                    className="h-28 w-28"
                    aria-label={`QR Code for ${upiHandle}`}
                  >
                    <rect width="150" height="150" fill="#ffffff" />
                    {qrCells.map((row, r) =>
                      row.map((filled, c) =>
                        filled ? (
                          <rect
                            key={`${r}-${c}`}
                            x={c * 10 + 1}
                            y={r * 10 + 1}
                            width={8}
                            height={8}
                            rx={1.5}
                            fill={
                              (r < 5 && c < 5) ||
                              (r < 5 && c >= 10) ||
                              (r >= 10 && c < 5)
                                ? '#0F172A'
                                : '#0f172a'
                            }
                          />
                        ) : null
                      )
                    )}
                    <rect x="61" y="61" width="28" height="28" rx="6" fill="#10B981" />
                    <text
                      x="75"
                      y="80"
                      textAnchor="middle"
                      fontSize="14"
                      fontWeight="900"
                      fill="#06231B"
                    >
                      ₹
                    </text>
                  </svg>
                </div>

                <div className="space-y-2 text-center sm:text-left flex-1">
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#10B981]">
                    <QrCode className="h-3.5 w-3.5" />
                    Receive Money via KoshWealth UPI
                  </span>
                  <p className="text-xs text-slate-600">
                    Scan with any BHIM UPI app (GPay, PhonePe, etc.) to pay{' '}
                    <strong className="text-[#0F172A]">{userName}</strong>.
                  </p>
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <span className="rounded-xl bg-[#F6F5F0] border border-slate-200 px-3 py-1.5 text-xs font-mono font-bold text-[#0F172A]">
                      {upiHandle}
                    </span>
                    <motion.button
                      {...buttonMotionProps}
                      type="button"
                      onClick={handleCopy}
                      className="rounded-xl bg-[#10B981] hover:bg-[#059669] px-2.5 py-1.5 text-[11px] font-extrabold text-[#06231B] flex items-center gap-1 cursor-pointer"
                    >
                      {copied ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </>
                      )}
                    </motion.button>
                  </div>
                </div>
              </div>

              {/* Linked Bank Accounts + Add Bank Account */}
              <div className="rounded-2xl bg-white border border-slate-200/85 p-4 space-y-3 shadow-2xs">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
                    <Landmark className="h-4 w-4 text-[#10B981]" />
                    Linked Bank Accounts ({bankAccounts.length})
                  </h4>
                  <motion.button
                    {...buttonMotionProps}
                    type="button"
                    onClick={() => {
                      setShowAddForm((v) => !v);
                      setFormError(null);
                    }}
                    className="rounded-xl bg-[#0F172A] hover:bg-[#06231B] px-2.5 py-1.5 text-[11px] font-extrabold text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-[#10B981]" />
                    {showAddForm ? 'Cancel' : 'Add Bank Account'}
                  </motion.button>
                </div>

                {/* Add Bank Account Form */}
                <AnimatePresence>
                  {showAddForm && (
                    <motion.form
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      onSubmit={handleAddSubmit}
                      className="rounded-2xl bg-[#F6F5F0] border border-emerald-200 p-3 space-y-2.5"
                    >
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">
                            Bank Name
                          </label>
                          <select
                            value={bankName}
                            onChange={(e) => setBankName(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800"
                          >
                            {POPULAR_BANKS.map((b) => (
                              <option key={b} value={b}>
                                {b}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">
                            IFSC Code
                          </label>
                          <input
                            type="text"
                            value={ifsc}
                            onChange={(e) => setIfsc(e.target.value)}
                            placeholder="ICIC0000412"
                            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900 uppercase"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">
                            Account Number
                          </label>
                          <input
                            type="text"
                            value={accountNumber}
                            onChange={(e) => setAccountNumber(e.target.value)}
                            placeholder="e.g. 112233445566"
                            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-bold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500 mb-1">
                            Account Holder
                          </label>
                          <input
                            type="text"
                            value={holderName}
                            onChange={(e) => setHolderName(e.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0F172A] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={makePrimary}
                            onChange={(e) => setMakePrimary(e.target.checked)}
                            className="accent-[#10B981]"
                          />
                          Set as Primary UPI Bank
                        </label>
                        <motion.button
                          {...buttonMotionProps}
                          type="submit"
                          disabled={saving}
                          className="rounded-xl bg-[#10B981] hover:bg-[#059669] px-3.5 py-1.5 text-xs font-extrabold text-[#06231B] cursor-pointer"
                        >
                          {saving ? 'Linking...' : 'Link Bank Account'}
                        </motion.button>
                      </div>

                      {formError && (
                        <p className="text-[11px] font-semibold text-rose-600">{formError}</p>
                      )}
                    </motion.form>
                  )}
                </AnimatePresence>

                {/* Bank Cards */}
                <div className="space-y-2">
                  {bankAccounts.map((bank) => (
                    <div
                      key={bank.id}
                      className={`rounded-2xl p-3 border flex items-center justify-between gap-2 ${
                        bank.isPrimary
                          ? 'bg-emerald-50 border-[#10B981]'
                          : 'bg-[#F6F5F0] border-slate-200/70'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-9 w-9 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0F172A] shrink-0">
                          <Landmark className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-extrabold text-[#0F172A] truncate">
                              {bank.bankName}
                            </p>
                            {bank.isPrimary && (
                              <span className="rounded-full bg-[#0F172A] px-2 py-0.5 text-[9px] font-bold text-white flex items-center gap-0.5 shrink-0">
                                <Star className="h-2.5 w-2.5 text-[#10B981]" /> Primary
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-500 font-mono">
                            A/c {bank.accountNumberMasked} • IFSC {bank.ifsc}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!bank.isPrimary && (
                          <>
                            <button
                              type="button"
                              onClick={() => void onSetPrimaryBank(bank.id)}
                              className="rounded-xl bg-white hover:bg-cyan-100 border border-slate-200 px-2.5 py-1 text-[10px] font-bold text-[#0F172A] cursor-pointer"
                            >
                              Set Primary
                            </button>
                            <button
                              type="button"
                              onClick={() => void onRemoveBank(bank.id)}
                              aria-label={`Remove ${bank.bankName}`}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
