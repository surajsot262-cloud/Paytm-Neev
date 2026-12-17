import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Trophy,
  Crown,
  Link2,
  Copy,
  Check,
  UserPlus,
  Sparkles,
  Calendar,
  ExternalLink,
  Flame,
  Send,
} from 'lucide-react';
import { AnimatedRupee } from '../motion/MotionPrimitives';
import { buttonMotionProps, fadeUpCardVariants } from '../motion/tokens';
import type { LeaderboardPayload } from '../types';

interface Props {
  activeUserName: string;
  period: 'week' | 'month';
  onChangePeriod: (period: 'week' | 'month') => void;
  leaderboard: LeaderboardPayload;
  onCreateInvite: (targetName?: string) => Promise<string | null>;
  onAcceptInviteCode: (code: string) => Promise<{ ok: boolean; error?: string; inviterName?: string }>;
  onAddExistingFriend: (friendUserId: string) => Promise<void>;
  onPreviewInviteFlow: (code: string) => void;
}

export const LeaderboardPanel: React.FC<Props> = ({
  activeUserName,
  period,
  onChangePeriod,
  leaderboard,
  onCreateInvite,
  onAcceptInviteCode,
  onAddExistingFriend,
  onPreviewInviteFlow,
}) => {
  const [inviteFriendName, setInviteFriendName] = useState<string>('');
  const [latestInviteCode, setLatestInviteCode] = useState<string | null>(
    leaderboard.invites[0]?.code || null
  );
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isCreatingInvite, setIsCreatingInvite] = useState<boolean>(false);

  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [joinFeedback, setJoinFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchHits, setSearchHits] = useState<
    Array<{ id: string; name: string; phone: string; bankName: string; upiHandle: string }>
  >([]);

  const sortedEntries = [...leaderboard.entries].sort((a, b) =>
    period === 'week' ? b.weeklySaved - a.weeklySaved : b.monthlySaved - a.monthlySaved
  );
  const topScore =
    sortedEntries.length > 0
      ? period === 'week'
        ? sortedEntries[0].weeklySaved
        : sortedEntries[0].monthlySaved
      : 1;

  const selfEntry = sortedEntries.find((e) => e.isSelf);
  const selfRank = selfEntry ? sortedEntries.findIndex((e) => e.isSelf) + 1 : 1;

  const buildInviteUrl = (code: string) => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1:5174';
    return `${origin}/?invite=${encodeURIComponent(code)}`;
  };

  const handleGenerateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingInvite(true);
    const code = await onCreateInvite(inviteFriendName.trim() || undefined);
    if (code) {
      setLatestInviteCode(code);
      setInviteFriendName('');
    }
    setIsCreatingInvite(false);
  };

  const handleCopyInvite = (code: string) => {
    const url = buildInviteUrl(code);
    void navigator.clipboard?.writeText(url);
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(null), 1800);
  };

  const handleAcceptCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCodeInput.trim();
    if (!clean) return;
    const rawCode = clean.includes('invite=')
      ? new URLSearchParams(clean.split('?')[1] || '').get('invite') || clean
      : clean;
    const res = await onAcceptInviteCode(rawCode);
    if (res.ok) {
      setJoinFeedback({
        ok: true,
        text: `Joined ${res.inviterName || "friend's"} Savings Leaderboard!`,
      });
      setJoinCodeInput('');
    } else {
      setJoinFeedback({ ok: false, text: res.error || 'Could not redeem invite link.' });
    }
  };

  const handleSearchFriends = async (q: string) => {
    setSearchQuery(q);
    if (!q.trim()) {
      setSearchHits([]);
      return;
    }
    try {
      const res = await fetch(
        `/api/db/search-mobile-accounts?q=${encodeURIComponent(q.trim())}&limit=5`
      );
      if (res.ok) {
        const d = await res.json();
        setSearchHits(Array.isArray(d.accounts) ? d.accounts : []);
      }
    } catch {
      setSearchHits([]);
    }
  };

  return (
    <div className="space-y-5">
      {/* Top Hero Banner with Week / Month Toggle */}
      <motion.div
        variants={fadeUpCardVariants}
        initial="hidden"
        animate="visible"
        className="rounded-[24px] bg-gradient-to-r from-[#0F172A] via-[#003a9b] to-[#0055c4] p-5 text-white shadow-[0_16px_38px_-14px_rgba(0,41,112,0.5)] flex flex-wrap items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
            <Trophy className="h-3 w-3" />
            Neev Savings Leaderboard
          </div>
          <h3 className="text-lg md:text-xl font-extrabold">
            Who Saved More {period === 'week' ? 'This Week' : 'This Month'}?
          </h3>
          <p className="text-xs text-emerald-100/85">
            {activeUserName} is currently <strong>Rank #{selfRank}</strong> of {sortedEntries.length}{' '}
            savers • Invite friends via link to compete calmly!
          </p>
        </div>

        {/* Timeframe Switcher: This Week | This Month */}
        <div className="inline-flex rounded-2xl bg-black/25 p-1 border border-white/15">
          <button
            type="button"
            onClick={() => onChangePeriod('week')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
              period === 'week'
                ? 'bg-[#10B981] text-[#0F172A] shadow-sm'
                : 'text-emerald-100 hover:text-white'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            This Week
          </button>
          <button
            type="button"
            onClick={() => onChangePeriod('month')}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer ${
              period === 'month'
                ? 'bg-[#10B981] text-[#0F172A] shadow-sm'
                : 'text-emerald-100 hover:text-white'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            This Month
          </button>
        </div>
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Rankings List */}
        <div className="lg:col-span-7 space-y-4">
          {/* Top 3 Podium Cards */}
          {sortedEntries.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {sortedEntries.slice(0, 3).map((entry, idx) => {
                const amount = period === 'week' ? entry.weeklySaved : entry.monthlySaved;
                const medalColors =
                  idx === 0
                    ? 'from-amber-400/25 via-amber-50 to-white border-amber-300'
                    : idx === 1
                    ? 'from-slate-300/30 via-slate-50 to-white border-slate-300'
                    : 'from-orange-300/25 via-orange-50 to-white border-orange-200';
                return (
                  <div
                    key={entry.userId}
                    className={`rounded-[20px] bg-gradient-to-b ${medalColors} border p-3.5 shadow-sm space-y-1.5`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#0F172A] text-white px-2 py-0.5 text-[10px] font-extrabold">
                        {idx === 0 && <Crown className="h-3 w-3 text-amber-300" />}#{idx + 1}
                      </span>
                      {entry.isSelf && (
                        <span className="rounded-full bg-[#10B981] text-[#0F172A] px-2 py-0.5 text-[9px] font-extrabold">
                          YOU
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-extrabold text-[#0F172A] truncate">{entry.name}</p>
                    <p className="text-xl font-black text-emerald-600 tabular-nums">
                      <AnimatedRupee value={amount} durationMs={450} />
                    </p>
                    <p className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Flame className="h-3 w-3 text-amber-500" />
                      {entry.trustDays}d calm streak
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Full Standings Table */}
          <div className="rounded-[22px] bg-white border border-slate-200/85 p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-extrabold text-[#0F172A]">
                {period === 'week' ? 'Weekly' : 'Monthly'} Savings Standings (
                {sortedEntries.length})
              </h4>
              <span className="text-[10px] font-bold text-slate-400">
                Includes UPI auto-sweeps
              </span>
            </div>

            <div className="space-y-2.5">
              {sortedEntries.map((entry, idx) => {
                const amount = period === 'week' ? entry.weeklySaved : entry.monthlySaved;
                const barPct = topScore > 0 ? Math.max(8, Math.round((amount / topScore) * 100)) : 0;
                return (
                  <div
                    key={entry.userId}
                    className={`rounded-2xl p-3 border transition-colors ${
                      entry.isSelf
                        ? 'bg-emerald-50/75 border-[#10B981]'
                        : 'bg-[#F6F5F0] border-slate-200/75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                            idx === 0
                              ? 'bg-amber-400 text-[#0F172A]'
                              : idx === 1
                              ? 'bg-slate-300 text-slate-800'
                              : idx === 2
                              ? 'bg-orange-300 text-orange-950'
                              : 'bg-white text-slate-600 border border-slate-200'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-xs font-extrabold text-[#0F172A] truncate">
                              {entry.name}
                            </p>
                            {entry.isSelf && (
                              <span className="rounded-full bg-[#0F172A] text-white px-1.5 py-0.5 text-[9px] font-extrabold">
                                You
                              </span>
                            )}
                            {entry.joinedVia === 'invite-link' && (
                              <span className="rounded-full bg-emerald-100 text-emerald-700 px-1.5 py-0.5 text-[9px] font-extrabold">
                                Via Invite Link
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] font-mono text-slate-400 truncate">
                            {entry.upiHandle} • Vault ₹{entry.totalVault.toLocaleString('en-IN')}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-sm font-black text-emerald-600 tabular-nums">
                          <AnimatedRupee value={amount} durationMs={420} />
                        </p>
                        <p className="text-[10px] font-semibold text-slate-400">
                          {period === 'week' ? 'this week' : 'this month'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 h-1.5 w-full rounded-full bg-white overflow-hidden">
                      <div
                        style={{ width: `${barPct}%` }}
                        className={`h-full rounded-full transition-all duration-500 ${
                          entry.isSelf
                            ? 'bg-gradient-to-r from-[#0F172A] to-[#10B981]'
                            : 'bg-emerald-500'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Invite Friends via Link & Add Friend */}
        <div className="lg:col-span-5 space-y-4">
          {/* Generate & Send Invite Link */}
          <div className="rounded-[22px] bg-white border border-slate-200/85 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-[#10B981]">
                <Link2 className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-[#0F172A]">
                  Invite Friend via Link
                </h4>
                <p className="text-[11px] text-slate-500">
                  When your friend opens this link, they join your live leaderboard
                </p>
              </div>
            </div>

            <form onSubmit={handleGenerateLink} className="flex gap-2">
              <input
                type="text"
                placeholder="Friend name (optional, e.g. Karthik)"
                value={inviteFriendName}
                onChange={(e) => setInviteFriendName(e.target.value)}
                className="flex-1 rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs font-semibold text-slate-900 focus:border-[#10B981] focus:bg-white focus:outline-none"
              />
              <motion.button
                {...buttonMotionProps}
                type="submit"
                disabled={isCreatingInvite}
                className="rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#0F172A] px-3.5 py-2 text-xs font-extrabold cursor-pointer shrink-0 disabled:opacity-50"
              >
                {isCreatingInvite ? 'Creating...' : 'Create Link'}
              </motion.button>
            </form>

            {latestInviteCode && (
              <div className="rounded-2xl bg-[#F6F5F0] border border-emerald-200 p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px] font-bold text-[#0F172A]">
                  <span>Shareable Invite Link ({latestInviteCode})</span>
                </div>
                <p className="rounded-xl bg-white border border-slate-200 px-2.5 py-1.5 text-[11px] font-mono text-slate-700 break-all">
                  {buildInviteUrl(latestInviteCode)}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopyInvite(latestInviteCode)}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#0F172A] text-white px-3 py-1.5 text-[11px] font-extrabold cursor-pointer"
                  >
                    {copiedCode === latestInviteCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                        Copied Link
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#10B981]" />
                        Copy Invite Link
                      </>
                    )}
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(
                      `Join my KoshWealth Savings Leaderboard! See who saves more every week: ${buildInviteUrl(
                        latestInviteCode
                      )}`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-[11px] font-extrabold"
                  >
                    <Send className="h-3 w-3" />
                    WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => onPreviewInviteFlow(latestInviteCode)}
                    className="inline-flex items-center gap-1 rounded-xl bg-white border border-slate-200 hover:border-[#10B981] text-[#0F172A] px-2.5 py-1.5 text-[11px] font-extrabold cursor-pointer"
                  >
                    <ExternalLink className="h-3 w-3 text-[#10B981]" />
                    Open Invite
                  </button>
                </div>
              </div>
            )}

            {/* Sent Invites Log */}
            {leaderboard.invites.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Sent Invite Links ({leaderboard.invites.length})
                </p>
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {leaderboard.invites.map((inv) => (
                    <div
                      key={inv.code}
                      className="rounded-xl bg-[#F6F5F0] border border-slate-200/70 px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#0F172A] truncate">
                          {inv.targetName}{' '}
                          <span className="font-mono text-[10px] text-slate-400">
                            ({inv.code})
                          </span>
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {inv.status === 'Joined'
                            ? `Joined by ${inv.acceptedByName || 'Friend'}`
                            : `Created at ${inv.createdAtLabel}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold ${
                            inv.status === 'Joined'
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {inv.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyInvite(inv.code)}
                          className="text-[10px] font-bold text-[#10B981] hover:underline cursor-pointer"
                        >
                          {copiedCode === inv.code ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Join Using Friend's Invite Link/Code OR Search Existing DB User */}
          <div className="rounded-[22px] bg-white border border-slate-200/85 p-4 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-[#10B981]" />
              <h4 className="text-sm font-extrabold text-[#0F172A]">
                Join Friend&apos;s Leaderboard or Add User
              </h4>
            </div>

            <form onSubmit={handleAcceptCodeSubmit} className="flex gap-2">
              <input
                type="text"
                placeholder="Paste invite link or code (NEEV-...)"
                value={joinCodeInput}
                onChange={(e) => {
                  setJoinCodeInput(e.target.value);
                  setJoinFeedback(null);
                }}
                className="flex-1 rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs font-mono font-bold text-slate-900 focus:border-[#10B981] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#0F172A] text-white px-3 py-2 text-xs font-extrabold cursor-pointer"
              >
                Join
              </button>
            </form>

            {joinFeedback && (
              <p
                className={`text-[11px] font-bold rounded-xl px-3 py-1.5 ${
                  joinFeedback.ok
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {joinFeedback.text}
              </p>
            )}

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <p className="text-[11px] font-bold text-slate-500">
                Or add an existing KoshWealth saver by mobile/name:
              </p>
              <input
                type="text"
                placeholder="Search mobile or name (e.g. Aarav, 99001)..."
                value={searchQuery}
                onChange={(e) => void handleSearchFriends(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F6F5F0] px-3 py-2 text-xs text-slate-900 focus:border-[#10B981] focus:bg-white focus:outline-none"
              />
              {searchHits.length > 0 && (
                <div className="space-y-1 max-h-36 overflow-y-auto">
                  {searchHits.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between rounded-xl bg-[#F6F5F0] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#0F172A] truncate">{u.name}</p>
                        <p className="text-[10px] font-mono text-slate-400 truncate">
                          {u.phone} • {u.upiHandle}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await onAddExistingFriend(u.id);
                          setSearchQuery('');
                          setSearchHits([]);
                        }}
                        className="rounded-lg bg-[#10B981] text-[#0F172A] px-2 py-1 text-[10px] font-extrabold cursor-pointer shrink-0"
                      >
                        + Add
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
