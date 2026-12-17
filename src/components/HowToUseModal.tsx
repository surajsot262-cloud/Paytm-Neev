import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HelpCircle,
  X,
  QrCode,
  TrendingUp,
  ShieldAlert,
  Award,
  Calculator,
  CandlestickChart,
  History,
  BrainCircuit,
  ArrowRight,
  Sparkles,
  Database,
  LifeBuoy,
} from 'lucide-react';
import {
  buttonMotionProps,
  fadeUpCardVariants,
  modalBackdropVariants,
  modalPanelVariants,
  staggerContainerVariants,
} from '../motion/tokens';
import { SidebarScreenId } from './SideNav';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onJumpToScreen: (screen: SidebarScreenId) => void;
}

interface GuideStep {
  screen: SidebarScreenId;
  badge: string;
  title: string;
  description: string;
  cta: string;
  icon: React.ReactNode;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    screen: 'upi',
    badge: 'Step 1',
    title: 'UPI Checkout & Spare-Change Sweep',
    description:
      'Pick a merchant (e.g. Asha Tiffins ₹183), keep Auto-save ₹17 ON, and tap Pay ₹200—or click "Simulate 7 Days of UPI Spends" in the top bar to stream 7 micro-sweeps.',
    cta: 'Try UPI Pay',
    icon: <QrCode className="h-4 w-4" />,
  },
  {
    screen: 'dashboard',
    badge: 'Step 2',
    title: 'Calm Vault & -4% Market Dip Shield',
    description:
      'Click "Simulate -4% Market Dip" at the top. Gold/Liquid rises +0.6% to absorb the Nifty dip, keeping your balance green (+₹18) and shifting future sweeps to 90:10.',
    cta: 'Open Calm Vault',
    icon: <TrendingUp className="h-4 w-4" />,
  },
  {
    screen: 'copilot',
    badge: 'Step 3',
    title: 'Panic-Shield & Floating Neev Sahayak',
    description:
      'Toggle English / Hinglish / ಕನ್ನಡ and tap "Withdraw All Money" to see the AI Intervention Modal offer profit-only withdrawal—or chat via the bottom-right "Ask Neev AI" button.',
    cta: 'Try Panic-Shield',
    icon: <ShieldAlert className="h-4 w-4" />,
  },
  {
    screen: 'graduate',
    badge: 'Step 4',
    title: 'Graduate to Level 2 (65:35)',
    description:
      'Complete 3 calm deposits without panic-withdrawing to unlock Level 2: Balanced Builder and compare 5-year wealth against a 6.5% Bank FD and 3% Savings Account.',
    cta: 'View Graduation',
    icon: <Award className="h-4 w-4" />,
  },
];

const EXTRA_TOOLS: GuideStep[] = [
  {
    screen: 'spends',
    badge: 'Tool',
    title: 'Daily Spends & Monthly Targets',
    description:
      'Log daily expenses or pay via UPI to watch the Daily Spend Live Chart auto-update against your editable Max Spend & Monthly Save targets.',
    cta: 'Open Spends',
    icon: <Calculator className="h-4 w-4" />,
  },
  {
    screen: 'trader',
    badge: 'Tool',
    title: 'Stocks Trading (Trader Mode)',
    description:
      'Switch to the dedicated NSE Watchlist, intraday chart, and BUY/SELL order ticket—kept cleanly separate from your Calm Investor Vault.',
    cta: 'Open Trader',
    icon: <CandlestickChart className="h-4 w-4" />,
  },
  {
    screen: 'history',
    badge: 'Tool',
    title: 'Payment History Ledger',
    description:
      'Search and filter every UPI bill, spare-change sweep, stock trade, and profit withdrawal in one place.',
    cta: 'Open History',
    icon: <History className="h-4 w-4" />,
  },
  {
    screen: 'telemetry',
    badge: 'AI',
    title: 'AI Engine Telemetry & Gemini Hook',
    description:
      'Inspect live anxiety scores, raw getNeevAI() requests, JSON responses, or plug in a Gemini API key for live LLM reasoning.',
    cta: 'Open Telemetry',
    icon: <BrainCircuit className="h-4 w-4" />,
  },
  {
    screen: 'database',
    badge: 'DB',
    title: 'Users & SQLite WAL Database',
    description:
      'Switch between persisted users, create new accounts, or seed +500 users in one transaction to verify large-scale persistence.',
    cta: 'Open Database',
    icon: <Database className="h-4 w-4" />,
  },
  {
    screen: 'help',
    badge: 'Help',
    title: 'Help Center, Tickets & Gemini Chat',
    description:
      'Raise a support ticket for any problem or ask our Gemini-powered AI chatbox anything about payments, features, or investing.',
    cta: 'Open Help',
    icon: <LifeBuoy className="h-4 w-4" />,
  },
];

