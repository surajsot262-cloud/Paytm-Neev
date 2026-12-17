import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { History, Search, X, ArrowUpRight, ArrowDownLeft, TrendingUp, AlertTriangle } from 'lucide-react';
import { AnimatedRupee } from '../motion/MotionPrimitives';
import {
  fadeUpCardVariants,
  modalBackdropVariants,
  modalPanelVariants,
} from '../motion/tokens';
import { Button } from './ui/Button';
import { SweepTransaction } from '../types';

interface Props {
  isOpen?: boolean;
  inline?: boolean;
  onClose?: () => void;
  transactions: SweepTransaction[];
  onSelectTransaction?: (tx: SweepTransaction) => void;
  onExplainFailure?: (tx: SweepTransaction) => void;
}

export const PaymentHistoryModal: React.FC<Props> = ({
  isOpen = true,
  inline = false,
  onClose,
  transactions,
  onSelectTransaction,
  onExplainFailure,
}) => {
  const [filter, setFilter] = useState<'all' | 'issues' | SweepTransaction['type']>('all');
  const [query, setQuery] = useState('');

  const filtered = transactions.filter((tx) => {
    const isIssue = tx.status && tx.status !== 'success';
    const matchesType =
      filter === 'all' ? true : filter === 'issues' ? Boolean(isIssue) : tx.type === filter;
    const matchesQuery =
      !query.trim() ||
      tx.merchant.toLowerCase().includes(query.toLowerCase()) ||
      tx.category.toLowerCase().includes(query.toLowerCase()) ||
      (tx.reasonCode || '').toLowerCase().includes(query.toLowerCase());
    return matchesType && matchesQuery;
  });

  const totalBillsPaid = transactions.reduce((acc, tx) => acc + tx.billAmount, 0);
  const totalSwept = transactions.reduce((acc, tx) => acc + tx.sweptAmount, 0);

  const cardBody = (
    <div
      className={`w-full rounded-[26px] bg-white border border-slate-200 overflow-hidden flex flex-col ${
        inline ? 'shadow-[0_20px_50px_-15px_rgba(11,25,56,0.1)] max-h-[780px]' : 'max-w-2xl shadow-2xl max-h-[85vh]'
      }`}
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0F172A] to-[#064E3B] px-5 py-4 text-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
            <History className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold">Payment &amp; Investment History</h3>
            <p className="text-[11px] text-emerald-100/80">
              Complete ledger of UPI payments, spare-change sweeps, stock trades &amp; exits
            </p>
          </div>
        </div>

        {!inline && onClose && (
          <Button
            variant="ghost"
            size="sm"
            iconOnly
            onClick={onClose}
            aria-label="Close Payment History"
            className="!text-white hover:!bg-white/15"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 p-3.5 sm:p-4 bg-[#F6F5F0] border-b border-slate-200 tabular-nums">
        <div className="rounded-2xl bg-white p-3 border border-slate-200/70">
          <p className="text-[10px] font-bold uppercase text-slate-400">Transactions</p>
          <p className="text-lg font-extrabold text-[#0F172A]">{transactions.length}</p>
        </div>
        <div className="rounded-2xl bg-white p-3 border border-slate-200/70">
          <p className="text-[10px] font-bold uppercase text-slate-400">Bills &amp; Orders</p>
          <p className="text-lg font-extrabold text-slate-800">
            <AnimatedRupee value={totalBillsPaid} />
          </p>
        </div>
        <div className="rounded-2xl bg-white p-3 border border-slate-200/70">
          <p className="text-[10px] font-bold uppercase text-slate-400">Swept to Vault</p>
          <p className="text-lg font-extrabold text-[#10B981]">
            <AnimatedRupee value={totalSwept} prefix="+₹" />
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search merchant, stock, or category..."
            className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] pl-8 pr-3 py-1.5 text-xs text-slate-800 focus:border-[#10B981] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'issues', label: 'Stuck / Failed' },
              { id: 'upi-sweep', label: 'UPI Sweeps' },
              { id: 'stock-trade', label: 'Stocks' },
              { id: 'profit-exit', label: 'Withdrawals' },
            ] as const
          ).map((tab) => (
            <Button
              key={tab.id}
              variant={filter === tab.id ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setFilter(tab.id)}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      </div>

      {/* Transaction Rows */}
      <div className="p-4 overflow-y-auto space-y-2 flex-1">
        {filtered.length === 0 ? (
          <p className="text-center text-xs text-slate-400 py-8">
            No matching transactions found.
          </p>
        ) : (
          filtered.map((tx) => {
            const txStatus = tx.status || 'success';
            const isIssue = txStatus !== 'success';
            return (
              <div
                key={tx.id}
                className={`w-full flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 transition ${
                  isIssue
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-[#F6F5F0] border-slate-200/70 hover:border-[#10B981]'
                }`}
              >
                <Button
                  variant="ghost"
                  size="md"
                  fullWidth
                  onClick={() =>
                    isIssue && onExplainFailure ? onExplainFailure(tx) : onSelectTransaction?.(tx)
                  }
                  className="!justify-between !text-left !h-auto !p-0 hover:!bg-transparent"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isIssue
                          ? 'bg-amber-100 text-amber-700'
                          : tx.type === 'stock-trade'
                          ? 'bg-cyan-100 text-[#0F172A]'
                          : tx.type === 'profit-exit'
                          ? 'bg-emerald-100 text-[#10B981]'
                          : 'bg-white text-[#0F172A] border border-slate-200'
                      }`}
                    >
                      {isIssue ? (
                        <AlertTriangle className="h-4 w-4" />
                      ) : tx.type === 'stock-trade' ? (
                        <TrendingUp className="h-4 w-4" />
                      ) : tx.type === 'profit-exit' ? (
                        <ArrowDownLeft className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-xs font-extrabold text-slate-900 truncate">{tx.merchant}</p>
                        {isIssue && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase ${
                              txStatus === 'failed'
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-amber-200 text-amber-900'
                            }`}
                          >
                            {txStatus.replace(/_/g, ' ')}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 tabular-nums truncate">
                        {tx.category} • {tx.timestamp}
                        {tx.reasonCode && ` • ${tx.reasonCode.replace(/_/g, ' ')}`}
                        {tx.sweptAmount > 0 && ` • Split ${tx.goldPctUsed}:${tx.equityPctUsed}`}
                      </p>
                    </div>
                  </div>

                  <div className="text-right tabular-nums shrink-0">
                    <p className="text-xs font-extrabold text-[#0F172A]">
                      ₹{Math.round(tx.billAmount).toLocaleString('en-IN')}
                    </p>
                    {tx.sweptAmount > 0 ? (
                      <p className="text-[10px] font-extrabold text-[#10B981]">
                        +₹{tx.sweptAmount} swept (₹{tx.goldAdded}G / ₹{tx.equityAdded}E)
                      </p>
                    ) : (
                      <p className="text-[10px] text-slate-400">
                        {isIssue
                          ? tx.debited
                            ? 'Debited • Pending'
                            : 'Needs check'
                          : tx.type === 'stock-trade'
                          ? 'NSE Order'
                          : 'View Receipt →'}
                      </p>
                    )}
                  </div>
                </Button>

                {isIssue && onExplainFailure && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => onExplainFailure(tx)}
                    className="shrink-0 sm:ml-2"
                  >
                    Explain this
                  </Button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  if (inline) {
    return (
      <motion.div variants={fadeUpCardVariants} initial="hidden" animate="visible">
        {cardBody}
      </motion.div>
    );
  }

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
            className="w-full max-w-2xl"
          >
            {cardBody}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
