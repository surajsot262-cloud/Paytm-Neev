import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  Calculator,
  Plus,
  Target,
  Trash2,
  Wallet,
  PiggyBank,
  CheckCircle2,
  AlertCircle,
  BarChart3,
} from 'lucide-react';
import { AnimatedRupee } from '../motion/MotionPrimitives';
import {
  MOTION_EASINGS,
  MOTION_SPRING,
  buttonMotionProps,
  fadeUpCardVariants,
} from '../motion/tokens';
import { DailySpendItem } from '../types';

interface Props {
  dailySpends: DailySpendItem[];
  monthlySpendTarget: number;
  monthlySaveTarget: number;
  monthlyBaseSpend: number;
  monthlySavedAmount: number;
  onChangeSpendTarget: (val: number) => void;
  onChangeSaveTarget: (val: number) => void;
  onAddDailySpend: (item: Omit<DailySpendItem, 'id' | 'dateLabel'>) => void;
  onRemoveDailySpend: (id: string) => void;
}

const CATEGORIES: DailySpendItem['category'][] = [
  'Food & Tea',
  'Groceries',
  'Commute',
  'Bills',
  'Shopping',
];

const SHORT_CAT_LABELS: Record<DailySpendItem['category'], string> = {
  'Food & Tea': 'Food',
  Groceries: 'Kirana',
  Commute: 'Travel',
  Bills: 'Bills',
  Shopping: 'Shop',
};

