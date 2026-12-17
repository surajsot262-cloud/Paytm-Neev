import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  QrCode,
  TrendingUp,
  ShieldAlert,
  Award,
  Calculator,
  CandlestickChart,
  History,
  BrainCircuit,
  Database,
  LifeBuoy,
  Landmark,
  ShieldCheck,
  Users,
  ChevronRight,
  LogOut,
  Split,
  Trophy,
  Menu,
  X,
} from 'lucide-react';
import { AnimatedRupee } from '../motion/MotionPrimitives';
import { MOTION_SPRING } from '../motion/tokens';

export type SidebarScreenId =
  | 'upi'
  | 'dashboard'
  | 'copilot'
  | 'graduate'
  | 'spends'
  | 'split'
  | 'leaderboard'
  | 'trader'
  | 'history'
  | 'telemetry'
  | 'database'
  | 'help';

interface NavItem {
  id: SidebarScreenId;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
  badge?: string;
}

interface Props {
  activeScreen: SidebarScreenId;
  onSelectScreen: (id: SidebarScreenId) => void;
  totalBalance: number;
  goldPct: number;
  equityPct: number;
  historyCount: number;
  anxietyScore: number;
  activeUserName: string;
  activeUserPhone: string;
  activeUserUpi: string;
  primaryBankLabel: string;
  onOpenProfileQr: () => void;
  onLogout?: () => void;
  isOwner: boolean;
  dbUsersCount: number;
  openTicketsCount: number;
  pendingSplitsCount: number;
  hasAutoSplitGroup: boolean;
  leaderboardRank: number;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const SideNav: React.FC<Props> = ({
  activeScreen,
  onSelectScreen,
  totalBalance,
  goldPct,
  equityPct,
  historyCount,
  anxietyScore,
  activeUserName,
  activeUserPhone,
  activeUserUpi,
  primaryBankLabel,
  onOpenProfileQr,
  onLogout,
  isOwner,
  dbUsersCount,
  openTicketsCount,
  pendingSplitsCount,
  hasAutoSplitGroup,
  leaderboardRank,
}) => {
  const investorItems: NavItem[] = [
    {
      id: 'upi',
      label: 'UPI Checkout',
      subtitle: 'Auto-save spare change',
      icon: <QrCode className="h-4 w-4" />,
    },
    {
      id: 'dashboard',
      label: 'Calm Vault',
      subtitle: 'Growth & -4% dip shield',
      icon: <TrendingUp className="h-4 w-4" />,
    },
    {
      id: 'copilot',
      label: 'Panic-Shield AI',
      subtitle: 'Vernacular co-pilot',
      icon: <ShieldAlert className="h-4 w-4" />,
    },
    {
      id: 'graduate',
      label: 'Graduate Level 2',
      subtitle: '90-day trust & FD calc',
      icon: <Award className="h-4 w-4" />,
    },
  ];

  const workspaceItems: NavItem[] = [
    {
      id: 'spends',
      label: 'Daily Spends',
      subtitle: 'Live chart & targets',
      icon: <Calculator className="h-4 w-4" />,
    },
    {
      id: 'split',
      label: 'Split & Groups',
      subtitle: 'Auto-split to friends’ app',
      icon: <Split className="h-4 w-4" />,
      badge:
        pendingSplitsCount > 0
          ? `${pendingSplitsCount}`
          : hasAutoSplitGroup
          ? 'AUTO'
          : undefined,
    },
    {
      id: 'leaderboard',
      label: 'Leaderboard',
      subtitle: 'Week & month top savers',
      icon: <Trophy className="h-4 w-4" />,
      badge: leaderboardRank > 0 ? `#${leaderboardRank}` : undefined,
    },
    {
      id: 'trader',
      label: 'Stocks Trading',
      subtitle: 'Trader NSE terminal',
      icon: <CandlestickChart className="h-4 w-4" />,
    },
    {
      id: 'history',
      label: 'Payment History',
      subtitle: 'All UPI & trade logs',
      icon: <History className="h-4 w-4" />,
      badge: String(historyCount),
    },
    {
      id: 'telemetry',
      label: 'AI Telemetry',
      subtitle: 'Live JSON & Gemini',
      icon: <BrainCircuit className="h-4 w-4" />,
      badge: `${anxietyScore}`,
    },
    ...(isOwner
      ? [
          {
            id: 'database' as const,
            label: 'Users & Database',
            subtitle: 'Owner Admin • SQLite WAL',
            icon: <Database className="h-4 w-4" />,
            badge: `${dbUsersCount}`,
          },
        ]
      : []),
    {
      id: 'help',
      label: 'Help & Support',
      subtitle: 'Tickets & Gemini Chat',
      icon: <LifeBuoy className="h-4 w-4" />,
      badge: openTicketsCount > 0 ? `${openTicketsCount}` : undefined,
    },
  ];

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const renderButton = (
    item: NavItem,
    pillScope: string,
    onDone?: () => void
  ) => {
    const active = activeScreen === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          onSelectScreen(item.id);
          onDone?.();
        }}
        className={`relative w-full rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
          active
            ? 'text-white'
            : 'text-slate-600 hover:bg-[#F6F5F0] hover:text-[#0F172A]'
        }`}
      >
        {active && (
          <motion.span
            layoutId={`sideNavActivePill-${pillScope}`}
            transition={MOTION_SPRING}
            className="absolute inset-0 rounded-2xl bg-gradient-to-r from-[#0F172A] to-[#064E3B] shadow-md shadow-emerald-950/15"
          />
        )}
        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <span
            className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
              active
                ? 'bg-[#10B981] text-[#06231B]'
                : 'bg-[#F6F5F0] text-[#0F172A]'
            }`}
          >
            {item.icon}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold truncate">{item.label}</p>
            <p
              className={`text-[10px] truncate ${
                active ? 'text-emerald-200/85' : 'text-slate-400'
              }`}
            >
              {item.subtitle}
            </p>
          </div>
        </div>
        {item.badge && (
          <span
            className={`relative z-10 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
              active
                ? 'bg-white/20 text-emerald-100'
                : 'bg-stone-100 text-slate-600'
            }`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  const renderSidebarContent = (pillScope: string, onDone?: () => void) => (
    <>
      <div className="space-y-4">
        {/* Brand */}
        <div className="flex items-center justify-between gap-2 px-1.5 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F172A] to-[#10B981] text-white font-black text-base shadow-sm">
              K
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-[#0F172A] leading-none">
                Kosh<span className="text-[#059669]">Wealth</span>
              </h1>
              <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                Smart Wealth &amp; Trader OS
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-extrabold ${
                isOwner
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              <ShieldCheck className="h-2.5 w-2.5" />
              {isOwner ? 'Owner' : 'Customer'}
            </span>
            {onLogout && (
              <button
                type="button"
                onClick={() => {
                  onDone?.();
                  onLogout();
                }}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 px-2 py-0.5 text-[9px] font-extrabold text-slate-600 hover:text-rose-600 transition-colors cursor-pointer"
              >
                <LogOut className="h-2.5 w-2.5" />
              </button>
            )}
            {onDone && (
              <button
                type="button"
                onClick={onDone}
                aria-label="Close navigation menu"
                className="lg:hidden rounded-full p-1 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Left-Side Wallet Profile Card */}
        <div className="rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#132A23] to-[#064E3B] p-3 text-white shadow-[0_12px_24px_-12px_rgba(6,78,59,0.55)] border border-[#10B981]/30 space-y-2.5">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.985 }}
            onClick={() => {
              onDone?.();
              onOpenProfileQr();
            }}
            className="w-full flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <div className="relative shrink-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#10B981] to-[#A7F3D0] text-[#06231B] font-black text-sm shadow-inner ring-2 ring-white/30">
                {getInitials(activeUserName)}
              </div>
              <span
                title="UPI Active & Verified"
                className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-400 border-2 border-[#0F172A]"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-extrabold text-white truncate">
                  {activeUserName}
                </p>
                <ChevronRight className="h-3.5 w-3.5 text-emerald-200/80 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>
              <p className="text-[10px] font-semibold text-emerald-100/90 truncate tabular-nums">
                {activeUserPhone}
              </p>
              <p className="text-[10px] font-mono text-emerald-200/80 truncate">
                {activeUserUpi}
              </p>
            </div>
          </motion.button>

          <div className="flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-[10px] text-emerald-50">
            <Landmark className="h-3 w-3 text-[#34D399] shrink-0" />
            <span className="truncate font-semibold">{primaryBankLabel}</span>
          </div>

          <div className={`grid ${isOwner ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5`}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                onDone?.();
                onOpenProfileQr();
              }}
              className="flex items-center justify-center gap-1 rounded-xl bg-[#10B981] hover:bg-[#059669] px-2 py-1.5 text-[10px] font-extrabold text-[#06231B] shadow-sm transition-colors cursor-pointer"
            >
              <QrCode className="h-3 w-3" />
              <span>My QR &amp; Bank</span>
            </motion.button>
            {isOwner && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  onSelectScreen('database');
                  onDone?.();
                }}
                className="flex items-center justify-center gap-1 rounded-xl bg-white/15 hover:bg-white/25 border border-white/15 px-2 py-1.5 text-[10px] font-extrabold text-white transition-colors cursor-pointer"
              >
                <Users className="h-3 w-3" />
                <span>Switch User</span>
              </motion.button>
            )}
          </div>
        </div>

        {/* Section 1: Investor Journey */}
        <div className="space-y-1">
          <p className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Investor (Calm Wealth)
          </p>
          <div className="grid grid-cols-1 gap-1">
            {investorItems.map((item) => renderButton(item, pillScope, onDone))}
          </div>
        </div>

        {/* Section 2: Spends, Trader & Tools */}
        <div className="space-y-1">
          <p className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Spends, Trader &amp; AI
          </p>
          <div className="grid grid-cols-1 gap-1">
            {workspaceItems.map((item) => renderButton(item, pillScope, onDone))}
          </div>
        </div>
      </div>

      {/* Live Mini Vault Card at Bottom of Sidebar */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F172A] to-[#064E3B] p-3 text-white">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold text-emerald-200 uppercase tracking-wider">
            Neev Vault Balance
          </p>
          <span className="text-[9px] font-bold text-emerald-100/90 truncate max-w-[90px]">
            {activeUserName}
          </span>
        </div>
        <div className="flex items-baseline justify-between mt-0.5">
          <span className="text-lg font-extrabold tabular-nums">
            <AnimatedRupee value={totalBalance} />
          </span>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-emerald-100 tabular-nums">
            {goldPct}:{equityPct}
          </span>
        </div>
      </div>
    </>
  );

  const allQuickItems = [...investorItems, ...workspaceItems];

  return (
    <>
      {/* Android / iOS / Tablet Compact Header + Quick Scrollable Pills (< lg) */}
      <div className="lg:hidden w-full space-y-2">
        <div className="rounded-2xl bg-white/95 backdrop-blur-xl border border-stone-200/85 shadow-sm px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              aria-label="Open profile and menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F6F5F0] text-[#0F172A] border border-stone-200 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenProfileQr}
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
            >
              <div className="relative shrink-0">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#0F172A] to-[#10B981] text-white font-black text-xs">
                  {getInitials(activeUserName)}
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 border border-white" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#0F172A] truncate leading-tight">
                  {activeUserName}
                </p>
                <p className="text-[10px] font-mono text-slate-400 truncate">
                  {activeUserUpi}
                </p>
              </div>
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="rounded-xl bg-[#0F172A] text-emerald-300 px-2.5 py-1 text-[11px] font-extrabold tabular-nums">
              <AnimatedRupee value={totalBalance} />
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sign out"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-100 text-slate-600 hover:text-rose-600 border border-stone-200 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* One-tap Horizontal Mobile Section Switcher */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {allQuickItems.map((item) => {
            const active = activeScreen === item.id;
            return (
              <button
                key={`mob-${item.id}`}
                type="button"
                onClick={() => onSelectScreen(item.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-extrabold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0F172A] text-white border-[#0F172A] shadow-xs'
                    : 'bg-white/95 text-[#0F172A] border-stone-200'
                }`}
              >
                <span className={active ? 'text-[#34D399]' : 'text-[#059669]'}>{item.icon}</span>
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[9px] tabular-nums ${
                      active ? 'bg-white/20 text-emerald-100' : 'bg-[#F6F5F0] text-slate-600'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Slide-Over Profile & Menu Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lg:hidden fixed inset-0 z-50 flex bg-slate-950/55 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={MOTION_SPRING}
              onClick={(e) => e.stopPropagation()}
              className="w-[290px] max-w-[85vw] h-full overflow-y-auto bg-white p-3.5 flex flex-col justify-between gap-4 shadow-2xl"
            >
              {renderSidebarContent('mobile', () => setMobileDrawerOpen(false))}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Laptop / Desktop Permanent Left Sidebar Rail */}
      <aside className="hidden lg:flex w-[252px] shrink-0 rounded-[26px] bg-white/95 backdrop-blur-xl border border-slate-200/85 shadow-[0_18px_45px_-15px_rgba(11,25,56,0.1)] p-3.5 flex-col justify-between gap-4">
        {renderSidebarContent('desktop')}
      </aside>
    </>
  );
};
