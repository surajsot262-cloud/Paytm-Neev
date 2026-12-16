import React from 'react';
import { motion } from 'framer-motion';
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

  const renderButton = (item: NavItem) => {
    const active = activeScreen === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onSelectScreen(item.id)}
        className={`relative w-full rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2 text-left transition cursor-pointer ${
          active
            ? 'text-white'
            : 'text-slate-600 hover:bg-[#F4F7FE] hover:text-[#002970]'
        }`}
      >
        {active && (
          <motion.span
            layoutId="sideNavActivePill"
            transition={MOTION_SPRING}
            className="absolute inset-0 rounded-2xl bg-gradient-to-r from-[#002970] to-[#0044a8] shadow-md shadow-blue-900/15"
          />
        )}
        <div className="relative z-10 flex items-center gap-2.5 min-w-0">
          <span
            className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 ${
              active
                ? 'bg-[#00BAF2] text-[#001d52]'
                : 'bg-[#F4F7FE] text-[#002970]'
            }`}
          >
            {item.icon}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-extrabold truncate">{item.label}</p>
            <p
              className={`text-[10px] truncate ${
                active ? 'text-cyan-100/85' : 'text-slate-400'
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
                ? 'bg-white/20 text-cyan-100'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside className="w-full lg:w-[252px] shrink-0 rounded-[26px] bg-white/95 backdrop-blur-xl border border-slate-200/85 shadow-[0_18px_45px_-15px_rgba(11,25,56,0.1)] p-3.5 flex flex-col justify-between gap-4">
      <div className="space-y-4">
        {/* Brand */}
        <div className="flex items-center justify-between gap-2 px-1.5 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#002970] to-[#00BAF2] text-white font-black text-base shadow-sm">
              ₹
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-[#002970] leading-none">
                Paytm <span className="text-[#00BAF2]">Neev</span>
              </h1>
              <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                UPI Wealth &amp; Trader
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
                onClick={onLogout}
                title="Sign out"
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 hover:bg-rose-50 border border-slate-200 hover:border-rose-200 px-2 py-0.5 text-[9px] font-extrabold text-slate-600 hover:text-rose-600 transition-colors cursor-pointer"
              >
                <LogOut className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
        </div>

        {/* Left-Side UPI Profile Card (like Paytm / UPI Apps) */}
        <div className="rounded-2xl bg-gradient-to-br from-[#002970] via-[#00368f] to-[#0055c4] p-3 text-white shadow-[0_12px_24px_-12px_rgba(0,41,112,0.55)] border border-[#00BAF2]/25 space-y-2.5">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.985 }}
            onClick={onOpenProfileQr}
            className="w-full flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <div className="relative shrink-0">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-br from-[#00BAF2] to-cyan-300 text-[#002970] font-black text-sm shadow-inner ring-2 ring-white/30">
                {getInitials(activeUserName)}
              </div>
              <span
                title="UPI Active & Verified"
                className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-emerald-400 border-2 border-[#002970]"
              />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <p className="text-xs font-extrabold text-white truncate">
                  {activeUserName}
                </p>
                <ChevronRight className="h-3.5 w-3.5 text-cyan-200/80 group-hover:translate-x-0.5 transition-transform shrink-0" />
              </div>
              <p className="text-[10px] font-semibold text-cyan-100/90 truncate tabular-nums">
                {activeUserPhone}
              </p>
              <p className="text-[10px] font-mono text-cyan-200/80 truncate">
                {activeUserUpi}
              </p>
            </div>
          </motion.button>

          <div className="flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-[10px] text-cyan-50">
            <Landmark className="h-3 w-3 text-[#00BAF2] shrink-0" />
            <span className="truncate font-semibold">{primaryBankLabel}</span>
          </div>

          <div className={`grid ${isOwner ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5`}>
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onOpenProfileQr}
              className="flex items-center justify-center gap-1 rounded-xl bg-[#00BAF2] hover:bg-[#0ea5e9] px-2 py-1.5 text-[10px] font-extrabold text-[#002970] shadow-sm transition-colors cursor-pointer"
            >
              <QrCode className="h-3 w-3" />
              <span>My QR &amp; Bank</span>
            </motion.button>
            {isOwner && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onSelectScreen('database')}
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
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-1">
            {investorItems.map(renderButton)}
          </div>
        </div>

        {/* Section 2: Spends, Trader & Tools */}
        <div className="space-y-1">
          <p className="px-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
            Spends, Trader &amp; AI
          </p>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-1">
            {workspaceItems.map(renderButton)}
          </div>
        </div>
      </div>

      {/* Live Mini Vault Card at Bottom of Sidebar */}
      <div className="rounded-2xl bg-gradient-to-br from-[#002970] to-[#0044a8] p-3 text-white">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-semibold text-cyan-200 uppercase tracking-wider">
            Neev Vault Balance
          </p>
          <span className="text-[9px] font-bold text-cyan-100/90 truncate max-w-[90px]">
            {activeUserName}
          </span>
        </div>
        <div className="flex items-baseline justify-between mt-0.5">
          <span className="text-lg font-extrabold tabular-nums">
            <AnimatedRupee value={totalBalance} />
          </span>
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-cyan-100 tabular-nums">
            {goldPct}:{equityPct}
          </span>
        </div>
      </div>
    </aside>
  );
};