export const HowToUseModal: React.FC<Props> = ({
  isOpen,
  onClose,
  onJumpToScreen,
}) => {
  const handleGo = (screen: SidebarScreenId) => {
    onJumpToScreen(screen);
    onClose();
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
            className="w-full max-w-3xl rounded-[26px] bg-white shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[88vh]"
          >
            {/* Header */}
            <div className="bg-gradient-to-r from-[#0F172A] via-[#003b99] to-[#059669] px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-2xl bg-[#10B981]/20 border border-[#10B981]/40 flex items-center justify-center text-[#10B981]">
                  <HelpCircle className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold flex items-center gap-2">
                    How to Use KoshWealth
                    <span className="rounded-full bg-emerald-400/20 border border-emerald-300/35 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                      Interactive Guide
                    </span>
                  </h3>
                  <p className="text-xs text-emerald-100/85">
                    Use the left sidebar buttons to switch cleanly between screens—or jump directly below
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close How to Use Guide"
                className="rounded-full p-1.5 text-white/80 hover:bg-white/15 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-5 bg-[#F6F5F0]/60">
              {/* Quick Tip Banner */}
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2.5 text-xs text-[#0F172A]">
                <Sparkles className="h-4 w-4 text-[#10B981] shrink-0" />
                <span>
                  <strong>Quick Demo Tip:</strong> Click{' '}
                  <strong>&ldquo;Simulate 7 Days of UPI Spends&rdquo;</strong> then{' '}
                  <strong>&ldquo;Simulate -4% Market Dip&rdquo;</strong> in the top bar to see the
                  entire AI Behavioral Shield work end-to-end!
                </span>
              </div>

              {/* 4-Step Investor Journey */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Core 4-Step Investor Journey
                </h4>
                <motion.div
                  variants={staggerContainerVariants}
                  initial="hidden"
                  animate="visible"
                  className="grid grid-cols-1 md:grid-cols-2 gap-3"
                >
                  {GUIDE_STEPS.map((item) => (
                    <motion.div
                      key={item.screen}
                      variants={fadeUpCardVariants}
                      className="rounded-2xl bg-white border border-slate-200/85 p-4 shadow-2xs flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A]/8 px-2 py-0.5 text-[10px] font-extrabold text-[#0F172A]">
                            <span className="text-[#10B981]">{item.icon}</span>
                            {item.badge}
                          </span>
                        </div>
                        <h5 className="text-xs font-extrabold text-[#0F172A]">{item.title}</h5>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      <motion.button
                        {...buttonMotionProps}
                        type="button"
                        onClick={() => handleGo(item.screen)}
                        className="self-start rounded-xl bg-[#10B981]/15 hover:bg-[#10B981]/25 px-3 py-1.5 text-[11px] font-extrabold text-[#0F172A] flex items-center gap-1 cursor-pointer"
                      >
                        {item.cta}
                        <ArrowRight className="h-3 w-3" />
                      </motion.button>
                    </motion.div>
                  ))}
                </motion.div>
              </div>

              {/* Extra Tools Section */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Spends, Stocks Trading, History &amp; AI Tools
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {EXTRA_TOOLS.map((item) => (
                    <div
                      key={item.screen}
                      className="rounded-2xl bg-white border border-slate-200/85 p-3.5 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0F172A]">
                          <span className="text-[#10B981]">{item.icon}</span>
                          {item.title}
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {item.description}
                        </p>
                      </div>
                      <motion.button
                        {...buttonMotionProps}
                        type="button"
                        onClick={() => handleGo(item.screen)}
                        className="shrink-0 rounded-xl bg-[#0F172A] hover:bg-[#06231B] px-2.5 py-1.5 text-[10px] font-extrabold text-white cursor-pointer"
                      >
                        {item.cta}
                      </motion.button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-3 bg-white border-t border-slate-200 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                Illustrative simulation, not investment advice.
              </span>
              <motion.button
                {...buttonMotionProps}
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#10B981] hover:bg-[#059669] px-4 py-2 text-xs font-extrabold text-[#06231B] cursor-pointer"
              >
                Got It, Let’s Explore
              </motion.button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