export const DailySpendTargetPanel: React.FC<Props> = ({
  dailySpends,
  monthlySpendTarget,
  monthlySaveTarget,
  monthlyBaseSpend,
  monthlySavedAmount,
  onChangeSpendTarget,
  onChangeSaveTarget,
  onAddDailySpend,
  onRemoveDailySpend,
}) => {
  const prefersReduced = useReducedMotion();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<DailySpendItem['category']>('Food & Tea');
  const [chartView, setChartView] = useState<'days' | 'category'>('days');
  const [formError, setFormError] = useState<string | null>(null);
  const [chartUpdatedFlash, setChartUpdatedFlash] = useState(false);

  const todaySpendTotal = dailySpends
    .filter((d) => d.dateLabel === 'Today')
    .reduce((sum, item) => sum + item.amount, 0);
  const trackedSpendTotal = dailySpends.reduce((sum, item) => sum + item.amount, 0);
  const totalMonthlySpend = monthlyBaseSpend + trackedSpendTotal;

  const spendRatio =
    monthlySpendTarget > 0 ? Math.min(1, totalMonthlySpend / monthlySpendTarget) : 0;
  const saveRatio =
    monthlySaveTarget > 0 ? Math.min(1, monthlySavedAmount / monthlySaveTarget) : 0;
  const spendRatioPct = Math.round(spendRatio * 100);
  const saveRatioPct = Math.round(saveRatio * 100);

  const remainingBudget = monthlySpendTarget - totalMonthlySpend;
  const daysLeftInMonth = 14;
  const safeDailyBudget = Math.max(0, Math.round(remainingBudget / daysLeftInMonth));
  const avgDailySpend = Math.round(totalMonthlySpend / 17);

  // Auto-updating Daily Spend Chart data (reacts live to every added/removed/UPI spend)
  const dailyBars = useMemo(() => {
    const dayOrder = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Today'];
    const baseByDay: Record<string, number> = {
      Mon: 420,
      Tue: 380,
      Wed: 510,
      Thu: 295,
      Fri: 460,
      Sat: 610,
      Sun: 340,
      Today: 0,
    };

    for (const item of dailySpends) {
      const key = dayOrder.includes(item.dateLabel) ? item.dateLabel : 'Today';
      baseByDay[key] = (baseByDay[key] || 0) + item.amount;
    }

    const items = dayOrder.map((label) => ({
      label,
      amount: baseByDay[label],
      isToday: label === 'Today',
    }));
    const maxVal = Math.max(...items.map((b) => b.amount), 100);
    return items.map((b) => ({
      ...b,
      ratio: Math.max(0.06, b.amount / maxVal),
    }));
  }, [dailySpends]);

  const categoryBars = useMemo(() => {
    const totals: Record<DailySpendItem['category'], number> = {
      'Food & Tea': 0,
      Groceries: 0,
      Commute: 0,
      Bills: 0,
      Shopping: 0,
    };
    for (const item of dailySpends) {
      totals[item.category] = (totals[item.category] || 0) + item.amount;
    }
    const maxVal = Math.max(...Object.values(totals), 100);
    return CATEGORIES.map((cat) => ({
      label: SHORT_CAT_LABELS[cat],
      amount: totals[cat],
      isToday: false,
      ratio: Math.max(0.05, totals[cat] / maxVal),
    }));
  }, [dailySpends]);

  const activeBars = chartView === 'days' ? dailyBars : categoryBars;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!title.trim()) {
      setFormError('Please enter a spend item name (e.g. Lunch).');
      return;
    }
    if (Number.isNaN(num) || num <= 0) {
      setFormError('Please enter a valid amount greater than ₹0.');
      return;
    }
    setFormError(null);
    onAddDailySpend({
      title: title.trim(),
      category,
      amount: Math.round(num),
    });
    setTitle('');
    setAmount('');
    setChartUpdatedFlash(true);
    window.setTimeout(() => setChartUpdatedFlash(false), 1400);
  };

  return (
    <motion.aside
      variants={fadeUpCardVariants}
      initial="hidden"
      animate="visible"
      className="rounded-[24px] bg-white/95 backdrop-blur-xl border border-slate-200/90 text-slate-900 shadow-[0_20px_50px_-15px_rgba(11,25,56,0.1)] overflow-hidden flex flex-col lg:max-h-[820px]"
    >
      {/* Header */}
      <div className="bg-gradient-to-r from-[#0F172A] to-[#064E3B] px-5 py-4 text-white flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight">
              Daily Spends &amp; Monthly Targets
            </h2>
            <p className="text-[11px] text-emerald-100/80">
              Auto-updating daily spend chart + monthly spend &amp; save goals
            </p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-3.5 overflow-y-auto inspector-scroll flex-1">
        {/* Daily Spend Summary KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 tabular-nums">
          <div className="rounded-2xl bg-[#F6F5F0] border border-slate-200/80 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-400">Today Spend</p>
            <p className="text-lg font-extrabold text-[#0F172A] mt-0.5">
              <AnimatedRupee value={todaySpendTotal} />
            </p>
          </div>
          <div className="rounded-2xl bg-[#F6F5F0] border border-slate-200/80 p-3">
            <p className="text-[10px] font-bold uppercase text-slate-400">Avg / Day</p>
            <p className="text-lg font-extrabold text-slate-800 mt-0.5">
              <AnimatedRupee value={avgDailySpend} />
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 p-3">
            <p className="text-[10px] font-bold uppercase text-[#0F172A]">Safe / Day</p>
            <p className="text-lg font-extrabold text-[#10B981] mt-0.5">
              <AnimatedRupee value={safeDailyBudget} />
            </p>
          </div>
        </div>

        {/* Auto-Updating Daily Spend Chart */}
        <div className="rounded-2xl bg-[#F6F5F0] border border-slate-200/80 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <BarChart3 className="h-4 w-4 text-[#10B981]" />
              Daily Spend Live Chart
              {chartUpdatedFlash && (
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[9px] font-extrabold text-emerald-700">
                  Updated ✓
                </span>
              )}
            </h3>
            <div className="flex rounded-lg bg-white p-0.5 border border-slate-200/80">
              {(['days', 'category'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setChartView(tab)}
                  className={`relative rounded-md px-2 py-0.5 text-[10px] font-bold cursor-pointer transition ${
                    chartView === tab ? 'text-[#06231B]' : 'text-slate-500'
                  }`}
                >
                  {chartView === tab && (
                    <motion.span
                      layoutId="spendChartTabPill"
                      transition={MOTION_SPRING}
                      className="absolute inset-0 rounded-md bg-[#10B981]"
                    />
                  )}
                  <span className="relative z-10">
                    {tab === 'days' ? 'By Day' : 'By Category'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Animated Bars growing up from zero via GPU transform: scaleY */}
          <div className="rounded-xl bg-white border border-slate-200/70 px-3 pt-4 pb-2">
            <div className="h-24 flex items-end justify-between gap-1.5">
              {activeBars.map((bar) => (
                <div
                  key={`${chartView}-${bar.label}`}
                  className="flex-1 flex flex-col items-center h-full justify-end group"
                >
                  <span className="text-[9px] font-bold text-slate-500 mb-1 tabular-nums opacity-85 group-hover:opacity-100">
                    {bar.amount > 0 ? `₹${bar.amount}` : '₹0'}
                  </span>
                  <div className="w-full flex-1 flex items-end justify-center">
                    <motion.div
                      initial={prefersReduced ? false : { scaleY: 0 }}
                      animate={{ scaleY: bar.ratio }}
                      transition={{ duration: 0.45, ease: MOTION_EASINGS.entrance }}
                      style={{ transformOrigin: 'bottom' }}
                      className={`w-full max-w-[22px] h-full rounded-t-lg ${
                        bar.isToday
                          ? 'bg-gradient-to-t from-[#0F172A] to-[#10B981]'
                          : 'bg-[#10B981]/70 group-hover:bg-[#10B981]'
                      }`}
                    />
                  </div>
                  <span
                    className={`text-[9px] mt-1 font-bold ${
                      bar.isToday ? 'text-[#0F172A]' : 'text-slate-400'
                    }`}
                  >
                    {bar.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Monthly Target Section (Spend Target + Save Target) */}
        <div className="rounded-2xl bg-[#F6F5F0] border border-slate-200/80 p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-[#0F172A] flex items-center gap-1.5">
              <Target className="h-4 w-4 text-[#10B981]" />
              This Month’s Targets
            </h3>
            <span className="text-[10px] font-semibold text-slate-500">Editable</span>
          </div>

          {/* 1. Monthly Spend Target */}
          <div className="rounded-xl bg-white p-3 border border-slate-200/70 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                <Wallet className="h-3.5 w-3.5 text-[#F59E0B]" />
                Max Spend Target
              </span>
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-slate-400">₹</span>
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={monthlySpendTarget}
                  onChange={(e) => onChangeSpendTarget(Math.max(0, Number(e.target.value)))}
                  className="w-24 rounded-lg border border-slate-200 bg-[#F6F5F0] px-2 py-1 text-right text-xs font-extrabold text-[#0F172A] tabular-nums focus:border-[#10B981] focus:outline-none"
                />
              </div>
            </div>

            <div className="relative h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <motion.div
                initial={false}
                animate={{ scaleX: spendRatio }}
                transition={{ duration: 0.45, ease: MOTION_EASINGS.entrance }}
                style={{ transformOrigin: 'left' }}
                className={`absolute inset-0 rounded-full ${
                  remainingBudget < 0
                    ? 'bg-rose-500'
                    : spendRatioPct >= 85
                    ? 'bg-[#F59E0B]'
                    : 'bg-[#10B981]'
                }`}
              />
            </div>

            <div className="flex items-center justify-between text-[10px] tabular-nums">
              <span className="text-slate-500 font-semibold">
                Spent: <AnimatedRupee value={totalMonthlySpend} /> ({spendRatioPct}%)
              </span>
              <span
                className={`font-extrabold flex items-center gap-1 ${
                  remainingBudget < 0 ? 'text-rose-600' : 'text-[#10B981]'
                }`}
              >
                {remainingBudget < 0 ? (
                  <>
                    <AlertCircle className="h-3 w-3" />
                    Over by <AnimatedRupee value={Math.abs(remainingBudget)} />
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    <AnimatedRupee value={remainingBudget} /> left
                  </>
                )}
              </span>
            </div>
          </div>

          {/* 2. Monthly Save Target */}
          <div className="rounded-xl bg-white p-3 border border-slate-200/70 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                <PiggyBank className="h-3.5 w-3.5 text-[#10B981]" />
                Monthly Save Target
              </span>
              <div className="flex items-center gap-1">
                <span className="text-xs font-bold text-slate-400">₹</span>
                <input
                  type="number"
                  min={500}
                  step={250}
                  value={monthlySaveTarget}
                  onChange={(e) => onChangeSaveTarget(Math.max(0, Number(e.target.value)))}
                  className="w-24 rounded-lg border border-slate-200 bg-[#F6F5F0] px-2 py-1 text-right text-xs font-extrabold text-[#10B981] tabular-nums focus:border-[#10B981] focus:outline-none"
                />
              </div>
            </div>

            <div className="relative h-2 w-full rounded-full bg-slate-100 overflow-hidden">
              <motion.div
                initial={false}
                animate={{ scaleX: saveRatio }}
                transition={{ duration: 0.45, ease: MOTION_EASINGS.entrance }}
                style={{ transformOrigin: 'left' }}
                className="absolute inset-0 rounded-full bg-[#10B981]"
              />
            </div>

            <div className="flex items-center justify-between text-[10px] tabular-nums">
              <span className="text-slate-500 font-semibold">
                Saved: <AnimatedRupee value={monthlySavedAmount} /> ({saveRatioPct}%)
              </span>
              <span className="font-extrabold text-[#0F172A]">
                {monthlySavedAmount >= monthlySaveTarget ? (
                  'Goal Reached! 🎉'
                ) : (
                  <>
                    <AnimatedRupee value={monthlySaveTarget - monthlySavedAmount} /> to goal
                  </>
                )}
              </span>
            </div>
          </div>
        </div>

        {/* Add Daily Spend Calculator Form */}
        <form
          onSubmit={handleAdd}
          className="rounded-2xl bg-white border border-slate-200/80 p-3 space-y-2 shadow-2xs"
        >
          <p className="text-[11px] font-extrabold text-[#0F172A]">Log &amp; Auto-Update Chart</p>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Lunch / Petrol"
              className="rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-1.5 text-xs text-slate-900 focus:border-[#10B981] focus:outline-none"
            />
            <input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="₹ Amount"
              className="rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-1.5 text-xs font-bold text-slate-900 tabular-nums focus:border-[#10B981] focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as DailySpendItem['category'])}
              className="flex-1 rounded-xl border border-slate-200 bg-[#F6F5F0] px-2.5 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#10B981] focus:outline-none"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <motion.button
              {...buttonMotionProps}
              type="submit"
              className="rounded-xl bg-[#10B981] hover:bg-[#059669] px-3 py-1.5 text-xs font-extrabold text-[#06231B] flex items-center gap-1 cursor-pointer shadow-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Spend
            </motion.button>
          </div>
          {formError && (
            <p className="text-[11px] font-semibold text-rose-600">{formError}</p>
          )}
        </form>

        {/* Daily Spends List */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-extrabold text-[#0F172A]">Logged Spends</span>
            <span className="text-slate-400 font-semibold tabular-nums">
              {dailySpends.length} items
            </span>
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto inspector-scroll pr-1">
            <AnimatePresence initial={false}>
              {dailySpends.map((item) => (
                <motion.div
                  key={item.id}
                  layout
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 16 }}
                  transition={{ duration: 0.22, ease: MOTION_EASINGS.entrance }}
                  className="flex items-center justify-between rounded-xl bg-[#F6F5F0] border border-slate-200/70 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-bold text-slate-800 truncate">{item.title}</p>
                    <p className="text-[10px] text-slate-500">
                      {item.category} • {item.dateLabel}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-extrabold text-[#0F172A] tabular-nums">
                      ₹{item.amount.toLocaleString('en-IN')}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveDailySpend(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.aside>
  );
};
