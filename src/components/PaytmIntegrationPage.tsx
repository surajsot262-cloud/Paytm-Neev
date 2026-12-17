import React from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Coins,
  Cpu,
  Landmark,
  Layers,
  ShieldCheck,
  Smartphone,
  TrendingUp,
} from 'lucide-react';
import { fadeUpCardVariants, staggerContainerVariants } from '../motion/tokens';
import { Button } from './ui/Button';

interface Props {
  onOpenCheckout: () => void;
  onOpenVault: () => void;
}

const FLOW_STEPS = [
  {
    step: '1',
    title: 'Paytm UPI Payment',
    detail: 'User pays ₹183 at a merchant via Paytm UPI rail.',
    icon: <Smartphone className="h-4 w-4 text-[#047857]" />,
  },
  {
    step: '2',
    title: 'Post-Payment Webhook',
    detail: 'Signed settlement event triggers within 300ms (zero checkout latency).',
    icon: <Cpu className="h-4 w-4 text-[#047857]" />,
  },
  {
    step: '3',
    title: 'Round-Up Rule Engine',
    detail: 'Computes next ₹10/₹20/₹50 spare change (strictly ≤ 10% payment cap).',
    icon: <Coins className="h-4 w-4 text-amber-600" />,
  },
  {
    step: '4',
    title: 'Paytm Money Units',
    detail: '80% credited to Suraksha Vault (Gold/Liquid) + 20% to Vikas Engine (Nifty 50).',
    icon: <Landmark className="h-4 w-4 text-[#047857]" />,
  },
];

export const PaytmIntegrationPage: React.FC<Props> = ({
  onOpenCheckout,
  onOpenVault,
}) => {
  return (
    <motion.div
      variants={staggerContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-4"
    >
      {/* Hero Banner */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-[24px] bg-gradient-to-br from-[#06241C] via-[#0F172A] to-[#064E3B] p-5 text-white shadow-md space-y-2"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[10px] font-extrabold text-emerald-200 uppercase tracking-wider">
          <Layers className="h-3.5 w-3.5 text-[#34D399]" />
          Paytm Ecosystem Integration Blueprint
        </span>
        <h3 className="text-lg sm:text-xl font-extrabold">
          How KoshWealth Plugs Into Paytm UPI &amp; Paytm Money
        </h3>
        <p className="text-xs text-emerald-100/90 max-w-2xl leading-relaxed">
          KoshWealth attaches right after UPI payment confirmation via a post-payment webhook so
          checkout speed never slows down, while Neev guides first-time savers on Paytm Money.
        </p>
      </motion.div>

      {/* (a) Simple Flow Diagram */}
      <motion.div
        variants={fadeUpCardVariants}
        className="rounded-[24px] bg-white border border-stone-200 p-5 shadow-sm space-y-3"
      >
        <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A]">
          (a) End-to-End Integration Flow
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {FLOW_STEPS.map((item, idx) => (
            <div
              key={item.step}
              className="relative rounded-2xl bg-[#F6F5F0] border border-stone-200 p-3.5 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="h-7 w-7 rounded-xl bg-white border border-stone-200 flex items-center justify-center">
                  {item.icon}
                </span>
                {idx < FLOW_STEPS.length - 1 && (
                  <ArrowRight className="hidden lg:block h-4 w-4 text-slate-500" />
                )}
              </div>
              <p className="text-xs font-extrabold text-[#0F172A]">
                {item.step}. {item.title}
              </p>
              <p className="text-[11px] text-slate-700 leading-snug">{item.detail}</p>
            </div>
          ))}
        </div>
      </motion.div>

      {/* (b) Revenue Model + (c) Demo Impact Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <motion.div
          variants={fadeUpCardVariants}
          className="rounded-[24px] bg-white border border-stone-200 p-5 shadow-sm space-y-3"
        >
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#047857]" />
            (b) Transparent Revenue Model
          </h4>
          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5 space-y-1.5">
            <p className="text-xs font-extrabold text-[#06241C]">
              ₹0 Fee on User Spare Change
            </p>
            <p className="text-xs text-slate-700 leading-relaxed">
              Round-ups are 100% commission-free for users—every rounded rupee goes directly into
              Gold/Liquid &amp; Nifty 50 units.
            </p>
          </div>
          <div className="rounded-2xl bg-[#F6F5F0] border border-stone-200 p-3.5 space-y-1.5">
            <p className="text-xs font-extrabold text-[#0F172A]">
              Small AUM Trail Fee via Paytm Money (0.25%–0.40% p.a.)
            </p>
            <p className="text-xs text-slate-700 leading-relaxed">
              Revenue scales naturally only as users stay invested and grow their Suraksha Vault
              &amp; Vikas Engine balances over 3+ years—aligning Paytm&apos;s incentives with user
              retention.
            </p>
          </div>
        </motion.div>

        <motion.div
          variants={fadeUpCardVariants}
          className="rounded-[24px] bg-white border border-stone-200 p-5 shadow-sm space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-[#047857]" />
              (c) Projected Behavioral Impact
            </h4>
            <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
              Demo Numbers (Illustrative Only)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-3.5">
              <p className="text-[10px] font-extrabold uppercase text-emerald-900">
                Stayed Invested in -4% Dip
              </p>
              <p className="text-2xl font-black text-[#047857] tabular-nums mt-1">84%</p>
              <p className="text-[11px] text-slate-700 mt-0.5">
                vs ~39% without Panic-Shield (demo benchmark)
              </p>
            </div>

            <div className="rounded-2xl bg-[#F6F5F0] border border-stone-200 p-3.5">
              <p className="text-[10px] font-extrabold uppercase text-slate-700">
                Avg. Monthly Saved / User
              </p>
              <p className="text-2xl font-black text-[#0F172A] tabular-nums mt-1">₹1,140</p>
              <p className="text-[11px] text-slate-700 mt-0.5">
                From daily ₹10–₹20 UPI sweeps (demo simulation)
              </p>
            </div>
          </div>

          <p className="text-[10px] text-slate-600">
            Note: Impact figures shown above are illustrative demo numbers for the hackathon pitch,
            not audited historical performance or investment advice.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <Button variant="primary" size="md" onClick={onOpenCheckout}>
              Try Live UPI Sweep
            </Button>
            <Button variant="secondary" size="md" onClick={onOpenVault}>
              Open My Vault
            </Button>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};
